import type { DevicePlatform } from '@pizzaria/api-contracts';
import { supabaseAdmin } from '../../../lib/supabase.js';
import { logger } from '../../../lib/logger.js';

export interface DeviceRecord {
  id: string;
  user_id: string;
  tenant_id: string;
  platform: DevicePlatform;
  fcm_token: string | null;
  apns_token: string | null;
  device_name: string | null;
  device_model: string | null;
  os_version: string | null;
  app_version: string | null;
  is_active: boolean;
  last_active_at: string;
  created_at: string;
  updated_at: string;
}

export interface IDeviceRepository {
  registerDevice(params: {
    tenantId: string;
    userId: string;
    platform: DevicePlatform;
    fcmToken?: string | null;
    apnsToken?: string | null;
    deviceName?: string | null;
    deviceModel?: string | null;
    osVersion?: string | null;
    appVersion?: string | null;
  }): Promise<DeviceRecord>;

  unregisterDevice(params: { tenantId: string; userId?: string; token: string }): Promise<boolean>;

  findActiveDevicesByUser(tenantId: string, userId: string): Promise<DeviceRecord[]>;

  findActiveDevicesByOrder(tenantId: string, orderId: string): Promise<DeviceRecord[]>;

  logNotification(params: {
    tenantId: string;
    orderId?: string | null;
    userId: string;
    platform: string;
    title: string;
    body: string;
    channelId: string;
    payload: Record<string, unknown>;
    status: 'sent' | 'failed' | 'delivered';
    errorMessage?: string | null;
  }): Promise<void>;
}

export class DeviceRepository implements IDeviceRepository {
  public async registerDevice(params: {
    tenantId: string;
    userId: string;
    platform: DevicePlatform;
    fcmToken?: string | null;
    apnsToken?: string | null;
    deviceName?: string | null;
    deviceModel?: string | null;
    osVersion?: string | null;
    appVersion?: string | null;
  }): Promise<DeviceRecord> {
    const {
      tenantId,
      userId,
      platform,
      fcmToken = null,
      apnsToken = null,
      deviceName = null,
      deviceModel = null,
      osVersion = null,
      appVersion = null,
    } = params;

    const now = new Date().toISOString();

    // 1. Search for existing device record by user, tenant, and matching token
    let query = supabaseAdmin
      .from('user_devices')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('user_id', userId);

    if (fcmToken) {
      query = query.eq('fcm_token', fcmToken);
    } else if (apnsToken) {
      query = query.eq('apns_token', apnsToken);
    }

    const { data: existingDevices, error: selectError } = await query;

    if (selectError) {
      logger.error(
        { err: selectError, tenantId, userId },
        '[DeviceRepository] Erro ao consultar dispositivo existente',
      );
    }

    const existing = existingDevices && existingDevices.length > 0 ? existingDevices[0] : null;

    if (existing) {
      // Update existing device
      const { data: updated, error: updateError } = await supabaseAdmin
        .from('user_devices')
        .update({
          platform,
          fcm_token: fcmToken ?? existing.fcm_token,
          apns_token: apnsToken ?? existing.apns_token,
          device_name: deviceName ?? existing.device_name,
          device_model: deviceModel ?? existing.device_model,
          os_version: osVersion ?? existing.os_version,
          app_version: appVersion ?? existing.app_version,
          is_active: true,
          last_active_at: now,
          updated_at: now,
        })
        .eq('id', existing.id)
        .select('*')
        .single();

      if (updateError || !updated) {
        logger.error(
          { err: updateError, deviceId: existing.id },
          '[DeviceRepository] Erro ao atualizar token de dispositivo',
        );
        throw new Error(
          updateError?.message || 'Falha ao atualizar token do dispositivo no banco de dados',
        );
      }

      return updated as DeviceRecord;
    }

    // Insert new device
    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('user_devices')
      .insert({
        tenant_id: tenantId,
        user_id: userId,
        platform,
        fcm_token: fcmToken,
        apns_token: apnsToken,
        device_name: deviceName,
        device_model: deviceModel,
        os_version: osVersion,
        app_version: appVersion,
        is_active: true,
        last_active_at: now,
        created_at: now,
        updated_at: now,
      })
      .select('*')
      .single();

    if (insertError || !inserted) {
      logger.error(
        { err: insertError, tenantId, userId },
        '[DeviceRepository] Erro ao registrar novo dispositivo',
      );
      throw new Error(
        insertError?.message || 'Falha ao registrar novo dispositivo no banco de dados',
      );
    }

    return inserted as DeviceRecord;
  }

  public async unregisterDevice(params: {
    tenantId: string;
    userId?: string;
    token: string;
  }): Promise<boolean> {
    const { tenantId, userId, token } = params;
    const now = new Date().toISOString();

    let query = supabaseAdmin
      .from('user_devices')
      .update({
        is_active: false,
        updated_at: now,
      })
      .eq('tenant_id', tenantId)
      .or(`fcm_token.eq.${token},apns_token.eq.${token}`);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { error } = await query;
    if (error) {
      logger.error(
        { err: error, tenantId, token },
        '[DeviceRepository] Erro ao desativar token de dispositivo',
      );
      return false;
    }

    return true;
  }

  public async findActiveDevicesByUser(tenantId: string, userId: string): Promise<DeviceRecord[]> {
    const { data, error } = await supabaseAdmin
      .from('user_devices')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('user_id', userId)
      .eq('is_active', true);

    if (error) {
      logger.error(
        { err: error, tenantId, userId },
        '[DeviceRepository] Erro ao buscar dispositivos ativos do usuário',
      );
      return [];
    }

    return (data as DeviceRecord[]) || [];
  }

  public async findActiveDevicesByOrder(
    tenantId: string,
    orderId: string,
  ): Promise<DeviceRecord[]> {
    // 1. Fetch order customer profile
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('customer_profile_id')
      .eq('tenant_id', tenantId)
      .eq('id', orderId)
      .maybeSingle();

    if (orderError || !order?.customer_profile_id) {
      return [];
    }

    return this.findActiveDevicesByUser(tenantId, order.customer_profile_id);
  }

  public async logNotification(params: {
    tenantId: string;
    orderId?: string | null;
    userId: string;
    platform: string;
    title: string;
    body: string;
    channelId: string;
    payload: Record<string, unknown>;
    status: 'sent' | 'failed' | 'delivered';
    errorMessage?: string | null;
  }): Promise<void> {
    try {
      await supabaseAdmin.from('notification_logs').insert({
        tenant_id: params.tenantId,
        order_id: params.orderId ?? null,
        user_id: params.userId,
        platform: params.platform,
        title: params.title,
        body: params.body,
        channel_id: params.channelId,
        payload: JSON.stringify(params.payload),
        status: params.status,
        error_message: params.errorMessage ?? null,
        created_at: new Date().toISOString(),
      });
    } catch (err) {
      logger.warn(
        { err },
        '[DeviceRepository] Falha ao registrar log de notificação (não impeditivo)',
      );
    }
  }
}

export const deviceRepository: IDeviceRepository = new DeviceRepository();
