import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createTestApp, TOKENS, MOCK_ACTIVE_TENANT } from '../helpers/test-app.js';
import type { AppInstance } from '../../src/app.js';
import { channelsService } from '../../src/modules/channels/services/channels.service.js';
import { NotFoundError } from '../../src/lib/errors.js';
import type {
  TenantPublicChannels,
  TenantChannelSettings,
  ConnectWhatsAppResponse,
  AiAgentConversation,
  AiAgentMessage,
} from '@pizzaria/api-contracts';
import { MockOrderAgentDataProvider } from '@pizzaria/ai-engine/order-agent';

describe('Integration: Ciclo Completo Omnichannel, Agente IA Luigi e Transbordo Humano (Fase 6)', () => {
  let app: AppInstance;

  // Armazenamento em memória para simulação determinística do ciclo de vida
  const inMemorySettings: TenantChannelSettings = {
    id: '11111111-1111-4111-a111-111111111111',
    tenantId: MOCK_ACTIVE_TENANT.id,
    whatsappEnabled: true,
    whatsappPhoneNumber: '+55 (11) 99999-8888',
    whatsappPhoneNumberClean: '5511999998888',
    whatsappInstanceName: 'pizzaria_bella-napoli',
    whatsappConnectionStatus: 'connected',
    whatsappQrcodeBase64: null,
    telegramEnabled: true,
    telegramBotToken: '123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ',
    telegramBotUsername: 'ChefLuigiBellaBot',
    telegramConnectionStatus: 'connected',
    agentName: 'Luigi',
    agentWelcomeMessage: 'Olá! Sou o Luigi, assistente virtual da Bella Napoli.',
    agentTone: 'cordial_e_agil',
    agentAutoHandoffMinutes: 5,
    proactiveOrderUpdates: true,
    allowAiOrders: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const inMemoryConversations: AiAgentConversation[] = [
    {
      id: '55555555-5555-5555-5555-555555555555',
      tenantId: MOCK_ACTIVE_TENANT.id,
      channel: 'whatsapp',
      customerPhone: '5511999998888',
      customerName: 'Carlos Eduardo',
      handoffStatus: 'waiting_human',
      lastMessageAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: '66666666-6666-6666-6666-666666666666',
      tenantId: MOCK_ACTIVE_TENANT.id,
      channel: 'telegram',
      customerPhone: '5511988887777',
      customerName: 'Juliana Pizza',
      telegramChatId: '99887766',
      handoffStatus: 'bot',
      lastMessageAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const inMemoryMessages: AiAgentMessage[] = [
    {
      id: 'm1111111-1111-1111-1111-111111111111',
      conversationId: '55555555-5555-5555-5555-555555555555',
      tenantId: MOCK_ACTIVE_TENANT.id,
      role: 'customer',
      senderId: '5511999998888',
      content: 'Gostaria de saber se a massa contém ovos ou traços de nozes.',
      createdAt: new Date().toISOString(),
    },
  ];

  beforeEach(async () => {
    app = await createTestApp();

    // Injeção de mocks nos métodos do serviço para permitir execução determinística
    vi.spyOn(channelsService, 'getPublicChannels').mockImplementation(
      async (tenantSlugOrId: string): Promise<TenantPublicChannels> => {
        if (tenantSlugOrId === 'bella-napoli' || tenantSlugOrId === MOCK_ACTIVE_TENANT.id) {
          return {
            tenantId: MOCK_ACTIVE_TENANT.id,
            tenantSlug: 'bella-napoli',
            businessName: 'Pizzaria Bella Napoli',
            whatsappEnabled: inMemorySettings.whatsappEnabled,
            whatsappPhoneNumber: inMemorySettings.whatsappPhoneNumber,
            whatsappPhoneNumberClean: inMemorySettings.whatsappPhoneNumberClean,
            telegramEnabled: inMemorySettings.telegramEnabled,
            telegramBotUsername: inMemorySettings.telegramBotUsername,
            agentName: inMemorySettings.agentName,
            agentWelcomeMessage: inMemorySettings.agentWelcomeMessage,
            agentTone: inMemorySettings.agentTone,
            allowAiOrders: inMemorySettings.allowAiOrders,
          };
        }
        throw new NotFoundError('Pizzaria ou canais de atendimento não encontrados');
      },
    );

    vi.spyOn(channelsService, 'getTenantSettings').mockImplementation(
      async (tenantId: string): Promise<TenantChannelSettings> => {
        if (tenantId === MOCK_ACTIVE_TENANT.id) {
          return { ...inMemorySettings };
        }
        throw new Error('Tenant não encontrado');
      },
    );

    vi.spyOn(channelsService, 'updateTenantSettings').mockImplementation(
      async (
        tenantId: string,
        payload: Partial<TenantChannelSettings>,
      ): Promise<TenantChannelSettings> => {
        Object.assign(inMemorySettings, payload, { updatedAt: new Date().toISOString() });
        return { ...inMemorySettings };
      },
    );

    vi.spyOn(channelsService, 'connectWhatsApp').mockImplementation(
      async (_tenantId: string): Promise<ConnectWhatsAppResponse> => {
        inMemorySettings.whatsappConnectionStatus = 'connecting';
        return {
          instanceName: inMemorySettings.whatsappInstanceName!,
          status: 'connecting',
          qrcodeBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMgAAADIAQMAAACX',
        };
      },
    );

    vi.spyOn(channelsService, 'disconnectWhatsApp').mockImplementation(
      async (_tenantId: string): Promise<TenantChannelSettings> => {
        inMemorySettings.whatsappConnectionStatus = 'disconnected';
        inMemorySettings.whatsappEnabled = false;
        return { ...inMemorySettings };
      },
    );

    vi.spyOn(channelsService, 'listConversations').mockImplementation(
      async (
        tenantId: string,
        options?: { channel?: string; handoffStatus?: string; limit?: number },
      ): Promise<AiAgentConversation[]> => {
        let list = inMemoryConversations.filter((c) => c.tenantId === tenantId);
        if (options?.channel) {
          list = list.filter((c) => c.channel === options.channel);
        }
        if (options?.handoffStatus) {
          list = list.filter((c) => c.handoffStatus === options.handoffStatus);
        }
        return list;
      },
    );

    vi.spyOn(channelsService, 'getConversationMessages').mockImplementation(
      async (tenantId: string, conversationId: string): Promise<AiAgentMessage[]> => {
        return inMemoryMessages.filter(
          (m) => m.tenantId === tenantId && m.conversationId === conversationId,
        );
      },
    );

    vi.spyOn(channelsService, 'setHandoffStatus').mockImplementation(
      async (
        tenantId: string,
        conversationId: string,
        isHumanHandoff: boolean,
        operatorId?: string,
      ): Promise<AiAgentConversation> => {
        const conv = inMemoryConversations.find(
          (c) => c.id === conversationId && c.tenantId === tenantId,
        );
        if (!conv) throw new Error('Conversa não encontrada');
        conv.handoffStatus = isHumanHandoff ? 'human_active' : 'bot';
        conv.assignedOperatorId = isHumanHandoff ? operatorId || 'attendant_1' : null;
        conv.updatedAt = new Date().toISOString();
        return { ...conv };
      },
    );

    vi.spyOn(channelsService, 'sendOperatorMessage').mockImplementation(
      async (
        tenantId: string,
        conversationId: string,
        operatorId: string,
        content: string,
      ): Promise<AiAgentMessage> => {
        const newMsg: AiAgentMessage = {
          id: `m-${Date.now()}`,
          conversationId,
          tenantId,
          role: 'operator',
          senderId: operatorId,
          content,
          createdAt: new Date().toISOString(),
        };
        inMemoryMessages.push(newMsg);
        return newMsg;
      },
    );

    vi.spyOn(channelsService, 'handleEvolutionWebhook').mockImplementation(
      async (
        _payload,
        secretToken?: string,
      ): Promise<{ status: string; processed: boolean; message?: string }> => {
        if (secretToken && secretToken !== 'pizzaria_evolution_master_key_2026') {
          throw new Error('Unauthorized');
        }
        return { status: 'success', processed: true, message: 'Mensagem recebida e processada' };
      },
    );

    vi.spyOn(channelsService, 'handleTelegramWebhook').mockImplementation(
      async (
        _tenantId,
        _payload,
        _secret,
      ): Promise<{ status: string; processed: boolean; message?: string }> => {
        return { status: 'success', processed: true, message: 'Mensagem Telegram processada' };
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Consulta Pública de Canais (Vitrine Web e Apps Mobile)', () => {
    it('deve retornar configurações públicas de WhatsApp, Telegram e agente Luigi para a vitrine', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/channels/public/bella-napoli',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.tenantSlug).toBe('bella-napoli');
      expect(body.businessName).toBe('Pizzaria Bella Napoli');
      expect(body.whatsappEnabled).toBe(true);
      expect(body.agentName).toBe('Luigi');
      expect(body.allowAiOrders).toBe(true);
      expect(typeof body.whatsappPhoneNumberClean).toBe('string');
    });

    it('deve retornar 404 para pizzaria inexistente na consulta pública', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/channels/public/pizzaria-fantasma-inexistente',
      });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('2. Gestão de Canais e Conexão WhatsApp / Telegram (web-pizzaria)', () => {
    it('GET /api/v1/channels/settings: deve exigir autenticação de tenant_admin ou attendant', async () => {
      const resAnon = await app.inject({
        method: 'GET',
        url: '/api/v1/channels/settings',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
      });
      expect(resAnon.statusCode).toBe(401);

      const resAdmin = await app.inject({
        method: 'GET',
        url: '/api/v1/channels/settings',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
      });
      expect(resAdmin.statusCode).toBe(200);
      const body = JSON.parse(resAdmin.payload);
      expect(body.tenantId).toBe(MOCK_ACTIVE_TENANT.id);
      expect(body.agentName).toBe('Luigi');
    });

    it('PATCH /api/v1/channels/settings: atualiza tom de voz do agente e status do bot Telegram', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/channels/settings',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
        payload: {
          agentName: 'Chef Luigi',
          agentTone: 'tradicional_italiano',
          telegramEnabled: true,
          telegramBotUsername: 'ChefLuigiBellaBot',
          agentWelcomeMessage: 'Mamma Mia! O que vamos preparar no forno hoje?',
        },
      });

      expect(res.statusCode).toBe(200);
      const updated = JSON.parse(res.payload);
      expect(updated.agentName).toBe('Chef Luigi');
      expect(updated.agentTone).toBe('tradicional_italiano');
      expect(updated.telegramBotUsername).toBe('ChefLuigiBellaBot');
    });

    it('POST /api/v1/channels/whatsapp/connect e disconnect: gera QR Code e altera status', async () => {
      const connectRes = await app.inject({
        method: 'POST',
        url: '/api/v1/channels/whatsapp/connect',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
      });

      expect(connectRes.statusCode).toBe(200);
      const connectBody = JSON.parse(connectRes.payload);
      expect(connectBody.instanceName).toBe('pizzaria_bella-napoli');
      expect(connectBody.status).toBe('connecting');
      expect(connectBody.qrcodeBase64).toBeDefined();

      const disconnectRes = await app.inject({
        method: 'POST',
        url: '/api/v1/channels/whatsapp/disconnect',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
      });

      expect(disconnectRes.statusCode).toBe(200);
      const disconnectBody = JSON.parse(disconnectRes.payload);
      expect(disconnectBody.whatsappConnectionStatus).toBe('disconnected');
    });
  });

  describe('3. Ingestão de Webhooks da Evolution API (WhatsApp) e Telegram Bot', () => {
    it('POST /api/v1/channels/whatsapp/webhook: processa mensagem recebida de cliente no WhatsApp', async () => {
      const evoWebhookPayload = {
        event: 'messages.upsert',
        instance: 'pizzaria_bella-napoli',
        data: {
          key: {
            remoteJid: '5511999998888@s.whatsapp.net',
            fromMe: false,
            id: 'WA_INCOMING_MSG_001',
          },
          message: {
            conversation: 'Boa noite! Quero pedir uma pizza grande de calabresa para entrega.',
          },
          pushName: 'Carlos Eduardo',
        },
      };

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/channels/whatsapp/webhook',
        headers: {
          apikey: 'pizzaria_evolution_master_key_2026',
        },
        payload: evoWebhookPayload,
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.processed).toBe(true);
    });

    it('POST /api/v1/channels/telegram/webhook/:tenantId: processa mensagem recebida no Telegram', async () => {
      const tgPayload = {
        update_id: 1001,
        message: {
          message_id: 55,
          from: {
            id: 99887766,
            is_bot: false,
            first_name: 'Juliana',
            username: 'juliana_pizza',
          },
          chat: {
            id: 99887766,
            first_name: 'Juliana',
            type: 'private',
          },
          date: Math.floor(Date.now() / 1000),
          text: 'Olá Luigi! Qual o status do meu pedido?',
        },
      };

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/channels/telegram/webhook/${MOCK_ACTIVE_TENANT.id}`,
        payload: tgPayload,
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.processed).toBe(true);
    });
  });

  describe('4. Painel de Live Chat e Transbordo Humano (Human Handoff)', () => {
    it('GET /api/v1/channels/conversations: lista conversas com suporte a filtros de canal e transbordo', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/channels/conversations?channel=whatsapp&handoff_status=waiting_human',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: `Bearer ${TOKENS.BELLA_ATTENDANT}`,
        },
      });

      expect(res.statusCode).toBe(200);
      const conversations = JSON.parse(res.payload);
      expect(Array.isArray(conversations)).toBe(true);
      expect(conversations.length).toBe(1);
      expect(conversations[0].customerName).toBe('Carlos Eduardo');
    });

    it('POST /api/v1/channels/conversations/:id/handoff: assume atendimento humano e devolve para robô', async () => {
      const convId = '55555555-5555-5555-5555-555555555555';

      // 1. Atendente assume o atendimento (isHumanHandoff = true -> human_active)
      const assumeRes = await app.inject({
        method: 'POST',
        url: `/api/v1/channels/conversations/${convId}/handoff`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: `Bearer ${TOKENS.BELLA_ATTENDANT}`,
        },
        payload: {
          isHumanHandoff: true,
          operatorNotes: 'Cliente com dúvida sobre ingredientes alérgenos.',
        },
      });

      expect(assumeRes.statusCode).toBe(200);
      const assumedConv = JSON.parse(assumeRes.payload);
      expect(assumedConv.handoffStatus).toBe('human_active');

      // 2. Atendente envia mensagem manual para o cliente no WhatsApp/Telegram
      const sendMsgRes = await app.inject({
        method: 'POST',
        url: `/api/v1/channels/conversations/${convId}/messages`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: `Bearer ${TOKENS.BELLA_ATTENDANT}`,
        },
        payload: {
          content: 'Olá! Sou a atendente Mariana. Nossa massa não contém ovos ou traços de nozes.',
        },
      });

      expect(sendMsgRes.statusCode).toBe(201);
      const sentMsg = JSON.parse(sendMsgRes.payload);
      expect(sentMsg.role).toBe('operator');
      expect(sentMsg.content).toContain('Mariana');

      // 3. Atendente devolve o atendimento para o robô Luigi (isHumanHandoff = false -> bot)
      const releaseRes = await app.inject({
        method: 'POST',
        url: `/api/v1/channels/conversations/${convId}/handoff`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: `Bearer ${TOKENS.BELLA_ATTENDANT}`,
        },
        payload: {
          isHumanHandoff: false,
          operatorNotes: 'Dúvida esclarecida, cliente retornando ao fluxo de pedidos.',
        },
      });

      expect(releaseRes.statusCode).toBe(200);
      const releasedConv = JSON.parse(releaseRes.payload);
      expect(releasedConv.handoffStatus).toBe('bot');
    });
  });

  describe('5. Garantias Estritas de Negócio: user_id NOT NULL e KDS Realtime Queue', () => {
    it('garante que clientes de canais recebam user_id obrigatório e pedidos entrem no KDS', async () => {
      const dataProvider = new MockOrderAgentDataProvider();

      // 1. Provisionamento de cliente via WhatsApp garantindo user_id NOT NULL
      const customer = await dataProvider.provisionCustomer(MOCK_ACTIVE_TENANT.id, {
        phone: '5511999998888',
        name: 'Novo Cliente WhatsApp',
        address: {
          street: 'Av Paulista',
          number: '1000',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
          cep: '01310-100',
        },
      });

      expect(customer).toBeDefined();
      expect(customer.userId).toBeDefined();
      expect(customer.userId).not.toBeNull();
      expect(customer.userId.length).toBeGreaterThan(0);
      expect(customer.phone).toBe('5511999998888');

      // 2. Criação de pedido confirmado por maquininha na entrega -> status "received" direto no KDS
      const order = await dataProvider.createOfficialOrder(MOCK_ACTIVE_TENANT.id, {
        customer,
        cart: {
          items: [
            {
              productId: 'prod_calabresa',
              name: 'Pizza Calabresa Especial',
              unitPrice: 59.9,
              quantity: 1,
              subtotal: 59.9,
            },
          ],
          subtotal: 59.9,
          deliveryFee: 7.5,
          totalAmount: 67.4,
        },
        delivery: {
          mode: 'delivery',
          address: {
            street: 'Av Paulista',
            number: '1000',
            neighborhood: 'Bela Vista',
            city: 'São Paulo',
            cep: '01310-100',
          },
          fee: 7.5,
          estimatedMinutes: 35,
        },
        paymentMethod: 'credit_card',
        origin: 'whatsapp',
      });

      expect(order).toBeDefined();
      expect(order.status).toBe('received'); // Pedido entra direto na fila do KDS
      expect(order.orderNumber).toBeDefined();
      expect(order.totalAmount).toBe(67.4);
      expect(order.confirmationMessage).toContain('KDS');
    });
  });
});
