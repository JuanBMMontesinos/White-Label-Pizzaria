import { describe, it, expect } from 'vitest';
import {
  UpdateTenantChannelSettingsSchema,
  EvolutionWebhookPayloadSchema,
  TelegramWebhookPayloadSchema,
  TenantPublicChannelsSchema,
} from '@pizzaria/api-contracts';
import { SupabaseOrderAgentDataProvider } from '../../src/modules/channels/services/supabase-data-provider.js';

describe('Unit: Channels & AI Agent Schema Validation (Fase 1 e 2)', () => {
  it('deve validar payload de atualização de configurações de canais com sucesso', () => {
    const validPayload = {
      whatsappEnabled: true,
      whatsappPhoneNumber: '+55 (11) 99999-8888',
      telegramEnabled: true,
      telegramBotToken: '123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ',
      telegramBotUsername: 'pizzariabella_bot',
      agentName: 'Luigi',
      agentWelcomeMessage: 'Olá! Seja bem-vindo à Bella Napoli!',
      agentTone: 'cordial_e_agil' as const,
      agentAutoHandoffMinutes: 5,
      proactiveOrderUpdates: true,
      allowAiOrders: true,
    };

    const parsed = UpdateTenantChannelSettingsSchema.parse(validPayload);
    expect(parsed.agentName).toBe('Luigi');
    expect(parsed.whatsappEnabled).toBe(true);
    expect(parsed.telegramBotUsername).toBe('pizzariabella_bot');
  });

  it('deve validar payload público de canais para a vitrine storefront', () => {
    const publicData = {
      tenantId: '11111111-1111-4111-a111-111111111111',
      tenantSlug: 'bella-napoli',
      businessName: 'Pizzaria Bella Napoli',
      whatsappEnabled: true,
      whatsappPhoneNumber: '+55 11 99999-8888',
      whatsappPhoneNumberClean: '5511999998888',
      telegramEnabled: true,
      telegramBotUsername: 'bellanapoli_bot',
      agentName: 'Luigi',
      agentWelcomeMessage: 'Olá!',
      agentTone: 'cordial_e_agil' as const,
      allowAiOrders: true,
    };

    const parsed = TenantPublicChannelsSchema.parse(publicData);
    expect(parsed.tenantSlug).toBe('bella-napoli');
    expect(parsed.whatsappPhoneNumberClean).toBe('5511999998888');
  });

  it('deve validar webhook recebido da Evolution API v2', () => {
    const evoPayload = {
      event: 'messages.upsert',
      instance: 'tenant_11111111_1111_4111_a111_111111111111',
      data: {
        key: {
          remoteJid: '5511999998888@s.whatsapp.net',
          fromMe: false,
          id: 'EVO_MSG_123456',
        },
        message: {
          conversation: 'Quero pedir uma pizza grande de calabresa',
        },
        pushName: 'João da Silva',
      },
    };

    const parsed = EvolutionWebhookPayloadSchema.parse(evoPayload);
    expect(parsed.event).toBe('messages.upsert');
    expect(parsed.instance).toBe('tenant_11111111_1111_4111_a111_111111111111');
  });

  it('deve validar webhook recebido do Telegram Bot API', () => {
    const tgPayload = {
      update_id: 987654321,
      message: {
        message_id: 42,
        from: {
          id: 12345678,
          is_bot: false,
          first_name: 'Maria',
          username: 'maria_silva',
        },
        chat: {
          id: 12345678,
          first_name: 'Maria',
          type: 'private',
        },
        date: 1731175200,
        text: 'Qual o cardápio de hoje?',
      },
    };

    const parsed = TelegramWebhookPayloadSchema.parse(tgPayload);
    expect(parsed.message?.text).toBe('Qual o cardápio de hoje?');
    expect(parsed.message?.chat.id).toBe(12345678);
  });

  it('SupabaseOrderAgentDataProvider expõe todos os métodos da interface OrderAgentDataProvider', () => {
    const provider = new SupabaseOrderAgentDataProvider();
    expect(typeof provider.findCustomerByPhone).toBe('function');
    expect(typeof provider.provisionCustomer).toBe('function');
    expect(typeof provider.getCatalog).toBe('function');
    expect(typeof provider.getSizesAndCrusts).toBe('function');
    expect(typeof provider.getOperatingHours).toBe('function');
    expect(typeof provider.calculateFreight).toBe('function');
    expect(typeof provider.calculatePizzaPrice).toBe('function');
    expect(typeof provider.createOfficialOrder).toBe('function');
    expect(typeof provider.getOrderStatus).toBe('function');
    expect(typeof provider.searchKnowledgeBase).toBe('function');
  });
});
