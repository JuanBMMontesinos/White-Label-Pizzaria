import type { OrderStatus, PaymentMethod, PaymentStatus } from '@pizzaria/api-contracts';
import { supabaseAdmin } from '../../../lib/supabase.js';
import type {
  CatalogProductLookup,
  CatalogSizeLookup,
  CatalogFlavorLookup,
  RecalculatedOrderItem,
} from '../domain/order-pricing-engine.js';
import type { StoreDeliveryConfig } from '../domain/delivery-calculator.js';

export interface OrderRecord {
  id: string;
  tenant_id: string;
  customer_profile_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  idempotency_key: string | null;
  customer_notes: string | null;
  order_number?: string | null;
  priority?: boolean;
  priority_reason?: string | null;
  estimated_delivery_minutes?: number | null;
  estimated_delivery_at?: string | null;
  courier_id?: string | null;
  courier_name?: string | null;
  courier_phone?: string | null;
  courier_vehicle?: string | null;
  status: OrderStatus;
  total_amount: number;
  delivery_fee: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  delivery_address_json: unknown;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRecord {
  id: string;
  order_id: string;
  tenant_id: string;
  product_id: string;
  size_id: string | null;
  flavors_json: unknown | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
  product_name?: string;
  size_name?: string | null;
  created_at: string;
}

export interface OrderStatusHistoryRecord {
  id: string;
  order_id: string;
  tenant_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  changed_by: string | null;
  reason: string | null;
  created_at: string;
}

export interface DetailedOrder {
  order: OrderRecord;
  items: OrderItemRecord[];
  statusHistory: OrderStatusHistoryRecord[];
}

export interface IOrderRepository {
  findTenantSettings(tenantId: string): Promise<{
    openHoursJson: unknown;
    deliveryConfig: StoreDeliveryConfig;
  } | null>;
  findProductsForPricing(
    tenantId: string,
    productIds: string[],
  ): Promise<Map<string, CatalogProductLookup>>;
  findSizesForPricing(tenantId: string, sizeIds: string[]): Promise<Map<string, CatalogSizeLookup>>;
  findFlavorsForPricing(
    tenantId: string,
    flavorIds: string[],
  ): Promise<Map<string, CatalogFlavorLookup>>;
  findOrderById(tenantId: string, orderId: string): Promise<DetailedOrder | null>;
  findOrderByIdempotencyKey(
    tenantId: string,
    idempotencyKey: string,
  ): Promise<DetailedOrder | null>;
  createOrder(params: {
    tenantId: string;
    customerProfileId: string | null;
    customerName?: string | null;
    customerPhone?: string | null;
    idempotencyKey?: string | null;
    customerNotes?: string | null;
    orderNumber?: string | null;
    status: OrderStatus;
    totalAmount: number;
    deliveryFee: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    deliveryAddress: unknown;
    items: RecalculatedOrderItem[];
    actorId?: string | null;
  }): Promise<DetailedOrder>;
  updateOrderStatus(
    tenantId: string,
    orderId: string,
    newStatus: OrderStatus,
    changedBy: string | null,
    reason?: string | null,
  ): Promise<{ previousStatus: OrderStatus; newStatus: OrderStatus; updatedAt: string }>;
  updateOrderPriority(
    tenantId: string,
    orderId: string,
    priority: boolean,
    reason?: string | null,
  ): Promise<DetailedOrder>;
  updateEstimatedTime(tenantId: string, orderId: string, minutes: number): Promise<DetailedOrder>;
  assignCourier(
    tenantId: string,
    orderId: string,
    courier: { courierId?: string; name: string; phone?: string; vehicle?: string },
  ): Promise<DetailedOrder>;
  getKitchenQueue(tenantId: string, statuses?: OrderStatus[]): Promise<DetailedOrder[]>;
}

export class OrderRepository implements IOrderRepository {
  public async findTenantSettings(tenantId: string): Promise<{
    openHoursJson: unknown;
    deliveryConfig: StoreDeliveryConfig;
  } | null> {
    const { data, error } = await supabaseAdmin
      .from('tenant_settings')
      .select(
        'delivery_fee_base, delivery_radius_km, delivery_rules_json, store_lat, store_lng, open_hours_json',
      )
      .eq('tenant_id', tenantId)
      .single();

    if (error || !data) {
      return null;
    }

    const typedData = data as Record<string, unknown>;

    return {
      openHoursJson: typedData.open_hours_json,
      deliveryConfig: {
        deliveryFeeBase: Number(typedData.delivery_fee_base ?? 0),
        deliveryRadiusKm: typedData.delivery_radius_km
          ? Number(typedData.delivery_radius_km)
          : 10.0,
        deliveryRulesJson: typedData.delivery_rules_json ?? {},
        storeLat: typedData.store_lat ? Number(typedData.store_lat) : null,
        storeLng: typedData.store_lng ? Number(typedData.store_lng) : null,
      },
    };
  }

  public async findProductsForPricing(
    tenantId: string,
    productIds: string[],
  ): Promise<Map<string, CatalogProductLookup>> {
    if (productIds.length === 0) return new Map();

    const { data, error } = await supabaseAdmin
      .from('products')
      .select('id, name, is_pizza, base_price, active')
      .eq('tenant_id', tenantId)
      .in('id', productIds);

    const map = new Map<string, CatalogProductLookup>();
    if (error || !data) return map;

    for (const item of data as Array<Record<string, unknown>>) {
      map.set(item.id as string, {
        id: item.id as string,
        name: item.name as string,
        is_pizza: Boolean(item.is_pizza),
        base_price: Number(item.base_price ?? 0),
        active: Boolean(item.active),
      });
    }

    return map;
  }

  public async findSizesForPricing(
    tenantId: string,
    sizeIds: string[],
  ): Promise<Map<string, CatalogSizeLookup>> {
    if (sizeIds.length === 0) return new Map();

    const { data, error } = await supabaseAdmin
      .from('pizza_sizes')
      .select('id, name, slices, max_flavors, base_price, active')
      .eq('tenant_id', tenantId)
      .in('id', sizeIds);

    const map = new Map<string, CatalogSizeLookup>();
    if (error || !data) return map;

    for (const item of data as Array<Record<string, unknown>>) {
      map.set(item.id as string, {
        id: item.id as string,
        name: item.name as string,
        slices: Number(item.slices),
        max_flavors: Number(item.max_flavors),
        base_price: Number(item.base_price ?? 0),
        active: Boolean(item.active),
      });
    }

    return map;
  }

  public async findFlavorsForPricing(
    tenantId: string,
    flavorIds: string[],
  ): Promise<Map<string, CatalogFlavorLookup>> {
    if (flavorIds.length === 0) return new Map();

    // Query pizza_flavors where id IN flavorIds OR product_id IN flavorIds
    const { data, error } = await supabaseAdmin
      .from('pizza_flavors')
      .select('id, product_id, additional_price, active, products(name)')
      .eq('tenant_id', tenantId)
      .or(`id.in.(${flavorIds.join(',')}),product_id.in.(${flavorIds.join(',')})`);

    const map = new Map<string, CatalogFlavorLookup>();
    if (error || !data) return map;

    for (const item of data as Array<Record<string, unknown>>) {
      const productObj = item.products as { name?: string } | undefined;
      const flavorName = productObj?.name ?? 'Sabor Especial';
      const flavorData: CatalogFlavorLookup = {
        id: item.id as string,
        product_id: item.product_id as string,
        name: flavorName,
        additional_price: Number(item.additional_price ?? 0),
        active: Boolean(item.active),
      };

      map.set(item.id as string, flavorData);
      map.set(item.product_id as string, flavorData);
    }

    return map;
  }

  public async findOrderById(tenantId: string, orderId: string): Promise<DetailedOrder | null> {
    const { data: orderData, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('id', orderId)
      .single();

    if (orderError || !orderData) return null;

    // Fetch items with product and size names
    const { data: itemsData } = await supabaseAdmin
      .from('order_items')
      .select('*, products(name), pizza_sizes(name)')
      .eq('order_id', orderId);

    // Fetch status history
    const { data: historyData } = await supabaseAdmin
      .from('order_status_history')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });

    const items: OrderItemRecord[] = ((itemsData as Array<Record<string, unknown>>) ?? []).map(
      (row) => {
        const prod = row.products as { name?: string } | undefined;
        const size = row.pizza_sizes as { name?: string } | undefined;
        return {
          id: row.id as string,
          order_id: row.order_id as string,
          tenant_id: row.tenant_id as string,
          product_id: row.product_id as string,
          size_id: (row.size_id as string) ?? null,
          flavors_json: row.flavors_json ?? null,
          quantity: Number(row.quantity),
          unit_price: Number(row.unit_price),
          subtotal: Number(row.subtotal),
          product_name: prod?.name ?? 'Item do Pedido',
          size_name: size?.name ?? null,
          created_at: row.created_at as string,
        };
      },
    );

    const statusHistory: OrderStatusHistoryRecord[] = (
      (historyData as Array<Record<string, unknown>>) ?? []
    ).map((h) => ({
      id: h.id as string,
      order_id: h.order_id as string,
      tenant_id: h.tenant_id as string,
      from_status: (h.from_status as OrderStatus) ?? null,
      to_status: h.to_status as OrderStatus,
      changed_by: (h.changed_by as string) ?? null,
      reason: (h.reason as string) ?? null,
      created_at: h.created_at as string,
    }));

    return {
      order: orderData as OrderRecord,
      items,
      statusHistory,
    };
  }

  public async findOrderByIdempotencyKey(
    tenantId: string,
    idempotencyKey: string,
  ): Promise<DetailedOrder | null> {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('idempotency_key', idempotencyKey)
      .single();

    if (error || !data) return null;

    return this.findOrderById(tenantId, data.id as string);
  }

  public async createOrder(params: {
    tenantId: string;
    customerProfileId: string | null;
    customerName?: string | null;
    customerPhone?: string | null;
    idempotencyKey?: string | null;
    customerNotes?: string | null;
    orderNumber?: string | null;
    status: OrderStatus;
    totalAmount: number;
    deliveryFee: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    deliveryAddress: unknown;
    items: RecalculatedOrderItem[];
    actorId?: string | null;
  }): Promise<DetailedOrder> {
    const orderNumber =
      params.orderNumber ??
      `#${(params.idempotencyKey ?? Math.random().toString(36).substring(2, 8)).slice(0, 6).toUpperCase()}`;

    const { data: newOrder, error: orderError } = await supabaseAdmin
      .from('orders')
      .insert({
        tenant_id: params.tenantId,
        customer_profile_id: params.customerProfileId,
        customer_name: params.customerName ?? null,
        customer_phone: params.customerPhone ?? null,
        idempotency_key: params.idempotencyKey ?? null,
        customer_notes: params.customerNotes ?? null,
        order_number: orderNumber,
        priority: false,
        estimated_delivery_minutes: 35,
        status: params.status,
        total_amount: params.totalAmount,
        delivery_fee: params.deliveryFee,
        payment_method: params.paymentMethod,
        payment_status: params.paymentStatus,
        delivery_address_json: params.deliveryAddress as never,
      })
      .select()
      .single();

    if (orderError || !newOrder) {
      throw new Error(`Falha ao inserir pedido: ${orderError?.message}`);
    }

    const orderRecord = newOrder as OrderRecord;

    // Insert items
    const itemsToInsert = params.items.map((it) => ({
      order_id: orderRecord.id,
      tenant_id: params.tenantId,
      product_id: it.productId,
      size_id: it.sizeId,
      flavors_json: it.flavorsJson as never,
      quantity: it.quantity,
      unit_price: it.unitPrice,
      subtotal: it.subtotal,
    }));

    const { data: insertedItems, error: itemsError } = await supabaseAdmin
      .from('order_items')
      .insert(itemsToInsert)
      .select('*, products(name), pizza_sizes(name)');

    if (itemsError) {
      throw new Error(`Falha ao inserir itens do pedido: ${itemsError.message}`);
    }

    // Insert initial status history record (ensures changed_by is recorded if actor exists)
    const { data: historyRow } = await supabaseAdmin
      .from('order_status_history')
      .insert({
        order_id: orderRecord.id,
        tenant_id: params.tenantId,
        from_status: null,
        to_status: params.status,
        changed_by: params.actorId ?? params.customerProfileId,
        reason: null,
      })
      .select()
      .single();

    const items: OrderItemRecord[] = ((insertedItems as Array<Record<string, unknown>>) ?? []).map(
      (row, idx) => {
        const prod = row.products as { name?: string } | undefined;
        const size = row.pizza_sizes as { name?: string } | undefined;
        return {
          id: row.id as string,
          order_id: row.order_id as string,
          tenant_id: row.tenant_id as string,
          product_id: row.product_id as string,
          size_id: (row.size_id as string) ?? null,
          flavors_json: row.flavors_json ?? null,
          quantity: Number(row.quantity),
          unit_price: Number(row.unit_price),
          subtotal: Number(row.subtotal),
          product_name: prod?.name ?? params.items.at(idx)?.productName ?? 'Item',
          size_name: size?.name ?? params.items.at(idx)?.sizeName ?? null,
          created_at: (row.created_at as string) ?? new Date().toISOString(),
        };
      },
    );

    const initialHistoryRecord: OrderStatusHistoryRecord = {
      id: (historyRow as { id?: string })?.id ?? 'hist-initial',
      order_id: orderRecord.id,
      tenant_id: params.tenantId,
      from_status: null,
      to_status: params.status,
      changed_by: params.actorId ?? params.customerProfileId,
      reason: null,
      created_at: new Date().toISOString(),
    };

    return {
      order: orderRecord,
      items,
      statusHistory: [initialHistoryRecord],
    };
  }

  public async updateOrderStatus(
    tenantId: string,
    orderId: string,
    newStatus: OrderStatus,
    changedBy: string | null,
    reason?: string | null,
  ): Promise<{ previousStatus: OrderStatus; newStatus: OrderStatus; updatedAt: string }> {
    const { data: currentOrder, error: fetchError } = await supabaseAdmin
      .from('orders')
      .select('status')
      .eq('tenant_id', tenantId)
      .eq('id', orderId)
      .single();

    if (fetchError || !currentOrder) {
      throw new Error(`Pedido com ID '${orderId}' não encontrado.`);
    }

    const previousStatus = currentOrder.status as OrderStatus;
    const updatedAt = new Date().toISOString();

    const { error: updateError } = await supabaseAdmin
      .from('orders')
      .update({
        status: newStatus,
        updated_at: updatedAt,
      })
      .eq('tenant_id', tenantId)
      .eq('id', orderId);

    if (updateError) {
      throw new Error(`Erro ao atualizar status do pedido: ${updateError.message}`);
    }

    // Insert audit record in order_status_history
    await supabaseAdmin.from('order_status_history').insert({
      order_id: orderId,
      tenant_id: tenantId,
      from_status: previousStatus,
      to_status: newStatus,
      changed_by: changedBy,
      reason: reason ?? null,
    });

    return {
      previousStatus,
      newStatus,
      updatedAt,
    };
  }

  public async updateOrderPriority(
    tenantId: string,
    orderId: string,
    priority: boolean,
    reason?: string | null,
  ): Promise<DetailedOrder> {
    const updatedAt = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from('orders')
      .update({
        priority,
        priority_reason: reason ?? null,
        updated_at: updatedAt,
      })
      .eq('tenant_id', tenantId)
      .eq('id', orderId);

    if (error) {
      throw new Error(`Erro ao atualizar prioridade do pedido: ${error.message}`);
    }

    const detailed = await this.findOrderById(tenantId, orderId);
    if (!detailed) {
      throw new Error(`Pedido com ID '${orderId}' não encontrado após atualização.`);
    }

    return detailed;
  }

  public async updateEstimatedTime(
    tenantId: string,
    orderId: string,
    minutes: number,
  ): Promise<DetailedOrder> {
    const updatedAt = new Date().toISOString();
    const estimatedDeliveryAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();

    const { error } = await supabaseAdmin
      .from('orders')
      .update({
        estimated_delivery_minutes: minutes,
        estimated_delivery_at: estimatedDeliveryAt,
        updated_at: updatedAt,
      })
      .eq('tenant_id', tenantId)
      .eq('id', orderId);

    if (error) {
      throw new Error(`Erro ao atualizar estimativa de tempo do pedido: ${error.message}`);
    }

    const detailed = await this.findOrderById(tenantId, orderId);
    if (!detailed) {
      throw new Error(`Pedido com ID '${orderId}' não encontrado após atualização.`);
    }

    return detailed;
  }

  public async assignCourier(
    tenantId: string,
    orderId: string,
    courier: { courierId?: string; name: string; phone?: string; vehicle?: string },
  ): Promise<DetailedOrder> {
    const updatedAt = new Date().toISOString();

    const { error } = await supabaseAdmin
      .from('orders')
      .update({
        courier_id: courier.courierId ?? null,
        courier_name: courier.name,
        courier_phone: courier.phone ?? null,
        courier_vehicle: courier.vehicle ?? null,
        updated_at: updatedAt,
      })
      .eq('tenant_id', tenantId)
      .eq('id', orderId);

    if (error) {
      throw new Error(`Erro ao atribuir entregador ao pedido: ${error.message}`);
    }

    const detailed = await this.findOrderById(tenantId, orderId);
    if (!detailed) {
      throw new Error(`Pedido com ID '${orderId}' não encontrado após atualização.`);
    }

    return detailed;
  }

  public async getKitchenQueue(
    tenantId: string,
    statuses: OrderStatus[] = ['received', 'confirmed', 'preparing'],
  ): Promise<DetailedOrder[]> {
    const { data: orders, error } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .in('status', statuses)
      .order('created_at', { ascending: true }); // FIFO Queue for kitchen

    if (error || !orders || orders.length === 0) {
      return [];
    }

    const detailedOrders: DetailedOrder[] = [];
    for (const order of orders as OrderRecord[]) {
      const detailed = await this.findOrderById(tenantId, order.id);
      if (detailed) {
        detailedOrders.push(detailed);
      }
    }

    return detailedOrders;
  }
}

export const orderRepository = new OrderRepository();
