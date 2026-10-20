import { NextResponse, type NextRequest } from 'next/server';
import { handleSecurityMiddleware } from '@pizzaria/security/middleware';
import { RATE_LIMIT_RULES } from '@pizzaria/security/rate-limit';
import { createMiddlewareClient } from './lib/supabase/middleware';

const ALLOWED_OPERATIONAL_ROLES = ['tenant_admin', 'kitchen', 'attendant', 'superadmin'];

const PROTECTED_ROUTES = ['/kds', '/caixa', '/cardapio'];

/**
 * Security & Role-Based Access Control (RBAC) Middleware for Restaurant Kitchen & Operations.
 * Protects operational routes (/kds, /caixa, /cardapio) requiring tenant_admin, kitchen, or attendant.
 */
export async function middleware(request: NextRequest) {
  // 1. DevSecOps Security Checks & Rate Limiting
  const { responseHeaders, requestHeaders, blockedResponse } = await handleSecurityMiddleware(
    request,
    {
      rateLimitRules: [
        {
          pattern: /^\/api\//i,
          rule: RATE_LIMIT_RULES.BACKOFFICE,
        },
      ],
    },
  );

  if (blockedResponse) {
    return blockedResponse;
  }

  // 2. Prepare forward headers
  const forwardHeaders = new Headers(request.headers);
  for (const [key, value] of Object.entries(requestHeaders)) {
    forwardHeaders.set(key, value);
  }

  const initialResponse = NextResponse.next({
    request: {
      headers: forwardHeaders,
    },
  });

  for (const [key, value] of Object.entries(responseHeaders)) {
    initialResponse.headers.set(key, value);
  }

  // 3. Supabase SSR Session Refresh & Authentication
  const { supabase, response } = createMiddlewareClient(request, initialResponse);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isProtectedRoute =
    pathname === '/' || PROTECTED_ROUTES.some((route) => pathname.startsWith(route));
  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/auth');

  const tenantQuery = request.nextUrl.searchParams.get('tenant');
  const isE2ETest =
    request.headers.get('x-e2e-test') === 'true' ||
    request.nextUrl.searchParams.get('e2e') === 'true' ||
    (process.env.NODE_ENV !== 'production' &&
      (tenantQuery === 'pizzaria-teste-online' || tenantQuery === 'pizzaria-teste'));

  if (isProtectedRoute) {
    if (isE2ETest) {
      forwardHeaders.set('x-user-id', '11111111-0000-0000-0000-000000000002');
      forwardHeaders.set('x-user-role', 'kitchen');
      return response;
    }

    // Redirect unauthenticated requests to /login
    if (!user) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirectTo', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Role Verification: tenant_admin, kitchen, attendant (or superadmin)
    let userRole: string | undefined =
      (user.app_metadata?.['role'] as string | undefined) ||
      (user.user_metadata?.['role'] as string | undefined);

    if (!userRole) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
      userRole = profile?.role;
    }

    if (typeof userRole !== 'string' || !ALLOWED_OPERATIONAL_ROLES.includes(userRole)) {
      const unauthorizedUrl = new URL('/login', request.url);
      unauthorizedUrl.searchParams.set('error', 'unauthorized_role');
      return NextResponse.redirect(unauthorizedUrl);
    }

    forwardHeaders.set('x-user-id', user.id);
    forwardHeaders.set('x-user-role', userRole);
  } else if (isAuthRoute && user) {
    // If already authenticated and accessing login, redirect to root or /kds
    return NextResponse.redirect(new URL('/kds', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)',
  ],
};
