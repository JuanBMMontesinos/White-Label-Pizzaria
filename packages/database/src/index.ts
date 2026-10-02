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

export { createClient, SupabaseClient } from '@supabase/supabase-js';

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

/**
 * Creates an RLS-compliant Supabase Client for an authenticated request using JWT.
 * Ensures PostgreSQL RLS policies evaluate auth.uid() matching the user.
 */
export function createAuthenticatedClient(
  supabaseUrl: string,
  supabaseAnonKey: string,
  jwt?: string,
): TypedSupabaseClient {
  const headers: Record<string, string> = {};

  if (jwt) {
    const cleanToken = jwt.startsWith('Bearer ') ? jwt.slice(7).trim() : jwt.trim();
    headers['Authorization'] = `Bearer ${cleanToken}`;
  }

  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers,
    },
  });
}
