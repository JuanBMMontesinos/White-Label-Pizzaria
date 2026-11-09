import { HumanMessage, type AIMessage } from '@langchain/core/messages';
import { MemorySaver, type BaseCheckpointSaver } from '@langchain/langgraph';
import type { AiEngineClient } from '../client.js';
import type { OrderAgentDataProvider } from './data-provider.js';
import { createPizzariaAgentGraph } from './graph.js';
import type {
  AgentChannel,
  AgentTone,
  CustomerContext,
  OrderAgentExecutionResult,
} from './types.js';

export interface ProcessMessageParams {
  tenantId: string;
  channel: AgentChannel;
  externalContactId: string;
  incomingText: string;
  contactName?: string;
  pizzeriaName?: string;
  agentName?: string;
  agentTone?: AgentTone;
  initialCustomer?: CustomerContext;
}

export interface PizzariaOrderAgentEngineOptions {
  aiClient: AiEngineClient;
  dataProvider: OrderAgentDataProvider;
  checkpointer?: BaseCheckpointSaver;
  model?: string;
  temperature?: number;
}

/**
 * Orchestrator engine for the Pizzaria AI Order Agent (Luigi).
 * Manages multi-tenant LangGraph execution, session persistence, and channel message handling.
 */
export class PizzariaOrderAgentEngine {
  private readonly aiClient: AiEngineClient;
  private readonly dataProvider: OrderAgentDataProvider;
  private readonly checkpointer: BaseCheckpointSaver;
  private readonly model?: string;
  private readonly temperature?: number;

  // Cache compiled graph per tenant to optimize initialization latency
  private readonly graphCache = new Map<string, ReturnType<typeof createPizzariaAgentGraph>>();

  constructor(options: PizzariaOrderAgentEngineOptions) {
    this.aiClient = options.aiClient;
    this.dataProvider = options.dataProvider;
    this.checkpointer = options.checkpointer ?? new MemorySaver();
    this.model = options.model;
    this.temperature = options.temperature;
  }

  /**
   * Retrieves or compiles the LangGraph for the specified tenant.
   */
  private getGraph(tenantId: string) {
    let graph = this.graphCache.get(tenantId);
    if (!graph) {
      graph = createPizzariaAgentGraph({
        aiClient: this.aiClient,
        dataProvider: this.dataProvider,
        tenantId,
        checkpointer: this.checkpointer,
        options: {
          model: this.model,
          temperature: this.temperature,
        },
      });
      this.graphCache.set(tenantId, graph);
    }
    return graph;
  }

  /**
   * Processes an incoming message from a WhatsApp or Telegram contact.
   */
  public async processIncomingMessage(
    params: ProcessMessageParams,
  ): Promise<OrderAgentExecutionResult> {
    const {
      tenantId,
      channel,
      externalContactId,
      incomingText,
      contactName,
      pizzeriaName = 'Pizzaria',
      agentName = 'Luigi',
      agentTone = 'cordial_e_agil',
      initialCustomer,
    } = params;

    const threadId = `${tenantId}:${channel}:${externalContactId}`;
    const graph = this.getGraph(tenantId);

    const config = {
      configurable: {
        thread_id: threadId,
      },
    };

    const input = {
      messages: [new HumanMessage(incomingText)],
      threadId,
      tenantId,
      channel,
      externalContactId,
      contactName,
      pizzeriaName,
      agentName,
      agentTone,
      customer: initialCustomer,
    };

    const finalState = await graph.invoke(input, config);

    // Extract the final assistant reply text
    const aiMessages = finalState.messages.filter(
      (m: { _getType: () => string }) => m._getType() === 'ai',
    ) as AIMessage[];
    const lastAiMessage = aiMessages[aiMessages.length - 1];

    let replyText =
      lastAiMessage && typeof lastAiMessage.content === 'string'
        ? lastAiMessage.content
        : 'Olá! Como posso te ajudar hoje?';

    if (!replyText.trim() && lastAiMessage && Array.isArray(lastAiMessage.content)) {
      replyText = JSON.stringify(lastAiMessage.content);
    }

    return {
      replyText,
      stage: finalState.currentStage,
      cart: finalState.cart,
      delivery: finalState.delivery,
      customer: finalState.customer,
      orderId: finalState.orderId,
      isHumanHandoff: finalState.isHumanHandoff,
      handoffReason: finalState.handoffReason,
    };
  }
}
