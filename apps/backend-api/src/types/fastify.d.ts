import type { TypedSupabaseClient } from '@pizzaria/database';
import type { TenantContext } from './tenant.js';
import type { AuthUserContext } from './auth.js';

declare module 'fastify' {
  interface FastifyRequest {
    tenant?: TenantContext;
    user?: AuthUserContext;
    supabase: TypedSupabaseClient;
    supabaseAdmin: TypedSupabaseClient;
    startTime?: number;
  }
}
