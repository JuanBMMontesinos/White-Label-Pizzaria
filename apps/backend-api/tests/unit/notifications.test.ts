import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PushNotificationService } from '../../src/modules/notifications/services/push-notification.service.js';
import type {
  IDeviceRepository,
  DeviceRecord,
} from '../../src/modules/notifications/repositories/device.repository.js';
import { RegisterDeviceSchema, UnregisterDeviceSchema } from '@pizzaria/api-contracts';

describe('Unit: PushNotificationService - Disparo de Notificações Push Nativas', () => {
  let mockDeviceRepo: IDeviceRepository;
  let pushService: PushNotificationService;

  const mockDevices: DeviceRecord[] = [
    {
      id: 'dev-android-1',
      tenant_id: 'tenant-123',
      user_id: 'user-456',
      platform: 'android',
      fcm_token: 'fcm-token-test-123',
      apns_token: null,
      device_name: 'Pixel 8',
      device_model: 'Google Pixel',
      os_version: '14',
      app_version: '1.0.0',
      is_active: true,
      last_active_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: 'dev-ios-1',
      tenant_id: 'tenant-123',
      user_id: 'user-456',
      platform: 'ios',
      fcm_token: null,
      apns_token: 'apns-token-test-456',
      device_name: 'iPhone 15 Pro',
      device_model: 'iPhone16,1',
      os_version: '17.5',
      app_version: '1.0.0',
      is_active: true,
      last_active_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];

  beforeEach(() => {
    mockDeviceRepo = {
      registerDevice: vi.fn(),
      unregisterDevice: vi.fn().mockResolvedValue(true),
      findActiveDevicesByUser: vi.fn().mockResolvedValue(mockDevices),
      findActiveDevicesByOrder: vi.fn().mockResolvedValue(mockDevices),
      logNotification: vi.fn().mockResolvedValue(undefined),
    };

    pushService = new PushNotificationService(mockDeviceRepo);
  });

  it('deve disparar push com mensagem "Sua pizza acabou de sair para entrega! 🛵💨" no status in_transit', async () => {
    const result = await pushService.notifyOrderStatusChanged({
      tenantId: 'tenant-123',
      orderId: 'order-789',
      newStatus: 'in_transit',
      previousStatus: 'ready_for_pickup',
      orderNumber: '1042',
    });

    expect(result.sentCount).toBe(2);
    expect(result.devicesTargeted).toBe(2);
    expect(result.failedCount).toBe(0);

    // Verify notification log called twice (once for Android FCM, once for iOS APNs)
    expect(mockDeviceRepo.logNotification).toHaveBeenCalledTimes(2);

    const logCalls = vi.mocked(mockDeviceRepo.logNotification).mock.calls;
    expect(logCalls[0]![0].title).toBe('Saiu para Entrega! 🛵💨');
    expect(logCalls[0]![0].body).toContain('Sua pizza acabou de sair para entrega!');
    expect(logCalls[0]![0].channelId).toBe('pizzaria_order_status');
    expect(logCalls[0]![0].status).toBe('sent');
  });

  it('deve disparar push de "No Forno! 🔥🍕" quando status for preparing', async () => {
    const result = await pushService.notifyOrderStatusChanged({
      tenantId: 'tenant-123',
      orderId: 'order-789',
      newStatus: 'preparing',
      previousStatus: 'confirmed',
    });

    expect(result.sentCount).toBe(2);
    const logCalls = vi.mocked(mockDeviceRepo.logNotification).mock.calls;
    expect(logCalls[0]![0].title).toBe('No Forno! 🔥🍕');
    expect(logCalls[0]![0].body).toContain('assando no forno');
  });

  it('deve incluir o motivo do cancelamento quando pedido for canceled', async () => {
    const result = await pushService.notifyOrderStatusChanged({
      tenantId: 'tenant-123',
      orderId: 'order-789',
      newStatus: 'canceled',
      reason: 'Cliente solicitou alteração de endereço',
    });

    expect(result.sentCount).toBe(2);
    const logCalls = vi.mocked(mockDeviceRepo.logNotification).mock.calls;
    expect(logCalls[0]![0].title).toBe('Pedido Cancelado ⚠️');
    expect(logCalls[0]![0].body).toContain('Cliente solicitou alteração de endereço');
  });

  it('deve categorizar notificações de promoções no canal pizzaria_promotions', async () => {
    const result = await pushService.sendDirectNotification({
      tenantId: 'tenant-123',
      userId: 'user-456',
      title: 'Cupom de 20% OFF! 🍕🎉',
      body: 'Use o cupom QUEROPIZZA na sua próxima compra.',
      channelId: 'pizzaria_promotions',
    });

    expect(result.sentCount).toBe(2);
    const logCalls = vi.mocked(mockDeviceRepo.logNotification).mock.calls;
    expect(logCalls[0]![0].channelId).toBe('pizzaria_promotions');
  });

  it('deve retornar 0 enviados quando nenhum dispositivo ativo estiver registrado', async () => {
    vi.mocked(mockDeviceRepo.findActiveDevicesByOrder).mockResolvedValueOnce([]);

    const result = await pushService.notifyOrderStatusChanged({
      tenantId: 'tenant-123',
      orderId: 'order-sem-device',
      newStatus: 'in_transit',
    });

    expect(result.sentCount).toBe(0);
    expect(result.devicesTargeted).toBe(0);
    expect(mockDeviceRepo.logNotification).not.toHaveBeenCalled();
  });
});

describe('Unit: Zod Validation Schemas - Dispositivos e Push', () => {
  it('valida registro de dispositivo Android com FCM token', () => {
    const valid = RegisterDeviceSchema.parse({
      platform: 'android',
      fcmToken: 'fcm_valid_token_123',
      deviceName: 'Samsung S24',
      osVersion: '14',
    });

    expect(valid.platform).toBe('android');
    expect(valid.fcmToken).toBe('fcm_valid_token_123');
  });

  it('valida registro de dispositivo iOS com APNs token', () => {
    const valid = RegisterDeviceSchema.parse({
      platform: 'ios',
      apnsToken: 'apns_valid_token_456',
      deviceName: 'iPhone 15',
      appVersion: '1.0.0',
    });

    expect(valid.platform).toBe('ios');
    expect(valid.apnsToken).toBe('apns_valid_token_456');
  });

  it('rejeita registro se nenhum token (fcmToken ou apnsToken) for informado', () => {
    expect(() =>
      RegisterDeviceSchema.parse({
        platform: 'android',
        deviceName: 'Generic Device',
      }),
    ).toThrow();
  });

  it('valida unregister payload com token', () => {
    const valid = UnregisterDeviceSchema.parse({
      token: 'fcm_token_to_remove',
    });
    expect(valid.token).toBe('fcm_token_to_remove');
  });

  it('rejeita unregister com token vazio', () => {
    expect(() =>
      UnregisterDeviceSchema.parse({
        token: '  ',
      }),
    ).toThrow();
  });
});
