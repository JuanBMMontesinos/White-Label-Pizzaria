import type { FastifyPluginAsync } from 'fastify';
import { deviceController } from '../controllers/device.controller.js';
import { requireTenant } from '../../../middlewares/tenant-resolver.js';
import { authGuard } from '../../../middlewares/auth-guard.js';

export const deviceRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /api/v1/devices
   * Register or update mobile FCM / APNs device token.
   */
  app.post(
    '/',
    {
      preHandler: [requireTenant, authGuard],
    },
    deviceController.registerDevice,
  );

  /**
   * DELETE /api/v1/devices
   * Unregister / deactivate mobile device token.
   */
  app.delete(
    '/',
    {
      preHandler: [requireTenant],
    },
    deviceController.unregisterDevice,
  );

  /**
   * POST /api/v1/notifications/test
   * Send a test push notification to user devices.
   */
  app.post(
    '/test',
    {
      preHandler: [requireTenant, authGuard],
    },
    deviceController.sendTestNotification,
  );
};
