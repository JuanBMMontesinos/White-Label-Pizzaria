import type { RateLimitPluginOptions } from '@fastify/rate-limit';
import type { FastifyRequest } from 'fastify';
import { env } from '../config/env.js';

export const rateLimitOptions: RateLimitPluginOptions = {
  max: env.RATE_LIMIT_MAX,
  timeWindow: env.RATE_LIMIT_TIME_WINDOW_MS,
  // Isolate rate limits by both IP and Tenant context to protect noisy neighbors during peak hours
  keyGenerator: (req: FastifyRequest): string => {
    const tenantSlug = req.headers['x-tenant-slug'] || 'global';
    const clientIp = req.ip || '127.0.0.1';
    return `${tenantSlug}:${clientIp}`;
  },
  // Skip rate limiting on internal health checks
  allowList: (req: FastifyRequest) => {
    return req.url === '/health' || req.url === '/health/' || env.NODE_ENV === 'test';
  },
  enableDraftSpec: true, // draft-6 / draft-7 RateLimit-* headers
  addHeadersOnExceeding: {
    'x-ratelimit-limit': true,
    'x-ratelimit-remaining': true,
    'x-ratelimit-reset': true,
  },
  addHeaders: {
    'x-ratelimit-limit': true,
    'x-ratelimit-remaining': true,
    'x-ratelimit-reset': true,
    'retry-after': true,
  },
};
