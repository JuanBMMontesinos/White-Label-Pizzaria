/**
 * Circuit Breaker pattern implementation to protect the application
 * when external Gemini AI API quotas or latency limits are breached.
 */

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  /** Maximum consecutive failures before opening the circuit (default: 5) */
  failureThreshold?: number;
  /** Cooldown time in ms before transitioning from OPEN to HALF_OPEN (default: 30000) */
  resetTimeoutMs?: number;
  /** Number of consecutive successful trial requests in HALF_OPEN to close the circuit (default: 2) */
  halfOpenSuccessThreshold?: number;
  /** Optional function to determine if an error should trip the circuit breaker */
  isFailure?: (error: unknown) => boolean;
}

export class CircuitBreakerOpenError extends Error {
  public readonly resetInMs: number;
  public readonly state: CircuitBreakerState;

  constructor(message: string, resetInMs: number, state: CircuitBreakerState = 'OPEN') {
    super(message);
    this.name = 'CircuitBreakerOpenError';
    this.resetInMs = resetInMs;
    this.state = state;
  }
}

export class CircuitBreaker {
  private state: CircuitBreakerState = 'CLOSED';
  private failureCount = 0;
  private consecutiveSuccesses = 0;
  private lastFailureTime: number | null = null;
  private stateChangedAt: number = Date.now();

  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly halfOpenSuccessThreshold: number;
  private readonly isFailureFn: (error: unknown) => boolean;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 30000;
    this.halfOpenSuccessThreshold = options.halfOpenSuccessThreshold ?? 2;
    this.isFailureFn = options.isFailure ?? this.defaultIsFailure;
  }

  private defaultIsFailure(err: unknown): boolean {
    if (!err) return false;
    const msg = String((err as { message?: string }).message || err).toLowerCase();
    const status =
      (err as { status?: number; statusCode?: number }).status ??
      (err as { status?: number; statusCode?: number }).statusCode;

    // Quotas, rate limits, internal server errors, service unavailable, deadlines
    if (status === 429 || status === 503 || status === 502 || status === 504 || status === 500) {
      return true;
    }

    if (
      msg.includes('429') ||
      msg.includes('resource_exhausted') ||
      msg.includes('quota') ||
      msg.includes('rate limit') ||
      msg.includes('unavailable') ||
      msg.includes('deadline exceeded')
    ) {
      return true;
    }

    return false;
  }

  public getState(): CircuitBreakerState {
    this.evaluateState();
    return this.state;
  }

  public getStatus() {
    this.evaluateState();
    return {
      state: this.state,
      failureCount: this.failureCount,
      consecutiveSuccesses: this.consecutiveSuccesses,
      lastFailureTime: this.lastFailureTime,
      stateChangedAt: this.stateChangedAt,
      timeUntilResetMs: this.getTimeUntilReset(),
    };
  }

  private evaluateState(): void {
    const now = Date.now();
    if (this.state === 'OPEN') {
      if (this.lastFailureTime && now - this.lastFailureTime >= this.resetTimeoutMs) {
        this.transitionTo('HALF_OPEN');
      }
    }
  }

  private transitionTo(newState: CircuitBreakerState): void {
    this.state = newState;
    this.stateChangedAt = Date.now();
    if (newState === 'HALF_OPEN') {
      this.consecutiveSuccesses = 0;
    } else if (newState === 'CLOSED') {
      this.failureCount = 0;
      this.consecutiveSuccesses = 0;
      this.lastFailureTime = null;
    }
  }

  private getTimeUntilReset(): number {
    if (this.state !== 'OPEN' || !this.lastFailureTime) return 0;
    const elapsed = Date.now() - this.lastFailureTime;
    return Math.max(0, this.resetTimeoutMs - elapsed);
  }

  public recordSuccess(): void {
    this.evaluateState();

    if (this.state === 'HALF_OPEN') {
      this.consecutiveSuccesses += 1;
      if (this.consecutiveSuccesses >= this.halfOpenSuccessThreshold) {
        this.transitionTo('CLOSED');
      }
    } else if (this.state === 'CLOSED') {
      this.failureCount = 0;
    }
  }

  public recordFailure(error: unknown): void {
    if (!this.isFailureFn(error)) {
      return;
    }

    this.lastFailureTime = Date.now();
    this.failureCount += 1;

    if (this.state === 'HALF_OPEN') {
      // Any failure during trial in HALF_OPEN immediately reopens circuit
      this.transitionTo('OPEN');
    } else if (this.state === 'CLOSED' && this.failureCount >= this.failureThreshold) {
      this.transitionTo('OPEN');
    }
  }

  public async execute<T>(action: () => Promise<T>): Promise<T> {
    this.evaluateState();

    if (this.state === 'OPEN') {
      const waitTime = this.getTimeUntilReset();
      throw new CircuitBreakerOpenError(
        `Gemini AI Engine Circuit Breaker is OPEN due to frequent API failures/quotas. Call blocked. Retry in ${waitTime}ms.`,
        waitTime,
        this.state,
      );
    }

    try {
      const result = await action();
      this.recordSuccess();
      return result;
    } catch (error) {
      this.recordFailure(error);
      throw error;
    }
  }

  public reset(): void {
    this.transitionTo('CLOSED');
  }

  public trip(): void {
    this.lastFailureTime = Date.now();
    this.transitionTo('OPEN');
  }
}
