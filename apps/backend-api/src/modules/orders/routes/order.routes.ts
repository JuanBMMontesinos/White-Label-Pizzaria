import type { FastifyPluginAsync } from 'fastify';
import { orderController } from '../controllers/order.controller.js';
import { requireTenant } from '../../../middlewares/tenant-resolver.js';
import { authGuard, roleGuard } from '../../../middlewares/auth-guard.js';

export const orderRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /api/v1/orders
   * Customer order creation with X-Idempotency-Key.
   * Supports logged-in customers and verified guests.
   */
  app.post(
    '/',
    {
      preHandler: [requireTenant],
    },
    orderController.createOrder,
  );

  /**
   * GET /api/v1/orders/kitchen-queue
   * Active kitchen queue for KDS.
   * Restricted to: kitchen, attendant, tenant_admin.
   * NOTE: Registered before /:id so 'kitchen-queue' is not captured as an :id parameter!
   */
  app.get(
    '/kitchen-queue',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['kitchen', 'attendant', 'tenant_admin'])],
    },
    orderController.getKitchenQueue,
  );

  /**
   * POST /api/v1/orders/calculate-freight
   * Public delivery freight & radius verification.
   */
  app.post(
    '/calculate-freight',
    {
      preHandler: [requireTenant],
    },
    orderController.calculateFreight,
  );

  /**
   * POST /api/v1/orders/simulate
   * Cart preview and server recalculation.
   */
  app.post(
    '/simulate',
    {
      preHandler: [requireTenant],
    },
    orderController.simulateOrder,
  );

  /**
   * GET /api/v1/orders/:id
   * Fetch order details and status timeline.
   */
  app.get(
    '/:id',
    {
      preHandler: [requireTenant],
    },
    orderController.getOrderById,
  );

  /**
   * PATCH /api/v1/orders/:id/status
   * Restricted status advance endpoint for store roles (kitchen, attendant, tenant_admin).
   */
  app.patch(
    '/:id/status',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['kitchen', 'attendant', 'tenant_admin'])],
    },
    orderController.updateOrderStatus,
  );

  /**
   * PATCH /api/v1/orders/:id/priority
   * Marks or unmarks order priority for KDS (kitchen, attendant, tenant_admin).
   */
  app.patch(
    '/:id/priority',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['kitchen', 'attendant', 'tenant_admin'])],
    },
    orderController.updateOrderPriority,
  );

  /**
   * PATCH /api/v1/orders/:id/estimated-time
   * Updates estimated delivery time (kitchen, attendant, tenant_admin).
   */
  app.patch(
    '/:id/estimated-time',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['kitchen', 'attendant', 'tenant_admin'])],
    },
    orderController.updateEstimatedTime,
  );

  /**
   * PATCH /api/v1/orders/:id/courier
   * Assigns courier to delivery order (attendant, tenant_admin, courier).
   */
  app.patch(
    '/:id/courier',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['attendant', 'tenant_admin', 'courier'])],
    },
    orderController.assignCourier,
  );
};
