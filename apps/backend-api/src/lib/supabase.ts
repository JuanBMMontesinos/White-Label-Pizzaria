import {
  createAdminClient,
  createAuthenticatedClient as createDbAuthClient,
  type TypedSupabaseClient,
} from '@pizzaria/database';
import { env } from '../config/env.js';
import { logger } from './logger.js';

/**
 * Elevated Admin Client (Bypasses RLS using Service Role Key).
 * RESTRICTED USE ONLY:
 * - Tenant onboarding and provisioning
 * - Tenant slug/status validation in tenantResolver middleware
 * - System maintenance and webhook reconciliation
 * DO NOT use this for normal user operations!
 */
export const supabaseAdmin: TypedSupabaseClient = createAdminClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
);

/**
 * Creates an RLS-compliant Supabase Client for the specific request.
 * If a JWT is provided, Postgres RLS policies will be evaluated in the context
 * of the authenticated user (auth.uid() and JWT claims).
 *
 * @param jwt Optional Bearer JWT token from Authorization header
 */
export function createAuthenticatedClient(jwt?: string): TypedSupabaseClient {
  return createDbAuthClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, jwt);
}

/**
 * Validates connection to Supabase during startup
 */
export async function testSupabaseConnection(): Promise<boolean> {
  try {
    const { error } = await supabaseAdmin.from('tenants').select('id').limit(1);
    if (error) {
      logger.warn({ error: error.message }, 'Aviso: Supabase ping retornou erro ou tabela vazia');
      return false;
    }
    logger.info('Conexão com Supabase estabelecida com sucesso');
    return true;
  } catch (err) {
    logger.error({ err }, 'Falha crítica ao conectar com Supabase');
    return false;
  }
}
