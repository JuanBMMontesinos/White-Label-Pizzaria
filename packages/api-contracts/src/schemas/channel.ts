import { z } from 'zod';
import { UuidSchema, PhoneSchema } from './common.js';

export const ChannelConnectionStatusSchema = z.enum([
  'disconnected',
  'qrcode',
  'connecting',
  'connected',
]);

export const AgentToneSchema = z.enum(['cordial_e_agil', 'tradicional_italiano', 'descontraido']);

export const TenantPublicChannelsSchema = z.object({
  tenantId: UuidSchema,
  tenantSlug: z.string(),
  businessName: z.string(),
  whatsappEnabled: z.boolean(),
  whatsappPhoneNumber: z.string().nullable().optional(),
  whatsappPhoneNumberClean: z.string().nullable().optional(),
  telegramEnabled: z.boolean(),
  telegramBotUsername: z.string().nullable().optional(),
  agentName: z.string(),
  agentWelcomeMessage: z.string().nullable().optional(),
  agentTone: AgentToneSchema,
  allowAiOrders: z.boolean(),
});

export const TenantChannelSettingsSchema = z.object({
  id: UuidSchema,
  tenantId: UuidSchema,
  whatsappEnabled: z.boolean(),
  whatsappPhoneNumber: z.string().nullable().optional(),
  whatsappPhoneNumberClean: z.string().nullable().optional(),
  whatsappInstanceName: z.string().nullable().optional(),
  whatsappConnectionStatus: ChannelConnectionStatusSchema,
  whatsappQrcodeBase64: z.string().nullable().optional(),
  telegramEnabled: z.boolean(),
  telegramBotToken: z.string().nullable().optional(),
  telegramBotUsername: z.string().nullable().optional(),
  telegramConnectionStatus: ChannelConnectionStatusSchema,
  agentName: z.string(),
  agentWelcomeMessage: z.string().nullable().optional(),
  agentTone: AgentToneSchema,
  agentAutoHandoffMinutes: z.number().int().min(1).max(60),
  proactiveOrderUpdates: z.boolean(),
  allowAiOrders: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const UpdateTenantChannelSettingsSchema = z.object({
  whatsappEnabled: z.boolean().optional(),
  whatsappPhoneNumber: PhoneSchema.nullable().optional(),
  telegramEnabled: z.boolean().optional(),
  telegramBotToken: z.string().min(10).max(120).nullable().optional(),
  telegramBotUsername: z.string().min(3).max(64).nullable().optional(),
  agentName: z.string().min(2).max(40).optional(),
  agentWelcomeMessage: z.string().max(500).nullable().optional(),
  agentTone: AgentToneSchema.optional(),
  agentAutoHandoffMinutes: z.number().int().min(1).max(60).optional(),
  proactiveOrderUpdates: z.boolean().optional(),
  allowAiOrders: z.boolean().optional(),
});

export const EvolutionWebhookPayloadSchema = z.object({
  event: z.string(),
  instance: z.string(),
  data: z.record(z.unknown()).optional(),
  destination: z.string().optional(),
  date_time: z.string().optional(),
  sender: z.string().optional(),
  apikey: z.string().optional(),
});

export const TelegramWebhookPayloadSchema = z.object({
  update_id: z.number(),
  message: z
    .object({
      message_id: z.number(),
      from: z
        .object({
          id: z.number(),
          is_bot: z.boolean().optional(),
          first_name: z.string().optional(),
          last_name: z.string().optional(),
          username: z.string().optional(),
        })
        .optional(),
      chat: z.object({
        id: z.number(),
        first_name: z.string().optional(),
        username: z.string().optional(),
        type: z.string().optional(),
      }),
      date: z.number(),
      text: z.string().optional(),
    })
    .optional(),
});
