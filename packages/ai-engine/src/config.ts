import { z } from 'zod';
import { GEMINI_MODELS } from './models.js';

export const CircuitBreakerConfigSchema = z.object({
  /** Number of consecutive failures or threshold to trip the circuit to OPEN */
  failureThreshold: z.number().int().min(1).default(5),
  /** Reset timeout in milliseconds before moving from OPEN to HALF_OPEN */
  resetTimeoutMs: z.number().int().min(1000).default(30000),
  /** Number of successful probe requests in HALF_OPEN required to close the circuit */
  halfOpenSuccessThreshold: z.number().int().min(1).default(2),
  /** Execution timeout for individual calls in milliseconds */
  callTimeoutMs: z.number().int().min(1000).default(30000),
});

export const RetryConfigSchema = z.object({
  /** Maximum number of retry attempts for transient errors (429, 503, etc.) */
  maxRetries: z.number().int().min(0).max(10).default(3),
  /** Initial delay in milliseconds for exponential backoff */
  initialDelayMs: z.number().int().min(100).default(1000),
  /** Maximum delay in milliseconds for exponential backoff */
  maxDelayMs: z.number().int().min(500).default(16000),
  /** Exponential backoff multiplier */
  factor: z.number().min(1.1).max(5).default(2),
  /** Whether to add random jitter to delay to prevent thundering herd */
  jitter: z.boolean().default(true),
});

export const AiEngineConfigSchema = z.object({
  /** Primary Google Gemini API key */
  primaryApiKey: z.string().min(1, 'Primary Gemini API key cannot be empty'),
  /** Optional fallback and rotation API keys */
  fallbackApiKeys: z.array(z.string().min(1)).default([]),
  /** Default model identifier */
  defaultModel: z.string().default(GEMINI_MODELS.FLASH),
  /** Circuit breaker settings */
  circuitBreaker: CircuitBreakerConfigSchema.default({}),
  /** Retry and backoff settings */
  retry: RetryConfigSchema.default({}),
  /** Whether to enable debug logging */
  debug: z.boolean().default(false),
});

export type CircuitBreakerConfig = z.infer<typeof CircuitBreakerConfigSchema>;
export type RetryConfig = z.infer<typeof RetryConfigSchema>;
export type AiEngineConfig = z.infer<typeof AiEngineConfigSchema>;
export type AiEngineConfigInput = z.input<typeof AiEngineConfigSchema>;

/**
 * Validates and extracts API keys from environment strings or custom arrays.
 * Handles deduplication, trimming, and sanitization of credential strings.
 */
export function parseAndValidateApiKeys(
  primaryKey?: string,
  fallbackInput?: string | string[],
): { primaryKey: string; fallbackApiKeys: string[]; allKeys: string[] } {
  const cleanKeys: string[] = [];

  const addKey = (key?: string) => {
    if (!key) return;
    const trimmed = key.trim();
    if (trimmed.length > 0 && !cleanKeys.includes(trimmed)) {
      cleanKeys.push(trimmed);
    }
  };

  addKey(primaryKey);

  if (Array.isArray(fallbackInput)) {
    for (const key of fallbackInput) {
      addKey(key);
    }
  } else if (typeof fallbackInput === 'string') {
    const split = fallbackInput
      .split(/[,;\n]/)
      .map((k) => k.trim())
      .filter((k) => k.length > 0);
    for (const key of split) {
      addKey(key);
    }
  }

  if (cleanKeys.length === 0) {
    throw new Error(
      'No valid Gemini API keys found. Please provide at least one valid key via GEMINI_API_KEY or configuration.',
    );
  }

  const [head, ...tail] = cleanKeys;
  return {
    primaryKey: head ?? '',
    fallbackApiKeys: tail,
    allKeys: cleanKeys,
  };
}

/**
 * Reads and validates AI Engine configuration from process.env with fallback keys.
 */
export function loadAiEngineConfigFromEnv(
  overrides?: Partial<AiEngineConfigInput>,
): AiEngineConfig {
  const envPrimary =
    process.env['GEMINI_API_KEY'] ||
    process.env['GOOGLE_GENAI_API_KEY'] ||
    process.env['GOOGLE_API_KEY'];

  const envFallbacks =
    process.env['GEMINI_API_KEYS'] ||
    process.env['GEMINI_FALLBACK_API_KEY'] ||
    process.env['GEMINI_BACKUP_API_KEYS'];

  const primary = overrides?.primaryApiKey ?? envPrimary ?? '';
  const fallback = overrides?.fallbackApiKeys ?? envFallbacks;

  const { primaryKey, fallbackApiKeys } = parseAndValidateApiKeys(primary, fallback);

  return AiEngineConfigSchema.parse({
    primaryApiKey: primaryKey,
    fallbackApiKeys,
    defaultModel:
      overrides?.defaultModel ?? process.env['GEMINI_DEFAULT_MODEL'] ?? GEMINI_MODELS.FLASH,
    circuitBreaker: overrides?.circuitBreaker,
    retry: overrides?.retry,
    debug: overrides?.debug ?? process.env['AI_ENGINE_DEBUG'] === 'true',
  });
}
