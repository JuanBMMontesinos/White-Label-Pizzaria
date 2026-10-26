import {
  generateNonce,
  getSecurityHeaders,
  buildStrictCsp,
  type SecurityHeadersConfig,
} from './headers.js';
import {
  checkRateLimit,
  extractClientIp,
  RATE_LIMIT_RULES,
  type RateLimitRule,
  type RateLimitResult,
} from './rate-limit.js';

export interface RouteRateLimitRule {
  pattern: RegExp | string;
  rule: RateLimitRule;
  /**
   * Optional HTTP method(s) to match (e.g. ['POST'], 'POST', ['POST', 'PUT']).
   * If omitted, matches all HTTP methods.
   */
  methods?: string[] | string;
}

export interface SecurityMiddlewareOptions {
  /**
   * Header and CSP configuration overrides.
   */
  securityHeadersConfig?: SecurityHeadersConfig;
  /**
   * Rate limiting policies to enforce by route pattern.
   */
  rateLimitRules?: RouteRateLimitRule[];
  /**
   * Optional custom handler when rate limit is exceeded.
   */
  onRateLimitExceeded?: (result: RateLimitResult, req: Request) => Response | Promise<Response>;
  /**
   * Tenant ID resolver from request (e.g. from header 'x-tenant-id' or subdomain).
   */
  resolveTenantId?: (req: Request) => string | undefined;
}

/**
 * Standard default rate limit rules for Next.js web applications.
 */
export const DEFAULT_MIDDLEWARE_RATE_LIMIT_RULES: RouteRateLimitRule[] = [
  {
    // Checkout submission & Order creation: Max 10 req/min per IP (mutations only to prevent spam and card testing)
    pattern: /(\/api\/orders|\/checkout)/i,
    methods: ['POST', 'PUT', 'PATCH', 'DELETE'],
    rule: RATE_LIMIT_RULES.CHECKOUT!,
  },
  {
    // Order tracking & status lookup: Max 120 req/min per IP (smooth client-side polling)
    pattern: /^\/api\/orders/i,
    methods: ['GET'],
    rule: RATE_LIMIT_RULES.ORDER_STATUS ?? RATE_LIMIT_RULES.PUBLIC_CATALOG!,
  },
  {
    // Authentication & Password reset: Max 5 req/min per IP (POST actions only)
    pattern: /(\/api\/auth|\/login|\/auth)/i,
    methods: ['POST'],
    rule: RATE_LIMIT_RULES.AUTH!,
  },
  {
    // General API routes: Max 60 req/min per IP
    pattern: /^\/api\//i,
    rule: RATE_LIMIT_RULES.API!,
  },
];

/**
 * Extracts tenant identifier from standard headers or hostname.
 */
export function defaultResolveTenantId(req: Request): string | undefined {
  const headerTenant = req.headers.get('x-tenant-id');
  if (headerTenant) return headerTenant;

  const url = new URL(req.url);
  const host = req.headers.get('host') ?? url.host;

  // Check for subdomain e.g. "bellanapoli.pizzaria.com.br"
  const parts = host.split('.');
  if (parts.length > 2 && parts[0] && parts[0] !== 'www' && parts[0] !== 'localhost') {
    return parts[0];
  }

  return undefined;
}

/**
 * Enterprise Next.js compatible security middleware handler.
 * Injects cryptographic nonce, enforces strict CSP, HSTS, anti-clickjacking headers,
 * and executes route-based rate limiting per IP and Tenant.
 */
export async function handleSecurityMiddleware(
  req: Request,
  options: SecurityMiddlewareOptions = {},
): Promise<{
  nonce: string;
  responseHeaders: Record<string, string>;
  requestHeaders: Record<string, string>;
  rateLimitResult?: RateLimitResult;
  blockedResponse?: Response;
}> {
  const {
    securityHeadersConfig = {},
    rateLimitRules = DEFAULT_MIDDLEWARE_RATE_LIMIT_RULES,
    resolveTenantId = defaultResolveTenantId,
    onRateLimitExceeded,
  } = options;

  // 1. Generate unique 128-bit cryptographic nonce for this request
  const nonce = generateNonce();

  // 2. Build Content-Security-Policy (custom override or strict policy with generated nonce)
  const csp =
    securityHeadersConfig.contentSecurityPolicy ??
    buildStrictCsp({
      ...securityHeadersConfig,
      nonce,
    });

  const secHeaders = getSecurityHeaders({
    ...securityHeadersConfig,
    contentSecurityPolicy: csp,
    nonce,
  });

  // 3. Prepare headers for downstream request (Server Components can read x-nonce)
  const requestHeaders: Record<string, string> = {
    'x-nonce': nonce,
    'content-security-policy': csp,
  };

  // 4. Rate Limiting Check
  const url = new URL(req.url);
  const pathname = url.pathname;
  const method = (req.method ?? 'GET').toUpperCase();
  const clientIp = extractClientIp(req.headers);
  const tenantId = resolveTenantId(req);

  let matchedRule: RateLimitRule | undefined;
  for (const item of rateLimitRules) {
    if (item.methods) {
      const allowedMethods = Array.isArray(item.methods)
        ? item.methods.map((m) => m.toUpperCase())
        : [item.methods.toUpperCase()];
      if (!allowedMethods.includes(method)) {
        continue;
      }
    }

    if (typeof item.pattern === 'string') {
      if (pathname.startsWith(item.pattern)) {
        matchedRule = item.rule;
        break;
      }
    } else if (item.pattern.test(pathname)) {
      matchedRule = item.rule;
      break;
    }
  }

  let rateLimitResult: RateLimitResult | undefined;
  let blockedResponse: Response | undefined;

  if (matchedRule) {
    rateLimitResult = await checkRateLimit({
      ip: clientIp,
      tenantId,
      rule: matchedRule,
    });

    if (!rateLimitResult.allowed) {
      if (onRateLimitExceeded) {
        blockedResponse = await onRateLimitExceeded(rateLimitResult, req);
      } else {
        const errorBody = {
          type: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429',
          title: 'Too Many Requests',
          status: 429,
          detail:
            rateLimitResult.blockedReason === 'TENANT_LIMIT_EXCEEDED'
              ? 'Limite de requisições excedido para esta pizzaria. Tente novamente mais tarde.'
              : 'Você excedeu o limite máximo de requisições por minuto. Por favor, aguarde alguns segundos.',
          code: rateLimitResult.blockedReason ?? 'RATE_LIMIT_EXCEEDED',
          retryAfter: rateLimitResult.retryAfterSeconds,
        };

        const mergedHeaders = new Headers();
        // Inject security headers
        for (const [k, v] of Object.entries(secHeaders)) {
          mergedHeaders.set(k, v);
        }
        // Inject rate limit headers
        for (const [k, v] of Object.entries(rateLimitResult.headers)) {
          mergedHeaders.set(k, v);
        }
        mergedHeaders.set('Content-Type', 'application/problem+json; charset=utf-8');

        blockedResponse = new Response(JSON.stringify(errorBody), {
          status: 429,
          headers: mergedHeaders,
        });
      }
    }
  }

  // Combine security headers and rate limit headers for the response
  const responseHeaders: Record<string, string> = {
    ...secHeaders,
    ...(rateLimitResult?.headers ?? {}),
  };

  return {
    nonce,
    requestHeaders,
    responseHeaders,
    rateLimitResult,
    blockedResponse,
  };
}
