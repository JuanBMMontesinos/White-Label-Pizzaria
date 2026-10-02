import type { FastifyPluginAsync } from 'fastify';
import { paymentController } from '../controllers/payment.controller.js';
import { requireTenant } from '../../../middlewares/tenant-resolver.js';
import { authGuard, roleGuard } from '../../../middlewares/auth-guard.js';

export const paymentRoutes: FastifyPluginAsync = async (app) => {
  // Hook to ensure rawBody string is available for webhook HMAC signature checks
  app.addHook('preValidation', async (request) => {
    if (request.url.includes('/webhook/')) {
      const customReq = request as unknown as { rawBody?: string; body?: unknown };
      if (!customReq.rawBody && customReq.body !== undefined) {
        customReq.rawBody =
          typeof customReq.body === 'string' ? customReq.body : JSON.stringify(customReq.body);
      }
    }
  });

  /**
   * POST /api/v1/payments/charge
   * Creates payment charge with automatic split deduction (Pix, Card, Offline)
   */
  app.post(
    '/charge',
    {
      preHandler: [requireTenant],
    },
    paymentController.createCharge,
  );

  /**
   * POST /api/v1/payments/webhook/:gateway
   * Public webhook endpoint called by payment gateways (Mercado Pago / Stripe).
   * Does NOT require tenant header because gateway servers don't send tenant headers.
   */
  app.post('/webhook/:gateway', paymentController.handleWebhook);

  /**
   * GET /api/v1/payments/order/:orderId
   * Retrieves payment transaction details for a specific order
   */
  app.get(
    '/order/:orderId',
    {
      preHandler: [requireTenant],
    },
    paymentController.getPaymentByOrderId,
  );

  /**
   * POST /api/v1/payments/simulate-fee
   * Public or authenticated preview of split deduction calculations
   */
  app.post(
    '/simulate-fee',
    {
      preHandler: [requireTenant],
    },
    paymentController.simulateFee,
  );

  /**
   * GET /api/v1/payments/settings
   * Tenant Admin query for gateway credentials & fee configuration
   */
  app.get(
    '/settings',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['tenant_admin', 'superadmin'])],
    },
    paymentController.getTenantSettings,
  );

  /**
   * PATCH /api/v1/payments/settings
   * Tenant Admin update for gateway credentials & fee configuration
   */
  app.patch(
    '/settings',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['tenant_admin', 'superadmin'])],
    },
    paymentController.updateTenantSettings,
  );
};
