import type { FastifyRequest, FastifyReply } from 'fastify';
import { tenantService } from '../services/tenant.service.js';
import { BadRequestError } from '../lib/errors.js';

const RESERVED_SUBDOMAINS = new Set([
  'api',
  'admin',
  'backoffice',
  'www',
  'mail',
  'app',
  'stage',
  'staging',
  'dev',
  'localhost',
]);

/**
 * Extracts the tenant slug from either:
 * 1. Explicit 'X-Tenant-Slug' HTTP header
 * 2. Hostname subdomain (e.g., 'bella-napoli.api.pizzaria.com' -> 'bella-napoli')
 */
export function extractTenantSlug(req: FastifyRequest): string | null {
  // 1. Check HTTP header first
  const headerSlug = req.headers['x-tenant-slug'];
  if (headerSlug && typeof headerSlug === 'string' && headerSlug.trim().length > 0) {
    return headerSlug.trim().toLowerCase();
  }

  // 2. Extract from Hostname/Subdomain
  const hostname = req.hostname.split(':')[0]?.toLowerCase() ?? '';
  const parts = hostname.split('.');

  // If hostname is e.g. "bella-napoli.localhost" or "bella-napoli.pizzaria.com.br"
  if (parts.length >= 2) {
    const candidateSubdomain = parts[0];
    if (candidateSubdomain && !RESERVED_SUBDOMAINS.has(candidateSubdomain)) {
      return candidateSubdomain;
    }
  }

  return null;
}

/**
 * Fastify preHandler hook:
 * Resolves tenant slug, verifies active status in Supabase, and injects `req.tenant`.
 * Does not fail if slug is absent, allowing public/global routes to proceed.
 */
export async function tenantResolver(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const slug = extractTenantSlug(req);

  if (!slug) {
    return;
  }

  const tenant = await tenantService.resolveTenant(slug);
  req.tenant = tenant;
}

/**
 * Guard that enforces `req.tenant` MUST be present on the route.
 * Rejects with 400 Bad Request if missing.
 */
export async function requireTenant(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!req.tenant) {
    const slug = extractTenantSlug(req);
    if (slug) {
      req.tenant = await tenantService.resolveTenant(slug);
    } else {
      throw new BadRequestError(
        'Contexto de estabelecimento obrigatório. Forneça o cabeçalho X-Tenant-Slug ou acesse via subdomínio válido.',
        'MISSING_TENANT_CONTEXT',
      );
    }
  }
}
