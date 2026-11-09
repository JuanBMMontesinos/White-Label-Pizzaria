import type { FastifyPluginAsync } from 'fastify';
import { channelsController } from '../controllers/channels.controller.js';
import { requireTenant } from '../../../middlewares/tenant-resolver.js';
import { authGuard, roleGuard } from '../../../middlewares/auth-guard.js';

export const channelsRoutes: FastifyPluginAsync = async (app) => {
  /**
   * GET /api/v1/channels/public/:slugOrId
   * Dados públicos dos canais de atendimento da pizzaria para a vitrine web e mobile.
   */
  app.get('/public/:slugOrId', channelsController.getPublicChannels);

  /**
   * GET /api/v1/channels/settings
   * Consulta administrativa das configurações de canais da pizzaria autenticada.
   */
  app.get(
    '/settings',
    {
      preHandler: [
        requireTenant,
        authGuard,
        roleGuard(['tenant_admin', 'superadmin', 'attendant']),
      ],
    },
    channelsController.getTenantSettings,
  );

  /**
   * PATCH /api/v1/channels/settings
   * Atualização administrativa dos canais e agente da pizzaria.
   */
  app.patch(
    '/settings',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['tenant_admin', 'superadmin'])],
    },
    channelsController.updateTenantSettings,
  );

  /**
   * POST /api/v1/channels/whatsapp/webhook
   * Webhook da Evolution API para receber mensagens e status de conexões.
   */
  app.post('/whatsapp/webhook', channelsController.handleEvolutionWebhook);

  /**
   * POST /api/v1/channels/telegram/webhook/:tenantId
   * Webhook do Telegram Bot API exclusivo para cada pizzaria parceira.
   */
  app.post('/telegram/webhook/:tenantId', channelsController.handleTelegramWebhook);
};
