import { supabaseAdmin } from '../../../lib/supabase.js';
import type { Database, PaymentMethod, PaymentStatus, OrderStatus } from '@pizzaria/database';
import type { TenantPaymentConfig, PaymentGatewayType } from '../domain/payment-types.js';
import { env } from '../../../config/env.js';
import { encryptAesGcm, decryptAesGcm } from '@pizzaria/security';
import { logger } from '../../../lib/logger.js';

export type PaymentRow = Database['public']['Tables']['payments']['Row'];
export type PaymentInsert = Database['public']['Tables']['payments']['Insert'];
export type ProcessedEventRow = Database['public']['Tables']['processed_events']['Row'];

export interface IPaymentRepository {
  getTenantPaymentConfig(tenantId: string): Promise<TenantPaymentConfig>;
  updateTenantPaymentConfig(tenantId: string, config: Partial<TenantPaymentConfig>): Promise<void>;
  createPayment(paymentData: PaymentInsert): Promise<PaymentRow>;
  updatePaymentStatus(
    paymentId: string,
    status: PaymentStatus,
    paidAt?: string | null,
    metadata?: Record<string, unknown>,
  ): Promise<void>;
  findPaymentById(paymentId: string): Promise<PaymentRow | null>;
  findPaymentByOrderId(tenantId: string, orderId: string): Promise<PaymentRow | null>;
  findPaymentByExternalReference(
    gateway: string,
    externalReference: string,
  ): Promise<PaymentRow | null>;
  isEventProcessed(gateway: string, eventId: string): Promise<boolean>;
  recordProcessedEvent(params: {
    eventId: string;
    gateway: string;
    eventType: string;
    payloadHash: string;
  }): Promise<void>;
  findOrderForPayment(
    tenantId: string,
    orderId: string,
  ): Promise<{
    id: string;
    tenantId: string;
    totalAmount: number;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    customerName: string | null;
    customerPhone: string | null;
  } | null>;
  transitionOrderToReceived(tenantId: string, orderId: string, reason?: string): Promise<void>;
}

export class PaymentRepository implements IPaymentRepository {
  /**
   * Fetches tenant settings including split rules and encrypted gateway credentials
   */
  public async getTenantPaymentConfig(tenantId: string): Promise<TenantPaymentConfig> {
    const { data, error } = await supabaseAdmin
      .from('tenant_settings')
      .select(
        'saas_fee_type, saas_fee_fixed, saas_fee_percent, mp_access_token_encrypted, mp_public_key, stripe_account_id, payment_gateway_preferred, gateway_settings_json',
      )
      .eq('tenant_id', tenantId)
      .single();

    if (error || !data) {
      // Default standard configuration if tenant settings are missing
      return {
        tenantId,
        saasFeeType: 'fixed',
        saasFeeFixed: 0.75,
        saasFeePercent: 0.02,
        mpAccessToken: null,
        mpPublicKey: null,
        stripeAccountId: null,
        paymentGatewayPreferred: 'mercadopago',
      };
    }

    let decryptedMpToken: string | null = null;
    if (data.mp_access_token_encrypted) {
      try {
        const parsedEncrypted = JSON.parse(data.mp_access_token_encrypted);
        decryptedMpToken = decryptAesGcm(parsedEncrypted, env.PLATFORM_ENCRYPTION_KEY);
      } catch (err) {
        logger.warn(
          { err, tenantId },
          'Falha ao descriptografar token Mercado Pago do tenant, utilizando valor raw se texto',
        );
        decryptedMpToken = data.mp_access_token_encrypted;
      }
    }

    return {
      tenantId,
      saasFeeType: (data.saas_fee_type as 'fixed' | 'percentage' | 'hybrid') || 'fixed',
      saasFeeFixed: Number(data.saas_fee_fixed ?? 0.75),
      saasFeePercent: Number(data.saas_fee_percent ?? 0.02),
      mpAccessToken: decryptedMpToken,
      mpPublicKey: data.mp_public_key,
      stripeAccountId: data.stripe_account_id,
      paymentGatewayPreferred:
        (data.payment_gateway_preferred as PaymentGatewayType) || 'mercadopago',
      gatewaySettingsJson: (data.gateway_settings_json as Record<string, unknown>) || {},
    };
  }

  public async updateTenantPaymentConfig(
    tenantId: string,
    config: Partial<TenantPaymentConfig>,
  ): Promise<void> {
    const updatePayload: Database['public']['Tables']['tenant_settings']['Update'] = {};

    if (config.saasFeeType !== undefined) updatePayload.saas_fee_type = config.saasFeeType;
    if (config.saasFeeFixed !== undefined) updatePayload.saas_fee_fixed = config.saasFeeFixed;
    if (config.saasFeePercent !== undefined) updatePayload.saas_fee_percent = config.saasFeePercent;
    if (config.mpPublicKey !== undefined) updatePayload.mp_public_key = config.mpPublicKey;
    if (config.stripeAccountId !== undefined)
      updatePayload.stripe_account_id = config.stripeAccountId;
    if (config.paymentGatewayPreferred !== undefined) {
      updatePayload.payment_gateway_preferred = config.paymentGatewayPreferred;
    }
    if (config.gatewaySettingsJson !== undefined) {
      updatePayload.gateway_settings_json =
        config.gatewaySettingsJson as unknown as Database['public']['Tables']['tenant_settings']['Update']['gateway_settings_json'];
    }

    if (config.mpAccessToken !== undefined) {
      if (config.mpAccessToken) {
        const encrypted = encryptAesGcm(config.mpAccessToken, env.PLATFORM_ENCRYPTION_KEY);
        updatePayload.mp_access_token_encrypted = JSON.stringify(encrypted);
      } else {
        updatePayload.mp_access_token_encrypted = null;
      }
    }

    await supabaseAdmin.from('tenant_settings').update(updatePayload).eq('tenant_id', tenantId);
  }

  public async createPayment(paymentData: PaymentInsert): Promise<PaymentRow> {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .insert(paymentData)
      .select()
      .single();

    if (error || !data) {
      throw new Error(`Falha ao registrar pagamento no banco: ${error?.message}`);
    }

    return data;
  }

  public async updatePaymentStatus(
    paymentId: string,
    status: PaymentStatus,
    paidAt?: string | null,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    const updatePayload: Database['public']['Tables']['payments']['Update'] = {
      status,
      updated_at: new Date().toISOString(),
    };

    if (paidAt !== undefined) {
      updatePayload.paid_at = paidAt;
    }

    if (metadata) {
      updatePayload.gateway_metadata =
        metadata as unknown as Database['public']['Tables']['payments']['Update']['gateway_metadata'];
    }

    await supabaseAdmin.from('payments').update(updatePayload).eq('id', paymentId);
  }

  public async findPaymentById(paymentId: string): Promise<PaymentRow | null> {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .single();

    if (error || !data) return null;
    return data;
  }

  public async findPaymentByOrderId(tenantId: string, orderId: string): Promise<PaymentRow | null> {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('order_id', orderId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    return data;
  }

  public async findPaymentByExternalReference(
    gateway: string,
    externalReference: string,
  ): Promise<PaymentRow | null> {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('gateway', gateway)
      .eq('external_reference', externalReference)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    return data;
  }

  /**
   * Check if webhook event was already processed (Replay Protection & Idempotency)
   */
  public async isEventProcessed(gateway: string, eventId: string): Promise<boolean> {
    const { data, error } = await supabaseAdmin
      .from('processed_events')
      .select('id')
      .eq('gateway', gateway)
      .eq('event_id', eventId)
      .maybeSingle();

    if (error) {
      logger.error({ error, gateway, eventId }, 'Erro ao checar evento processado');
      return false;
    }

    return !!data;
  }

  public async recordProcessedEvent(params: {
    eventId: string;
    gateway: string;
    eventType: string;
    payloadHash: string;
  }): Promise<void> {
    const { eventId, gateway, eventType, payloadHash } = params;

    await supabaseAdmin.from('processed_events').insert({
      event_id: eventId,
      gateway,
      event_type: eventType,
      payload_hash: payloadHash,
      processed_at: new Date().toISOString(),
    });
  }

  public async findOrderForPayment(
    tenantId: string,
    orderId: string,
  ): Promise<{
    id: string;
    tenantId: string;
    totalAmount: number;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    customerName: string | null;
    customerPhone: string | null;
  } | null> {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select(
        'id, tenant_id, total_amount, status, payment_status, payment_method, customer_name, customer_phone',
      )
      .eq('tenant_id', tenantId)
      .eq('id', orderId)
      .single();

    if (error || !data) return null;

    return {
      id: data.id,
      tenantId: data.tenant_id,
      totalAmount: Number(data.total_amount),
      status: data.status,
      paymentStatus: data.payment_status,
      paymentMethod: data.payment_method,
      customerName: data.customer_name,
      customerPhone: data.customer_phone,
    };
  }

  /**
   * Transitions order status from pending_payment to received upon payment confirmation
   */
  public async transitionOrderToReceived(
    tenantId: string,
    orderId: string,
    reason = 'Pagamento aprovado via Webhook',
  ): Promise<void> {
    const nowIso = new Date().toISOString();

    // 1. Update order status and payment_status to 'paid'
    const { error: updateError } = await supabaseAdmin
      .from('orders')
      .update({
        status: 'received',
        payment_status: 'paid',
        updated_at: nowIso,
      })
      .eq('tenant_id', tenantId)
      .eq('id', orderId);

    if (updateError) {
      throw new Error(`Erro ao atualizar pedido após pagamento: ${updateError.message}`);
    }

    // 2. Audit transition in order_status_history
    await supabaseAdmin.from('order_status_history').insert({
      order_id: orderId,
      tenant_id: tenantId,
      from_status: 'pending_payment',
      to_status: 'received',
      changed_by: null, // System / Gateway
      reason,
      created_at: nowIso,
    });
  }
}

export const paymentRepository = new PaymentRepository();
