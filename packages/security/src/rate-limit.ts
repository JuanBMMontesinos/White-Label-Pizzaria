export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

export interface RateLimiter {
  check(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult>;
}

interface WindowData {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding window rate limiter (ideal for development, testing and edge compute).
 */
export class InMemoryRateLimiter implements RateLimiter {
  private cache = new Map<string, WindowData>();

  async check(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const now = Date.now();
    const existing = this.cache.get(key);

    if (!existing || now >= existing.resetAt) {
      const resetAt = now + windowSeconds * 1000;
      this.cache.set(key, { count: 1, resetAt });
      return {
        allowed: true,
        limit,
        remaining: limit - 1,
        resetAt,
      };
    }

    if (existing.count >= limit) {
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt: existing.resetAt,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      limit,
      remaining: limit - existing.count,
      resetAt: existing.resetAt,
    };
  }

  clear(): void {
    this.cache.clear();
  }
}
