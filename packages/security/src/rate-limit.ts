export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
  headers: Record<string, string>;
  blockedReason?: 'IP_LIMIT_EXCEEDED' | 'TENANT_LIMIT_EXCEEDED';
}

export interface RateLimitRule {
  /**
   * Logical identifier for the rule (e.g., 'checkout', 'login', 'api').
   */
  name: string;
  /**
   * Maximum allowed requests per IP within the time window.
   */
  limit: number;
  /**
   * Time window in seconds.
   */
  windowSeconds: number;
  /**
   * Optional maximum allowed requests per tenant within the time window.
   */
  tenantLimit?: number;
}

/**
 * Standard preset rules for core platform operations.
 */
export const RATE_LIMIT_RULES = {
  /**
   * Checkout & Order Placement: Max 10 requests per minute per IP to prevent spam and card testing.
   */
  CHECKOUT: {
    name: 'checkout',
    limit: 10,
    windowSeconds: 60,
    tenantLimit: 120,
  },
  /**
   * Authentication & Password reset: Max 5 requests per minute per IP to block brute-force.
   */
  AUTH: {
    name: 'auth',
    limit: 5,
    windowSeconds: 60,
    tenantLimit: 60,
  },
  /**
   * General API endpoints: Max 60 requests per minute per IP.
   */
  API: {
    name: 'api',
    limit: 60,
    windowSeconds: 60,
    tenantLimit: 300,
  },
  /**
   * Public Catalog & Menu browsing: Max 120 requests per minute per IP.
   */
  PUBLIC_CATALOG: {
    name: 'public_catalog',
    limit: 120,
    windowSeconds: 60,
  },
  /**
   * Order Status Polling & Tracking: Max 120 requests per minute per IP.
   */
  ORDER_STATUS: {
    name: 'order_status',
    limit: 120,
    windowSeconds: 60,
    tenantLimit: 600,
  },
  /**
   * Kitchen Display System (KDS) & Backoffice: Max 300 requests per minute.
   */
  BACKOFFICE: {
    name: 'backoffice',
    limit: 300,
    windowSeconds: 60,
  },
} as const satisfies Record<string, RateLimitRule>;

export interface RateLimiter {
  check(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<{
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAt: number;
    retryAfterSeconds: number;
  }>;
}

interface WindowData {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding window rate limiter with auto-eviction.
 */
export class InMemoryRateLimiter implements RateLimiter {
  private cache = new Map<string, WindowData>();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(cleanupIntervalMs = 60_000) {
    if (typeof setInterval !== 'undefined') {
      this.cleanupInterval = setInterval(() => {
        this.cleanupExpired();
      }, cleanupIntervalMs);

      if (this.cleanupInterval && typeof this.cleanupInterval.unref === 'function') {
        this.cleanupInterval.unref();
      }
    }
  }

  async check(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<{
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAt: number;
    retryAfterSeconds: number;
  }> {
    const now = Date.now();
    const existing = this.cache.get(key);

    if (!existing || now >= existing.resetAt) {
      const resetAt = now + windowSeconds * 1000;
      this.cache.set(key, { count: 1, resetAt });
      return {
        allowed: true,
        limit,
        remaining: Math.max(0, limit - 1),
        resetAt,
        retryAfterSeconds: 0,
      };
    }

    if (existing.count >= limit) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt: existing.resetAt,
        retryAfterSeconds,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - existing.count),
      resetAt: existing.resetAt,
      retryAfterSeconds: 0,
    };
  }

  cleanupExpired(): void {
    const now = Date.now();
    for (const [key, data] of this.cache.entries()) {
      if (now >= data.resetAt) {
        this.cache.delete(key);
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.cache.clear();
  }
}

/**
 * Extracts the real client IP safely, giving precedence to Cloudflare CF-Connecting-IP,
 * True-Client-IP, X-Real-IP, and X-Forwarded-For.
 */
export function extractClientIp(
  headers: Headers | Record<string, string | string[] | undefined> | undefined,
): string {
  if (!headers) return '127.0.0.1';

  const getHeader = (name: string): string | undefined => {
    if (typeof (headers as Headers).get === 'function') {
      return (headers as Headers).get(name) ?? undefined;
    }
    const val = (headers as Record<string, string | string[] | undefined>)[name.toLowerCase()];
    if (Array.isArray(val)) return val[0];
    return val;
  };

  // 1. Cloudflare Edge
  const cfIp = getHeader('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim();

  // 2. Akamai / Cloudflare Enterprise
  const trueClientIp = getHeader('true-client-ip');
  if (trueClientIp && trueClientIp.trim()) return trueClientIp.trim();

  // 3. Nginx / Caddy reverse proxy
  const realIp = getHeader('x-real-ip');
  if (realIp && realIp.trim()) return realIp.trim();

  // 4. Standard X-Forwarded-For (leftmost is original client)
  const forwarded = getHeader('x-forwarded-for');
  if (forwarded && forwarded.trim()) {
    const firstIp = forwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }

  return '127.0.0.1';
}

export interface CheckRateLimitOptions {
  ip: string;
  tenantId?: string;
  rule: RateLimitRule;
  limiter?: RateLimiter;
}

/**
 * Checks and enforces rate limiting policies by both IP and Tenant.
 * Produces standardized IETF RFC 6585 rate limiting headers.
 */
export async function checkRateLimit(options: CheckRateLimitOptions): Promise<RateLimitResult> {
  const { ip, tenantId, rule, limiter = defaultRateLimiter } = options;

  // 1. Check IP rate limit
  const ipKey = `ratelimit:rule:${rule.name}:ip:${ip}`;
  const ipCheck = await limiter.check(ipKey, rule.limit, rule.windowSeconds);

  if (!ipCheck.allowed) {
    const headers: Record<string, string> = {
      'RateLimit-Limit': String(rule.limit),
      'RateLimit-Remaining': '0',
      'RateLimit-Reset': String(Math.ceil(ipCheck.resetAt / 1000)),
      'Retry-After': String(ipCheck.retryAfterSeconds),
    };

    return {
      allowed: false,
      limit: rule.limit,
      remaining: 0,
      resetAt: ipCheck.resetAt,
      retryAfterSeconds: ipCheck.retryAfterSeconds,
      headers,
      blockedReason: 'IP_LIMIT_EXCEEDED',
    };
  }

  // 2. If tenantLimit is specified and tenantId is present, check tenant limit
  if (rule.tenantLimit && tenantId) {
    const tenantKey = `ratelimit:rule:${rule.name}:tenant:${tenantId}`;
    const tenantCheck = await limiter.check(tenantKey, rule.tenantLimit, rule.windowSeconds);

    if (!tenantCheck.allowed) {
      const headers: Record<string, string> = {
        'RateLimit-Limit': String(rule.tenantLimit),
        'RateLimit-Remaining': '0',
        'RateLimit-Reset': String(Math.ceil(tenantCheck.resetAt / 1000)),
        'Retry-After': String(tenantCheck.retryAfterSeconds),
      };

      return {
        allowed: false,
        limit: rule.tenantLimit,
        remaining: 0,
        resetAt: tenantCheck.resetAt,
        retryAfterSeconds: tenantCheck.retryAfterSeconds,
        headers,
        blockedReason: 'TENANT_LIMIT_EXCEEDED',
      };
    }
  }

  // Allowed: Return headers with IP limit info
  const headers: Record<string, string> = {
    'RateLimit-Limit': String(rule.limit),
    'RateLimit-Remaining': String(ipCheck.remaining),
    'RateLimit-Reset': String(Math.ceil(ipCheck.resetAt / 1000)),
  };

  return {
    allowed: true,
    limit: rule.limit,
    remaining: ipCheck.remaining,
    resetAt: ipCheck.resetAt,
    retryAfterSeconds: 0,
    headers,
  };
}

export const defaultRateLimiter = new InMemoryRateLimiter();
