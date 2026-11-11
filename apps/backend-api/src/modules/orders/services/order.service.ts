import type {
  CreateOrderRequest,
  CreateOrderResponse,
  OrderResponse,
  UpdateOrderStatusRequest,
  UpdateOrderStatusResponse,
  CalculateFreightRequest,
  CalculateFreightResponse,
  SimulateOrderRequest,
  SimulateOrderResponse,
  OrderStatus,
  OrderItemResponse,
} from '@pizzaria/api-contracts';
import {
  IdempotencyValidator,
  InMemoryIdempotencyStorage,
  IdempotencyError,
} from '@pizzaria/security';
import type { IOrderRepository, DetailedOrder } from '../repositories/order.repository.js';
import { orderRepository } from '../repositories/order.repository.js';
import { OrderStateMachine } from '../domain/order-state-machine.js';
import { TenantOperatingHoursEvaluator } from '../domain/tenant-operating-hours.js';
import { DeliveryCalculator } from '../domain/delivery-calculator.js';
import { OrderPricingEngine } from '../domain/order-pricing-engine.js';
import {
  BadRequestError,
  NotFoundError,
  ForbiddenError,
  ValidationError,
  AppError,
} from '../../../lib/errors.js';
import type { AuthUserContext } from '../../../types/auth.js';
import { UUID_V4_REGEX } from '../schemas/order.schemas.js';

import type { IRealtimeService } from '../../../services/realtime.service.js';
import { realtimeService } from '../../../services/realtime.service.js';
import { logger } from '../../../lib/logger.js';
import { pushNotificationService } from '../../notifications/services/push-notification.service.js';
import { channelsService } from '../../channels/services/channels.service.js';

export interface IOrderService {
  createOrder(params: {
    tenantId: string;
    idempotencyKey: string;
    payload: CreateOrderRequest;
    user?: AuthUserContext;
  }): Promise<CreateOrderResponse>;

  getOrderById(params: {
    tenantId: string;
    orderId: string;
    user?: AuthUserContext;
  }): Promise<OrderResponse>;

  updateOrderStatus(params: {
    tenantId: string;
    orderId: string;
    payload: UpdateOrderStatusRequest;
    user: AuthUserContext;
  }): Promise<UpdateOrderStatusResponse>;

  updateOrderPriority(params: {
    tenantId: string;
    orderId: string;
    priority: boolean;
    reason?: string;
    user: AuthUserContext;
  }): Promise<OrderResponse>;

  updateEstimatedTime(params: {
    tenantId: string;
    orderId: string;
    estimatedMinutes: number;
    user: AuthUserContext;
  }): Promise<OrderResponse>;

  assignCourier(params: {
    tenantId: string;
    orderId: string;
    courier: { courierId?: string; name: string; phone?: string; vehicle?: string };
    user: AuthUserContext;
  }): Promise<OrderResponse>;

  getKitchenQueue(params: {
    tenantId: string;
    statusFilter?: OrderStatus;
  }): Promise<OrderResponse[]>;

  calculateFreight(params: {
    tenantId: string;
    payload: CalculateFreightRequest;
  }): Promise<CalculateFreightResponse>;

  simulateOrder(params: {
    tenantId: string;
    payload: SimulateOrderRequest;
  }): Promise<SimulateOrderResponse>;
}

export class OrderService implements IOrderService {
  private repository: IOrderRepository;
  private idempotencyValidator: IdempotencyValidator;
  private realtime: IRealtimeService;

  constructor(
    repository: IOrderRepository = orderRepository,
    idempotencyValidator: IdempotencyValidator = new IdempotencyValidator(
      new InMemoryIdempotencyStorage(),
    ),
    realtime: IRealtimeService = realtimeService,
  ) {
    this.repository = repository;
    this.idempotencyValidator = idempotencyValidator;
    this.realtime = realtime;
  }

  public async createOrder(params: {
    tenantId: string;
    idempotencyKey: string;
    payload: CreateOrderRequest;
    user?: AuthUserContext;
  }): Promise<CreateOrderResponse> {
    const { tenantId, idempotencyKey, payload, user } = params;

    // 1. Mandatory Idempotency-Key validation (UUIDv4)
    if (!idempotencyKey || !UUID_V4_REGEX.test(idempotencyKey)) {
      throw new BadRequestError(
        'O cabeçalho X-Idempotency-Key é obrigatório e deve conter um UUIDv4 válido.',
        'INVALID_IDEMPOTENCY_KEY',
      );
    }

    // 2. Wrap execution with IdempotencyValidator (15 minutes TTL = 900 seconds)
    try {
      const result = await this.idempotencyValidator.execute<CreateOrderResponse>({
        key: idempotencyKey,
        scope: `order_create_${tenantId}`,
        tenantId,
        payload,
        ttlSeconds: 15 * 60, // 15 minutos
        handler: async () => {
          // Inner transactional order placement logic
          const created = await this.executeCreateOrder({
            tenantId,
            idempotencyKey,
            payload,
            user,
          });
          return { statusCode: 201, data: created };
        },
      });

      return result.data;
    } catch (err: unknown) {
      if (err instanceof IdempotencyError) {
        throw new AppError({
          message: err.message,
          statusCode: err.statusCode,
          code: err.code,
        });
      }
      throw err;
    }
  }

  private async executeCreateOrder(params: {
    tenantId: string;
    idempotencyKey: string;
    payload: CreateOrderRequest;
    user?: AuthUserContext;
  }): Promise<CreateOrderResponse> {
    const { tenantId, idempotencyKey, payload, user } = params;

    // 1. Check if order already exists in database with this key (safety fallback)
    const existingOrder = await this.repository.findOrderByIdempotencyKey(tenantId, idempotencyKey);
    if (existingOrder) {
      return this.formatCreateOrderResponse(existingOrder);
    }

    // 2. Resolve Tenant Operating Settings & Delivery Parameters
    const settings = await this.repository.findTenantSettings(tenantId);
    if (!settings) {
      throw new NotFoundError(
        'Configurações operacionais do estabelecimento não encontradas.',
        'TENANT_SETTINGS_NOT_FOUND',
      );
    }

    // 3. Operating Hours Validation (Tenant must be currently open)
    TenantOperatingHoursEvaluator.assertOpen(settings.openHoursJson);

    // 4. Delivery Radius & Dynamic Freight Calculation
    const freightResult = DeliveryCalculator.calculate(settings.deliveryConfig, {
      zipCode: payload.deliveryAddress.zipCode,
      coordinates: payload.deliveryAddress.coordinates,
      neighborhood: payload.deliveryAddress.neighborhood,
      city: payload.deliveryAddress.city,
    });

    // 5. Server-Side Price Recalculation & Fraud Prevention
    const productIds: string[] = [];
    const sizeIds: string[] = [];
    const flavorIds: string[] = [];

    for (const item of payload.items) {
      productIds.push(item.productId);
      if (item.sizeId) sizeIds.push(item.sizeId);
      if (item.flavorIds && item.flavorIds.length > 0) {
        flavorIds.push(...item.flavorIds);
      }
    }

    const [productsMap, sizesMap, flavorsMap] = await Promise.all([
      this.repository.findProductsForPricing(tenantId, [...new Set(productIds)]),
      this.repository.findSizesForPricing(tenantId, [...new Set(sizeIds)]),
      this.repository.findFlavorsForPricing(tenantId, [...new Set(flavorIds)]),
    ]);

    const recalculated = OrderPricingEngine.recalculate({
      items: payload.items,
      deliveryFee: freightResult.deliveryFee,
      discountAmount: 0,
      productsMap,
      sizesMap,
      flavorsMap,
    });

    // 6. Guest Checkout vs Authenticated Customer Verification
    let customerProfileId: string | null = null;
    let customerName = payload.customerName ?? null;
    const customerPhone = payload.customerPhone ?? null;

    if (user) {
      customerProfileId = user.id;
      customerName = customerName || user.fullName || 'Cliente Cadastrado';
    } else {
      // Guest order verification via phone/WhatsApp
      if (!customerPhone || customerPhone.replace(/\D/g, '').length < 8) {
        throw new ValidationError(
          'Para pedidos de clientes convidados (guest), é obrigatório informar telefone de contato válido.',
          [
            {
              name: 'customerPhone',
              reason: 'Telefone de contato é obrigatório para pedidos sem login.',
              code: 'GUEST_PHONE_REQUIRED',
            },
          ],
        );
      }
      if (!customerName || customerName.trim().length < 2) {
        throw new ValidationError(
          'Para pedidos de clientes convidados (guest), é obrigatório informar o nome completo.',
          [
            {
              name: 'customerName',
              reason: 'Nome do cliente é obrigatório.',
              code: 'GUEST_NAME_REQUIRED',
            },
          ],
        );
      }
    }

    // 7. Initial Order Status
    // Digital payment methods begin as 'pending_payment'; cash begins as 'received'
    const initialStatus: OrderStatus =
      payload.paymentMethod === 'cash' ? 'received' : 'pending_payment';

    // 8. Atomic Database Creation
    const createdDetailedOrder = await this.repository.createOrder({
      tenantId,
      customerProfileId,
      customerName,
      customerPhone,
      idempotencyKey,
      customerNotes: payload.customerNotes,
      status: initialStatus,
      totalAmount: recalculated.totalAmount,
      deliveryFee: recalculated.deliveryFee,
      paymentMethod: payload.paymentMethod,
      paymentStatus: 'pending',
      deliveryAddress: payload.deliveryAddress,
      items: recalculated.items,
      actorId: user?.id,
    });

    // 9. Realtime Event Publishing (Instant Sync for KDS and Tracking)
    if (initialStatus === 'received') {
      const kdsPayload = this.realtime.sanitizeKdsPayload(createdDetailedOrder);
      await this.realtime.publishToKds(tenantId, 'NEW_ORDER', kdsPayload);
    }
    const trackingPayload = this.realtime.sanitizeTrackingPayload(createdDetailedOrder, {
      previousStatus: null,
      statusReason:
        initialStatus === 'received'
          ? 'Pedido recebido com sucesso na cozinha'
          : 'Aguardando confirmação do pagamento',
    });
    await this.realtime.publishToTracking(
      createdDetailedOrder.order.id,
      'STATUS_CHANGED',
      trackingPayload,
    );

    // 10. Disparo Automático de Push Notification Inicial (Android & iOS)
    if (initialStatus === 'received') {
      await pushNotificationService
        .notifyOrderStatusChanged({
          tenantId,
          orderId: createdDetailedOrder.order.id,
          newStatus: initialStatus,
          previousStatus: null,
          orderNumber: createdDetailedOrder.order.order_number,
        })
        .catch((err) => {
          logger.warn(
            { err, orderId: createdDetailedOrder.order.id },
            '[OrderService] Falha ao enviar notificação push inicial (não bloqueante)',
          );
        });

      // 11. Disparo Proativo de Mensagens Omnichannel (WhatsApp & Telegram) via Agente Luigi (Fase 7)
      await channelsService
        .notifyOrderStatusChanged({
          tenantId,
          orderId: createdDetailedOrder.order.id,
          orderNumber: createdDetailedOrder.order.order_number || '',
          newStatus: initialStatus,
          previousStatus: null,
          customerId: createdDetailedOrder.order.customer_profile_id,
        })
        .catch((err) => {
          logger.warn(
            { err, orderId: createdDetailedOrder.order.id },
            '[OrderService] Falha ao enviar notificação proativa omnichannel inicial (não bloqueante)',
          );
        });
    }

    return this.formatCreateOrderResponse(createdDetailedOrder);
  }

  public async getOrderById(params: {
    tenantId: string;
    orderId: string;
    user?: AuthUserContext;
  }): Promise<OrderResponse> {
    const { tenantId, orderId, user } = params;

    const detailed = await this.repository.findOrderById(tenantId, orderId);
    if (!detailed) {
      throw new NotFoundError(
        `Pedido com identificador '${orderId}' não foi localizado no estabelecimento.`,
        'ORDER_NOT_FOUND',
      );
    }

    // Authorization & Visibility check
    if (user) {
      if (user.role === 'customer' && detailed.order.customer_profile_id) {
        if (detailed.order.customer_profile_id !== user.id) {
          throw new ForbiddenError(
            'Você não tem permissão para visualizar pedidos de outros clientes.',
            'UNAUTHORIZED_ORDER_VIEW',
          );
        }
      } else if (user.role !== 'superadmin' && user.tenantId !== tenantId) {
        throw new ForbiddenError(
          'Acesso negado: o pedido pertence a outro estabelecimento.',
          'UNAUTHORIZED_TENANT_ACCESS',
        );
      }
    }

    return this.formatOrderResponse(detailed);
  }

  public async updateOrderStatus(params: {
    tenantId: string;
    orderId: string;
    payload: UpdateOrderStatusRequest;
    user: AuthUserContext;
  }): Promise<UpdateOrderStatusResponse> {
    const { tenantId, orderId, payload, user } = params;

    const detailed = await this.repository.findOrderById(tenantId, orderId);
    if (!detailed) {
      throw new NotFoundError(
        `Pedido com identificador '${orderId}' não encontrado.`,
        'ORDER_NOT_FOUND',
      );
    }

    // Multi-tenant check
    if (user.role !== 'superadmin' && user.tenantId !== tenantId) {
      throw new ForbiddenError(
        'Acesso negado: o usuário não pertence ao estabelecimento deste pedido.',
        'UNAUTHORIZED_TENANT_ACCESS',
      );
    }

    // State Machine validation
    OrderStateMachine.validateTransition({
      fromStatus: detailed.order.status,
      toStatus: payload.status,
      actorRole: user.role,
      actorId: user.id,
      reason: payload.reason,
    });

    const result = await this.repository.updateOrderStatus(
      tenantId,
      orderId,
      payload.status,
      user.id,
      payload.reason,
    );

    // Realtime Events Dispatching
    const updatedDetailed = await this.repository.findOrderById(tenantId, orderId);
    if (updatedDetailed) {
      // 1. Canal Rastreio do Cliente: order:{order_id}:tracking recebe STATUS_CHANGED
      const trackingPayload = this.realtime.sanitizeTrackingPayload(updatedDetailed, {
        previousStatus: result.previousStatus,
        statusReason: payload.reason ?? null,
      });
      await this.realtime.publishToTracking(orderId, 'STATUS_CHANGED', trackingPayload);

      // 2. Canal Cozinha/KDS: tenant:{tenant_id}:kds
      if (payload.status === 'canceled') {
        const kdsPayload = this.realtime.sanitizeKdsPayload(updatedDetailed, {
          cancellationReason: payload.reason ?? 'Cancelado pelo estabelecimento',
        });
        await this.realtime.publishToKds(tenantId, 'ORDER_CANCELLED', kdsPayload);
      } else if (payload.status === 'confirmed' || payload.status === 'received') {
        const kdsPayload = this.realtime.sanitizeKdsPayload(updatedDetailed);
        await this.realtime.publishToKds(tenantId, 'NEW_ORDER', kdsPayload);
      }

      // 3. Disparo Automático de Push Notification Nativo para Celulares do Cliente (FCM & APNs)
      await pushNotificationService
        .notifyOrderStatusChanged({
          tenantId,
          orderId,
          newStatus: payload.status,
          previousStatus: result.previousStatus,
          reason: payload.reason ?? null,
          orderNumber: updatedDetailed.order.order_number,
        })
        .catch((err) => {
          logger.warn(
            { err, orderId, newStatus: payload.status },
            '[OrderService] Falha ao enviar notificação push de transição (não bloqueante)',
          );
        });

      // 4. Disparo Proativo de Mensagens Omnichannel (WhatsApp & Telegram) via Agente Luigi (Fase 7)
      await channelsService
        .notifyOrderStatusChanged({
          tenantId,
          orderId,
          orderNumber: updatedDetailed.order.order_number || '',
          newStatus: payload.status,
          previousStatus: result.previousStatus,
          customerId: updatedDetailed.order.customer_profile_id,
          reason: payload.reason ?? null,
        })
        .catch((err) => {
          logger.warn(
            { err, orderId, newStatus: payload.status },
            '[OrderService] Falha ao enviar notificação proativa omnichannel de transição (não bloqueante)',
          );
        });
    }

    return {
      orderId,
      previousStatus: result.previousStatus,
      newStatus: result.newStatus,
      updatedAt: result.updatedAt,
    };
  }

  public async updateOrderPriority(params: {
    tenantId: string;
    orderId: string;
    priority: boolean;
    reason?: string;
    user: AuthUserContext;
  }): Promise<OrderResponse> {
    const { tenantId, orderId, priority, reason, user } = params;

    if (user.role !== 'superadmin' && user.tenantId !== tenantId) {
      throw new ForbiddenError(
        'Acesso negado: o usuário não pertence ao estabelecimento deste pedido.',
        'UNAUTHORIZED_TENANT_ACCESS',
      );
    }

    const updated = await this.repository.updateOrderPriority(tenantId, orderId, priority, reason);
    const kdsPayload = this.realtime.sanitizeKdsPayload(updated, {
      priority,
      priorityReason: reason ?? null,
    });
    await this.realtime.publishToKds(tenantId, 'ORDER_PRIORITY', kdsPayload);

    return this.formatOrderResponse(updated);
  }

  public async updateEstimatedTime(params: {
    tenantId: string;
    orderId: string;
    estimatedMinutes: number;
    user: AuthUserContext;
  }): Promise<OrderResponse> {
    const { tenantId, orderId, estimatedMinutes, user } = params;

    if (user.role !== 'superadmin' && user.tenantId !== tenantId) {
      throw new ForbiddenError(
        'Acesso negado: o usuário não pertence ao estabelecimento deste pedido.',
        'UNAUTHORIZED_TENANT_ACCESS',
      );
    }

    const updated = await this.repository.updateEstimatedTime(tenantId, orderId, estimatedMinutes);
    const trackingPayload = this.realtime.sanitizeTrackingPayload(updated, {
      estimatedMinutes,
    });
    await this.realtime.publishToTracking(orderId, 'ESTIMATED_TIME_UPDATED', trackingPayload);

    return this.formatOrderResponse(updated);
  }

  public async assignCourier(params: {
    tenantId: string;
    orderId: string;
    courier: { courierId?: string; name: string; phone?: string; vehicle?: string };
    user: AuthUserContext;
  }): Promise<OrderResponse> {
    const { tenantId, orderId, courier, user } = params;

    if (user.role !== 'superadmin' && user.tenantId !== tenantId) {
      throw new ForbiddenError(
        'Acesso negado: o usuário não pertence ao estabelecimento deste pedido.',
        'UNAUTHORIZED_TENANT_ACCESS',
      );
    }

    const updated = await this.repository.assignCourier(tenantId, orderId, courier);
    const trackingPayload = this.realtime.sanitizeTrackingPayload(updated, {
      courier,
    });
    await this.realtime.publishToTracking(orderId, 'COURIER_ASSIGNED', trackingPayload);

    return this.formatOrderResponse(updated);
  }

  public async getKitchenQueue(params: {
    tenantId: string;
    statusFilter?: OrderStatus;
  }): Promise<OrderResponse[]> {
    const { tenantId, statusFilter } = params;

    const statuses: OrderStatus[] = statusFilter
      ? [statusFilter]
      : ['received', 'confirmed', 'preparing'];

    const orders = await this.repository.getKitchenQueue(tenantId, statuses);
    return orders.map((o) => this.formatOrderResponse(o));
  }

  public async calculateFreight(params: {
    tenantId: string;
    payload: CalculateFreightRequest;
  }): Promise<CalculateFreightResponse> {
    const { tenantId, payload } = params;
    const settings = await this.repository.findTenantSettings(tenantId);
    if (!settings) {
      throw new NotFoundError(
        'Configurações do estabelecimento não encontradas.',
        'TENANT_SETTINGS_NOT_FOUND',
      );
    }

    return DeliveryCalculator.calculate(settings.deliveryConfig, {
      zipCode: payload.zipCode,
      coordinates: payload.coordinates,
      neighborhood: payload.neighborhood,
      city: payload.city,
    });
  }

  public async simulateOrder(params: {
    tenantId: string;
    payload: SimulateOrderRequest;
  }): Promise<SimulateOrderResponse> {
    const { tenantId, payload } = params;
    const settings = await this.repository.findTenantSettings(tenantId);
    if (!settings) {
      throw new NotFoundError(
        'Configurações do estabelecimento não encontradas.',
        'TENANT_SETTINGS_NOT_FOUND',
      );
    }

    let deliveryFee = settings.deliveryConfig.deliveryFeeBase;
    let estimatedMinutes = 35;

    if (payload.deliveryAddress) {
      const freight = DeliveryCalculator.calculate(settings.deliveryConfig, {
        zipCode: payload.deliveryAddress.zipCode,
        coordinates: payload.deliveryAddress.coordinates,
        neighborhood: payload.deliveryAddress.neighborhood,
        city: payload.deliveryAddress.city,
      });
      deliveryFee = freight.deliveryFee;
      estimatedMinutes = freight.estimatedMinutes;
    }

    const productIds: string[] = [];
    const sizeIds: string[] = [];
    const flavorIds: string[] = [];

    for (const it of payload.items) {
      productIds.push(it.productId);
      if (it.sizeId) sizeIds.push(it.sizeId);
      if (it.flavorIds) flavorIds.push(...it.flavorIds);
    }

    const [productsMap, sizesMap, flavorsMap] = await Promise.all([
      this.repository.findProductsForPricing(tenantId, [...new Set(productIds)]),
      this.repository.findSizesForPricing(tenantId, [...new Set(sizeIds)]),
      this.repository.findFlavorsForPricing(tenantId, [...new Set(flavorIds)]),
    ]);

    const recalculated = OrderPricingEngine.recalculate({
      items: payload.items,
      deliveryFee,
      discountAmount: 0,
      productsMap,
      sizesMap,
      flavorsMap,
    });

    return {
      items: recalculated.items.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        sizeName: it.sizeName ?? undefined,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        subtotal: it.subtotal,
      })),
      subtotalAmount: recalculated.subtotalAmount,
      discountAmount: recalculated.discountAmount,
      deliveryFee: recalculated.deliveryFee,
      totalAmount: recalculated.totalAmount,
      estimatedDeliveryMinutes: estimatedMinutes,
      couponApplied: false,
    };
  }

  private formatOrderResponse(detailed: DetailedOrder): OrderResponse {
    const { order, items, statusHistory } = detailed;

    const formattedItems: OrderItemResponse[] = items.map((it) => ({
      id: it.id,
      orderId: it.order_id,
      productId: it.product_id,
      productName: it.product_name ?? 'Produto',
      sizeId: it.size_id,
      sizeName: it.size_name ?? null,
      flavorsJson: it.flavors_json,
      quantity: it.quantity,
      unitPrice: it.unit_price,
      subtotal: it.subtotal,
    }));

    return {
      id: order.id,
      tenantId: order.tenant_id,
      customerProfileId: order.customer_profile_id,
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      customerNotes: order.customer_notes,
      status: order.status,
      totalAmount: order.total_amount,
      deliveryFee: order.delivery_fee,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      deliveryAddress: order.delivery_address_json as OrderResponse['deliveryAddress'],
      items: formattedItems,
      statusHistory: statusHistory.map((h) => ({
        id: h.id,
        orderId: h.order_id,
        fromStatus: h.from_status,
        toStatus: h.to_status,
        changedBy: h.changed_by,
        reason: h.reason,
        createdAt: h.created_at,
      })),
      createdAt: order.created_at,
      updatedAt: order.updated_at,
    };
  }

  private formatCreateOrderResponse(detailed: DetailedOrder): CreateOrderResponse {
    const orderResponse = this.formatOrderResponse(detailed);

    let paymentAction: CreateOrderResponse['paymentAction'] = undefined;
    if (orderResponse.paymentMethod === 'pix') {
      paymentAction = {
        type: 'pix_qrcode',
        pixQrCode: `00020101021226580014br.gov.bcb.pix0136${orderResponse.id}5204000053039865802BR5920Pizzaria WhiteLabel6009Sao Paulo62070503***6304ABCD`,
        pixCopiaECola: `00020126580014br.gov.bcb.pix0136${orderResponse.id}`,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      };
    }

    return {
      order: orderResponse,
      paymentAction,
    };
  }
}

export const orderService = new OrderService();
