import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createTestApp, TOKENS, MOCK_ACTIVE_TENANT } from '../helpers/test-app.js';
import type { AppInstance } from '../../src/app.js';
import { channelsService } from '../../src/modules/channels/services/channels.service.js';

interface MockSettingsRecord {
  id: string;
  tenant_id: string;
  whatsapp_enabled: boolean;
  whatsapp_phone_number: string | null;
  whatsapp_phone_number_clean: string | null;
  whatsapp_instance_name: string | null;
  whatsapp_connection_status: string;
  whatsapp_qrcode_base64: string | null;
  telegram_enabled: boolean;
  telegram_bot_token: string | null;
  telegram_bot_username: string | null;
  telegram_connection_status: string;
  agent_name: string;
  agent_welcome_message: string | null;
  agent_tone: string;
  agent_auto_handoff_minutes: number;
  proactive_order_updates: boolean;
  allow_ai_orders: boolean;
  created_at: string;
  updated_at: string;
}

interface MockConversationRecord {
  id: string;
  tenant_id: string;
  channel: string;
  external_contact_id: string;
  contact_name: string | null;
  customer_id: string | null;
  active_order_id: string | null;
  current_stage: string;
  is_human_handoff: boolean;
  human_operator_id: string | null;
  handoff_requested_at: string | null;
  handoff_reason: string | null;
  cart_state: Record<string, unknown> | null;
  last_message_preview: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
}

interface MockMessageRecord {
  conversation_id: string;
  tenant_id: string;
  sender_type: string;
  sender_id: string;
  content: string;
  raw_payload?: Record<string, unknown>;
}

describe('Integration: Notificações Proativas, Pesquisa NPS e Recuperação de Carrinho (Fase 7)', () => {
  let app: AppInstance;

  let inMemorySettings: MockSettingsRecord;
  let inMemoryConversations: MockConversationRecord[];
  let inMemoryMessages: MockMessageRecord[];

  function setupDbMock() {
    type SupabaseDbTarget = { db: unknown };
    vi.spyOn(channelsService as unknown as SupabaseDbTarget, 'db', 'get').mockReturnValue({
      from: (table: string) => {
        if (table === 'tenant_channel_settings') {
          return {
            select: () => ({
              eq: (_field: string, _val: unknown) => ({
                maybeSingle: async () => ({ data: inMemorySettings }),
              }),
            }),
          };
        }
        if (table === 'ai_agent_conversations') {
          const chain = {
            eq: (_field: string, _val: unknown) => chain,
            is: () => chain,
            in: () => chain,
            lt: () => chain,
            gt: async () => ({
              data: inMemoryConversations.filter(
                (c) =>
                  c.current_stage === 'configuring_pizza' || c.current_stage === 'reviewing_cart',
              ),
            }),
            order: () => chain,
            limit: () => chain,
            maybeSingle: async () => ({
              data: inMemoryConversations[0] || null,
            }),
          };

          return {
            select: () => chain,
            update: (updates: Partial<MockConversationRecord>) => ({
              eq: async (_field: string, val: unknown) => {
                const conv = inMemoryConversations.find((c) => c.id === val);
                if (conv) Object.assign(conv, updates);
                return { data: conv, error: null };
              },
            }),
            insert: async (row: MockConversationRecord) => {
              inMemoryConversations.push(row);
              return { data: row, error: null };
            },
          };
        }
        if (table === 'ai_agent_messages') {
          return {
            insert: async (msg: MockMessageRecord) => {
              inMemoryMessages.push(msg);
              return { error: null };
            },
          };
        }
        return {};
      },
    });
  }

  beforeEach(async () => {
    app = await createTestApp();

    inMemorySettings = {
      id: '11111111-1111-4111-a111-111111111111',
      tenant_id: MOCK_ACTIVE_TENANT.id,
      whatsapp_enabled: true,
      whatsapp_phone_number: '+55 (11) 99999-8888',
      whatsapp_phone_number_clean: '5511999998888',
      whatsapp_instance_name: 'pizzaria_bella-napoli',
      whatsapp_connection_status: 'connected',
      whatsapp_qrcode_base64: null,
      telegram_enabled: true,
      telegram_bot_token: '123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ',
      telegram_bot_username: 'ChefLuigiBellaBot',
      telegram_connection_status: 'connected',
      agent_name: 'Luigi',
      agent_welcome_message: 'Olá! Sou o Luigi.',
      agent_tone: 'cordial_e_agil',
      agent_auto_handoff_minutes: 5,
      proactive_order_updates: true,
      allow_ai_orders: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    inMemoryConversations = [
      {
        id: '55555555-5555-5555-5555-555555555555',
        tenant_id: MOCK_ACTIVE_TENANT.id,
        channel: 'whatsapp',
        external_contact_id: '5511988887777',
        contact_name: 'Carlos Silva',
        customer_id: 'cust-123',
        active_order_id: 'ord-abc-123',
        current_stage: 'tracking_order',
        is_human_handoff: false,
        human_operator_id: null,
        handoff_requested_at: null,
        handoff_reason: null,
        cart_state: null,
        last_message_preview: 'Seu pedido foi confirmado!',
        last_message_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: '66666666-6666-6666-6666-666666666666',
        tenant_id: MOCK_ACTIVE_TENANT.id,
        channel: 'whatsapp',
        external_contact_id: '5511977776666',
        contact_name: 'Mariana Lima',
        customer_id: 'cust-456',
        active_order_id: null,
        current_stage: 'configuring_pizza',
        is_human_handoff: false,
        human_operator_id: null,
        handoff_requested_at: null,
        handoff_reason: null,
        cart_state: { items: [{ name: 'Pizza Calabresa', quantity: 1 }] },
        last_message_preview: 'Adicionei a calabresa ao carrinho.',
        last_message_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        created_at: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      },
    ];

    inMemoryMessages = [];

    setupDbMock();

    vi.spyOn(channelsService, 'sendWhatsAppMessage').mockImplementation(async () => {
      // Mock envio WhatsApp
    });

    vi.spyOn(channelsService, 'sendTelegramMessage').mockImplementation(async () => {
      // Mock envio Telegram
    });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  describe('1. Notificações Proativas de Status do Pedido (WhatsApp & Telegram)', () => {
    it('deve disparar mensagem proativa no WhatsApp quando o pedido avança para "baking" (no forno)', async () => {
      const sendWhatsAppSpy = vi.spyOn(channelsService, 'sendWhatsAppMessage');

      const result = await channelsService.notifyOrderStatusChanged({
        tenantId: MOCK_ACTIVE_TENANT.id,
        orderId: 'ord-abc-123',
        orderNumber: '#BELLA-9901',
        newStatus: 'baking',
        previousStatus: 'preparing',
        customerId: 'cust-123',
      });

      expect(result.notified).toBe(true);
      expect(result.channel).toBe('whatsapp');
      expect(sendWhatsAppSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceName: 'pizzaria_bella-napoli',
          number: '5511988887777',
          text: expect.stringContaining('acabou de entrar no forno!'),
        }),
      );
    });

    it('deve disparar mensagem proativa de entrega e convidar para avaliação NPS ao concluir o pedido', async () => {
      const sendWhatsAppSpy = vi.spyOn(channelsService, 'sendWhatsAppMessage');

      const result = await channelsService.notifyOrderStatusChanged({
        tenantId: MOCK_ACTIVE_TENANT.id,
        orderId: 'ord-abc-123',
        orderNumber: '#BELLA-9901',
        newStatus: 'delivered',
        previousStatus: 'dispatched',
        customerId: 'cust-123',
      });

      expect(result.notified).toBe(true);
      expect(result.stage).toBe('completed');
      expect(sendWhatsAppSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          number: '5511988887777',
          text: expect.stringContaining('De 1 a 5, como você avalia sua experiência'),
        }),
      );
    });

    it('não deve disparar notificação caso a configuração proativa esteja desativada no tenant', async () => {
      const sendWhatsAppSpy = vi.spyOn(channelsService, 'sendWhatsAppMessage');
      inMemorySettings.proactive_order_updates = false;

      const result = await channelsService.notifyOrderStatusChanged({
        tenantId: MOCK_ACTIVE_TENANT.id,
        orderId: 'ord-abc-123',
        orderNumber: '#BELLA-9901',
        newStatus: 'preparing',
        previousStatus: 'received',
      });

      expect(result.notified).toBe(false);
      expect(sendWhatsAppSpy).not.toHaveBeenCalled();
    });
  });

  describe('2. Coleta e Resposta da Pesquisa de Satisfação NPS', () => {
    it('deve processar resposta com nota 5 e agradecer calorosamente o cliente', async () => {
      const sendWhatsAppSpy = vi.spyOn(channelsService, 'sendWhatsAppMessage');
      inMemoryConversations[0]!.current_stage = 'completed';

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/channels/whatsapp/webhook',
        headers: {
          apikey: 'pizzaria_evolution_master_key_2026',
        },
        payload: {
          event: 'messages.upsert',
          instance: 'pizzaria_bella-napoli',
          data: {
            key: {
              remoteJid: '5511988887777@s.whatsapp.net',
              fromMe: false,
              id: `nps_msg_${Date.now()}`,
            },
            pushName: 'Carlos Silva',
            message: {
              conversation: '5 estrelas! A pizza de calabresa estava maravilhosa!',
            },
          },
        },
      });

      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.payload);
      expect(json.status).toBe('nps_recorded');
      expect(sendWhatsAppSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          number: '5511988887777',
          text: expect.stringContaining('Muito obrigado pela nota 5!'),
        }),
      );
      expect(inMemoryConversations[0]!.current_stage).toBe('completed');
    });

    it('deve processar nota baixa (2) com empatia e encaminhar para aprimoramento gerencial', async () => {
      const sendWhatsAppSpy = vi.spyOn(channelsService, 'sendWhatsAppMessage');
      inMemoryConversations[0]!.current_stage = 'completed';

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/channels/whatsapp/webhook',
        headers: {
          apikey: 'pizzaria_evolution_master_key_2026',
        },
        payload: {
          event: 'messages.upsert',
          instance: 'pizzaria_bella-napoli',
          data: {
            key: {
              remoteJid: '5511988887777@s.whatsapp.net',
              fromMe: false,
              id: `nps_msg_${Date.now()}`,
            },
            pushName: 'Carlos Silva',
            message: {
              conversation: 'Nota 2, a pizza chegou um pouco morna.',
            },
          },
        },
      });

      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.payload);
      expect(json.status).toBe('nps_recorded');
      expect(sendWhatsAppSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          number: '5511988887777',
          text: expect.stringContaining('Lamentamos que sua experiência não tenha sido 100%'),
        }),
      );
      expect(inMemoryConversations[0]!.current_stage).toBe('completed');
    });
  });

  describe('3. Recuperação Automática de Carrinho Abandonado', () => {
    it('POST /api/v1/channels/abandoned-carts/trigger: identifica clientes inativos e dispara lembrete cordial', async () => {
      const sendWhatsAppSpy = vi.spyOn(channelsService, 'sendWhatsAppMessage');

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/channels/abandoned-carts/trigger',
        headers: {
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
          'x-tenant-slug': 'bella-napoli',
        },
      });

      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.payload);
      expect(json.notifiedCount).toBe(1);

      expect(sendWhatsAppSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceName: 'pizzaria_bella-napoli',
          number: '5511977776666',
          text: expect.stringContaining(
            'Notei que você começou a montar seu pedido e não finalizou',
          ),
        }),
      );
      expect(inMemoryConversations[1]!.current_stage).toBe('configuring_pizza');
      expect(inMemoryConversations[1]!.last_message_preview).toContain('Notei que você começou');
    });
  });
});
