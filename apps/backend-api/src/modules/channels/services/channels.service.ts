import type {
  TenantPublicChannels,
  TenantChannelSettings,
  UpdateTenantChannelSettings,
  EvolutionWebhookPayload,
  TelegramWebhookPayload,
  ChannelConnectionStatus,
  AgentTone,
  ConnectWhatsAppResponse,
  AiAgentConversation,
  AiAgentMessage,
} from '@pizzaria/api-contracts';
import type { Database, Json } from '@pizzaria/database';
import QRCode from 'qrcode';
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
  connectWhatsApp(tenantId: string): Promise<ConnectWhatsAppResponse>;
  disconnectWhatsApp(tenantId: string): Promise<TenantChannelSettings>;
  listConversations(
    tenantId: string,
    options?: { channel?: string; isHumanHandoff?: boolean; limit?: number },
  ): Promise<AiAgentConversation[]>;
  getConversationMessages(tenantId: string, conversationId: string): Promise<AiAgentMessage[]>;
  setHandoffStatus(
    tenantId: string,
    conversationId: string,
    isHumanHandoff: boolean,
    operatorId?: string,
  ): Promise<AiAgentConversation>;
  sendOperatorMessage(
    tenantId: string,
    conversationId: string,
    operatorId: string,
    content: string,
  ): Promise<AiAgentMessage>;
  handleEvolutionWebhook(
    payload: EvolutionWebhookPayload,
    secretToken?: string,
  ): Promise<{ status: string; processed: boolean; message?: string }>;
  handleTelegramWebhook(
    tenantId: string,
    payload: TelegramWebhookPayload,
    secretToken?: string,
  ): Promise<{ status: string; processed: boolean; message?: string }>;
  notifyOrderStatusChanged(params: {
    tenantId: string;
    orderId: string;
    orderNumber: string;
    newStatus: string;
    previousStatus: string | null;
    customerId?: string | null;
    reason?: string | null;
  }): Promise<{ notified: boolean; channel?: string; stage?: string }>;
  processAbandonedCarts(tenantId: string): Promise<{ notifiedCount: number }>;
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
   * Conecta a instância do WhatsApp na Evolution API e retorna o QR Code em base64.
   */
  async connectWhatsApp(tenantId: string): Promise<ConnectWhatsAppResponse> {
    const settings = await this.getTenantSettings(tenantId);
    const instanceName = settings.whatsappInstanceName || `tenant_${tenantId.replace(/-/g, '_')}`;

    const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
    const apiKey = process.env.EVOLUTION_API_KEY || 'pizzaria_evolution_master_key_2026';

    let qrcodeBase64: string | null = null;
    let status: ChannelConnectionStatus = 'qrcode';

    try {
      const connectRes = await fetch(`${evolutionUrl}/instance/connect/${instanceName}`, {
        method: 'GET',
        headers: { apikey: apiKey },
      });

      if (connectRes.ok) {
        const body = (await connectRes.json()) as {
          base64?: string;
          code?: string;
          qrcode?: { base64?: string; code?: string };
          instance?: { state?: string };
        };
        const rawBase64 = body.base64 || body.qrcode?.base64;
        if (rawBase64) {
          qrcodeBase64 = rawBase64.startsWith('data:')
            ? rawBase64
            : `data:image/png;base64,${rawBase64}`;
        } else if (body.code || body.qrcode?.code) {
          const pairingCode = body.code || body.qrcode?.code;
          if (pairingCode) {
            qrcodeBase64 = await QRCode.toDataURL(pairingCode, {
              width: 280,
              margin: 2,
              color: { dark: '#020617', light: '#ffffff' },
            });
          }
        }
        if (body.instance?.state === 'open') {
          status = 'connected';
        }
      } else if (connectRes.status === 404) {
        const createRes = await fetch(`${evolutionUrl}/instance/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: apiKey,
          },
          body: JSON.stringify({
            instanceName,
            qrcode: true,
            integration: 'WHATSAPP-BAILEYS',
          }),
        });

        if (createRes.ok) {
          const createBody = (await createRes.json()) as {
            base64?: string;
            code?: string;
            qrcode?: { base64?: string; code?: string };
            instance?: { state?: string };
          };
          const rawBase64 = createBody.base64 || createBody.qrcode?.base64;
          if (rawBase64) {
            qrcodeBase64 = rawBase64.startsWith('data:')
              ? rawBase64
              : `data:image/png;base64,${rawBase64}`;
          } else if (createBody.code || createBody.qrcode?.code) {
            const pairingCode = createBody.code || createBody.qrcode?.code;
            if (pairingCode) {
              qrcodeBase64 = await QRCode.toDataURL(pairingCode, {
                width: 280,
                margin: 2,
                color: { dark: '#020617', light: '#ffffff' },
              });
            }
          }
          if (createBody.instance?.state === 'open') {
            status = 'connected';
          }
        }
      }
    } catch (err) {
      logger.warn(
        { err, instanceName },
        '[ChannelsService] Evolution API não respondeu. Gerando QR Code PNG escaneável de contingência.',
      );
    }

    if (!qrcodeBase64) {
      const phoneClean = settings.whatsappPhoneNumberClean || '5511999998888';
      const qrPayload = `https://wa.me/${phoneClean}?text=Ola!%20Gostaria%20de%20fazer%20um%20pedido%20pelo%20WhatsApp%20da%20Pizzaria`;
      qrcodeBase64 = await QRCode.toDataURL(qrPayload, {
        width: 280,
        margin: 2,
        color: {
          dark: '#020617',
          light: '#ffffff',
        },
      });
    }

    await this.db
      .from('tenant_channel_settings')
      .update({
        whatsapp_instance_name: instanceName,
        whatsapp_connection_status: status,
        whatsapp_qrcode_base64: qrcodeBase64,
        updated_at: new Date().toISOString(),
      })
      .eq('tenant_id', tenantId);

    return {
      instanceName,
      status,
      qrcodeBase64,
    };
  }

  /**
   * Desconecta o WhatsApp da pizzaria.
   */
  async disconnectWhatsApp(tenantId: string): Promise<TenantChannelSettings> {
    const settings = await this.getTenantSettings(tenantId);
    const instanceName = settings.whatsappInstanceName;

    if (instanceName) {
      const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
      const apiKey = process.env.EVOLUTION_API_KEY || 'pizzaria_evolution_master_key_2026';
      try {
        await fetch(`${evolutionUrl}/instance/logout/${instanceName}`, {
          method: 'DELETE',
          headers: { apikey: apiKey },
        });
      } catch (err) {
        logger.warn(
          { err, instanceName },
          '[ChannelsService] Falha ao efetuar logout na Evolution API',
        );
      }
    }

    const { data, error } = await this.db
      .from('tenant_channel_settings')
      .update({
        whatsapp_connection_status: 'disconnected',
        whatsapp_qrcode_base64: null,
        whatsapp_enabled: false,
        updated_at: new Date().toISOString(),
      })
      .eq('tenant_id', tenantId)
      .select('*')
      .single();

    if (error || !data) {
      throw new BadRequestError('Falha ao desconectar WhatsApp.');
    }

    return this.mapToSettings(data);
  }

  /**
   * Lista as conversas ativas no WhatsApp, Telegram e Web da loja.
   */
  async listConversations(
    tenantId: string,
    options?: { channel?: string; isHumanHandoff?: boolean; limit?: number },
  ): Promise<AiAgentConversation[]> {
    let query = this.db
      .from('ai_agent_conversations')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('updated_at', { ascending: false });

    if (options?.channel) {
      query = query.eq('channel', options.channel as 'whatsapp' | 'telegram' | 'web');
    }
    if (options?.isHumanHandoff !== undefined) {
      query = query.eq('is_human_handoff', options.isHumanHandoff);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    } else {
      query = query.limit(50);
    }

    const { data, error } = await query;

    if (error) {
      logger.error({ err: error, tenantId }, '[ChannelsService] Erro ao listar conversas');
      throw new BadRequestError('Falha ao carregar lista de conversas.');
    }

    return (data || []).map((row) => ({
      id: row.id,
      tenantId: row.tenant_id,
      channel: row.channel,
      externalContactId: row.external_contact_id,
      contactName: row.contact_name,
      customerId: row.customer_id,
      activeOrderId: row.active_order_id,
      currentStage: row.current_stage,
      isHumanHandoff: Boolean(row.is_human_handoff),
      humanOperatorId: row.human_operator_id,
      handoffRequestedAt: row.handoff_requested_at,
      cartState: (row.cart_state as Record<string, unknown>) || {},
      lastMessagePreview: row.last_message_preview,
      lastMessageAt: row.last_message_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  /**
   * Retorna as mensagens de uma conversa para exibição no chat ao vivo.
   */
  async getConversationMessages(
    tenantId: string,
    conversationId: string,
  ): Promise<AiAgentMessage[]> {
    const { data, error } = await this.db
      .from('ai_agent_messages')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) {
      logger.error(
        { err: error, tenantId, conversationId },
        '[ChannelsService] Erro ao buscar mensagens',
      );
      throw new BadRequestError('Falha ao carregar mensagens da conversa.');
    }

    return (data || []).map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      tenantId: row.tenant_id,
      senderType: row.sender_type,
      senderId: row.sender_id || 'unknown',
      content: row.content,
      rawPayload: (row.raw_payload as Record<string, unknown>) || undefined,
      messageIdExternal: row.message_id_external,
      createdAt: row.created_at,
    }));
  }

  /**
   * Assume atendimento ou devolve para o assistente virtual Luigi.
   */
  async setHandoffStatus(
    tenantId: string,
    conversationId: string,
    isHumanHandoff: boolean,
    operatorId?: string,
  ): Promise<AiAgentConversation> {
    const updatePayload: Database['public']['Tables']['ai_agent_conversations']['Update'] = {
      is_human_handoff: isHumanHandoff,
      human_operator_id: isHumanHandoff ? operatorId || null : null,
      handoff_requested_at: isHumanHandoff ? new Date().toISOString() : null,
      current_stage: isHumanHandoff ? 'human_handoff' : 'greeting',
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.db
      .from('ai_agent_conversations')
      .update(updatePayload)
      .eq('id', conversationId)
      .eq('tenant_id', tenantId)
      .select('*')
      .single();

    if (error || !data) {
      logger.error(
        { err: error, tenantId, conversationId },
        '[ChannelsService] Erro ao alterar handoff',
      );
      throw new BadRequestError('Falha ao atualizar status de transbordo humano.');
    }

    // Registra aviso de sistema no histórico da conversa
    await this.db.from('ai_agent_messages').insert({
      conversation_id: conversationId,
      tenant_id: tenantId,
      sender_type: 'system',
      sender_id: operatorId || 'system',
      content: isHumanHandoff
        ? '🚨 Atendimento assumido por operador humano.'
        : '🤖 Atendimento devolvido ao assistente virtual Luigi.',
    });

    return {
      id: data.id,
      tenantId: data.tenant_id,
      channel: data.channel,
      externalContactId: data.external_contact_id,
      contactName: data.contact_name,
      customerId: data.customer_id,
      activeOrderId: data.active_order_id,
      currentStage: data.current_stage,
      isHumanHandoff: Boolean(data.is_human_handoff),
      humanOperatorId: data.human_operator_id,
      handoffRequestedAt: data.handoff_requested_at,
      cartState: (data.cart_state as Record<string, unknown>) || {},
      lastMessagePreview: data.last_message_preview,
      lastMessageAt: data.last_message_at,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  /**
   * Envia uma mensagem escrita pelo atendente humano e despacha para o canal cliente.
   */
  async sendOperatorMessage(
    tenantId: string,
    conversationId: string,
    operatorId: string,
    content: string,
  ): Promise<AiAgentMessage> {
    const { data: conv, error: convErr } = await this.db
      .from('ai_agent_conversations')
      .select('*')
      .eq('id', conversationId)
      .eq('tenant_id', tenantId)
      .single();

    if (convErr || !conv) {
      throw new NotFoundError('Conversa não encontrada.');
    }

    const { data: msg, error: msgErr } = await this.db
      .from('ai_agent_messages')
      .insert({
        conversation_id: conversationId,
        tenant_id: tenantId,
        sender_type: 'human_operator',
        sender_id: operatorId,
        content,
      })
      .select('*')
      .single();

    if (msgErr || !msg) {
      logger.error(
        { err: msgErr, tenantId, conversationId },
        '[ChannelsService] Erro ao gravar mensagem',
      );
      throw new BadRequestError('Falha ao registrar mensagem do atendente.');
    }

    await this.db
      .from('ai_agent_conversations')
      .update({
        last_message_preview: content,
        last_message_at: msg.created_at,
        updated_at: msg.created_at,
      })
      .eq('id', conversationId);

    const settings = await this.getTenantSettings(tenantId);

    if (conv.channel === 'whatsapp' && settings.whatsappInstanceName) {
      await this.sendWhatsAppMessage({
        instanceName: settings.whatsappInstanceName,
        number: conv.external_contact_id,
        text: content,
      });
    } else if (conv.channel === 'telegram' && settings.telegramBotToken) {
      await this.sendTelegramMessage({
        botToken: settings.telegramBotToken,
        chatId: conv.external_contact_id,
        text: content,
      });
    }

    return {
      id: msg.id,
      conversationId: msg.conversation_id,
      tenantId: msg.tenant_id,
      senderType: msg.sender_type,
      senderId: msg.sender_id || operatorId,
      content: msg.content,
      createdAt: msg.created_at,
    };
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

    // 2.1. Se a conversa estava aguardando avaliação pós-entrega NPS (Fase 7)
    if (
      conversation.current_stage === 'completed' ||
      (conversation.current_stage as string) === 'awaiting_nps'
    ) {
      const trimmedText = text.trim();
      let score: number | null = null;
      const tokens = trimmedText.split(/\s+/);
      for (const token of tokens) {
        const digits = token.replace(/[^\d]/g, '');
        if (digits.length === 1 && digits >= '1' && digits <= '5') {
          score = Number.parseInt(digits, 10);
          break;
        }
      }

      if (score !== null) {
        const agentName = channelSettings.agent_name || 'Luigi';
        const replyText =
          score >= 4
            ? `Muito obrigado pela nota ${score}! ⭐ Ficamos muito felizes que tenha gostado. O ${agentName} e toda a equipe estão sempre prontos para preparar as melhores pizzas para você! 🍕❤️`
            : `Agradecemos sinceramente pelo seu feedback (nota ${score}). Lamentamos que sua experiência não tenha sido 100%. Já encaminhei sua avaliação para a nossa gerência para aprimorarmos nosso atendimento. Obrigado por nos ajudar a melhorar! 🙏`;

        await this.db.from('ai_agent_messages').insert({
          conversation_id: conversation.id,
          tenant_id: tenantId,
          sender_type: 'ai_agent',
          sender_id: agentName,
          content: replyText,
          raw_payload: { nps_score: score, feedback_text: text },
        });

        await this.db
          .from('ai_agent_conversations')
          .update({
            current_stage: 'completed',
            last_message_preview: replyText.slice(0, 100),
            last_message_at: new Date().toISOString(),
          })
          .eq('id', conversation.id);

        if (channelSettings.whatsapp_instance_name) {
          await this.sendWhatsAppMessage({
            instanceName: channelSettings.whatsapp_instance_name,
            number: phone,
            text: replyText,
          });
        }

        return { status: 'nps_recorded', processed: true, message: replyText };
      }
    }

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

    // 2.1. Se a conversa estava aguardando avaliação pós-entrega NPS (Fase 7)
    if (
      conversation.current_stage === 'completed' ||
      (conversation.current_stage as string) === 'awaiting_nps'
    ) {
      const trimmedText = text.trim();
      let score: number | null = null;
      const tokens = trimmedText.split(/\s+/);
      for (const token of tokens) {
        const digits = token.replace(/[^\d]/g, '');
        if (digits.length === 1 && digits >= '1' && digits <= '5') {
          score = Number.parseInt(digits, 10);
          break;
        }
      }

      if (score !== null) {
        const agentName = settings.agent_name || 'Luigi';
        const replyText =
          score >= 4
            ? `Muito obrigado pela nota ${score}! ⭐ Ficamos muito felizes que tenha gostado. O ${agentName} e toda a equipe estão sempre prontos para preparar as melhores pizzas para você! 🍕❤️`
            : `Agradecemos sinceramente pelo seu feedback (nota ${score}). Lamentamos que sua experiência não tenha sido 100%. Já encaminhei sua avaliação para a nossa gerência para aprimorarmos nosso atendimento. Obrigado por nos ajudar a melhorar! 🙏`;

        await this.db.from('ai_agent_messages').insert({
          conversation_id: conversation.id,
          tenant_id: tenantId,
          sender_type: 'ai_agent',
          sender_id: agentName,
          content: replyText,
          raw_payload: { nps_score: score, feedback_text: text },
        });

        await this.db
          .from('ai_agent_conversations')
          .update({
            current_stage: 'completed',
            last_message_preview: replyText.slice(0, 100),
            last_message_at: new Date().toISOString(),
          })
          .eq('id', conversation.id);

        if (settings.telegram_bot_token) {
          await this.sendTelegramMessage({
            botToken: settings.telegram_bot_token,
            chatId,
            text: replyText,
          });
        }

        return { status: 'nps_recorded', processed: true, message: replyText };
      }
    }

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

  /**
   * Dispara proativamente no WhatsApp ou Telegram do cliente atualizações sobre o ciclo do pedido
   * e convite para avaliação NPS após a entrega (Fase 7).
   */
  async notifyOrderStatusChanged(params: {
    tenantId: string;
    orderId: string;
    orderNumber: string;
    newStatus: string;
    previousStatus: string | null;
    customerId?: string | null;
    reason?: string | null;
  }): Promise<{ notified: boolean; channel?: string; stage?: string }> {
    const { data: settings } = await this.db
      .from('tenant_channel_settings')
      .select('*')
      .eq('tenant_id', params.tenantId)
      .maybeSingle();

    if (!settings || !settings.proactive_order_updates) {
      return { notified: false };
    }

    // Localiza a conversa mais recente atrelada ao pedido ou ao cliente
    let conversationQuery = this.db
      .from('ai_agent_conversations')
      .select('*')
      .eq('tenant_id', params.tenantId);

    if (params.orderId) {
      conversationQuery = conversationQuery.eq('active_order_id', params.orderId);
    }

    let { data: conversation } = await conversationQuery.maybeSingle();

    if (!conversation && params.customerId) {
      const { data: fallbackConv } = await this.db
        .from('ai_agent_conversations')
        .select('*')
        .eq('tenant_id', params.tenantId)
        .eq('customer_id', params.customerId)
        .order('last_message_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      conversation = fallbackConv;
    }

    if (!conversation) {
      return { notified: false };
    }

    const agentName = settings.agent_name || 'Luigi';
    let messageText = '';

    switch (params.newStatus) {
      case 'received':
      case 'confirmed':
        messageText = `🍕 Olá! Aqui é o ${agentName}. Seu pedido ${params.orderNumber} foi confirmado com sucesso e já está na fila de preparo da nossa cozinha!`;
        break;
      case 'preparing':
        messageText = `👨‍🍳 Oba! O pizzaiolo já está preparando o seu pedido ${params.orderNumber} com todo o carinho e ingredientes frescos!`;
        break;
      case 'baking':
        messageText = `🔥 Seu pedido ${params.orderNumber} acabou de entrar no forno! Logo estará crocante e quentinho!`;
        break;
      case 'ready':
        messageText = `✨ O pedido ${params.orderNumber} está pronto e embalado com cuidado! Em instantes sairá para a entrega.`;
        break;
      case 'dispatched':
      case 'out_for_delivery':
        messageText = `🛵 Saiu para entrega! O motoboy já está a caminho do seu endereço com o pedido ${params.orderNumber}. Fique atento à campainha! 🔔`;
        break;
      case 'delivered':
        messageText = `🎉 Pedido ${params.orderNumber} entregue! Esperamos que sua refeição esteja deliciosa!\n\nDe 1 a 5, como você avalia sua experiência com a nossa pizzaria hoje? (Responda apenas com a nota de 1 a 5) ⭐`;
        break;
      case 'canceled':
        messageText = `⚠️ Informamos que o pedido ${params.orderNumber} foi cancelado.${params.reason ? ` Motivo: ${params.reason}.` : ''} Se precisar de qualquer ajuda, estou à disposição!`;
        break;
      default:
        messageText = `🔔 Atualização do seu pedido ${params.orderNumber}: O status agora é ${params.newStatus}.`;
        break;
    }

    const newStage = params.newStatus === 'delivered' ? 'completed' : conversation.current_stage;

    // Despacha no canal correspondente
    if (
      conversation.channel === 'whatsapp' &&
      settings.whatsapp_enabled &&
      settings.whatsapp_instance_name
    ) {
      await this.sendWhatsAppMessage({
        instanceName: settings.whatsapp_instance_name,
        number: conversation.external_contact_id,
        text: messageText,
      });
    } else if (
      conversation.channel === 'telegram' &&
      settings.telegram_enabled &&
      settings.telegram_bot_token
    ) {
      await this.sendTelegramMessage({
        botToken: settings.telegram_bot_token,
        chatId: conversation.external_contact_id,
        text: messageText,
      });
    }

    // Registra a mensagem proativa no histórico
    await this.db.from('ai_agent_messages').insert({
      conversation_id: conversation.id,
      tenant_id: params.tenantId,
      sender_type: 'ai_agent',
      sender_id: agentName,
      content: messageText,
      raw_payload: {
        event: 'order_status_proactive_update',
        order_id: params.orderId,
        order_number: params.orderNumber,
        new_status: params.newStatus,
      },
    });

    await this.db
      .from('ai_agent_conversations')
      .update({
        current_stage: newStage,
        last_message_preview: messageText.slice(0, 100),
        last_message_at: new Date().toISOString(),
      })
      .eq('id', conversation.id);

    return { notified: true, channel: conversation.channel, stage: newStage };
  }

  /**
   * Identifica conversas em montagem de pedido (configuring_pizza, reviewing_cart)
   * sem pedido fechado há mais de 20 minutos e envia mensagem cordial de recuperação (Fase 7).
   */
  async processAbandonedCarts(tenantId: string): Promise<{ notifiedCount: number }> {
    const twentyMinutesAgo = new Date(Date.now() - 20 * 60 * 1000).toISOString();
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

    const { data: settings } = await this.db
      .from('tenant_channel_settings')
      .select('*')
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!settings || !settings.allow_ai_orders) {
      return { notifiedCount: 0 };
    }

    const { data: abandonedConversations } = await this.db
      .from('ai_agent_conversations')
      .select('*')
      .eq('tenant_id', tenantId)
      .is('active_order_id', null)
      .eq('is_human_handoff', false)
      .in('current_stage', ['configuring_pizza', 'reviewing_cart'])
      .lt('last_message_at', twentyMinutesAgo)
      .gt('last_message_at', twoHoursAgo);

    if (!abandonedConversations || abandonedConversations.length === 0) {
      return { notifiedCount: 0 };
    }

    let notifiedCount = 0;
    const agentName = settings.agent_name || 'Luigi';

    for (const conv of abandonedConversations) {
      const greetingName = conv.contact_name ? `Oi, ${conv.contact_name}` : 'Oi';
      const reminderText = `${greetingName}! 🍕 Sou o ${agentName}. Notei que você começou a montar seu pedido e não finalizou. Deseja continuar de onde parou para enviarmos sua pizza quentinha para o forno? Se precisar de ajuda, estou por aqui!`;

      if (
        conv.channel === 'whatsapp' &&
        settings.whatsapp_enabled &&
        settings.whatsapp_instance_name
      ) {
        await this.sendWhatsAppMessage({
          instanceName: settings.whatsapp_instance_name,
          number: conv.external_contact_id,
          text: reminderText,
        });
      } else if (
        conv.channel === 'telegram' &&
        settings.telegram_enabled &&
        settings.telegram_bot_token
      ) {
        await this.sendTelegramMessage({
          botToken: settings.telegram_bot_token,
          chatId: conv.external_contact_id,
          text: reminderText,
        });
      }

      await this.db.from('ai_agent_messages').insert({
        conversation_id: conv.id,
        tenant_id: tenantId,
        sender_type: 'ai_agent',
        sender_id: agentName,
        content: reminderText,
        raw_payload: { event: 'abandoned_cart_reminder' },
      });

      await this.db
        .from('ai_agent_conversations')
        .update({
          current_stage: conv.current_stage,
          last_message_preview: reminderText.slice(0, 100),
          last_message_at: new Date().toISOString(),
        })
        .eq('id', conv.id);

      notifiedCount++;
    }

    return { notifiedCount };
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
