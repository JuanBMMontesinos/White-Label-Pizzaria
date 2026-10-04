/**
 * Exponential backoff with jitter utility for quota and transient error recovery.
 */

export interface RetryOptions {
  /** Maximum number of retry attempts (default: 3) */
  maxRetries?: number;
  /** Initial delay before first retry in ms (default: 1000) */
  initialDelayMs?: number;
  /** Maximum backoff delay in ms (default: 16000) */
  maxDelayMs?: number;
  /** Exponential multiplier factor (default: 2) */
  factor?: number;
  /** Add randomness to prevent synchronized retries (default: true) */
  jitter?: boolean;
  /** Custom check for whether an error is retriable */
  isRetriable?: (error: unknown) => boolean;
  /** Callback fired before each retry wait */
  onRetry?: (attempt: number, error: unknown, delayMs: number) => void;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

/**
 * Extracts Retry-After delay from error headers or messages if present.
 */
export function extractRetryAfterMs(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;

  // Check headers if present (e.g. from fetch response or Axios/Fastify)
  const headers = (
    error as { headers?: Record<string, string> | { get?: (name: string) => string | null } }
  ).headers;
  let retryAfterHeader: string | null | undefined;

  if (headers) {
    if (typeof (headers as { get?: unknown }).get === 'function') {
      retryAfterHeader = (headers as { get: (name: string) => string | null }).get('retry-after');
    } else {
      retryAfterHeader = (headers as Record<string, string>)['retry-after'];
    }
  }

  if (retryAfterHeader) {
    const parsedSec = Number.parseFloat(retryAfterHeader);
    if (!Number.isNaN(parsedSec) && parsedSec > 0) {
      return Math.round(parsedSec * 1000);
    }
    const parsedDate = Date.parse(retryAfterHeader);
    if (!Number.isNaN(parsedDate)) {
      return Math.max(0, parsedDate - Date.now());
    }
  }

  return null;
}

/**
 * Default heuristic to identify retriable errors for Gemini and network connections.
 */
export function isRetriableGeminiError(error: unknown): boolean {
  if (!error) return false;

  const msg = String((error as { message?: string }).message || error).toLowerCase();
  const status =
    (error as { status?: number; statusCode?: number }).status ??
    (error as { status?: number; statusCode?: number }).statusCode;

  // Rate limit / Quota (429)
  if (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota')
  ) {
    return true;
  }

  // Transient Google server errors (500, 502, 503, 504)
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  // Common network dropouts
  if (
    msg.includes('unavailable') ||
    msg.includes('deadline exceeded') ||
    msg.includes('etimedout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed') ||
    msg.includes('socket hang up')
  ) {
    return true;
  }

  return false;
}

/**
 * Executes an async operation with exponential backoff and jitter.
 */
export async function executeWithRetry<T>(
  action: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelayMs = 1000,
    maxDelayMs = 16000,
    factor = 2,
    jitter = true,
    isRetriable = isRetriableGeminiError,
    onRetry,
  } = options;

  let attempt = 0;

  while (true) {
    try {
      return await action(attempt);
    } catch (error) {
      if (attempt >= maxRetries || !isRetriable(error)) {
        throw error;
      }

      attempt += 1;

      // Calculate exponential backoff
      let delay = initialDelayMs * Math.pow(factor, attempt - 1);

      // Check if server specified a Retry-After header
      const retryAfter = extractRetryAfterMs(error);
      if (retryAfter !== null && retryAfter > 0) {
        delay = Math.max(delay, retryAfter);
      }

      // Add jitter between 0% and 30% of current delay
      if (jitter) {
        const jitterAmount = Math.random() * 0.3 * delay;
        delay = delay + jitterAmount;
      }

      delay = Math.min(delay, maxDelayMs);

      if (onRetry) {
        onRetry(attempt, error, delay);
      }

      await sleep(delay);
    }
  }
}
