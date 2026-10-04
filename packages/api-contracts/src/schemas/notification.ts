import { z } from 'zod';

export const DevicePlatformSchema = z.enum(['android', 'ios', 'web']);

export const RegisterDeviceSchema = z
  .object({
    platform: DevicePlatformSchema,
    fcmToken: z.string().trim().min(1).optional().nullable(),
    apnsToken: z.string().trim().min(1).optional().nullable(),
    deviceName: z.string().trim().max(100).optional().nullable(),
    deviceModel: z.string().trim().max(100).optional().nullable(),
    osVersion: z.string().trim().max(50).optional().nullable(),
    appVersion: z.string().trim().max(50).optional().nullable(),
  })
  .refine((data) => Boolean(data.fcmToken || data.apnsToken), {
    message: 'Ao menos um token (fcmToken ou apnsToken) deve ser fornecido.',
    path: ['fcmToken'],
  });

export const UnregisterDeviceSchema = z.object({
  token: z.string().trim().min(1, 'Token do dispositivo é obrigatório.'),
});

export const NotificationChannelEnum = z.enum(['pizzaria_order_status', 'pizzaria_promotions']);

export const SendTestNotificationSchema = z.object({
  title: z.string().trim().min(1, 'Título é obrigatório.'),
  body: z.string().trim().min(1, 'Mensagem é obrigatória.'),
  channelId: NotificationChannelEnum.default('pizzaria_order_status'),
  orderId: z.string().uuid('ID do pedido inválido.').optional(),
  data: z.record(z.string()).optional(),
});
