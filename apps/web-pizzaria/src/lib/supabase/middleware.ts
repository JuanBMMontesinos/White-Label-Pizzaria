import { createServerClient as createSupabaseServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@pizzaria/database';

export interface MiddlewareClientResult {
  supabase: ReturnType<typeof createSupabaseServerClient<Database>>;
  response: NextResponse;
}

/**
 * Creates a middleware-safe Supabase client synchronizing request and response cookies.
 */
export function createMiddlewareClient(
  request: NextRequest,
  initialResponse?: NextResponse,
): MiddlewareClientResult {
  let response =
    initialResponse ||
    NextResponse.next({
      request: {
        headers: request.headers,
      },
    });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'dummy_anon_public_key_for_development';

  const supabase = createSupabaseServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookieOptions: {
      name: 'sb-pizzaria-auth-token',
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        const previousHeaders = new Headers(response.headers);
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        previousHeaders.forEach((val, key) => {
          response.headers.set(key, val);
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, {
            ...options,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            path: '/',
          }),
        );
      },
    },
  });

  return { supabase, response };
}
