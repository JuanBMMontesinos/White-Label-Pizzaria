/**
 * Model constants and types for @pizzaria/ai-engine
 * Official support for Google Gemini 1.5 Flash and Gemini 1.5 Pro.
 */

export const GEMINI_MODELS = {
  /**
   * Ultra-fast, low-latency, and cost-effective model.
   * Ideal for high-throughput tasks like OCR receipt parsing, real-time customer intent,
   * and structured entity extraction.
   */
  FLASH: 'gemini-1.5-flash',

  /**
   * High-capacity multimodal reasoning model.
   * Ideal for complex stock predictions, multi-ingredient recipe cost optimization,
   * code generation, and complex multi-step reasoning.
   */
  PRO: 'gemini-1.5-pro',

  /**
   * Google Text Embedding model for pgvector semantic search (RAG).
   * Generates high-density 768-dimensional semantic embeddings.
   */
  EMBEDDING: 'text-embedding-004',
} as const;

export type SupportedGeminiModel = (typeof GEMINI_MODELS)[keyof typeof GEMINI_MODELS];

export type GeminiModelIdentifier = SupportedGeminiModel | (string & {});

/**
 * Common presets mapped to optimal models
 */
export const MODEL_PRESETS = {
  OCR_EXTRACTOR: GEMINI_MODELS.FLASH,
  RECEIPT_PARSER: GEMINI_MODELS.FLASH,
  CUSTOMER_CHAT: GEMINI_MODELS.FLASH,
  STOCK_REASONING: GEMINI_MODELS.PRO,
  RECIPE_OPTIMIZATION: GEMINI_MODELS.PRO,
  FINANCIAL_AUDIT: GEMINI_MODELS.PRO,
} as const;
