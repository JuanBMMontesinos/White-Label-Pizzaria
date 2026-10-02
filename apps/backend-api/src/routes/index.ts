import type { FastifyPluginAsync } from 'fastify';
import { healthRoutes } from './health.routes.js';
import { tenantRoutes } from './tenant.routes.js';
import { authRoutes } from './auth.routes.js';

export const registerRoutes: FastifyPluginAsync = async (app) => {
  // Healthcheck & Metrics
  await app.register(healthRoutes);

  // API v1 Routes
  await app.register(
    async (v1) => {
      await v1.register(tenantRoutes, { prefix: '/tenants' });
      await v1.register(tenantRoutes, { prefix: '/tenant' });
      await v1.register(authRoutes, { prefix: '/auth' });
    },
    { prefix: '/api/v1' },
  );
};
