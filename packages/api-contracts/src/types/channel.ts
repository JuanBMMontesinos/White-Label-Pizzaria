import type { z } from 'zod';
import type {
  ChannelConnectionStatusSchema,
  AgentToneSchema,
  TenantPublicChannelsSchema,
  TenantChannelSettingsSchema,
  UpdateTenantChannelSettingsSchema,
  EvolutionWebhookPayloadSchema,
  TelegramWebhookPayloadSchema,
  ConnectWhatsAppResponseSchema,
  AiAgentConversationSchema,
  AiAgentMessageSchema,
  SetHandoffStatusSchema,
  SendOperatorMessageSchema,
} from '../schemas/channel.js';

export type ChannelConnectionStatus = z.infer<typeof ChannelConnectionStatusSchema>;
export type AgentTone = z.infer<typeof AgentToneSchema>;
export type TenantPublicChannels = z.infer<typeof TenantPublicChannelsSchema>;
export type TenantChannelSettings = z.infer<typeof TenantChannelSettingsSchema>;
export type UpdateTenantChannelSettings = z.infer<typeof UpdateTenantChannelSettingsSchema>;
export type EvolutionWebhookPayload = z.infer<typeof EvolutionWebhookPayloadSchema>;
export type TelegramWebhookPayload = z.infer<typeof TelegramWebhookPayloadSchema>;
export type ConnectWhatsAppResponse = z.infer<typeof ConnectWhatsAppResponseSchema>;
export type AiAgentConversation = z.infer<typeof AiAgentConversationSchema>;
export type AiAgentMessage = z.infer<typeof AiAgentMessageSchema>;
export type SetHandoffStatus = z.infer<typeof SetHandoffStatusSchema>;
export type SendOperatorMessage = z.infer<typeof SendOperatorMessageSchema>;
