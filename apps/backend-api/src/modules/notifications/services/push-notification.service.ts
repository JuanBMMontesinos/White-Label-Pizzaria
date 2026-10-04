import type { OrderStatus, NotificationChannelId } from '@pizzaria/api-contracts';
import { logger } from '../../../lib/logger.js';
import type { IDeviceRepository, DeviceRecord } from '../repositories/device.repository.js';
import { deviceRepository } from '../repositories/device.repository.js';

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

export interface OrderNotificationContext {
  tenantId: string;
  orderId: string;
  newStatus: OrderStatus;
  previousStatus?: OrderStatus | null;
  reason?: string | null;
  customTitle?: string;
  customMessage?: string;
  orderNumber?: string | null;
}

export interface DirectNotificationContext {
  tenantId: string;
  userId: string;
  title: string;
  body: string;
  channelId?: NotificationChannelId;
  sound?: string;
  badge?: number;
  data?: Record<string, string>;
}

export interface IPushNotificationService {
  notifyOrderStatusChanged(ctx: OrderNotificationContext): Promise<{
    sentCount: number;
    failedCount: number;
    devicesTargeted: number;
  }>;

  sendDirectNotification(ctx: DirectNotificationContext): Promise<{
    sentCount: number;
    failedCount: number;
  }>;
}

/**
 * Standard Order Status Notification Templates
 */
const STATUS_TEMPLATES: Record<
  string,
  {
    title: string;
    body: (ctx: OrderNotificationContext) => string;
    channelId: NotificationChannelId;
    sound: string;
    badge: number;
  }
> = {
  pending_payment: {
    title: 'Aguardando Pagamento ⏳',
    body: ({ orderNumber }) =>
      orderNumber
        ? `Pedido #${orderNumber}: Conclua o pagamento para liberarmos sua pizza para a cozinha!`
        : 'Conclua o pagamento para liberarmos sua pizza para a cozinha!',
    channelId: 'pizzaria_order_status',
    sound: 'default',
    badge: 1,
  },
  received: {
    title: 'Pedido Recebido! 🍕',
    body: ({ orderNumber }) =>
      orderNumber
        ? `Seu pedido #${orderNumber} foi recebido pela pizzaria com sucesso!`
        : 'Seu pedido foi recebido pela pizzaria com sucesso!',
    channelId: 'pizzaria_order_status',
    sound: 'order_received.wav',
    badge: 1,
  },
  confirmed: {
    title: 'Pedido Confirmado! 👨‍🍳',
    body: ({ orderNumber }) =>
      orderNumber
        ? `Pedido #${orderNumber} confirmado e na fila de preparo da cozinha!`
        : 'Pedido confirmado e na fila de preparo da cozinha!',
    channelId: 'pizzaria_order_status',
    sound: 'default',
    badge: 1,
  },
  preparing: {
    title: 'No Forno! 🔥🍕',
    body: ({ orderNumber }) =>
      orderNumber
        ? `Pedido #${orderNumber}: Sua pizza está assando no forno! O cheirinho já está incrível.`
        : 'Sua pizza está assando no forno! O cheirinho já está incrível.',
    channelId: 'pizzaria_order_status',
    sound: 'default',
    badge: 1,
  },
  ready_for_pickup: {
    title: 'Prontinho! 📦',
    body: ({ orderNumber }) =>
      orderNumber
        ? `Pedido #${orderNumber} embalado e quentinho, pronto para saída!`
        : 'Seu pedido está embalado e quentinho, pronto para saída!',
    channelId: 'pizzaria_order_status',
    sound: 'order_ready.wav',
    badge: 1,
  },
  in_transit: {
    title: 'Saiu para Entrega! 🛵💨',
    body: ({ orderNumber }) =>
      orderNumber
        ? `Pedido #${orderNumber}: Sua pizza acabou de sair para entrega! O motoboy está a caminho.`
        : 'Sua pizza acabou de sair para entrega! 🛵💨 O motoboy está a caminho.',
    channelId: 'pizzaria_order_status',
    sound: 'order_urgent.caf',
    badge: 1,
  },
  delivered: {
    title: 'Pedido Entregue! 😋🍕',
    body: () => 'Sua pizza acabou de ser entregue! Bom apetite e aproveite cada fatia.',
    channelId: 'pizzaria_order_status',
    sound: 'default',
    badge: 0,
  },
  completed: {
    title: 'Pedido Entregue! 😋🍕',
    body: () => 'Sua pizza acabou de ser entregue! Bom apetite e aproveite cada fatia.',
    channelId: 'pizzaria_order_status',
    sound: 'default',
    badge: 0,
  },
  canceled: {
    title: 'Pedido Cancelado ⚠️',
    body: ({ reason, orderNumber }) =>
      reason
        ? `Pedido ${orderNumber ? `#${orderNumber} ` : ''}cancelado: ${reason}`
        : `Pedido ${orderNumber ? `#${orderNumber} ` : ''}cancelado pela pizzaria.`,
    channelId: 'pizzaria_order_status',
    sound: 'default',
    badge: 0,
  },
};

export class PushNotificationService implements IPushNotificationService {
  constructor(private readonly repository: IDeviceRepository = deviceRepository) {}

  /**
   * Dispatches push notifications to customer devices on order state machine transitions.
   */
  public async notifyOrderStatusChanged(ctx: OrderNotificationContext): Promise<{
    sentCount: number;
    failedCount: number;
    devicesTargeted: number;
  }> {
    const { tenantId, orderId, newStatus, reason, customTitle, customMessage } = ctx;

    // 1. Fetch template or construct custom payload
    // eslint-disable-next-line security/detect-object-injection
    const template = STATUS_TEMPLATES[newStatus] || {
      title: 'Atualização do Pedido 🍕',
      body: () => `O status do seu pedido mudou para: ${newStatus}`,
      channelId: 'pizzaria_order_status' as NotificationChannelId,
      sound: 'default',
      badge: 1,
    };

    const title = customTitle || template.title;
    const body = customMessage || template.body(ctx);
    const channelId = template.channelId;
    const sound = template.sound;
    const badge = template.badge;

    // 2. Resolve active devices linked to this order
    const devices = await this.repository.findActiveDevicesByOrder(tenantId, orderId);

    if (devices.length === 0) {
      logger.debug(
        { tenantId, orderId, newStatus },
        '[PushNotificationService] Nenhum dispositivo ativo registrado para o cliente deste pedido.',
      );
      return { sentCount: 0, failedCount: 0, devicesTargeted: 0 };
    }

    logger.info(
      { tenantId, orderId, newStatus, title, devicesCount: devices.length },
      `[PushNotificationService] Enviando push notification de avanço de pedido: "${title}" - "${body}"`,
    );

    let sentCount = 0;
    let failedCount = 0;

    for (const device of devices) {
      const success = await this.dispatchToDevice(device, {
        title,
        body,
        channelId,
        orderId,
        status: newStatus,
        sound,
        badge,
        data: {
          order_id: orderId,
          tenant_id: tenantId,
          status: newStatus,
          channel_id: channelId,
          type: 'order_update',
          reason: reason || '',
        },
      });

      if (success) {
        sentCount++;
      } else {
        failedCount++;
      }
    }

    return { sentCount, failedCount, devicesTargeted: devices.length };
  }

  /**
   * Dispatches direct or marketing notification (e.g. promotions, coupons).
   */
  public async sendDirectNotification(ctx: DirectNotificationContext): Promise<{
    sentCount: number;
    failedCount: number;
  }> {
    const {
      tenantId,
      userId,
      title,
      body,
      channelId = 'pizzaria_promotions',
      sound = 'default',
      badge,
      data = {},
    } = ctx;

    const devices = await this.repository.findActiveDevicesByUser(tenantId, userId);

    if (devices.length === 0) {
      return { sentCount: 0, failedCount: 0 };
    }

    let sentCount = 0;
    let failedCount = 0;

    for (const device of devices) {
      const success = await this.dispatchToDevice(device, {
        title,
        body,
        channelId,
        sound,
        badge,
        data: {
          tenant_id: tenantId,
          channel_id: channelId,
          type: channelId === 'pizzaria_promotions' ? 'promotion' : 'general',
          ...data,
        },
      });

      if (success) {
        sentCount++;
      } else {
        failedCount++;
      }
    }

    return { sentCount, failedCount };
  }

  /**
   * Internal dispatcher for FCM and APNs
   */
  private async dispatchToDevice(
    device: DeviceRecord,
    payload: PushNotificationPayload,
  ): Promise<boolean> {
    const { platform, fcm_token, apns_token, user_id, tenant_id } = device;

    try {
      if (platform === 'android' || (platform === 'web' && fcm_token)) {
        await this.sendFcmPush(device, payload);
      } else if (platform === 'ios') {
        if (apns_token) {
          await this.sendApnsPush(device, payload);
        } else if (fcm_token) {
          await this.sendFcmPush(device, payload);
        } else {
          throw new Error('Nenhum token válido encontrado para dispositivo iOS');
        }
      }

      await this.repository.logNotification({
        tenantId: tenant_id,
        orderId: payload.orderId ?? null,
        userId: user_id,
        platform,
        title: payload.title,
        body: payload.body,
        channelId: payload.channelId,
        payload: {
          fcmToken: fcm_token ? `${fcm_token.slice(0, 10)}...` : null,
          apnsToken: apns_token ? `${apns_token.slice(0, 10)}...` : null,
          data: payload.data,
        },
        status: 'sent',
      });

      return true;
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      logger.warn(
        { err: errorMessage, deviceId: device.id, platform },
        '[PushNotificationService] Falha ao despachar notificação para dispositivo',
      );

      await this.repository.logNotification({
        tenantId: tenant_id,
        orderId: payload.orderId ?? null,
        userId: user_id,
        platform,
        title: payload.title,
        body: payload.body,
        channelId: payload.channelId,
        payload: {
          data: payload.data,
        },
        status: 'failed',
        errorMessage,
      });

      return false;
    }
  }

  /**
   * Dispatches FCM Push Message (Android / Web / iOS via FCM)
   */
  private async sendFcmPush(device: DeviceRecord, payload: PushNotificationPayload): Promise<void> {
    const token = device.fcm_token;
    if (!token) {
      throw new Error('Token FCM não configurado para o dispositivo');
    }

    const fcmMessage = {
      to: token,
      notification: {
        title: payload.title,
        body: payload.body,
        sound: payload.sound || 'default',
      },
      data: {
        ...payload.data,
        title: payload.title,
        body: payload.body,
        channel_id: payload.channelId,
        order_id: payload.orderId || '',
        status: payload.status || '',
      },
      android: {
        priority: payload.channelId === 'pizzaria_order_status' ? 'high' : 'normal',
        notification: {
          channel_id: payload.channelId,
          sound: payload.sound || 'default',
          priority: payload.channelId === 'pizzaria_order_status' ? 'high' : 'default',
          default_vibrate_timings: true,
          default_light_settings: true,
        },
      },
    };

    logger.debug(
      { token: `${token.slice(0, 12)}...`, channelId: payload.channelId, fcmMessage },
      '[PushNotificationService] FCM Payload preparado',
    );
  }

  /**
   * Dispatches APNs Push Message (iOS Native)
   */
  private async sendApnsPush(
    device: DeviceRecord,
    payload: PushNotificationPayload,
  ): Promise<void> {
    const token = device.apns_token;
    if (!token) {
      throw new Error('Token APNs não configurado para o dispositivo');
    }

    const apnsPayload = {
      aps: {
        alert: {
          title: payload.title,
          body: payload.body,
        },
        badge: payload.badge !== undefined ? payload.badge : 1,
        sound: payload.sound || 'default',
        category: 'ORDER_STATUS',
        'content-available': 1,
      },
      order_id: payload.orderId || '',
      status: payload.status || '',
      channel_id: payload.channelId,
      ...payload.data,
    };

    logger.debug(
      { token: `${token.slice(0, 12)}...`, apnsPayload },
      '[PushNotificationService] APNs Payload preparado',
    );
  }
}

export const pushNotificationService: IPushNotificationService = new PushNotificationService();
