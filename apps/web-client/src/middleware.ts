import { NextResponse, type NextRequest } from 'next/server';
import { handleSecurityMiddleware } from '@pizzaria/security/middleware';

/**
 * Enterprise DevSecOps Next.js Middleware.
 * Enforces:
 * - Content-Security-Policy (Strict CSP with per-request cryptographic nonce)
 * - Strict-Transport-Security (HSTS max-age=63072000)
 * - X-Frame-Options: DENY (Clickjacking defense)
 * - X-Content-Type-Options: nosniff (MIME-sniffing defense)
 * - Referrer-Policy: strict-origin-when-cross-origin
 * - Rate Limiting per IP & Tenant (max 10 req/min on /checkout and /api/orders)
 */
export async function middleware(request: NextRequest) {
  const { responseHeaders, requestHeaders, blockedResponse } =
    await handleSecurityMiddleware(request);

  // If rate limit exceeded or request blocked by security policy, return HTTP 429 / 403
  if (blockedResponse) {
    return blockedResponse;
  }

  // Propagate cryptographic nonce and CSP to Server Components via request headers
  const forwardHeaders = new Headers(request.headers);
  for (const [key, value] of Object.entries(requestHeaders)) {
    forwardHeaders.set(key, value);
  }

  const response = NextResponse.next({
    request: {
      headers: forwardHeaders,
    },
  });

  // Attach standardized OWASP & rate limiting response headers
  for (const [key, value] of Object.entries(responseHeaders)) {
    response.headers.set(key, value);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)',
  ],
};
