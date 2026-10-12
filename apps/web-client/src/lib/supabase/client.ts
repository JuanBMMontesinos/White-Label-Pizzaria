import { createBrowserClient as createSupabaseBrowserClient } from '@supabase/ssr';
import type { Database } from '@pizzaria/database';

/**
 * Creates a browser-side Supabase client with isolated cookie storage for web-client customers.
 */
export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'dummy_anon_public_key_for_development';

  return createSupabaseBrowserClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookieOptions: {
      name: 'sb-customer-auth-token',
    },
  });
}
