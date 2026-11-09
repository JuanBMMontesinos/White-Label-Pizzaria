import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { AiEngineConfig, AiEngineConfigInput, loadAiEngineConfigFromEnv } from './config.js';
import { GEMINI_MODELS, GeminiModelIdentifier } from './models.js';
import { KeyManager, ResiliencePipeline, RetryOptions } from './resilience/index.js';
import {
  buildGuardedSystemInstruction,
  SanitizationResult,
  sanitizePromptInput,
  wrapUntrustedContent,
} from './security/index.js';
import { parseAndValidateStructuredOutput, zodToGeminiSchema } from './structured/index.js';

export interface GenerateStructuredParams<
  T,
  TDef extends z.ZodTypeDef = z.ZodTypeDef,
  TInput = unknown,
> {
  /** The Zod validation schema that guarantees the exact response shape */
  schema: z.ZodType<T, TDef, TInput>;
  /** The prompt or text content to pass to Gemini */
  prompt: string;
  /** Optional custom system instruction */
  systemInstruction?: string;
  /** Model to use: defaults to config.defaultModel (gemini-1.5-flash) */
  model?: GeminiModelIdentifier;
  /** Whether to sanitize the prompt against prompt injections (default: true) */
  sanitizePrompt?: boolean;
  /** Whether to wrap the prompt in untrusted containment XML tags (default: true) */
  wrapUntrusted?: boolean;
  /** Custom tag name for untrusted containment (default: 'untrusted_input') */
  untrustedTagName?: string;
  /** Sampling temperature: default 0.1 for high deterministic structured accuracy */
  temperature?: number;
  /** Maximum response tokens */
  maxOutputTokens?: number;
  /** Per-call retry overrides */
  retryOverrides?: RetryOptions;
  /** Optional multimodal media (images/PDFs) passed as base64 with mime-type */
  media?: Array<{
    mimeType: string;
    data: string;
  }>;
}

export interface GenerateStructuredResult<T> {
  /** The guaranteed type-safe data matching the Zod schema */
  data: T;
  /** The model identifier used */
  model: string;
  /** The raw JSON text output received from Gemini */
  rawText: string;
  /** Sanitization diagnostics if prompt sanitization was enabled */
  sanitization?: SanitizationResult;
  /** Token usage statistics if provided by Gemini */
  usage?: {
    promptTokens?: number;
    candidatesTokens?: number;
    totalTokens?: number;
  };
}

export interface ProcessOcrParams<T, TDef extends z.ZodTypeDef = z.ZodTypeDef, TInput = unknown> {
  /** Zod schema for the extracted OCR document fields */
  schema: z.ZodType<T, TDef, TInput>;
  /** The raw OCR text (from receipt, invoice, cupom fiscal, etc.) */
  ocrText: string;
  /** Document type hint (e.g. 'cupom_fiscal', 'nf_e', 'fornecedor_insumos') */
  documentType?: string;
  /** Optional specific instructions for extraction rules */
  customInstructions?: string;
  /** Model override: defaults to gemini-1.5-flash for speed & low cost */
  model?: GeminiModelIdentifier;
}

export interface ExecuteReasoningParams<
  T,
  TDef extends z.ZodTypeDef = z.ZodTypeDef,
  TInput = unknown,
> {
  /** Zod schema for the analytical decision / prediction */
  schema: z.ZodType<T, TDef, TInput>;
  /** Prompt describing the reasoning problem (stock forecast, recipe cost) */
  prompt: string;
  /** Domain data context (e.g. inventory levels, past sales, weather) */
  contextData?: Record<string, unknown> | string;
  /** Optional system instruction */
  systemInstruction?: string;
  /** Model override: defaults to gemini-1.5-pro for complex reasoning */
  model?: GeminiModelIdentifier;
}

/**
 * Main AI Engine Client for Pizzaria White-Label Monorepo.
 * Centralizes Google Gen AI SDK (Gemini), Structured Outputs,
 * Prompt Injection Protection, Quota Management, and Circuit Breaking.
 */
export class AiEngineClient {
  public readonly config: AiEngineConfig;
  public readonly keyManager: KeyManager;
  public readonly resilience: ResiliencePipeline;

  private readonly genAiInstances = new Map<string, GoogleGenAI>();

  constructor(customConfig?: Partial<AiEngineConfigInput>) {
    this.config = loadAiEngineConfigFromEnv(customConfig);

    this.keyManager = new KeyManager(this.config.primaryApiKey, this.config.fallbackApiKeys);

    this.resilience = new ResiliencePipeline(this.keyManager, {
      circuitBreaker: this.config.circuitBreaker,
      retry: this.config.retry,
      timeoutMs: this.config.circuitBreaker.callTimeoutMs,
    });
  }

  /**
   * Retrieves or instantiates a cached GoogleGenAI client for the given API key.
   */
  public getGenAi(apiKey?: string): GoogleGenAI {
    const key = apiKey || this.keyManager.getActiveKey().key;
    let client = this.genAiInstances.get(key);
    if (!client) {
      client = new GoogleGenAI({ apiKey: key });
      this.genAiInstances.set(key, client);
    }
    return client;
  }

  /**
   * Generates strictly typed structured JSON output using Gemini's native responseSchema.
   * Defends against prompt injection via sanitizer and untrusted XML containment.
   */
  public async generateStructured<T, TDef extends z.ZodTypeDef = z.ZodTypeDef, TInput = unknown>(
    params: GenerateStructuredParams<T, TDef, TInput>,
  ): Promise<GenerateStructuredResult<T>> {
    const {
      schema,
      prompt,
      systemInstruction = 'You are an enterprise AI assistant for a premier Pizzaria platform. Extract and respond strictly according to the schema.',
      model = this.config.defaultModel,
      sanitizePrompt = true,
      wrapUntrusted = true,
      untrustedTagName = 'untrusted_input',
      temperature = 0.1,
      maxOutputTokens,
      retryOverrides,
      media,
    } = params;

    // 1. Prompt Injection Sanitization
    let contentToProcess = prompt;
    let sanitizationReport: SanitizationResult | undefined;

    if (sanitizePrompt) {
      sanitizationReport = sanitizePromptInput(prompt);
      contentToProcess = sanitizationReport.cleanText;
    }

    // 2. Untrusted Content Boundary Containment
    if (wrapUntrusted) {
      contentToProcess = wrapUntrustedContent(contentToProcess, untrustedTagName);
    }

    // 3. Build Guarded System Instruction
    const guardedSystemInstruction = buildGuardedSystemInstruction(systemInstruction);

    // 4. Convert Zod Schema to Strict Gemini JSON Schema
    const responseSchema = zodToGeminiSchema(schema);

    // 5. Build contents with multimodal parts if media is present
    const contentsPayload: unknown =
      media && media.length > 0
        ? [
            ...media.map((m) => ({
              inlineData: {
                mimeType: m.mimeType,
                data: m.data,
              },
            })),
            { text: contentToProcess },
          ]
        : contentToProcess;

    // 6. Execute with multi-tier resilience (Circuit Breaker + Key Rotation + Backoff)
    return this.resilience.execute(
      async (activeApiKey) => {
        const client = this.getGenAi(activeApiKey);

        const response = await client.models.generateContent({
          model,
          contents: contentsPayload as Parameters<
            typeof client.models.generateContent
          >[0]['contents'],
          config: {
            responseMimeType: 'application/json',
            responseSchema,
            systemInstruction: guardedSystemInstruction,
            temperature,
            maxOutputTokens,
          },
        });

        const rawText = response.text || '';

        // 6. Strict Validation against Zod Schema
        const validatedData = parseAndValidateStructuredOutput(rawText, schema);

        const usageMetadata = response.usageMetadata;

        return {
          data: validatedData,
          model,
          rawText,
          sanitization: sanitizationReport,
          usage: usageMetadata
            ? {
                promptTokens: usageMetadata.promptTokenCount,
                candidatesTokens: usageMetadata.candidatesTokenCount,
                totalTokens: usageMetadata.totalTokenCount,
              }
            : undefined,
        };
      },
      { retry: retryOverrides },
    );
  }

  /**
   * Specialized high-speed parser for OCR text (Receipts, Invoices, Delivery Slips).
   * Defaults to gemini-1.5-flash for minimal latency and cost.
   */
  public async processOcrDocument<T, TDef extends z.ZodTypeDef = z.ZodTypeDef, TInput = unknown>(
    params: ProcessOcrParams<T, TDef, TInput>,
  ): Promise<GenerateStructuredResult<T>> {
    const {
      schema,
      ocrText,
      documentType = 'receipt',
      customInstructions = '',
      model = GEMINI_MODELS.FLASH,
    } = params;

    const baseSystemPrompt = `
You are a high-precision OCR Document Parser specialized in Pizzaria receipts, invoices (NF-e, NFC-e), and supplier tickets.
Document Category: ${documentType}.
${customInstructions}
Extract line items, quantities, prices, taxes, totals, CNPJ, dates, and order notes with 100% precision.
Do NOT hallucinate missing values.
`.trim();

    return this.generateStructured<T, TDef, TInput>({
      schema,
      prompt: ocrText,
      systemInstruction: baseSystemPrompt,
      model,
      sanitizePrompt: true,
      wrapUntrusted: true,
      untrustedTagName: 'ocr_extracted_text',
      temperature: 0.0, // Absolute determinism for receipt numbers and prices
    });
  }

  /**
   * Specialized analytical engine for complex multi-step reasoning.
   * Defaults to gemini-1.5-pro for deep inventory modeling and code reasoning.
   */
  public async executeReasoning<T, TDef extends z.ZodTypeDef = z.ZodTypeDef, TInput = unknown>(
    params: ExecuteReasoningParams<T, TDef, TInput>,
  ): Promise<GenerateStructuredResult<T>> {
    const {
      schema,
      prompt,
      contextData,
      systemInstruction = 'You are an advanced operations and inventory reasoning AI for a restaurant chain.',
      model = GEMINI_MODELS.PRO,
    } = params;

    let fullPrompt = prompt;
    if (contextData) {
      const serializedContext =
        typeof contextData === 'string' ? contextData : JSON.stringify(contextData, null, 2);
      fullPrompt = `[DOMAIN CONTEXT DATA]:\n${serializedContext}\n\n[ANALYTICAL OBJECTIVE]:\n${prompt}`;
    }

    return this.generateStructured<T>({
      schema,
      prompt: fullPrompt,
      systemInstruction,
      model,
      sanitizePrompt: true,
      wrapUntrusted: true,
      untrustedTagName: 'reasoning_context_data',
      temperature: 0.2,
    });
  }

  /**
   * Generates a 768-dimensional text embedding using Gemini text-embedding-004.
   * Leverages the multi-tier key rotation and circuit breaker resilience pipeline.
   */
  public async generateEmbedding(
    text: string,
    model: string = GEMINI_MODELS.EMBEDDING,
  ): Promise<number[]> {
    return this.resilience.execute(async (activeApiKey) => {
      const client = this.getGenAi(activeApiKey);
      const response = await client.models.embedContent({
        model,
        contents: text,
      });

      const values =
        response.embeddings?.[0]?.values ||
        (response as unknown as { embedding?: { values?: number[] } }).embedding?.values ||
        [];

      return values;
    });
  }

  /**
   * Observability helper to retrieve current circuit breaker and key rotation state.
   */
  public getHealth() {
    return this.resilience.getStatus();
  }

  /**
   * Manually rotate to the next available credential key.
   */
  public rotateKey(): string {
    return this.keyManager.rotate();
  }

  /**
   * Reset circuit breaker to CLOSED manually.
   */
  public resetCircuitBreaker(): void {
    this.resilience.circuitBreaker.reset();
  }
}

/**
 * Convenience singleton helper for fast access using environment variables.
 */
let defaultClientInstance: AiEngineClient | null = null;

export function getAiEngineClient(overrides?: Partial<AiEngineConfigInput>): AiEngineClient {
  if (!defaultClientInstance || overrides) {
    const client = new AiEngineClient(overrides);
    if (!overrides) {
      defaultClientInstance = client;
    }
    return client;
  }
  return defaultClientInstance;
}
