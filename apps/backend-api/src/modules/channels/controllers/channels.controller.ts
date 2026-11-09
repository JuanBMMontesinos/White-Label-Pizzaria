import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  UpdateTenantChannelSettingsSchema,
  EvolutionWebhookPayloadSchema,
  TelegramWebhookPayloadSchema,
} from '@pizzaria/api-contracts';
import { channelsService } from '../services/channels.service.js';
import { BadRequestError, ForbiddenError } from '../../../lib/errors.js';

export class ChannelsController {
  /**
   * GET /api/v1/channels/public/:slugOrId
   * Endpoint público para o storefront (web-client) e mobile consumirem
   * links e status do WhatsApp e Telegram do tenant sem expor credenciais secretas.
   */
  async getPublicChannels(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { slugOrId } = req.params as { slugOrId: string };
    if (!slugOrId) {
      throw new BadRequestError('Identificador da pizzaria (slug ou ID) obrigatório');
    }

    const channels = await channelsService.getPublicChannels(slugOrId);
    return reply.status(200).send(channels);
  }

  /**
   * GET /api/v1/channels/settings
   * Retorna as configurações de canais para o painel administrativo da loja (apps/web-pizzaria).
   */
  async getTenantSettings(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    if (
      req.user?.role !== 'tenant_admin' &&
      req.user?.role !== 'superadmin' &&
      req.user?.role !== 'attendant'
    ) {
      throw new ForbiddenError('Permissão insuficiente para visualizar configurações de canais.');
    }

    const settings = await channelsService.getTenantSettings(tenantId);
    return reply.status(200).send(settings);
  }

  /**
   * PATCH /api/v1/channels/settings
   * Atualiza as configurações de canais (ativação de WhatsApp, token Telegram, tom de voz, etc.).
   */
  async updateTenantSettings(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    if (req.user?.role !== 'tenant_admin' && req.user?.role !== 'superadmin') {
      throw new ForbiddenError('Apenas administradores podem alterar configurações de canais.');
    }

    const validated = UpdateTenantChannelSettingsSchema.parse(req.body);
    const updated = await channelsService.updateTenantSettings(tenantId, validated);
    return reply.status(200).send(updated);
  }

  /**
   * POST /api/v1/channels/whatsapp/webhook
   * Webhook global de instâncias da Evolution API (recebe mensagens e status de conexão).
   */
  async handleEvolutionWebhook(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const apiKey = (req.headers['apikey'] || req.headers['authorization']) as string | undefined;
    const cleanApiKey = apiKey?.replace('Bearer ', '');

    const validated = EvolutionWebhookPayloadSchema.parse(req.body);
    const result = await channelsService.handleEvolutionWebhook(validated, cleanApiKey);
    return reply.status(200).send(result);
  }

  /**
   * POST /api/v1/channels/telegram/webhook/:tenantId
   * Webhook exclusivo de Telegram Bot API por pizzaria parceira.
   */
  async handleTelegramWebhook(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { tenantId } = req.params as { tenantId: string };
    if (!tenantId) {
      throw new BadRequestError('Tenant ID obrigatório na rota do webhook Telegram.');
    }

    const secretHeader = req.headers['x-telegram-bot-api-secret-token'] as string | undefined;
    const validated = TelegramWebhookPayloadSchema.parse(req.body);

    const result = await channelsService.handleTelegramWebhook(tenantId, validated, secretHeader);
    return reply.status(200).send(result);
  }
}

export const channelsController = new ChannelsController();
