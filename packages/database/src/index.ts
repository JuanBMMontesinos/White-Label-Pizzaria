import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';

export * from './types';

export type TypedSupabaseClient = SupabaseClient<Database>;

/**
 * Creates a browser-safe Supabase client using anon key
 */
export function createBrowserClient(
  supabaseUrl: string,
  supabaseAnonKey: string,
): TypedSupabaseClient {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase URL and Anon Key are required to initialize browser client');
  }

  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

/**
 * Creates an elevated Server/Admin Supabase client using Service Role Key
 * NEVER expose this client to the browser/client-side bundles!
 */
export function createAdminClient(
  supabaseUrl: string,
  serviceRoleKey: string,
): TypedSupabaseClient {
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Supabase URL and Service Role Key are required for admin client');
  }

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
