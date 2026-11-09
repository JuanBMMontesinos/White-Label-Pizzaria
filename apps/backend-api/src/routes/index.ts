import type { FastifyPluginAsync } from 'fastify';
import { healthRoutes } from './health.routes.js';
import { tenantRoutes } from './tenant.routes.js';
import { authRoutes } from './auth.routes.js';
import { catalogRoutes } from '../modules/catalog/routes/catalog.routes.js';
import { orderRoutes } from '../modules/orders/routes/order.routes.js';
import { paymentRoutes } from '../modules/payments/routes/payment.routes.js';
import { deviceRoutes } from '../modules/notifications/routes/device.routes.js';
import { aiRoutes } from '../modules/ai/routes/ai.routes.js';
import { stockRoutes } from '../modules/stock/routes/stock.routes.js';
import { pricingRoutes } from '../modules/pricing/routes/pricing.routes.js';
import { systemRoutes } from '../modules/system/routes/system.routes.js';
import { channelsRoutes } from '../modules/channels/routes/channels.routes.js';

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
      await v1.register(deviceRoutes, { prefix: '/devices' });
      await v1.register(deviceRoutes, { prefix: '/notifications' });
      await v1.register(aiRoutes, { prefix: '/ai' });
      await v1.register(channelsRoutes, { prefix: '/channels' });
      await v1.register(stockRoutes, { prefix: '/stock' });
      await v1.register(pricingRoutes, { prefix: '/pricing' });
      await v1.register(systemRoutes, { prefix: '/system' });
    },
    { prefix: '/api/v1' },
  );
};
