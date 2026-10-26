import { NextResponse, type NextRequest } from 'next/server';
import { handleSecurityMiddleware } from '@pizzaria/security/middleware';
import { createMiddlewareClient } from './lib/supabase/middleware';
import { resolveTenant } from './lib/tenant';

/**
 * Enterprise DevSecOps & Multi-Tenant Middleware for Web-Client.
 * Enforces:
 * - Content-Security-Policy with cryptographic nonce
 * - Strict OWASP headers (X-Content-Type-Options, X-Frame-Options: DENY, HSTS)
 * - Rate limiting per IP and Tenant
 * - Multi-tenant resolution via subdomain or header
 * - Supabase SSR session synchronization with HttpOnly, SameSite=Lax cookies
 */
export async function middleware(request: NextRequest) {
  // 1. Run security middleware (rate limiting, CSP nonce, base headers)
  const { responseHeaders, requestHeaders, blockedResponse } = await handleSecurityMiddleware(
    request,
    {
      securityHeadersConfig: {
        allowInlineScripts: true,
        extraConnectSources: ['https://viacep.com.br'],
      },
    },
  );

  if (blockedResponse) {
    return blockedResponse;
  }

  // 2. Resolve Multi-Tenant context
  const tenant = resolveTenant(request);

  // 3. Prepare forward headers
  const forwardHeaders = new Headers(request.headers);
  for (const [key, value] of Object.entries(requestHeaders)) {
    forwardHeaders.set(key, value);
  }

  forwardHeaders.set('x-tenant-slug', tenant.slug);
  if (tenant.id) {
    forwardHeaders.set('x-tenant-id', tenant.id);
  }
  forwardHeaders.set('x-tenant-source', tenant.source);

  // 4. Initialize Next.js response with forward headers
  const initialResponse = NextResponse.next({
    request: {
      headers: forwardHeaders,
    },
  });

  // Attach standard security & rate limiting response headers
  for (const [key, value] of Object.entries(responseHeaders)) {
    initialResponse.headers.set(key, value);
  }

  initialResponse.headers.set('x-tenant-slug', tenant.slug);

  // 5. Initialize Supabase SSR client to refresh session cookies
  const { supabase, response } = createMiddlewareClient(request, initialResponse);
  await supabase.auth.getUser();

  response.cookies.set('pizzaria_tenant_slug', tenant.slug, {
    path: '/',
    sameSite: 'lax',
  });

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)',
  ],
};
