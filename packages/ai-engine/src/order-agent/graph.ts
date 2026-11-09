import { StateGraph, START, MemorySaver } from '@langchain/langgraph';
import { ToolNode, toolsCondition } from '@langchain/langgraph/prebuilt';
import { AIMessage, type BaseMessage, type ToolMessage } from '@langchain/core/messages';
import type { BaseCheckpointSaver } from '@langchain/langgraph';
import type { Content, Part } from '@google/genai';
import { PizzariaAgentStateAnnotation, type PizzariaAgentState } from './state.js';
import { createOrderAgentTools } from './tools.js';
import { buildAgentSystemPrompt } from './prompts.js';
import { zodToGeminiSchema } from '../structured/schema.js';
import type { AiEngineClient } from '../client.js';
import { GEMINI_MODELS } from '../models.js';
import type { OrderAgentDataProvider } from './data-provider.js';

/**
 * Formats LangChain messages into Gemini multi-turn Contents.
 */
export function formatMessagesForGemini(messages: BaseMessage[]): Content[] {
  const contents: Content[] = [];

  for (const msg of messages) {
    const msgType = msg._getType();

    if (msgType === 'human') {
      const text = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content);
      contents.push({
        role: 'user',
        parts: [{ text }],
      });
    } else if (msgType === 'ai') {
      const aiMsg = msg as AIMessage;
      const parts: Part[] = [];

      if (aiMsg.tool_calls && aiMsg.tool_calls.length > 0) {
        for (const tc of aiMsg.tool_calls) {
          parts.push({
            functionCall: {
              name: tc.name,
              args: (tc.args ?? {}) as Record<string, unknown>,
            },
          });
        }
      } else if (aiMsg.content) {
        const text =
          typeof aiMsg.content === 'string' ? aiMsg.content : JSON.stringify(aiMsg.content);
        if (text.trim().length > 0) {
          parts.push({ text });
        }
      }

      if (parts.length > 0) {
        contents.push({
          role: 'model',
          parts,
        });
      }
    } else if (msgType === 'tool') {
      const toolMsg = msg as ToolMessage;
      let parsedOutput: Record<string, unknown>;

      try {
        parsedOutput =
          typeof toolMsg.content === 'string'
            ? JSON.parse(toolMsg.content)
            : (toolMsg.content as unknown as Record<string, unknown>);
      } catch {
        parsedOutput = { output: String(toolMsg.content) };
      }

      const responsePart: Part = {
        functionResponse: {
          name: toolMsg.name || 'tool_response',
          response: parsedOutput,
        },
      };

      const last = contents[contents.length - 1];
      if (last && last.role === 'user' && last.parts && last.parts[0]?.functionResponse) {
        last.parts.push(responsePart);
      } else {
        contents.push({
          role: 'user',
          parts: [responsePart],
        });
      }
    }
  }

  // Ensure first turn starts with role 'user'
  if (contents.length === 0 || contents[0]?.role !== 'user') {
    contents.unshift({
      role: 'user',
      parts: [{ text: 'Olá!' }],
    });
  }

  return contents;
}

export interface CreatePizzariaAgentGraphParams {
  aiClient: AiEngineClient;
  dataProvider: OrderAgentDataProvider;
  tenantId: string;
  checkpointer?: BaseCheckpointSaver;
  options?: {
    model?: string;
    temperature?: number;
  };
}

/**
 * Compiles and returns the LangGraph state graph for the Pizzaria AI Order Agent.
 */
export function createPizzariaAgentGraph(params: CreatePizzariaAgentGraphParams) {
  const { aiClient, dataProvider, tenantId, checkpointer = new MemorySaver(), options } = params;
  const modelName = options?.model ?? GEMINI_MODELS.FLASH;
  const temperature = options?.temperature ?? 0.2;

  let currentExecutionState: PizzariaAgentState | null = null;

  const tools = createOrderAgentTools({
    dataProvider,
    tenantId,
    getState: () => {
      if (!currentExecutionState) {
        throw new Error('Estado do agente não inicializado para a requisição corrente.');
      }
      return currentExecutionState;
    },
    updateState: (update) => {
      if (currentExecutionState) {
        Object.assign(currentExecutionState, update);
      }
    },
  });

  const toolNode = new ToolNode(tools);

  // Convert tools into Gemini Function Declarations using zodToGeminiSchema
  const functionDeclarations = tools.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: zodToGeminiSchema(t.schema) as never,
  }));

  async function agentNode(state: PizzariaAgentState) {
    currentExecutionState = { ...state };
    const { messages: _prevMessages, ...stateDelta } = currentExecutionState;

    // Human Handoff Guard: If transfer was triggered, do not invoke LLM
    if (state.isHumanHandoff) {
      return {
        ...stateDelta,
        messages: [
          new AIMessage({
            content:
              'Atendimento transferido para a equipe da pizzaria. Um operador humano responderá aqui em instantes!',
          }),
        ],
      };
    }

    const systemInstruction = buildAgentSystemPrompt(state);
    const contents = formatMessagesForGemini(state.messages);

    // Call Gemini with ResiliencePipeline (Circuit Breaker + Key Rotation)
    const response = await aiClient.resilience.execute(async (activeApiKey) => {
      const client = aiClient.getGenAi(activeApiKey);
      return client.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations }],
          temperature,
        },
      });
    });

    if (response.functionCalls && response.functionCalls.length > 0) {
      const toolCalls = response.functionCalls.map((fc, idx) => ({
        name: fc.name ?? 'unknown_tool',
        args: (fc.args ?? {}) as Record<string, unknown>,
        id: `call_${fc.name ?? 'tool'}_${idx}_${Date.now()}`,
      }));

      return {
        ...stateDelta,
        messages: [
          new AIMessage({
            content: response.text || '',
            tool_calls: toolCalls,
          }),
        ],
      };
    }

    return {
      ...stateDelta,
      messages: [
        new AIMessage({
          content:
            response.text ||
            'Olá! Sou o atendente virtual da pizzaria. Como posso ajudar com seu pedido hoje?',
        }),
      ],
    };
  }

  const workflow = new StateGraph(PizzariaAgentStateAnnotation)
    .addNode('agent', agentNode)
    .addNode('tools', toolNode)
    .addEdge(START, 'agent')
    .addConditionalEdges('agent', toolsCondition)
    .addEdge('tools', 'agent');

  return workflow.compile({ checkpointer });
}
