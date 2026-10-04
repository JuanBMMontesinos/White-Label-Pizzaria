import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  RegisterDeviceSchema,
  UnregisterDeviceSchema,
  SendTestNotificationSchema,
} from '@pizzaria/api-contracts';
import { deviceRepository } from '../repositories/device.repository.js';
import { pushNotificationService } from '../services/push-notification.service.js';
import { BadRequestError, UnauthorizedError } from '../../../lib/errors.js';

export class DeviceController {
  /**
   * POST /api/v1/devices
   * Saves or updates FCM / APNs device token linked to authenticated user and tenant.
   */
  public async registerDevice(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório para registro de dispositivo.');
    }

    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Usuário autenticado é obrigatório para registrar dispositivo.');
    }

    const validatedPayload = RegisterDeviceSchema.parse(req.body);

    const device = await deviceRepository.registerDevice({
      tenantId,
      userId,
      platform: validatedPayload.platform,
      fcmToken: validatedPayload.fcmToken,
      apnsToken: validatedPayload.apnsToken,
      deviceName: validatedPayload.deviceName,
      deviceModel: validatedPayload.deviceModel,
      osVersion: validatedPayload.osVersion,
      appVersion: validatedPayload.appVersion,
    });

    reply.status(200).send({
      deviceId: device.id,
      userId: device.user_id,
      tenantId: device.tenant_id,
      platform: device.platform,
      isActive: device.is_active,
      registeredAt: device.last_active_at,
      message: 'Dispositivo registrado com sucesso para notificações push.',
    });
  }

  /**
   * DELETE /api/v1/devices
   * Deactivates device token (e.g. on logout or app uninstall).
   */
  public async unregisterDevice(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const validatedPayload = UnregisterDeviceSchema.parse(req.body);

    await deviceRepository.unregisterDevice({
      tenantId,
      userId: req.user?.id,
      token: validatedPayload.token,
    });

    reply.status(200).send({
      success: true,
      message: 'Dispositivo desativado com sucesso.',
    });
  }

  /**
   * POST /api/v1/notifications/test
   * Dispatches a test push notification to user's registered devices.
   */
  public async sendTestNotification(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Autenticação necessária.');
    }

    const validatedPayload = SendTestNotificationSchema.parse(req.body);

    const result = await pushNotificationService.sendDirectNotification({
      tenantId,
      userId,
      title: validatedPayload.title,
      body: validatedPayload.body,
      channelId: validatedPayload.channelId,
      data: validatedPayload.data,
    });

    reply.status(200).send({
      message: 'Teste de notificação push executado.',
      ...result,
    });
  }
}

export const deviceController = new DeviceController();
