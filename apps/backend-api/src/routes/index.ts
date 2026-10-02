import type { FastifyPluginAsync } from 'fastify';
import { healthRoutes } from './health.routes.js';
import { tenantRoutes } from './tenant.routes.js';
import { authRoutes } from './auth.routes.js';
import { catalogRoutes } from '../modules/catalog/routes/catalog.routes.js';
import { orderRoutes } from '../modules/orders/routes/order.routes.js';
import { paymentRoutes } from '../modules/payments/routes/payment.routes.js';

export const registerRoutes: FastifyPluginAsync = async (app) => {
  // Healthcheck & Metrics
  await app.register(healthRoutes);

  // API v1 Routes
  await app.register(
    async (v1) => {
      await v1.register(tenantRoutes, { prefix: '/tenants' });
      await v1.register(tenantRoutes, { prefix: '/tenant' });
      await v1.register(authRoutes, { prefix: '/auth' });
      await v1.register(catalogRoutes, { prefix: '/catalog' });
      await v1.register(orderRoutes, { prefix: '/orders' });
      await v1.register(paymentRoutes, { prefix: '/payments' });
    },
    { prefix: '/api/v1' },
  );
};
