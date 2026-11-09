import type {
  TenantPublicChannels,
  TenantChannelSettings,
  UpdateTenantChannelSettings,
  EvolutionWebhookPayload,
  TelegramWebhookPayload,
  ChannelConnectionStatus,
  AgentTone,
} from '@pizzaria/api-contracts';
import type { Database, Json } from '@pizzaria/database';
import { supabaseAdmin } from '../../../lib/supabase.js';
import { logger } from '../../../lib/logger.js';
import { NotFoundError, UnauthorizedError, BadRequestError } from '../../../lib/errors.js';
import { customerProvisioningService } from './customer-provisioning.service.js';
import { PizzariaOrderAgentEngine, getAiEngineClient } from '@pizzaria/ai-engine';
import { supabaseOrderAgentDataProvider } from './supabase-data-provider.js';

export interface IChannelsService {
  getPublicChannels(tenantSlugOrId: string): Promise<TenantPublicChannels>;
  getTenantSettings(tenantId: string): Promise<TenantChannelSettings>;
  updateTenantSettings(
    tenantId: string,
    payload: UpdateTenantChannelSettings,
  ): Promise<TenantChannelSettings>;
  handleEvolutionWebhook(
    payload: EvolutionWebhookPayload,
    secretToken?: string,
  ): Promise<{ status: string; processed: boolean; message?: string }>;
  handleTelegramWebhook(
    tenantId: string,
    payload: TelegramWebhookPayload,
    secretToken?: string,
  ): Promise<{ status: string; processed: boolean; message?: string }>;
}

export class ChannelsService implements IChannelsService {
  private agentEngine: PizzariaOrderAgentEngine | null = null;

  private getAgentEngine(): PizzariaOrderAgentEngine {
    if (!this.agentEngine) {
      this.agentEngine = new PizzariaOrderAgentEngine({
        aiClient: getAiEngineClient(),
        dataProvider: supabaseOrderAgentDataProvider,
      });
    }
    return this.agentEngine;
  }

  private get db() {
    return supabaseAdmin;
  }

  /**
   * Retorna os canais públicos de atendimento para renderização segura na vitrine (web-client e apps móveis).
   */
  async getPublicChannels(tenantSlugOrId: string): Promise<TenantPublicChannels> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      tenantSlugOrId,
    );

    let query = this.db.from('tenant_public_channels').select('*');

    if (isUuid) {
      query = query.eq('tenant_id', tenantSlugOrId);
    } else {
      query = query.eq('tenant_slug', tenantSlugOrId);
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
      logger.error(
        { err: error, tenantSlugOrId },
        '[ChannelsService] Erro ao buscar canais públicos',
      );
      throw new BadRequestError('Falha ao consultar canais da pizzaria');
    }

    if (!data) {
      throw new NotFoundError('Pizzaria ou canais de atendimento não encontrados');
    }

    return {
      tenantId: data.tenant_id,
      tenantSlug: data.tenant_slug,
      businessName: data.business_name,
      whatsappEnabled: Boolean(data.whatsapp_enabled),
      whatsappPhoneNumber: data.whatsapp_phone_number,
      whatsappPhoneNumberClean: data.whatsapp_phone_number_clean,
      telegramEnabled: Boolean(data.telegram_enabled),
      telegramBotUsername: data.telegram_bot_username,
      agentName: data.agent_name || 'Luigi',
      agentWelcomeMessage: data.agent_welcome_message,
      agentTone: data.agent_tone || 'cordial_e_agil',
      allowAiOrders: Boolean(data.allow_ai_orders),
    };
  }

  /**
   * Retorna as configurações completas de canais para o painel administrativo da pizzaria.
   */
  async getTenantSettings(tenantId: string): Promise<TenantChannelSettings> {
    const { data, error } = await this.db
      .from('tenant_channel_settings')
      .select('*')
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (error) {
      logger.error(
        { err: error, tenantId },
        '[ChannelsService] Erro ao carregar configurações de canais',
      );
      throw new BadRequestError('Falha ao buscar configurações de canais');
    }

    if (!data) {
      // Provisiona linha padrão se inexistente
      const { data: created, error: createErr } = await this.db
        .from('tenant_channel_settings')
        .insert({
          tenant_id: tenantId,
          whatsapp_instance_name: `tenant_${tenantId.replace(/-/g, '_')}`,
          agent_name: 'Luigi',
          agent_tone: 'cordial_e_agil',
        })
        .select('*')
        .single();

      if (createErr || !created) {
        logger.error(
          { err: createErr, tenantId },
          '[ChannelsService] Erro ao provisionar configurações',
        );
        throw new BadRequestError('Falha ao inicializar canais da pizzaria');
      }

      return this.mapToSettings(created);
    }

    return this.mapToSettings(data);
  }

  /**
   * Atualiza as configurações de canais da pizzaria parceira.
   */
  async updateTenantSettings(
    tenantId: string,
    payload: UpdateTenantChannelSettings,
  ): Promise<TenantChannelSettings> {
    const cleanPhone = payload.whatsappPhoneNumber
      ? payload.whatsappPhoneNumber.replace(/\D/g, '')
      : undefined;

    const updatePayload: Database['public']['Tables']['tenant_channel_settings']['Update'] = {};

    if (payload.whatsappEnabled !== undefined) {
      updatePayload.whatsapp_enabled = payload.whatsappEnabled;
    }
    if (payload.whatsappPhoneNumber !== undefined) {
      updatePayload.whatsapp_phone_number = payload.whatsappPhoneNumber;
      updatePayload.whatsapp_phone_number_clean = cleanPhone ?? null;
    }
    if (payload.telegramEnabled !== undefined) {
      updatePayload.telegram_enabled = payload.telegramEnabled;
    }
    if (payload.telegramBotToken !== undefined) {
      updatePayload.telegram_bot_token = payload.telegramBotToken;
    }
    if (payload.telegramBotUsername !== undefined) {
      updatePayload.telegram_bot_username = payload.telegramBotUsername;
    }
    if (payload.agentName !== undefined) {
      updatePayload.agent_name = payload.agentName;
    }
    if (payload.agentWelcomeMessage !== undefined) {
      updatePayload.agent_welcome_message = payload.agentWelcomeMessage;
    }
    if (payload.agentTone !== undefined) {
      updatePayload.agent_tone = payload.agentTone;
    }
    if (payload.agentAutoHandoffMinutes !== undefined) {
      updatePayload.agent_auto_handoff_minutes = payload.agentAutoHandoffMinutes;
    }
    if (payload.proactiveOrderUpdates !== undefined) {
      updatePayload.proactive_order_updates = payload.proactiveOrderUpdates;
    }
    if (payload.allowAiOrders !== undefined) {
      updatePayload.allow_ai_orders = payload.allowAiOrders;
    }

    const { data, error } = await this.db
      .from('tenant_channel_settings')
      .update(updatePayload)
      .eq('tenant_id', tenantId)
      .select('*')
      .single();

    if (error || !data) {
      logger.error(
        { err: error, tenantId, updatePayload },
        '[ChannelsService] Falha ao atualizar canais',
      );
      throw new BadRequestError('Não foi possível salvar as configurações de canais');
    }

    return this.mapToSettings(data);
  }

  /**
   * Webhook da Evolution API: processa eventos de mensagens recebidas no WhatsApp e status de conexão.
   */
  async handleEvolutionWebhook(
    payload: EvolutionWebhookPayload,
    secretToken?: string,
  ): Promise<{ status: string; processed: boolean; message?: string }> {
    const expectedKey = process.env.EVOLUTION_API_KEY || 'pizzaria_evolution_master_key_2026';
    if (secretToken && secretToken !== expectedKey) {
      throw new UnauthorizedError('Token de autenticação do webhook da Evolution API inválido');
    }

    logger.info(
      { event: payload.event, instance: payload.instance },
      '[ChannelsService] Webhook Evolution API recebido',
    );

    // 1. Localiza a pizzaria vinculada a esta instância
    const { data: channelSettings, error: findErr } = await this.db
      .from('tenant_channel_settings')
      .select(
        'tenant_id, whatsapp_enabled, allow_ai_orders, agent_name, agent_tone, whatsapp_instance_name',
      )
      .eq('whatsapp_instance_name', payload.instance)
      .maybeSingle();

    if (findErr || !channelSettings) {
      logger.warn(
        { instance: payload.instance },
        '[ChannelsService] Instância não associada a nenhum tenant',
      );
      return { status: 'ignored', processed: false, message: 'Instância desconhecida' };
    }

    // 2. Atualização de status da conexão da instância
    switch (payload.event) {
      case 'connection.update': {
        const state = (payload.data as Record<string, unknown> | undefined)?.state as
          string | undefined;
        let connectionStatus: 'disconnected' | 'connecting' | 'connected' = 'disconnected';
        if (state === 'open') connectionStatus = 'connected';
        if (state === 'connecting') connectionStatus = 'connecting';

        await this.db
          .from('tenant_channel_settings')
          .update({
            whatsapp_connection_status: connectionStatus,
            whatsapp_qrcode_base64: null,
          })
          .eq('tenant_id', channelSettings.tenant_id);

        return { status: 'connection_updated', processed: true };
      }
      case 'qrcode.updated': {
        const qrcode = (payload.data as Record<string, unknown> | undefined)?.qrcode as
          Record<string, unknown> | undefined;
        const base64 = (qrcode?.base64 as string) || (payload.data?.base64 as string);

        if (base64) {
          await this.db
            .from('tenant_channel_settings')
            .update({
              whatsapp_connection_status: 'qrcode',
              whatsapp_qrcode_base64: base64,
            })
            .eq('tenant_id', channelSettings.tenant_id);
        }
        return { status: 'qrcode_updated', processed: true };
      }
      case 'messages.upsert': {
        // Mensagem recebida no WhatsApp
        return this.processWhatsAppMessageUpsert(channelSettings, payload.data);
      }
      default:
        return { status: 'unhandled_event', processed: false };
    }
  }

  /**
   * Processa mensagem recebida de cliente no WhatsApp e garante deduplicação.
   */
  private async processWhatsAppMessageUpsert(
    channelSettings: {
      tenant_id: string;
      whatsapp_enabled: boolean;
      allow_ai_orders: boolean;
      agent_name: string;
      agent_tone?: string | null;
      whatsapp_instance_name?: string | null;
    },
    data?: Record<string, unknown>,
  ): Promise<{ status: string; processed: boolean; message?: string }> {
    const tenantId = channelSettings.tenant_id;
    if (!data) return { status: 'no_data', processed: false };

    const key = data.key as Record<string, unknown> | undefined;
    const message = data.message as Record<string, unknown> | undefined;

    const fromMe = Boolean(key?.fromMe);
    if (fromMe) {
      // Ignora mensagens enviadas pelo próprio bot/aparelho
      return { status: 'ignored_from_me', processed: false };
    }

    const remoteJid = (key?.remoteJid as string) || '';
    const messageId = (key?.id as string) || '';

    // Extrai número limpo (ex: 5511999998888@s.whatsapp.net -> 5511999998888)
    const phone = remoteJid.replace('@s.whatsapp.net', '').replace(/\D/g, '');
    if (!phone) {
      return { status: 'invalid_remote_jid', processed: false };
    }

    // Extrai texto da mensagem
    let text = '';
    if (typeof message?.conversation === 'string') {
      text = message.conversation;
    } else if (
      message?.extendedTextMessage &&
      typeof (message.extendedTextMessage as Record<string, unknown>).text === 'string'
    ) {
      text = (message.extendedTextMessage as Record<string, unknown>).text as string;
    }

    if (!text.trim()) {
      return { status: 'empty_text', processed: false };
    }

    const pushName = (data.pushName as string) || 'Cliente';

    // 1. Obtém ou cria a conversa do canal
    let { data: conversation } = await this.db
      .from('ai_agent_conversations')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('channel', 'whatsapp')
      .eq('external_contact_id', phone)
      .maybeSingle();

    if (!conversation) {
      // Provisiona o cliente automaticamente garantindo user_id NOT NULL gerado no Supabase Auth
      let customerId: string | null = null;
      let contactName = pushName;

      try {
        const provisioned = await customerProvisioningService.getOrCreateCustomer({
          tenantId,
          phone,
          fullName: pushName,
          channelOrigin: 'whatsapp',
        });
        customerId = provisioned.id;
        contactName = provisioned.full_name;
      } catch (err) {
        logger.warn(
          { err, phone, tenantId },
          '[ChannelsService] Falha não-bloqueante no provisionamento inicial do cliente',
        );
      }

      const { data: newConv, error: createConvErr } = await this.db
        .from('ai_agent_conversations')
        .insert({
          tenant_id: tenantId,
          channel: 'whatsapp',
          external_contact_id: phone,
          contact_name: contactName,
          customer_id: customerId,
          last_message_preview: text.slice(0, 100),
        })
        .select('*')
        .single();

      if (createConvErr || !newConv) {
        logger.error({ err: createConvErr }, '[ChannelsService] Falha ao criar thread de conversa');
        return { status: 'error_creating_conversation', processed: false };
      }
      conversation = newConv;
    }

    // 2. Tenta inserir na tabela de mensagens para deduplicação idempotente
    const { error: msgErr } = await this.db.from('ai_agent_messages').insert({
      conversation_id: conversation.id,
      tenant_id: tenantId,
      sender_type: 'customer',
      sender_id: phone,
      content: text,
      raw_payload: (data as unknown as Json) ?? {},
      message_id_external: messageId,
    });

    if (msgErr) {
      // Se já existe message_id_external (código de erro de chave única), mensagem duplicada
      if (msgErr.code === '23505') {
        logger.info({ messageId }, '[ChannelsService] Mensagem duplicada ignorada (idempotência)');
        return { status: 'duplicate_ignored', processed: false };
      }
      logger.error({ err: msgErr }, '[ChannelsService] Falha ao salvar mensagem');
    }

    // Atualiza preview da conversa
    await this.db
      .from('ai_agent_conversations')
      .update({
        last_message_preview: text.slice(0, 100),
        last_message_at: new Date().toISOString(),
      })
      .eq('id', conversation.id);

    // 3. Processa através do Agente de Pedidos LangGraph (se IA permitida e não estiver em transbordo)
    if (channelSettings.allow_ai_orders && !conversation.is_human_handoff) {
      try {
        const engine = this.getAgentEngine();
        const execution = await engine.processIncomingMessage({
          tenantId,
          channel: 'whatsapp',
          externalContactId: phone,
          incomingText: text,
          contactName: pushName,
          pizzeriaName: channelSettings.agent_name
            ? `${channelSettings.agent_name} Pizzaria`
            : 'Pizzaria',
          agentName: channelSettings.agent_name || 'Luigi',
          agentTone: (channelSettings.agent_tone as AgentTone) || 'cordial_e_agil',
        });

        // Grava mensagem gerada pela IA
        await this.db.from('ai_agent_messages').insert({
          conversation_id: conversation.id,
          tenant_id: tenantId,
          sender_type: 'ai_agent',
          sender_id: channelSettings.agent_name || 'Luigi',
          content: execution.replyText,
          raw_payload: {},
        });

        // Atualiza estágio e estado da conversa
        await this.db
          .from('ai_agent_conversations')
          .update({
            current_stage: execution.stage,
            cart_state: execution.cart as unknown as Json,
            active_order_id: execution.orderId || conversation.active_order_id,
            is_human_handoff: execution.isHumanHandoff,
            handoff_reason: execution.handoffReason || conversation.handoff_reason,
            last_message_preview: execution.replyText.slice(0, 100),
            last_message_at: new Date().toISOString(),
          })
          .eq('id', conversation.id);

        if (channelSettings.whatsapp_instance_name) {
          await this.sendWhatsAppMessage({
            instanceName: channelSettings.whatsapp_instance_name,
            number: phone,
            text: execution.replyText,
          });
        }

        return { status: 'processed_by_ai', processed: true, message: execution.replyText };
      } catch (agentErr) {
        logger.error(
          { err: agentErr, tenantId, phone },
          '[ChannelsService] Erro ao processar mensagem com agente IA no WhatsApp',
        );
      }
    }

    return { status: 'message_queued', processed: true };
  }

  /**
   * Webhook do Telegram Bot API: processa mensagens recebidas pelo bot exclusivo da pizzaria.
   */
  async handleTelegramWebhook(
    tenantId: string,
    payload: TelegramWebhookPayload,
    secretToken?: string,
  ): Promise<{ status: string; processed: boolean; message?: string }> {
    const { data: settings } = await this.db
      .from('tenant_channel_settings')
      .select(
        'tenant_id, telegram_enabled, telegram_webhook_secret, telegram_bot_token, agent_name, agent_tone, allow_ai_orders',
      )
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!settings || !settings.telegram_enabled) {
      return { status: 'telegram_disabled', processed: false };
    }

    if (settings.telegram_webhook_secret && secretToken !== settings.telegram_webhook_secret) {
      throw new UnauthorizedError('Header de autenticação do Telegram inválido');
    }

    if (!payload.message || !payload.message.text) {
      return { status: 'no_text_message', processed: false };
    }

    const chatId = String(payload.message.chat.id);
    const messageId = String(payload.message.message_id);
    const text = payload.message.text;
    const senderName =
      payload.message.from?.first_name ||
      payload.message.chat.first_name ||
      payload.message.from?.username ||
      'Cliente Telegram';

    // 1. Obtém ou cria a conversa
    let { data: conversation } = await this.db
      .from('ai_agent_conversations')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('channel', 'telegram')
      .eq('external_contact_id', chatId)
      .maybeSingle();

    if (!conversation) {
      const { data: newConv, error: createConvErr } = await this.db
        .from('ai_agent_conversations')
        .insert({
          tenant_id: tenantId,
          channel: 'telegram',
          external_contact_id: chatId,
          contact_name: senderName,
          last_message_preview: text.slice(0, 100),
        })
        .select('*')
        .single();

      if (createConvErr || !newConv) {
        logger.error({ err: createConvErr }, '[ChannelsService] Falha ao criar conversa Telegram');
        return { status: 'error_creating_conversation', processed: false };
      }
      conversation = newConv;
    }

    // 2. Deduplicação e registro de mensagem
    const { error: msgErr } = await this.db.from('ai_agent_messages').insert({
      conversation_id: conversation.id,
      tenant_id: tenantId,
      sender_type: 'customer',
      sender_id: chatId,
      content: text,
      raw_payload: (payload as unknown as Json) ?? {},
      message_id_external: `tg_${messageId}`,
    });

    if (msgErr) {
      if (msgErr.code === '23505') {
        return { status: 'duplicate_ignored', processed: false };
      }
      logger.error({ err: msgErr }, '[ChannelsService] Erro ao salvar mensagem do Telegram');
    }

    await this.db
      .from('ai_agent_conversations')
      .update({
        last_message_preview: text.slice(0, 100),
        last_message_at: new Date().toISOString(),
      })
      .eq('id', conversation.id);

    // 3. Processa através do Agente de Pedidos LangGraph (se IA permitida e não estiver em transbordo)
    if (settings.allow_ai_orders && !conversation.is_human_handoff) {
      try {
        const engine = this.getAgentEngine();
        const execution = await engine.processIncomingMessage({
          tenantId,
          channel: 'telegram',
          externalContactId: chatId,
          incomingText: text,
          contactName: senderName,
          pizzeriaName: settings.agent_name ? `${settings.agent_name} Pizzaria` : 'Pizzaria',
          agentName: settings.agent_name || 'Luigi',
          agentTone: (settings.agent_tone as AgentTone) || 'cordial_e_agil',
        });

        await this.db.from('ai_agent_messages').insert({
          conversation_id: conversation.id,
          tenant_id: tenantId,
          sender_type: 'ai_agent',
          sender_id: settings.agent_name || 'Luigi',
          content: execution.replyText,
          raw_payload: {},
        });

        await this.db
          .from('ai_agent_conversations')
          .update({
            current_stage: execution.stage,
            cart_state: execution.cart as unknown as Json,
            active_order_id: execution.orderId || conversation.active_order_id,
            is_human_handoff: execution.isHumanHandoff,
            handoff_reason: execution.handoffReason || conversation.handoff_reason,
            last_message_preview: execution.replyText.slice(0, 100),
            last_message_at: new Date().toISOString(),
          })
          .eq('id', conversation.id);

        if (settings.telegram_bot_token) {
          await this.sendTelegramMessage({
            botToken: settings.telegram_bot_token,
            chatId,
            text: execution.replyText,
          });
        }

        return { status: 'processed_by_ai', processed: true, message: execution.replyText };
      } catch (agentErr) {
        logger.error(
          { err: agentErr, tenantId, chatId },
          '[ChannelsService] Erro ao processar mensagem com agente IA no Telegram',
        );
      }
    }

    return { status: 'message_queued', processed: true };
  }

  /**
   * Despacha mensagem de texto via Evolution API para o WhatsApp do cliente.
   */
  async sendWhatsAppMessage(params: {
    instanceName: string;
    number: string;
    text: string;
  }): Promise<void> {
    const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
    const apiKey = process.env.EVOLUTION_API_KEY || 'pizzaria_evolution_master_key_2026';

    try {
      await fetch(`${evolutionUrl}/message/sendText/${params.instanceName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: apiKey,
        },
        body: JSON.stringify({
          number: params.number,
          text: params.text,
        }),
      });
    } catch (err) {
      logger.warn(
        { err, params },
        '[ChannelsService] Não foi possível despachar mensagem WhatsApp (Evolution API offline)',
      );
    }
  }

  /**
   * Despacha mensagem de texto para o chat do Telegram do cliente via Telegram Bot API.
   */
  async sendTelegramMessage(params: {
    botToken: string;
    chatId: string;
    text: string;
  }): Promise<void> {
    try {
      await fetch(`https://api.telegram.org/bot${params.botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: params.chatId,
          text: params.text,
        }),
      });
    } catch (err) {
      logger.warn(
        { err, params },
        '[ChannelsService] Não foi possível despachar mensagem Telegram',
      );
    }
  }

  private mapToSettings(row: Record<string, unknown>): TenantChannelSettings {
    return {
      id: row.id as string,
      tenantId: row.tenant_id as string,
      whatsappEnabled: Boolean(row.whatsapp_enabled),
      whatsappPhoneNumber: (row.whatsapp_phone_number as string) || null,
      whatsappPhoneNumberClean: (row.whatsapp_phone_number_clean as string) || null,
      whatsappInstanceName: (row.whatsapp_instance_name as string) || null,
      whatsappConnectionStatus:
        (row.whatsapp_connection_status as ChannelConnectionStatus) || 'disconnected',
      whatsappQrcodeBase64: (row.whatsapp_qrcode_base64 as string) || null,
      telegramEnabled: Boolean(row.telegram_enabled),
      telegramBotToken: (row.telegram_bot_token as string) || null,
      telegramBotUsername: (row.telegram_bot_username as string) || null,
      telegramConnectionStatus:
        (row.telegram_connection_status as ChannelConnectionStatus) || 'disconnected',
      agentName: (row.agent_name as string) || 'Luigi',
      agentWelcomeMessage: (row.agent_welcome_message as string) || null,
      agentTone: (row.agent_tone as AgentTone) || 'cordial_e_agil',
      agentAutoHandoffMinutes: Number(row.agent_auto_handoff_minutes || 3),
      proactiveOrderUpdates: Boolean(row.proactive_order_updates),
      allowAiOrders: Boolean(row.allow_ai_orders),
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    };
  }
}

export const channelsService = new ChannelsService();
