import type { FastifyPluginAsync } from 'fastify';
import { getCurrentTenant, getTenantBySlug } from '../controllers/tenant.controller.js';
import { requireTenant } from '../middlewares/tenant-resolver.js';

export const tenantRoutes: FastifyPluginAsync = async (fastify) => {
  // Returns information about the current request's tenant (X-Tenant-Slug header or subdomain)
  fastify.get('/me', { preHandler: [requireTenant] }, getCurrentTenant);

  // Returns public tenant branding & configuration by slug
  fastify.get('/:slug', getTenantBySlug);
};
