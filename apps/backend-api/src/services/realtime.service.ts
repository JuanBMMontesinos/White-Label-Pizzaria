import { EventEmitter } from 'events';
import type {
  KdsEventName,
  TrackingEventName,
  KdsOrderPayload,
  ClientTrackingPayload,
  SimplifiedAddress,
  OperationalItem,
  CourierInfo,
  OrderStatus,
  OrderResponse,
} from '@pizzaria/api-contracts';
import { getKdsChannelName, getTrackingChannelName } from '@pizzaria/api-contracts';
import { supabaseAdmin } from '../lib/supabase.js';
import { logger } from '../lib/logger.js';
import type { DetailedOrder } from '../modules/orders/repositories/order.repository.js';

export interface IRealtimeService {
  publishToKds(tenantId: string, event: KdsEventName, payload: KdsOrderPayload): Promise<void>;
  publishToTracking(
    orderId: string,
    event: TrackingEventName,
    payload: ClientTrackingPayload,
  ): Promise<void>;
  subscribeKds(
    tenantId: string,
    listener: (event: KdsEventName, payload: KdsOrderPayload) => void,
  ): () => void;
  subscribeTracking(
    orderId: string,
    listener: (event: TrackingEventName, payload: ClientTrackingPayload) => void,
  ): () => void;
  sanitizeKdsPayload(
    order: DetailedOrder | OrderResponse,
    options?: {
      priority?: boolean;
      priorityReason?: string | null;
      cancellationReason?: string | null;
    },
  ): KdsOrderPayload;
  sanitizeTrackingPayload(
    order: DetailedOrder | OrderResponse,
    options?: {
      previousStatus?: OrderStatus | null;
      statusReason?: string | null;
      estimatedMinutes?: number | null;
      courier?: CourierInfo | null;
    },
  ): ClientTrackingPayload;
  removeAllListeners(): void;
}

function isDetailedOrder(input: DetailedOrder | OrderResponse): input is DetailedOrder {
  return 'order' in input;
}

export class RealtimeService implements IRealtimeService {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(200);
  }

  /**
   * Sanitiza e extrai endereço simplificado (sem dados de faturamento/CPF).
   */
  public buildSimplifiedAddress(addressRaw: unknown): SimplifiedAddress | null {
    if (!addressRaw || typeof addressRaw !== 'object') {
      return null;
    }
    const addr = addressRaw as Record<string, unknown>;
    if (!addr.street || !addr.number || !addr.neighborhood) {
      return null;
    }

    return {
      street: String(addr.street),
      number: String(addr.number),
      neighborhood: String(addr.neighborhood),
      complement: addr.complement ? String(addr.complement) : null,
      city: addr.city ? String(addr.city) : null,
    };
  }

  /**
   * Constrói Payload Seguro para o KDS (Cozinha).
   * EXCLUI ESTRITAMENTE: total_amount, subtotal, unit_price, payment_method, gateway_metadata.
   */
  public sanitizeKdsPayload(
    input: DetailedOrder | OrderResponse,
    options?: {
      priority?: boolean;
      priorityReason?: string | null;
      cancellationReason?: string | null;
    },
  ): KdsOrderPayload {
    if (isDetailedOrder(input)) {
      const order = input.order;
      const operationalItems: OperationalItem[] = input.items.map((it) => ({
        id: it.id,
        productId: it.product_id,
        productName: it.product_name ?? 'Item',
        sizeName: it.size_name ?? null,
        quantity: it.quantity,
        notes: null,
        flavors: it.flavors_json,
      }));

      const address = this.buildSimplifiedAddress(order.delivery_address_json);
      const orderNumber = order.order_number
        ? String(order.order_number)
        : `#${order.id.slice(0, 6).toUpperCase()}`;

      const priority = options?.priority ?? Boolean(order.priority);
      const priorityReason = options?.priorityReason ?? order.priority_reason ?? null;

      return {
        orderId: order.id,
        orderNumber,
        tenantId: order.tenant_id,
        status: order.status,
        priority,
        priorityReason,
        customerName: order.customer_name ?? null,
        customerNotes: order.customer_notes ?? null,
        simplifiedAddress: address,
        items: operationalItems,
        cancellationReason: options?.cancellationReason ?? null,
        createdAt: order.created_at,
        updatedAt: order.updated_at,
      };
    } else {
      const operationalItems: OperationalItem[] = input.items.map((it) => ({
        id: it.id,
        productId: it.productId,
        productName: it.productName,
        sizeName: it.sizeName ?? null,
        quantity: it.quantity,
        notes: null,
        flavors: it.flavorsJson,
      }));

      const address = this.buildSimplifiedAddress(input.deliveryAddress);
      const orderNumber = `#${input.id.slice(0, 6).toUpperCase()}`;

      return {
        orderId: input.id,
        orderNumber,
        tenantId: input.tenantId,
        status: input.status,
        priority: options?.priority ?? false,
        priorityReason: options?.priorityReason ?? null,
        customerName: input.customerName ?? null,
        customerNotes: input.customerNotes ?? null,
        simplifiedAddress: address,
        items: operationalItems,
        cancellationReason: options?.cancellationReason ?? null,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      };
    }
  }

  /**
   * Constrói Payload Seguro para o Rastreio do Cliente.
   * EXCLUI ESTRITAMENTE: dados de outros tenants, custos de saas, split, taxas internas.
   */
  public sanitizeTrackingPayload(
    input: DetailedOrder | OrderResponse,
    options?: {
      previousStatus?: OrderStatus | null;
      statusReason?: string | null;
      estimatedMinutes?: number | null;
      courier?: CourierInfo | null;
    },
  ): ClientTrackingPayload {
    const now = new Date().toISOString();

    if (isDetailedOrder(input)) {
      const order = input.order;
      const itemsSummary = input.items.map((it) => ({
        productName: it.product_name ?? 'Item',
        quantity: it.quantity,
        sizeName: it.size_name ?? null,
      }));

      const address = this.buildSimplifiedAddress(order.delivery_address_json);
      const orderNumber = order.order_number
        ? String(order.order_number)
        : `#${order.id.slice(0, 6).toUpperCase()}`;

      const estimatedMinutes = options?.estimatedMinutes ?? order.estimated_delivery_minutes ?? 35;

      let courier = options?.courier ?? null;
      if (!courier && order.courier_name) {
        courier = {
          id: order.courier_id ?? undefined,
          name: order.courier_name,
          phone: order.courier_phone ?? null,
          vehicle: order.courier_vehicle ?? null,
        };
      }

      return {
        orderId: order.id,
        orderNumber,
        tenantId: order.tenant_id,
        status: order.status,
        previousStatus: options?.previousStatus ?? null,
        statusReason: options?.statusReason ?? null,
        customerNotes: order.customer_notes ?? null,
        simplifiedAddress: address,
        items: itemsSummary,
        estimatedDeliveryMinutes: estimatedMinutes,
        estimatedDeliveryAt: order.estimated_delivery_at ?? null,
        courier,
        updatedAt: order.updated_at,
        timestamp: now,
      };
    } else {
      const itemsSummary = input.items.map((it) => ({
        productName: it.productName,
        quantity: it.quantity,
        sizeName: it.sizeName ?? null,
      }));

      const address = this.buildSimplifiedAddress(input.deliveryAddress);
      const orderNumber = `#${input.id.slice(0, 6).toUpperCase()}`;

      return {
        orderId: input.id,
        orderNumber,
        tenantId: input.tenantId,
        status: input.status,
        previousStatus: options?.previousStatus ?? null,
        statusReason: options?.statusReason ?? null,
        customerNotes: input.customerNotes ?? null,
        simplifiedAddress: address,
        items: itemsSummary,
        estimatedDeliveryMinutes: options?.estimatedMinutes ?? 35,
        estimatedDeliveryAt: null,
        courier: options?.courier ?? null,
        updatedAt: input.updatedAt,
        timestamp: now,
      };
    }
  }

  /**
   * Publica evento para o Canal Cozinha/KDS: tenant:{tenant_id}:kds
   * Eventos: NEW_ORDER | ORDER_CANCELLED | ORDER_PRIORITY
   */
  public async publishToKds(
    tenantId: string,
    event: KdsEventName,
    payload: KdsOrderPayload,
  ): Promise<void> {
    const channelName = getKdsChannelName(tenantId);

    logger.info(
      {
        channel: channelName,
        event,
        orderId: payload.orderId,
        orderNumber: payload.orderNumber,
        tenantId,
      },
      '[Realtime KDS] Publicando evento operacional para a Cozinha',
    );

    // 1. Despacho no barramento de eventos interno de alta performance (latência < 5ms)
    this.emitter.emit(channelName, event, payload);
    this.emitter.emit(`${channelName}:${event}`, payload);
    this.emitter.emit('kds_all', { channel: channelName, event, payload });

    // 2. Transmissão via WebSocket do Supabase Realtime
    try {
      const channel = supabaseAdmin.channel(channelName);
      await channel.send({
        type: 'broadcast',
        event,
        payload,
      });
    } catch (err) {
      logger.warn(
        { err, channel: channelName, event },
        '[Realtime KDS] Falha no broadcast Supabase Realtime (rede offline ou fallback in-process ativo)',
      );
    }
  }

  /**
   * Publica evento para o Canal Rastreio do Cliente: order:{order_id}:tracking
   * Eventos: STATUS_CHANGED | ESTIMATED_TIME_UPDATED | COURIER_ASSIGNED
   */
  public async publishToTracking(
    orderId: string,
    event: TrackingEventName,
    payload: ClientTrackingPayload,
  ): Promise<void> {
    const channelName = getTrackingChannelName(orderId);

    logger.info(
      {
        channel: channelName,
        event,
        orderId,
        orderNumber: payload.orderNumber,
        status: payload.status,
      },
      '[Realtime Tracking] Publicando evento de rastreio para o Cliente',
    );

    // 1. Despacho no barramento de eventos interno de alta performance (latência < 5ms)
    this.emitter.emit(channelName, event, payload);
    this.emitter.emit(`${channelName}:${event}`, payload);
    this.emitter.emit('tracking_all', { channel: channelName, event, payload });

    // 2. Transmissão via WebSocket do Supabase Realtime
    try {
      const channel = supabaseAdmin.channel(channelName);
      await channel.send({
        type: 'broadcast',
        event,
        payload,
      });
    } catch (err) {
      logger.warn(
        { err, channel: channelName, event },
        '[Realtime Tracking] Falha no broadcast Supabase Realtime (rede offline ou fallback in-process ativo)',
      );
    }
  }

  /**
   * Assina o Canal Cozinha/KDS: tenant:{tenant_id}:kds
   * Retorna função de cancelamento (unsubscribe).
   */
  public subscribeKds(
    tenantId: string,
    listener: (event: KdsEventName, payload: KdsOrderPayload) => void,
  ): () => void {
    const channelName = getKdsChannelName(tenantId);
    this.emitter.on(channelName, listener);

    return () => {
      this.emitter.off(channelName, listener);
    };
  }

  /**
   * Assina o Canal Rastreio do Cliente: order:{order_id}:tracking
   * Retorna função de cancelamento (unsubscribe).
   */
  public subscribeTracking(
    orderId: string,
    listener: (event: TrackingEventName, payload: ClientTrackingPayload) => void,
  ): () => void {
    const channelName = getTrackingChannelName(orderId);
    this.emitter.on(channelName, listener);

    return () => {
      this.emitter.off(channelName, listener);
    };
  }

  /**
   * Limpa todos os ouvintes (útil para testes unitários isolados)
   */
  public removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }
}

export const realtimeService = new RealtimeService();
