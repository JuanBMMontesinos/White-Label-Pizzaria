import { NextResponse, type NextRequest } from 'next/server';
import { handleSecurityMiddleware } from '@pizzaria/security/middleware';
import { RATE_LIMIT_RULES } from '@pizzaria/security/rate-limit';
import { createMiddlewareClient } from './lib/supabase/middleware';

/**
 * Enterprise DevSecOps & Superadmin-Only RBAC Middleware.
 * Strictly blocks any user who does not hold the global 'superadmin' role.
 */
export async function middleware(request: NextRequest) {
  // 1. DevSecOps Security Checks & Rate Limiting
  const { responseHeaders, requestHeaders, blockedResponse } = await handleSecurityMiddleware(
    request,
    {
      securityHeadersConfig: {
        allowInlineScripts: true,
      },
      rateLimitRules: [
        {
          pattern: /(\/api\/auth|\/login)/i,
          methods: ['POST'],
          rule: RATE_LIMIT_RULES.AUTH,
        },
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
  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/auth');

  // Dev mode mock superadmin support for local preview and testing
  const isDev = process.env.NODE_ENV === 'development';
  const hasDevCookie = request.cookies.get('superadmin_dev_mode')?.value === 'true';

  if (isAuthRoute) {
    // If authenticated user with superadmin role visits login, redirect to dashboard
    if (user || (isDev && hasDevCookie)) {
      const userRole =
        (user?.app_metadata?.['role'] as string | undefined) ||
        (user?.user_metadata?.['role'] as string | undefined) ||
        (isDev && hasDevCookie ? 'superadmin' : undefined);
      if (userRole === 'superadmin') {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
    }
    return response;
  }

  // In development mode, allow superadmin bypass if dev cookie is active
  if (!user && isDev && hasDevCookie) {
    forwardHeaders.set('x-user-id', '00000000-0000-0000-0000-000000000001');
    forwardHeaders.set('x-user-role', 'superadmin');
    return response;
  }

  // All other routes require strictly 'superadmin' role
  if (!user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(loginUrl);
  }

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

  if (userRole !== 'superadmin') {
    const unauthorizedUrl = new URL('/login', request.url);
    unauthorizedUrl.searchParams.set('error', 'unauthorized_superadmin');
    return NextResponse.redirect(unauthorizedUrl);
  }

  forwardHeaders.set('x-user-id', user.id);
  forwardHeaders.set('x-user-role', 'superadmin');

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)',
  ],
};
