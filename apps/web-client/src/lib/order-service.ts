import QRCode from 'qrcode';
import { createClient } from './supabase/client';
import type { CartItem } from './types';
import type { OrderStatus, PaymentMethod, PaymentStatus, Json } from '@pizzaria/database';
import { getKdsChannelName, getTrackingChannelName } from '@pizzaria/api-contracts';

export type DeliveryType = 'delivery' | 'takeaway';
export type PaymentMethodType = 'pix' | 'credit_card' | 'cash' | 'card_on_delivery';

export type OrderStatusType =
  | 'pending_payment'
  | 'received'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_pickup'
  | 'in_transit'
  | 'delivered'
  | 'completed'
  | 'canceled';

export type PaymentStatusType = 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded';

export interface CourierInfo {
  id?: string;
  name: string;
  phone?: string;
  vehicle?: string;
  avatarUrl?: string;
}

export interface DeliveryAddress {
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  complement?: string;
  referencePoint?: string;
}

export interface CustomerData {
  name: string;
  phone: string;
  email?: string;
}

export interface OrderItemRecord {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  isPizza: boolean;
  sizeName?: string;
  flavors?: string[];
  crustName?: string;
  notes?: string;
}

export interface OrderEntity {
  id: string;
  orderNumber: string;
  tenantId: string;
  tenantName: string;
  customer: CustomerData;
  deliveryType: DeliveryType;
  deliveryAddress?: DeliveryAddress;
  items: OrderItemRecord[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethodType;
  paymentStatus: PaymentStatusType;
  status: OrderStatusType;
  customerNotes?: string;
  changeFor?: number;
  cardBrand?: string;
  cardLast4?: string;
  installments?: number;
  estimatedDeliveryMinutes: number;
  estimatedDeliveryAt: string;
  courier?: CourierInfo | null;
  pix?: {
    qrCodeText: string;
    qrCodeDataUrl: string;
    expiresAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// CRC16 CCITT for standard Pix BRCode Generation
// -----------------------------------------------------------------------------
function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = (crc << 1) ^ 0x1021;
      } else {
        crc = crc << 1;
      }
    }
  }
  const hex = (crc & 0xffff).toString(16).toUpperCase();
  return hex.padStart(4, '0');
}

function formatTlv(tag: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${tag}${len}${value}`;
}

export function generatePixBrCode(
  pixKey: string,
  amount: number,
  merchantName: string,
  merchantCity: string,
  txId: string,
): string {
  const cleanKey = pixKey.trim();
  const cleanName = merchantName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .slice(0, 25);
  const cleanCity = merchantCity
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .slice(0, 15);
  const cleanTxId = txId.replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || 'PEDIDOPIZZA';
  const formattedAmount = amount.toFixed(2);

  const guiTlv = formatTlv('00', 'BR.GOV.BCB.PIX');
  const keyTlv = formatTlv('01', cleanKey);
  const merchantAccountInfo = formatTlv('26', `${guiTlv}${keyTlv}`);

  const payloadNoCrc =
    formatTlv('00', '01') + // Format indicator
    merchantAccountInfo +
    formatTlv('52', '0000') + // Merchant category
    formatTlv('53', '986') + // Currency: BRL
    formatTlv('54', formattedAmount) +
    formatTlv('58', 'BR') +
    formatTlv('59', cleanName) +
    formatTlv('60', cleanCity) +
    formatTlv('62', formatTlv('05', cleanTxId)) +
    '6304';

  const checksum = crc16(payloadNoCrc);
  return `${payloadNoCrc}${checksum}`;
}

// -----------------------------------------------------------------------------
// ViaCEP Lookup
// -----------------------------------------------------------------------------
export interface ViaCepResponse {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

export async function fetchAddressByCep(cep: string): Promise<ViaCepResponse | null> {
  const cleanCep = cep.replace(/\D/g, '');
  if (cleanCep.length !== 8) {
    return null;
  }

  // 1. Try internal Next.js API route first (BFF with server caching & CSP safety)
  try {
    const isBrowser = typeof window !== 'undefined';
    const apiUrl = isBrowser
      ? `/api/cep?cep=${cleanCep}`
      : `https://viacep.com.br/ws/${cleanCep}/json/`;
    const res = await fetch(apiUrl, {
      headers: { Accept: 'application/json' },
    });

    if (res.ok) {
      const data: ViaCepResponse = await res.json();
      if (!data.erro) {
        return data;
      }
      return null;
    }
  } catch (err) {
    console.warn('Internal CEP route lookup warning, attempting direct ViaCEP fallback...', err);
  }

  // 2. Direct fallback to public ViaCEP
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data: ViaCepResponse = await res.json();
    if (data.erro) return null;
    return data;
  } catch (err) {
    console.error('ViaCEP lookup failed', err);
    return null;
  }
}

// -----------------------------------------------------------------------------
// Dynamic Delivery Fee Calculation
// -----------------------------------------------------------------------------
export function calculateDeliveryFreight(
  cep: string,
  deliveryType: DeliveryType,
  subtotal: number,
  baseFee = 7.5,
): { fee: number; estimatedMinutes: number; freeShipping: boolean } {
  if (deliveryType === 'takeaway') {
    return {
      fee: 0,
      estimatedMinutes: 25,
      freeShipping: true,
    };
  }

  // Free delivery above R$ 120,00
  if (subtotal >= 120) {
    return {
      fee: 0,
      estimatedMinutes: 40,
      freeShipping: true,
    };
  }

  // Slight variance based on CEP digits for dynamic realism
  const cleanCep = cep.replace(/\D/g, '');
  const lastDigit = cleanCep ? parseInt(cleanCep.slice(-1), 10) || 0 : 0;
  const variation = (lastDigit % 3) * 1.5;
  const finalFee = Math.round((baseFee + variation) * 100) / 100;

  return {
    fee: finalFee,
    estimatedMinutes: 35 + (lastDigit % 4) * 5,
    freeShipping: false,
  };
}

// -----------------------------------------------------------------------------
// Local & Remote Order Storage & Realtime Synchronization
// -----------------------------------------------------------------------------
const ORDERS_STORAGE_KEY_PREFIX = 'pizzaria_order_';
const LATEST_ORDER_ID_KEY = 'pizzaria_latest_order_id';

export function saveOrderToStorage(order: OrderEntity): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${ORDERS_STORAGE_KEY_PREFIX}${order.id}`, JSON.stringify(order));
    localStorage.setItem(LATEST_ORDER_ID_KEY, order.id);
    if (order.tenantId) {
      localStorage.setItem(`${LATEST_ORDER_ID_KEY}_${order.tenantId}`, order.id);
    }
    // Dispatch custom event for same-tab and cross-tab listeners
    window.dispatchEvent(
      new CustomEvent('pizzaria:order_updated', {
        detail: { orderId: order.id, order },
      }),
    );
  } catch (e) {
    console.warn('Failed to save order to localStorage', e);
  }
}

export function getOrderFromStorage(orderId: string): OrderEntity | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${ORDERS_STORAGE_KEY_PREFIX}${orderId}`);
    if (!raw) return null;
    return JSON.parse(raw) as OrderEntity;
  } catch {
    return null;
  }
}

export function getLatestOrderId(tenantId?: string): string | null {
  if (typeof window === 'undefined') return null;
  if (tenantId) {
    const tenantOrderId = localStorage.getItem(`${LATEST_ORDER_ID_KEY}_${tenantId}`);
    if (tenantOrderId) return tenantOrderId;
  }
  return localStorage.getItem(LATEST_ORDER_ID_KEY);
}

export function getLatestOrderForTenant(tenantId?: string): OrderEntity | null {
  if (typeof window === 'undefined') return null;
  const candidateId = getLatestOrderId(tenantId);
  if (!candidateId) return null;
  const order = getOrderFromStorage(candidateId);
  if (!order) return null;
  if (tenantId && order.tenantId && order.tenantId !== tenantId) {
    return null;
  }
  return order;
}

/**
 * Reconstructs or merges a full OrderEntity from a database row returned by /api/orders
 * (used when the customer reopens the link on WhatsApp, another browser, or after clearing cache).
 */
export function hydrateOrderFromDbRow(row: Record<string, unknown>): OrderEntity {
  const id = String(row.id || '');
  const existing = id ? getOrderFromStorage(id) : null;
  const addrJson =
    row.delivery_address_json && typeof row.delivery_address_json === 'object'
      ? (row.delivery_address_json as Record<string, unknown>)
      : {};

  const status = (row.status as OrderStatusType) || existing?.status || 'received';
  const paymentMethod =
    (row.payment_method as PaymentMethodType) || existing?.paymentMethod || 'pix';
  const impliedPaid =
    paymentMethod === 'pix' &&
    (status === 'confirmed' ||
      status === 'preparing' ||
      status === 'ready_for_pickup' ||
      status === 'in_transit' ||
      status === 'delivered');

  const paymentStatus: PaymentStatusType =
    (row.payment_status as PaymentStatusType) ||
    (impliedPaid ? 'paid' : existing?.paymentStatus || 'pending');

  const courier: CourierInfo | null = row.courier_name
    ? {
        name: String(row.courier_name),
        phone: row.courier_phone ? String(row.courier_phone) : undefined,
        vehicle: row.courier_vehicle ? String(row.courier_vehicle) : undefined,
      }
    : existing?.courier || null;

  const deliveryType: DeliveryType =
    addrJson._deliveryType === 'takeaway' ? 'takeaway' : existing?.deliveryType || 'delivery';

  const deliveryAddress: DeliveryAddress | undefined =
    deliveryType === 'delivery' && typeof addrJson.street === 'string'
      ? {
          cep: String(addrJson.cep || addrJson.postalCode || ''),
          street: String(addrJson.street || ''),
          number: String(addrJson.number || ''),
          neighborhood: String(addrJson.neighborhood || ''),
          city: String(addrJson.city || 'São Paulo'),
          state: String(addrJson.state || 'SP'),
          complement: addrJson.complement ? String(addrJson.complement) : undefined,
          referencePoint: addrJson.referencePoint ? String(addrJson.referencePoint) : undefined,
        }
      : existing?.deliveryAddress;

  const items: OrderItemRecord[] = Array.isArray(addrJson._orderItems)
    ? (addrJson._orderItems as OrderItemRecord[])
    : existing?.items || [];

  const pixData =
    addrJson._pix && typeof addrJson._pix === 'object'
      ? (addrJson._pix as OrderEntity['pix'])
      : existing?.pix;

  const total = typeof row.total_amount === 'number' ? row.total_amount : existing?.total || 0;
  const deliveryFee =
    typeof row.delivery_fee === 'number' ? row.delivery_fee : existing?.deliveryFee || 0;
  const subtotal =
    typeof addrJson._subtotal === 'number'
      ? addrJson._subtotal
      : existing?.subtotal || Math.max(0, total - deliveryFee);

  const hydrated: OrderEntity = {
    id,
    orderNumber: String(
      row.order_number || existing?.orderNumber || `#${id.slice(0, 4).toUpperCase()}`,
    ),
    tenantId: String(row.tenant_id || existing?.tenantId || '11111111-1111-1111-1111-111111111111'),
    tenantName: String(addrJson._tenantName || existing?.tenantName || 'Pizzaria Artesanal'),
    customer: {
      name: String(row.customer_name || existing?.customer?.name || 'Cliente'),
      phone: String(row.customer_phone || existing?.customer?.phone || ''),
      email: existing?.customer?.email,
    },
    deliveryType,
    deliveryAddress,
    items,
    subtotal,
    deliveryFee,
    discount: typeof addrJson._discount === 'number' ? addrJson._discount : existing?.discount || 0,
    total,
    paymentMethod,
    paymentStatus,
    status,
    customerNotes: row.customer_notes ? String(row.customer_notes) : existing?.customerNotes,
    estimatedDeliveryMinutes:
      typeof row.estimated_delivery_minutes === 'number'
        ? row.estimated_delivery_minutes
        : existing?.estimatedDeliveryMinutes || 40,
    estimatedDeliveryAt: String(
      row.estimated_delivery_at || existing?.estimatedDeliveryAt || new Date().toISOString(),
    ),
    courier,
    pix: pixData,
    createdAt: String(row.created_at || existing?.createdAt || new Date().toISOString()),
    updatedAt: String(row.updated_at || existing?.updatedAt || new Date().toISOString()),
  };

  saveOrderToStorage(hydrated);
  return hydrated;
}

/**
 * Looks up customer orders by WhatsApp/Phone or Order Number (#1234) without requiring login.
 */
export async function lookupCustomerOrders(params: {
  tenantId?: string;
  phone?: string;
  orderNumber?: string;
  customerProfileId?: string;
}): Promise<OrderEntity[]> {
  if (typeof window === 'undefined') return [];
  const search = new URLSearchParams();
  if (params.tenantId) search.set('tenantId', params.tenantId);
  if (params.phone) search.set('phone', params.phone);
  if (params.orderNumber) search.set('orderNumber', params.orderNumber);
  if (params.customerProfileId) search.set('customerProfileId', params.customerProfileId);

  try {
    const res = await fetch(`/api/orders?${search.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json = await res.json();
    const rows = Array.isArray(json?.orders) ? (json.orders as Record<string, unknown>[]) : [];
    return rows.map((r) => hydrateOrderFromDbRow(r));
  } catch {
    return [];
  }
}

// -----------------------------------------------------------------------------
// Order Creation Handler
// -----------------------------------------------------------------------------
export interface CreateOrderParams {
  tenantId?: string;
  tenantName?: string;
  customerProfileId?: string | null;
  customer: CustomerData;
  deliveryType: DeliveryType;
  deliveryAddress?: DeliveryAddress;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  discount?: number;
  total: number;
  paymentMethod: PaymentMethodType;
  customerNotes?: string;
  changeFor?: number;
  cardBrand?: string;
  cardLast4?: string;
  installments?: number;
}

export async function createOrder(params: CreateOrderParams): Promise<OrderEntity> {
  const orderId = crypto.randomUUID();
  const orderNumInt = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `#${orderNumInt}`;
  const now = new Date();
  const nowIso = now.toISOString();

  const isPix = params.paymentMethod === 'pix';
  const initialStatus: OrderStatusType = isPix ? 'pending_payment' : 'received';
  const initialPaymentStatus: PaymentStatusType =
    params.paymentMethod === 'credit_card' ? 'paid' : isPix ? 'pending' : 'pending';

  const estMinutes = params.deliveryType === 'takeaway' ? 25 : 45;
  const estimatedDeliveryAt = new Date(now.getTime() + estMinutes * 60 * 1000).toISOString();

  // Convert CartItems to OrderItemRecord
  const orderItems: OrderItemRecord[] = params.items.map((ci) => ({
    id: ci.id,
    productId: ci.productId,
    name: ci.name,
    quantity: ci.quantity,
    unitPrice: ci.unitPrice,
    subtotal: ci.subtotal,
    isPizza: ci.isPizza,
    sizeName: ci.size?.name,
    flavors: ci.flavors?.map((f) => f.name),
    crustName: ci.crust?.name,
    notes: ci.notes,
  }));

  let pixData: OrderEntity['pix'] | undefined = undefined;
  if (isPix) {
    const pixKey = 'contato@pizzariabellanapoli.com.br';
    const merchantName = params.tenantName || 'Pizzaria Bella Napoli';
    const merchantCity = params.deliveryAddress?.city || 'Sao Paulo';
    const qrCodeText = generatePixBrCode(
      pixKey,
      params.total,
      merchantName,
      merchantCity,
      orderNumber,
    );

    let qrCodeDataUrl = '';
    try {
      qrCodeDataUrl = await QRCode.toDataURL(qrCodeText, {
        width: 320,
        margin: 2,
        color: {
          dark: '#181311',
          light: '#FFFFFF',
        },
      });
    } catch (err) {
      console.error('Failed to generate QR Code', err);
    }

    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString(); // 15 minutes
    pixData = {
      qrCodeText,
      qrCodeDataUrl,
      expiresAt,
    };
  }

  const orderEntity: OrderEntity = {
    id: orderId,
    orderNumber,
    tenantId: params.tenantId || '11111111-1111-1111-1111-111111111111',
    tenantName: params.tenantName || 'Pizzaria Bella Napoli',
    customer: params.customer,
    deliveryType: params.deliveryType,
    deliveryAddress: params.deliveryAddress,
    items: orderItems,
    subtotal: params.subtotal,
    deliveryFee: params.deliveryFee,
    discount: params.discount || 0,
    total: params.total,
    paymentMethod: params.paymentMethod,
    paymentStatus: initialPaymentStatus,
    status: initialStatus,
    customerNotes: params.customerNotes,
    changeFor: params.changeFor,
    cardBrand: params.cardBrand,
    cardLast4: params.cardLast4,
    installments: params.installments,
    estimatedDeliveryMinutes: estMinutes,
    estimatedDeliveryAt,
    courier: null,
    pix: pixData,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Always store locally first for instant availability
  saveOrderToStorage(orderEntity);

  const kdsPayload = toKdsOrder(orderEntity);
  const dbPaymentMethod: PaymentMethod =
    params.paymentMethod === 'card_on_delivery' ? 'credit_card' : params.paymentMethod;
  const dbPaymentStatus: PaymentStatus = initialPaymentStatus;
  const dbAddress: Json = {
    ...(params.deliveryAddress ? (params.deliveryAddress as unknown as Record<string, Json>) : {}),
    _deliveryType: params.deliveryType,
    _tenantName: orderEntity.tenantName,
    _subtotal: params.subtotal,
    _discount: params.discount || 0,
    _orderItems: orderItems as unknown as Json,
    _pix: (pixData || null) as unknown as Json,
    _kdsItems: kdsPayload.items as unknown as Json,
  };

  const orderRowPayload = {
    id: orderId,
    tenant_id: orderEntity.tenantId,
    customer_profile_id: params.customerProfileId || null,
    order_number: orderNumber,
    customer_name: params.customer.name,
    customer_phone: params.customer.phone,
    status: initialStatus as OrderStatus,
    total_amount: params.total,
    delivery_fee: params.deliveryFee,
    payment_method: dbPaymentMethod,
    payment_status: dbPaymentStatus,
    customer_notes: params.customerNotes || null,
    estimated_delivery_minutes: estMinutes,
    estimated_delivery_at: estimatedDeliveryAt,
    delivery_address_json: dbAddress,
    created_at: nowIso,
    updated_at: nowIso,
  };

  // Attempt persistence via internal Next.js BFF API (handles guest checkout RLS cleanly)
  let persistedViaApi = false;
  if (typeof window !== 'undefined') {
    try {
      const apiRes = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderRowPayload),
      });
      if (apiRes.ok) {
        persistedViaApi = true;
      }
    } catch (err) {
      console.info('BFF /api/orders insert fallback notice:', err);
    }
  }

  // Fallback direct Supabase persistence
  if (!persistedViaApi) {
    try {
      const supabase = createClient();
      await supabase.from('orders').insert(orderRowPayload);
    } catch (err: unknown) {
      // Non-blocking: local store handles fallback smoothly
      console.info('Supabase order insert note:', err);
    }
  }

  // Broadcast NEW_ORDER to KDS channels in real time
  try {
    const supabase = createClient();
    const channel1 = supabase.channel(getKdsChannelName(orderEntity.tenantId));
    channel1.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void channel1.send({
          type: 'broadcast',
          event: 'NEW_ORDER',
          payload: kdsPayload,
        });
      }
    });
  } catch (err) {
    console.info('KDS broadcast note:', err);
  }

  return orderEntity;
}

export function toKdsOrder(order: OrderEntity) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    tenantId: order.tenantId,
    customerName: order.customer.name,
    customerPhone: order.customer.phone || null,
    deliveryType: order.deliveryType,
    deliveryAddress: order.deliveryAddress
      ? {
          street: order.deliveryAddress.street,
          number: order.deliveryAddress.number,
          neighborhood: order.deliveryAddress.neighborhood,
          city: order.deliveryAddress.city,
          complement: order.deliveryAddress.complement,
          postalCode: order.deliveryAddress.cep,
        }
      : null,
    customerNotes: order.customerNotes || null,
    status: order.status,
    paymentMethod: order.paymentMethod === 'card_on_delivery' ? 'credit_card' : order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalAmount: order.total,
    priority: false,
    items: order.items.map((it) => ({
      id: it.id,
      productName: it.name,
      quantity: it.quantity,
      sizeName: it.sizeName || null,
      slices: it.sizeName ? 8 : null,
      flavors: it.flavors,
      crustName: it.crustName || null,
      notes: it.notes || null,
      isPizza: it.isPizza,
    })),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

// -----------------------------------------------------------------------------
// Order Status Updates & Realtime Broadcasting
// -----------------------------------------------------------------------------
export async function updateOrderStatus(
  orderId: string,
  newStatus: OrderStatusType,
  extra?: {
    paymentStatus?: PaymentStatusType;
    courier?: CourierInfo | null;
    estimatedDeliveryMinutes?: number;
    statusReason?: string;
  },
): Promise<OrderEntity | null> {
  const existing = getOrderFromStorage(orderId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const updated: OrderEntity = {
    ...existing,
    status: newStatus,
    paymentStatus: extra?.paymentStatus || existing.paymentStatus,
    courier: extra?.courier !== undefined ? extra.courier : existing.courier,
    estimatedDeliveryMinutes:
      extra?.estimatedDeliveryMinutes !== undefined
        ? extra.estimatedDeliveryMinutes
        : existing.estimatedDeliveryMinutes,
    updatedAt: nowIso,
  };

  saveOrderToStorage(updated);

  // Attempt database status update
  try {
    const supabase = createClient();
    await supabase
      .from('orders')
      .update({
        status: newStatus as OrderStatus,
        payment_status: extra?.paymentStatus || undefined,
        updated_at: nowIso,
      })
      .eq('id', orderId);
  } catch (err) {
    console.info('Supabase database update note:', err);
  }

  // Broadcast to Supabase Realtime channel `order:${orderId}:tracking`
  try {
    const supabase = createClient();
    const trackingChannel = supabase.channel(getTrackingChannelName(orderId));
    await trackingChannel.send({
      type: 'broadcast',
      event: 'STATUS_CHANGED',
      payload: {
        orderId,
        orderNumber: updated.orderNumber,
        tenantId: updated.tenantId,
        status: newStatus,
        previousStatus: existing.status,
        statusReason: extra?.statusReason || null,
        courier: updated.courier,
        estimatedDeliveryMinutes: updated.estimatedDeliveryMinutes,
        updatedAt: nowIso,
        timestamp: nowIso,
      },
    });

    // Also broadcast to KDS
    const kdsPayload = toKdsOrder(updated);
    const kdsChannel = supabase.channel(getKdsChannelName(updated.tenantId));
    await kdsChannel.send({
      type: 'broadcast',
      event: 'STATUS_CHANGED',
      payload: {
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        tenantId: updated.tenantId,
        status: newStatus,
        updatedAt: nowIso,
      },
    });

    await kdsChannel.send({
      type: 'broadcast',
      event: 'NEW_ORDER',
      payload: kdsPayload,
    });
  } catch (err) {
    console.info('Supabase realtime broadcast notice:', err);
  }

  return updated;
}

export async function simulatePixWebhookApproval(orderId: string): Promise<OrderEntity | null> {
  return updateOrderStatus(orderId, 'confirmed', {
    paymentStatus: 'paid',
    statusReason: 'Pagamento Pix aprovado com sucesso via Webhook Bancário.',
  });
}
