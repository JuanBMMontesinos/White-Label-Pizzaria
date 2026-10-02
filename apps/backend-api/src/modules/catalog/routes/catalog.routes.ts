import type { FastifyPluginAsync } from 'fastify';
import { catalogController } from '../controllers/catalog.controller.js';
import { authGuard, roleGuard } from '../../../middlewares/auth-guard.js';
import { requireTenant } from '../../../middlewares/tenant-resolver.js';

export const catalogRoutes: FastifyPluginAsync = async (app) => {
  /**
   * GET /api/v1/catalog
   * Public route: consumed by web storefront and mobile app.
   */
  app.get(
    '/',
    {
      preHandler: [requireTenant],
    },
    catalogController.getCatalog,
  );

  /**
   * POST /api/v1/catalog/products
   * Administrative route: creates new products (pizzas or simple items).
   * Restricted to role 'tenant_admin' (or superadmin).
   */
  app.post(
    '/products',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['tenant_admin'])],
    },
    catalogController.createProduct,
  );

  /**
   * PATCH /api/v1/catalog/products/:id/toggle-stock
   * Kitchen/Attendant quick action: instantly pause out-of-stock flavor/item.
   * Allowed roles: 'tenant_admin', 'kitchen', 'attendant'.
   */
  app.patch(
    '/products/:id/toggle-stock',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['tenant_admin', 'kitchen', 'attendant'])],
    },
    catalogController.toggleStock,
  );

  /**
   * POST /api/v1/catalog/upload-image
   * Administrative & kitchen route: uploads image to Supabase Storage bucket 'catalog-images'.
   * Validates magic bytes (JPEG/PNG/WebP, max 2MB).
   */
  app.post(
    '/upload-image',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['tenant_admin', 'kitchen', 'attendant'])],
    },
    catalogController.uploadImage,
  );

  /**
   * POST /api/v1/catalog/calculate-pizza
   * Public calculation helper: validates fractional pizza assembly and returns price breakdown.
   */
  app.post(
    '/calculate-pizza',
    {
      preHandler: [requireTenant],
    },
    catalogController.calculatePizza,
  );
};
