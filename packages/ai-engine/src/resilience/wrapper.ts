import { CircuitBreaker, CircuitBreakerOptions } from './circuit-breaker.js';
import { KeyManager } from './key-manager.js';
import { executeWithRetry, RetryOptions } from './retry.js';

export interface ResiliencePipelineOptions {
  circuitBreaker?: CircuitBreakerOptions;
  retry?: RetryOptions;
  timeoutMs?: number;
}

export class ResiliencePipeline {
  public readonly circuitBreaker: CircuitBreaker;
  public readonly keyManager: KeyManager;
  private readonly defaultTimeoutMs: number;

  constructor(keyManager: KeyManager, options: ResiliencePipelineOptions = {}) {
    this.keyManager = keyManager;
    this.circuitBreaker = new CircuitBreaker(options.circuitBreaker);
    this.defaultTimeoutMs = options.timeoutMs ?? 30000;
  }

  /**
   * Executes an AI API call with multi-layered resilience:
   * 1. Circuit Breaker protection (fails fast if API is in outage/failing)
   * 2. Key Manager credential rotation (rotates on 429 or quota exhaustion)
   * 3. Exponential Backoff with jitter (recovers gracefully from transient spikes)
   * 4. Call timeout protection
   */
  public async execute<T>(
    operation: (apiKey: string, attempt: number) => Promise<T>,
    overrides?: { retry?: RetryOptions; timeoutMs?: number },
  ): Promise<T> {
    const timeoutMs = overrides?.timeoutMs ?? this.defaultTimeoutMs;

    return this.circuitBreaker.execute(async () => {
      return executeWithRetry(async (attempt) => {
        const { key } = this.keyManager.getActiveKey();

        let timer: NodeJS.Timeout | undefined;
        const timeoutPromise = new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject(
              new Error(
                `Gemini API operation timed out after ${timeoutMs}ms (attempt ${attempt + 1})`,
              ),
            );
          }, timeoutMs);
        });

        try {
          const result = await Promise.race([operation(key, attempt), timeoutPromise]);
          this.keyManager.reportSuccess(key);
          return result;
        } catch (error) {
          this.keyManager.reportFailure(key, error);
          throw error;
        } finally {
          if (timer) {
            clearTimeout(timer);
          }
        }
      }, overrides?.retry);
    });
  }

  public getStatus() {
    return {
      circuitBreaker: this.circuitBreaker.getStatus(),
      keyManager: this.keyManager.getStatus(),
    };
  }
}

/**
 * Functional wrapper for executing any arbitrary async task with circuit breaker and retry.
 */
export async function withResilience<T>(
  action: (attempt: number) => Promise<T>,
  options: {
    circuitBreaker?: CircuitBreaker;
    retry?: RetryOptions;
  } = {},
): Promise<T> {
  const cb = options.circuitBreaker ?? new CircuitBreaker();
  return cb.execute(() => executeWithRetry(action, options.retry));
}
