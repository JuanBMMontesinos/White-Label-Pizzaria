import type { FastifyRequest, FastifyReply } from 'fastify';
import type { UserRole } from '@pizzaria/api-contracts';
import { authService } from '../services/auth.service.js';
import { createAuthenticatedClient } from '../lib/supabase.js';
import { UnauthorizedError, ForbiddenError } from '../lib/errors.js';

/**
 * Extracts Bearer token from the Authorization header
 */
export function extractBearerToken(req: FastifyRequest): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }

  const [scheme, token] = authHeader.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return null;
  }

  return token.trim();
}

/**
 * Authentication and Multi-Tenant Isolation Guard
 * 1. Validates JWT against Supabase Auth
 * 2. Extracts userId and role from profiles table
 * 3. Enforces that req.user.tenantId === req.tenant.id OR user is superadmin
 * 4. Injects req.user and RLS-scoped req.supabase client
 */
export async function authGuard(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const token = extractBearerToken(req);

  if (!token) {
    throw new UnauthorizedError(
      'Token de autenticação JWT não fornecido no cabeçalho Authorization: Bearer <token>.',
      'MISSING_BEARER_TOKEN',
    );
  }

  // Pass expected tenant ID from resolved tenant (if route is tenant-scoped)
  const expectedTenantId = req.tenant?.id;
  const user = await authService.authenticateAndAuthorize(token, expectedTenantId);

  req.user = user;
  // Instantiate RLS-scoped Supabase client for this request
  req.supabase = createAuthenticatedClient(token);
}

/**
 * Role-Based Access Control (RBAC) Guard
 * Ensures req.user has one of the allowed roles. Superadmin is always permitted.
 */
export function roleGuard(allowedRoles: UserRole[]) {
  return async (req: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError(
        'Usuário não autenticado para verificar permissões de papel.',
        'UNAUTHENTICATED',
      );
    }

    if (req.user.role === 'superadmin') {
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new ForbiddenError(
        `Acesso restrito. Papel necessário: [${allowedRoles.join(', ')}]. Seu papel atual: '${req.user.role}'.`,
        'INSUFFICIENT_ROLE_PERMISSIONS',
      );
    }
  };
}
