import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  UpdateTenantChannelSettingsSchema,
  EvolutionWebhookPayloadSchema,
  TelegramWebhookPayloadSchema,
  SetHandoffStatusSchema,
  SendOperatorMessageSchema,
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
   * POST /api/v1/channels/whatsapp/connect
   * Inicia a conexão da instância WhatsApp e retorna o QR Code em base64.
   */
  async connectWhatsApp(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }
    const result = await channelsService.connectWhatsApp(tenantId);
    return reply.status(200).send(result);
  }

  /**
   * POST /api/v1/channels/whatsapp/disconnect
   * Desconecta o WhatsApp da pizzaria.
   */
  async disconnectWhatsApp(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }
    const result = await channelsService.disconnectWhatsApp(tenantId);
    return reply.status(200).send(result);
  }

  /**
   * GET /api/v1/channels/conversations
   * Lista as conversas da loja (WhatsApp, Telegram e Web) para o Live Chat.
   */
  async listConversations(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const { channel, isHumanHandoff, limit } = req.query as {
      channel?: string;
      isHumanHandoff?: string;
      limit?: string;
    };

    const conversations = await channelsService.listConversations(tenantId, {
      channel,
      isHumanHandoff: isHumanHandoff !== undefined ? isHumanHandoff === 'true' : undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
    });

    return reply.status(200).send(conversations);
  }

  /**
   * GET /api/v1/channels/conversations/:id/messages
   * Retorna as mensagens de uma conversa.
   */
  async getConversationMessages(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const { id } = req.params as { id: string };
    if (!id) {
      throw new BadRequestError('ID da conversa obrigatório.');
    }

    const messages = await channelsService.getConversationMessages(tenantId, id);
    return reply.status(200).send(messages);
  }

  /**
   * POST /api/v1/channels/conversations/:id/handoff
   * Assume atendimento ou devolve para o assistente virtual.
   */
  async setHandoffStatus(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const { id } = req.params as { id: string };
    if (!id) {
      throw new BadRequestError('ID da conversa obrigatório.');
    }

    const validated = SetHandoffStatusSchema.parse(req.body);
    const operatorId = req.user?.id;

    const conversation = await channelsService.setHandoffStatus(
      tenantId,
      id,
      validated.isHumanHandoff,
      operatorId,
    );

    return reply.status(200).send(conversation);
  }

  /**
   * POST /api/v1/channels/conversations/:id/messages
   * Envia uma mensagem escrita pelo operador humano para o cliente no canal original.
   */
  async sendOperatorMessage(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const { id } = req.params as { id: string };
    if (!id) {
      throw new BadRequestError('ID da conversa obrigatório.');
    }

    const validated = SendOperatorMessageSchema.parse(req.body);
    const operatorId = req.user?.id || 'human_operator';

    const message = await channelsService.sendOperatorMessage(
      tenantId,
      id,
      operatorId,
      validated.content,
    );

    return reply.status(201).send(message);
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

  /**
   * POST /api/v1/channels/abandoned-carts/trigger
   * Executa varredura de recuperação de carrinhos abandonados (Fase 7).
   */
  async triggerAbandonedCartsRecovery(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const result = await channelsService.processAbandonedCarts(tenantId);
    return reply.status(200).send(result);
  }
}

export const channelsController = new ChannelsController();
