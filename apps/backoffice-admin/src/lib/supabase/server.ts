import { createServerClient as createSupabaseServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@pizzaria/database';

/**
 * Creates an asynchronous server-side Supabase client with HttpOnly, SameSite=Lax cookies for backoffice-admin.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'dummy_anon_public_key_for_development';

  return createSupabaseServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookieOptions: {
      name: 'sb-backoffice-auth-token',
    },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: 'lax',
              secure: process.env.NODE_ENV === 'production',
              path: '/',
            });
          });
        } catch {
          // Handled if invoked from a Server Component where setting cookies is restricted
        }
      },
    },
  });
}
