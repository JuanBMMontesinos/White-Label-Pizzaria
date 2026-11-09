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
   * POST /api/v1/channels/whatsapp/connect
   * Inicia a conexão WhatsApp e gera o QR Code.
   */
  app.post(
    '/whatsapp/connect',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['tenant_admin', 'superadmin'])],
    },
    channelsController.connectWhatsApp,
  );

  /**
   * POST /api/v1/channels/whatsapp/disconnect
   * Desconecta o WhatsApp da pizzaria.
   */
  app.post(
    '/whatsapp/disconnect',
    {
      preHandler: [requireTenant, authGuard, roleGuard(['tenant_admin', 'superadmin'])],
    },
    channelsController.disconnectWhatsApp,
  );

  /**
   * GET /api/v1/channels/conversations
   * Lista as conversas ativas para o painel de atendimento ao vivo.
   */
  app.get(
    '/conversations',
    {
      preHandler: [
        requireTenant,
        authGuard,
        roleGuard(['tenant_admin', 'superadmin', 'attendant']),
      ],
    },
    channelsController.listConversations,
  );

  /**
   * GET /api/v1/channels/conversations/:id/messages
   * Lista as mensagens da conversa selecionada.
   */
  app.get(
    '/conversations/:id/messages',
    {
      preHandler: [
        requireTenant,
        authGuard,
        roleGuard(['tenant_admin', 'superadmin', 'attendant']),
      ],
    },
    channelsController.getConversationMessages,
  );

  /**
   * POST /api/v1/channels/conversations/:id/handoff
   * Assume o atendimento humano ou devolve para o robô.
   */
  app.post(
    '/conversations/:id/handoff',
    {
      preHandler: [
        requireTenant,
        authGuard,
        roleGuard(['tenant_admin', 'superadmin', 'attendant']),
      ],
    },
    channelsController.setHandoffStatus,
  );

  /**
   * POST /api/v1/channels/conversations/:id/messages
   * Envia mensagem escrita pelo atendente humano.
   */
  app.post(
    '/conversations/:id/messages',
    {
      preHandler: [
        requireTenant,
        authGuard,
        roleGuard(['tenant_admin', 'superadmin', 'attendant']),
      ],
    },
    channelsController.sendOperatorMessage,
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

  /**
   * POST /api/v1/channels/abandoned-carts/trigger
   * Executa varredura e disparo de lembretes para carrinhos abandonados (Fase 7).
   */
  app.post(
    '/abandoned-carts/trigger',
    {
      preHandler: [
        requireTenant,
        authGuard,
        roleGuard(['tenant_admin', 'superadmin', 'attendant']),
      ],
    },
    channelsController.triggerAbandonedCartsRecovery,
  );
};
