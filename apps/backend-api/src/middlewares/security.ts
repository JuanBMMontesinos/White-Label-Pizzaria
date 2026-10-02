import type { FastifyCorsOptions } from '@fastify/cors';
import type { FastifyHelmetOptions } from '@fastify/helmet';
import { env } from '../config/env.js';

/**
 * Parses and returns the list of statically allowed CORS origins from env
 */
export function getStaticAllowedOrigins(): string[] {
  return env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Dynamic CORS validator allowing:
 * 1. Statically configured frontend origins (localhost:3000, 3001, 3002, etc.)
 * 2. Any subdomain of pizzaria.com.br (e.g., https://bella-napoli.pizzaria.com.br)
 * 3. Local development ports
 */
export const corsOptions: FastifyCorsOptions = {
  origin: (origin, callback) => {
    // Allow server-to-server or non-browser requests (origin undefined)
    if (!origin) {
      return callback(null, true);
    }

    const staticOrigins = getStaticAllowedOrigins();
    if (staticOrigins.includes(origin)) {
      return callback(null, true);
    }

    try {
      const parsedUrl = new URL(origin);

      // In development and test, allow localhost origins
      if (env.NODE_ENV !== 'production') {
        if (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1') {
          return callback(null, true);
        }
      }

      // Production tenant subdomains (e.g. https://bella-napoli.pizzaria.com.br)
      if (
        parsedUrl.protocol === 'https:' &&
        parsedUrl.hostname.endsWith('.pizzaria.com.br') &&
        parsedUrl.hostname.length > '.pizzaria.com.br'.length
      ) {
        return callback(null, true);
      }
    } catch {
      // Invalid URL format
    }

    // Origin not allowed
    return callback(new Error(`CORS policy does not allow access from origin: ${origin}`), false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Tenant-Slug',
    'Idempotency-Key',
    'Accept',
    'X-Requested-With',
  ],
  exposedHeaders: ['RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset', 'Retry-After'],
  maxAge: 86400, // 24 hours preflight cache
};

/**
 * Security headers via Helmet configured for high-security APIs
 */
export const helmetOptions: FastifyHelmetOptions = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      fontSrc: ["'self'", 'https:', 'data:'],
      frameAncestors: ["'none'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      objectSrc: ["'none'"],
      scriptSrc: ["'self'"],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", 'https:', "'unsafe-inline'"],
      upgradeInsecureRequests: env.NODE_ENV === 'production' ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  hsts:
    env.NODE_ENV === 'production'
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false,
  frameguard: { action: 'deny' },
  noSniff: true,
  xssFilter: true,
};
