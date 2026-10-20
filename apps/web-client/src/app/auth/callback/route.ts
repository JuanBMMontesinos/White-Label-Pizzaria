import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext) return '/';
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/';
  }
  return trimmed;
}

/**
 * OAuth 2.0 PKCE Callback Route Handler for Web-Client.
 * Exchanges the authorization code returned by Supabase/Google OAuth for a
 * persistent session cookie scoped to the current pizzeria domain.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const nextPath = sanitizeNextPath(searchParams.get('next'));
  const oauthError = searchParams.get('error_description') || searchParams.get('error');

  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
  const isLocalEnv = process.env.NODE_ENV === 'development';

  const baseOrigin = !isLocalEnv && forwardedHost ? `${forwardedProto}://${forwardedHost}` : origin;

  if (oauthError) {
    const redirectUrl = new URL(nextPath, baseOrigin);
    redirectUrl.searchParams.set('auth_error', oauthError);
    return NextResponse.redirect(redirectUrl.toString());
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      const redirectUrl = new URL(nextPath, baseOrigin);
      redirectUrl.searchParams.set('auth_error', error.message);
      return NextResponse.redirect(redirectUrl.toString());
    }
  }

  const successUrl = new URL(nextPath, baseOrigin);
  return NextResponse.redirect(successUrl.toString());
}
