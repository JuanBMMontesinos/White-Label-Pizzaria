import { NextResponse, type NextRequest } from 'next/server';
import { handleSecurityMiddleware } from '@pizzaria/security/middleware';
import { RATE_LIMIT_RULES } from '@pizzaria/security/rate-limit';

/**
 * Security Middleware for Superadmin & Franchise Backoffice.
 */
export async function middleware(request: NextRequest) {
  const { responseHeaders, requestHeaders, blockedResponse } = await handleSecurityMiddleware(
    request,
    {
      rateLimitRules: [
        {
          pattern: /(\/api\/auth|\/login)/i,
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

  const forwardHeaders = new Headers(request.headers);
  for (const [key, value] of Object.entries(requestHeaders)) {
    forwardHeaders.set(key, value);
  }

  const response = NextResponse.next({
    request: {
      headers: forwardHeaders,
    },
  });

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
