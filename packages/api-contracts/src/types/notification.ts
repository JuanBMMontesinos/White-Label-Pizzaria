import type { z } from 'zod';
import type {
  DevicePlatformSchema,
  RegisterDeviceSchema,
  UnregisterDeviceSchema,
  NotificationChannelEnum,
  SendTestNotificationSchema,
} from '../schemas/notification.js';

export type DevicePlatform = z.infer<typeof DevicePlatformSchema>;
export type RegisterDeviceRequest = z.infer<typeof RegisterDeviceSchema>;
export type UnregisterDeviceRequest = z.infer<typeof UnregisterDeviceSchema>;
export type NotificationChannelId = z.infer<typeof NotificationChannelEnum>;
export type SendTestNotificationRequest = z.infer<typeof SendTestNotificationSchema>;

export interface RegisterDeviceResponse {
  deviceId: string;
  userId: string;
  tenantId: string;
  platform: DevicePlatform;
  isActive: boolean;
  registeredAt: string;
  message: string;
}

export interface UnregisterDeviceResponse {
  success: boolean;
  message: string;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  channelId: NotificationChannelId;
  orderId?: string;
  status?: string;
  badge?: number;
  sound?: string;
  data?: Record<string, string>;
}
