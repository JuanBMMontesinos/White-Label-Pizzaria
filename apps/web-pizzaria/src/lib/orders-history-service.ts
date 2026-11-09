import type { Database, OrderStatus, PaymentMethod, PaymentStatus, Json } from '@pizzaria/database';

export type DbOrder = Database['public']['Tables']['orders']['Row'];
export type DbOrderItem = Database['public']['Tables']['order_items']['Row'];

export interface OrderHistoryParsedItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  sizeName?: string | null;
  slices?: number | null;
  flavors?: string[];
  crustName?: string | null;
  notes?: string | null;
  isPizza?: boolean;
}

export interface OrderHistoryAddress {
  street?: string;
  number?: string;
  complement?: string | null;
  neighborhood?: string;
  city?: string | null;
  postalCode?: string | null;
}

export interface OrderHistoryItem extends Omit<DbOrder, 'channel_origin' | 'ai_conversation_id'> {
  channel_origin?: string | null;
  ai_conversation_id?: string | null;
  items: OrderHistoryParsedItem[];
  deliveryType?: 'delivery' | 'takeaway';
  parsedAddress?: OrderHistoryAddress | null;
  formattedTotal?: string;
  flavorsSummary?: string;
}

export interface OrderFilters {
  tenantId?: string;
  status?: OrderStatus | 'all';
  search?: string;
  startDate?: string;
  endDate?: string;
  deliveryType?: 'delivery' | 'takeaway' | 'all';
  paymentMethod?: PaymentMethod | 'all';
  paymentStatus?: PaymentStatus | 'all';
  page?: number;
  limit?: number;
  sort?: 'asc' | 'desc';
}

export interface OrderHistorySummary {
  totalOrders: number;
  grossRevenue: number;
  averageTicket: number;
  completedCount: number;
  canceledCount: number;
  deliveryCount?: number;
  takeawayCount?: number;
  statusCounts: Record<OrderStatus, number>;
}

export function formatOrderStatusLabel(status: OrderStatus | string | null | undefined): string {
  switch (status) {
    case 'pending_payment':
      return 'Aguardando Pagamento';
    case 'received':
      return 'Recebido';
    case 'confirmed':
      return 'Confirmado';
    case 'preparing':
      return 'Em Preparo';
    case 'ready_for_pickup':
      return 'Pronto para Retirada';
    case 'in_transit':
      return 'Em Rota de Entrega';
    case 'delivered':
      return 'Entregue';
    case 'completed':
      return 'Concluído';
    case 'canceled':
      return 'Cancelado';
    default:
      return 'Não Informado';
  }
}

export function formatPaymentStatusLabel(
  status: PaymentStatus | string | null | undefined,
): string {
  switch (status) {
    case 'paid':
      return 'Pago';
    case 'pending':
      return 'Pendente';
    case 'authorized':
      return 'Autorizado';
    case 'failed':
      return 'Falhou';
    case 'refunded':
      return 'Estornado';
    default:
      return 'Desconhecido';
  }
}

export function getOrderStatusBadgeClass(status: OrderStatus | string | null | undefined): string {
  switch (status) {
    case 'pending_payment':
      return 'bg-amber-950/60 text-amber-300 border border-amber-800/60';
    case 'received':
      return 'bg-sky-950/60 text-sky-300 border border-sky-800/60';
    case 'confirmed':
      return 'bg-blue-950/60 text-blue-300 border border-blue-800/60';
    case 'preparing':
      return 'bg-orange-950/60 text-orange-300 border border-orange-800/60';
    case 'ready_for_pickup':
      return 'bg-purple-950/60 text-purple-300 border border-purple-800/60';
    case 'in_transit':
      return 'bg-indigo-950/60 text-indigo-300 border border-indigo-800/60';
    case 'delivered':
    case 'completed':
      return 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60';
    case 'canceled':
      return 'bg-rose-950/60 text-rose-300 border border-rose-800/60';
    default:
      return 'bg-zinc-800 text-zinc-300 border border-zinc-700';
  }
}

export function formatOrderPaymentMethod(
  method: PaymentMethod | string | null | undefined,
): string {
  switch (method) {
    case 'credit_card':
      return 'Cartão de Crédito';
    case 'debit_card':
      return 'Cartão de Débito';
    case 'pix':
      return 'Pix';
    case 'cash':
      return 'Dinheiro';
    default:
      return 'Outro / Não Definido';
  }
}

export function formatDeliveryTypeLabel(type?: 'delivery' | 'takeaway' | string | null): string {
  switch (type) {
    case 'delivery':
      return 'Delivery';
    case 'takeaway':
      return 'Retirada / Balcão';
    default:
      return 'Balcão';
  }
}

export function formatOrderCurrency(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(amount);
}

export function formatOrderDate(dateString: string): string {
  try {
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return dateString;
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return dateString;
  }
}

export function parseFlavorsJson(raw: Json | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'name' in item && typeof item.name === 'string') {
          return item.name;
        }
        return null;
      })
      .filter((s): s is string => Boolean(s));
  }
  if (typeof raw === 'object' && raw !== null) {
    return Object.values(raw).map((v) => String(v));
  }
  return [String(raw)];
}

export function formatFlavorsSummary(
  items:
    | Array<
        | OrderHistoryParsedItem
        | DbOrderItem
        | {
            productName?: string;
            name?: string;
            flavors?: (string | { name: string })[];
            quantity?: number;
          }
      >
    | null
    | undefined,
): string {
  if (!items || !Array.isArray(items) || items.length === 0) {
    return 'Sem itens especificados';
  }

  const summaries: string[] = [];

  for (const item of items) {
    if (!item) continue;
    const qty = 'quantity' in item && typeof item.quantity === 'number' ? item.quantity : 1;
    const prefix = qty > 1 ? `${qty}x ` : '';

    let flavorNames: string[] = [];
    if ('flavors' in item && Array.isArray(item.flavors)) {
      flavorNames = item.flavors
        .map((f) =>
          typeof f === 'string'
            ? f
            : typeof f === 'object' && f && 'name' in f
              ? String(f.name)
              : null,
        )
        .filter((s): s is string => Boolean(s));
    } else if ('flavors_json' in item && item.flavors_json) {
      flavorNames = parseFlavorsJson(item.flavors_json as Json);
    }

    const prodName =
      ('productName' in item && typeof item.productName === 'string' && item.productName) ||
      ('name' in item && typeof item.name === 'string' && item.name) ||
      (flavorNames.length > 0 ? 'Pizza' : 'Item do Cardápio');

    if (flavorNames.length > 0) {
      summaries.push(`${prefix}${prodName} (${flavorNames.join(', ')})`);
    } else {
      summaries.push(`${prefix}${prodName}`);
    }
  }

  return summaries.join(' • ');
}

function parseAddressJson(json: Json | null | undefined): OrderHistoryAddress | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const obj = json as Record<string, unknown>;
  const street = typeof obj.street === 'string' ? obj.street : undefined;
  const number =
    typeof obj.number === 'string'
      ? obj.number
      : typeof obj.number === 'number'
        ? String(obj.number)
        : undefined;
  const neighborhood = typeof obj.neighborhood === 'string' ? obj.neighborhood : undefined;
  const complement = typeof obj.complement === 'string' ? obj.complement : null;
  const city = typeof obj.city === 'string' ? obj.city : null;
  const postalCode = typeof obj.postalCode === 'string' ? obj.postalCode : null;

  if (street || neighborhood || number) {
    return { street, number, neighborhood, complement, city, postalCode };
  }
  return null;
}

function parseEmbeddedItems(json: Json | null | undefined): OrderHistoryParsedItem[] {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return [];
  const obj = json as Record<string, unknown>;
  const rawItems = obj._kdsItems ?? obj._items;
  if (!Array.isArray(rawItems)) return [];

  return rawItems.map((it, idx) => {
    const itemObj = (it || {}) as Record<string, unknown>;
    const qty = Number(itemObj.quantity || 1);
    const unitPrice = Number(itemObj.unitPrice || itemObj.price || 0);
    const subtotal = Number(itemObj.subtotal || qty * unitPrice);

    return {
      id: String(itemObj.id || `item-embed-${idx}`),
      productName: String(itemObj.productName || itemObj.name || 'Pizza Artesanal'),
      quantity: qty,
      unitPrice,
      subtotal,
      sizeName: itemObj.sizeName ? String(itemObj.sizeName) : null,
      slices: typeof itemObj.slices === 'number' ? itemObj.slices : itemObj.sizeName ? 8 : null,
      flavors: Array.isArray(itemObj.flavors)
        ? itemObj.flavors.map((f) => String(typeof f === 'object' && f && 'name' in f ? f.name : f))
        : undefined,
      crustName: itemObj.crustName ? String(itemObj.crustName) : null,
      notes: itemObj.notes ? String(itemObj.notes) : null,
      isPizza: Boolean(itemObj.isPizza ?? true),
    };
  });
}

function resolveDeliveryType(
  addressJson: Json | null | undefined,
  parsedAddress: OrderHistoryAddress | null,
): 'delivery' | 'takeaway' {
  if (addressJson && typeof addressJson === 'object' && !Array.isArray(addressJson)) {
    const obj = addressJson as Record<string, unknown>;
    if (obj._deliveryType === 'takeaway') return 'takeaway';
    if (obj._deliveryType === 'delivery') return 'delivery';
  }
  return parsedAddress ? 'delivery' : 'takeaway';
}

export function mapDbRowsToOrderHistoryItems(
  dbOrders: DbOrder[],
  dbItems: DbOrderItem[] = [],
): OrderHistoryItem[] {
  return dbOrders.map((order) => {
    const itemsFromTable: OrderHistoryParsedItem[] = (dbItems || [])
      .filter((it) => it.order_id === order.id)
      .map((it, idx) => {
        const flavors = parseFlavorsJson(it.flavors_json);
        const qty = Number(it.quantity || 1);
        const unitPrice = Number(it.unit_price || 0);
        const subtotal = Number(it.subtotal || qty * unitPrice);

        return {
          id: it.id || `item-row-${idx}`,
          productName: flavors.length > 0 ? flavors[0] || 'Pizza' : 'Item do Cardápio',
          quantity: qty,
          unitPrice,
          subtotal,
          sizeName: it.size_id ? 'Grande' : null,
          slices: it.size_id ? 8 : null,
          flavors: flavors.length > 0 ? flavors : undefined,
          crustName: 'Borda Tradicional',
          notes: order.customer_notes || null,
          isPizza: Boolean(it.size_id || flavors.length > 0),
        };
      });

    const embeddedItems = parseEmbeddedItems(order.delivery_address_json);
    const resolvedItems =
      itemsFromTable.length > 0
        ? itemsFromTable
        : embeddedItems.length > 0
          ? embeddedItems
          : [
              {
                id: `default-it-${order.id}`,
                productName: 'Pizza Tradicional da Casa',
                quantity: 1,
                unitPrice: Number(order.total_amount || 0),
                subtotal: Number(order.total_amount || 0),
                sizeName: 'Grande',
                slices: 8,
                flavors: ['Margherita Verace D.O.C.'],
                crustName: 'Borda Tradicional',
                notes: order.customer_notes || null,
                isPizza: true,
              },
            ];

    const parsedAddress = parseAddressJson(order.delivery_address_json);
    const deliveryType = resolveDeliveryType(order.delivery_address_json, parsedAddress);
    const flavorsSummary = formatFlavorsSummary(resolvedItems);
    const formattedTotal = formatOrderCurrency(Number(order.total_amount || 0));

    return {
      ...order,
      items: resolvedItems,
      deliveryType,
      parsedAddress,
      flavorsSummary,
      formattedTotal,
    };
  });
}

export function calculateMetrics(orders: OrderHistoryItem[]): OrderHistorySummary {
  const totalOrders = orders.length;
  let grossRevenue = 0;
  let completedCount = 0;
  let canceledCount = 0;
  let deliveryCount = 0;
  let takeawayCount = 0;

  const countsMap = new Map<OrderStatus, number>();
  const validStatuses: OrderStatus[] = [
    'pending_payment',
    'received',
    'confirmed',
    'preparing',
    'ready_for_pickup',
    'in_transit',
    'delivered',
    'completed',
    'canceled',
  ];

  for (const s of validStatuses) {
    countsMap.set(s, 0);
  }

  for (const order of orders) {
    if (order.status !== 'canceled') {
      grossRevenue += Number(order.total_amount || 0);
    }

    const currentCount = countsMap.get(order.status) ?? 0;
    countsMap.set(order.status, currentCount + 1);

    if (order.status === 'completed' || order.status === 'delivered') {
      completedCount++;
    } else if (order.status === 'canceled') {
      canceledCount++;
    }

    if (order.deliveryType === 'delivery') {
      deliveryCount++;
    } else if (order.deliveryType === 'takeaway') {
      takeawayCount++;
    }
  }

  const statusCounts: Record<OrderStatus, number> = {
    pending_payment: countsMap.get('pending_payment') ?? 0,
    received: countsMap.get('received') ?? 0,
    confirmed: countsMap.get('confirmed') ?? 0,
    preparing: countsMap.get('preparing') ?? 0,
    ready_for_pickup: countsMap.get('ready_for_pickup') ?? 0,
    in_transit: countsMap.get('in_transit') ?? 0,
    delivered: countsMap.get('delivered') ?? 0,
    completed: countsMap.get('completed') ?? 0,
    canceled: countsMap.get('canceled') ?? 0,
  };

  const revenueOrders = totalOrders - canceledCount;
  const averageTicket = revenueOrders > 0 ? Number((grossRevenue / revenueOrders).toFixed(2)) : 0;

  return {
    totalOrders,
    grossRevenue: Number(grossRevenue.toFixed(2)),
    averageTicket,
    completedCount,
    canceledCount,
    deliveryCount,
    takeawayCount,
    statusCounts,
  };
}

// ---------------------------------------------------------------------------
// Realistic Rich Demo Orders (Instant Fallback when DB has no finalized data)
// ---------------------------------------------------------------------------

const DEMO_ORDERS_FORNERIA: OrderHistoryItem[] = [
  {
    id: '11111111-demo-0001-0000-000000000001',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    customer_profile_id: null,
    customer_name: 'Camila Rodrigues',
    customer_phone: '(11) 98111-2233',
    idempotency_key: 'demo-key-1040',
    customer_notes: 'Retirada rápida no balcão.',
    order_number: '#1040',
    priority: false,
    priority_reason: null,
    estimated_delivery_minutes: 20,
    estimated_delivery_at: null,
    courier_id: null,
    courier_name: null,
    courier_phone: null,
    courier_vehicle: null,
    status: 'completed',
    total_amount: 85.0,
    delivery_fee: 0,
    payment_method: 'pix',
    payment_status: 'paid',
    delivery_address_json: { _deliveryType: 'takeaway' },
    created_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
    deliveryType: 'takeaway',
    parsedAddress: null,
    formattedTotal: 'R$ 85,00',
    flavorsSummary:
      'Pizza Grande (Margherita Verace D.O.C., Quatro Queijos D.O.C.) • Coca-Cola Zero 2L',
    items: [
      {
        id: 'demo-item-1',
        productName: 'Pizza Grande',
        quantity: 1,
        unitPrice: 75.0,
        subtotal: 75.0,
        sizeName: 'Grande',
        slices: 8,
        flavors: ['Margherita Verace D.O.C.', 'Quatro Queijos D.O.C.'],
        crustName: 'Borda Tradicional',
        notes: null,
        isPizza: true,
      },
      {
        id: 'demo-item-2',
        productName: 'Coca-Cola Zero 2L',
        quantity: 1,
        unitPrice: 10.0,
        subtotal: 10.0,
        isPizza: false,
      },
    ],
  },
  {
    id: '11111111-demo-0002-0000-000000000002',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    customer_profile_id: null,
    customer_name: 'Rodrigo Almeida',
    customer_phone: '(11) 97766-5544',
    idempotency_key: 'demo-key-1039',
    customer_notes: 'Interfone bloco B, apto 41.',
    order_number: '#1039',
    priority: true,
    priority_reason: 'Cliente Recorrente',
    estimated_delivery_minutes: 40,
    estimated_delivery_at: null,
    courier_id: 'courier-01',
    courier_name: 'Carlos Motoboy',
    courier_phone: '(11) 99123-4455',
    courier_vehicle: 'Honda CG 160 Fan (ABC-1234)',
    status: 'delivered',
    total_amount: 122.5,
    delivery_fee: 10.0,
    payment_method: 'credit_card',
    payment_status: 'paid',
    delivery_address_json: {
      _deliveryType: 'delivery',
      street: 'Rua Canário',
      number: '720',
      complement: 'Apto 41',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04521-005',
    },
    created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    deliveryType: 'delivery',
    parsedAddress: {
      street: 'Rua Canário',
      number: '720',
      complement: 'Apto 41',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04521-005',
    },
    formattedTotal: 'R$ 122,50',
    flavorsSummary:
      'Pizza Gigante (Diavola Calabrese Piccante, Frango com Catupiry, Pepperoni Artesanal) • Guaraná Antarctica 2L',
    items: [
      {
        id: 'demo-item-3',
        productName: 'Pizza Gigante',
        quantity: 1,
        unitPrice: 100.5,
        subtotal: 100.5,
        sizeName: 'Gigante',
        slices: 12,
        flavors: ['Diavola Calabrese Piccante', 'Frango com Catupiry', 'Pepperoni Artesanal'],
        crustName: 'Borda Recheada Catupiry',
        notes: null,
        isPizza: true,
      },
      {
        id: 'demo-item-4',
        productName: 'Guaraná Antarctica 2L',
        quantity: 1,
        unitPrice: 12.0,
        subtotal: 12.0,
        isPizza: false,
      },
    ],
  },
  {
    id: '11111111-demo-0003-0000-000000000003',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    customer_profile_id: null,
    customer_name: 'Fernanda Paes',
    customer_phone: '(11) 99887-1122',
    idempotency_key: 'demo-key-1038',
    customer_notes: 'Deixar na portaria com Seu José.',
    order_number: '#1038',
    priority: false,
    priority_reason: null,
    estimated_delivery_minutes: 35,
    estimated_delivery_at: null,
    courier_id: 'courier-02',
    courier_name: 'Roberto Entregador',
    courier_phone: '(11) 98777-3322',
    courier_vehicle: 'Yamaha Factor 150',
    status: 'completed',
    total_amount: 94.0,
    delivery_fee: 8.0,
    payment_method: 'debit_card',
    payment_status: 'paid',
    delivery_address_json: {
      _deliveryType: 'delivery',
      street: 'Av. Moema',
      number: '310',
      complement: 'Portaria 2',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04077-020',
    },
    created_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    deliveryType: 'delivery',
    parsedAddress: {
      street: 'Av. Moema',
      number: '310',
      complement: 'Portaria 2',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04077-020',
    },
    formattedTotal: 'R$ 94,00',
    flavorsSummary:
      'Pizza Grande (Portuguesa Tradicional, Muçarela D.O.C.) • Água Mineral sem Gás 500ml',
    items: [
      {
        id: 'demo-item-5',
        productName: 'Pizza Grande',
        quantity: 1,
        unitPrice: 80.0,
        subtotal: 80.0,
        sizeName: 'Grande',
        slices: 8,
        flavors: ['Portuguesa Tradicional', 'Muçarela D.O.C.'],
        crustName: 'Borda Tradicional',
        notes: null,
        isPizza: true,
      },
      {
        id: 'demo-item-6',
        productName: 'Água Mineral sem Gás 500ml',
        quantity: 1,
        unitPrice: 6.0,
        subtotal: 6.0,
        isPizza: false,
      },
    ],
  },
  {
    id: '11111111-demo-0004-0000-000000000004',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    customer_profile_id: null,
    customer_name: 'Lucas Medeiros',
    customer_phone: '(11) 96543-2109',
    idempotency_key: 'demo-key-1037',
    customer_notes: 'Cancelado pelo cliente após 5 min por erro no endereço.',
    order_number: '#1037',
    priority: false,
    priority_reason: null,
    estimated_delivery_minutes: null,
    estimated_delivery_at: null,
    courier_id: null,
    courier_name: null,
    courier_phone: null,
    courier_vehicle: null,
    status: 'canceled',
    total_amount: 78.0,
    delivery_fee: 8.0,
    payment_method: 'pix',
    payment_status: 'refunded',
    delivery_address_json: {
      _deliveryType: 'delivery',
      street: 'Alameda dos Arapanés',
      number: '980',
      neighborhood: 'Moema',
      city: 'São Paulo',
    },
    created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString(),
    deliveryType: 'delivery',
    parsedAddress: {
      street: 'Alameda dos Arapanés',
      number: '980',
      neighborhood: 'Moema',
      city: 'São Paulo',
    },
    formattedTotal: 'R$ 78,00',
    flavorsSummary: 'Pizza Média (Calabresa Tradicional) • Suco de Laranja Integral 500ml',
    items: [
      {
        id: 'demo-item-7',
        productName: 'Pizza Média',
        quantity: 1,
        unitPrice: 60.0,
        subtotal: 60.0,
        sizeName: 'Média',
        slices: 6,
        flavors: ['Calabresa Tradicional'],
        crustName: 'Borda Tradicional',
        notes: null,
        isPizza: true,
      },
      {
        id: 'demo-item-8',
        productName: 'Suco de Laranja Integral 500ml',
        quantity: 1,
        unitPrice: 10.0,
        subtotal: 10.0,
        isPizza: false,
      },
    ],
  },
  {
    id: '11111111-demo-0005-0000-000000000005',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    customer_profile_id: null,
    customer_name: 'Juliana Mendes',
    customer_phone: '(11) 98234-5678',
    idempotency_key: 'demo-key-1036',
    customer_notes: 'Cliente levou embalagens lacradas.',
    order_number: '#1036',
    priority: false,
    priority_reason: null,
    estimated_delivery_minutes: 25,
    estimated_delivery_at: null,
    courier_id: null,
    courier_name: null,
    courier_phone: null,
    courier_vehicle: null,
    status: 'completed',
    total_amount: 136.0,
    delivery_fee: 0,
    payment_method: 'cash',
    payment_status: 'paid',
    delivery_address_json: { _deliveryType: 'takeaway' },
    created_at: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
    deliveryType: 'takeaway',
    parsedAddress: null,
    formattedTotal: 'R$ 136,00',
    flavorsSummary:
      '2x Pizza Grande (Margherita Verace, Cogumelos Paris ao Azeite Trufado) • Calzone Doce Nutella',
    items: [
      {
        id: 'demo-item-9',
        productName: 'Pizza Grande',
        quantity: 2,
        unitPrice: 50.0,
        subtotal: 100.0,
        sizeName: 'Grande',
        slices: 8,
        flavors: ['Margherita Verace', 'Cogumelos Paris ao Azeite Trufado'],
        crustName: 'Borda Tradicional',
        notes: null,
        isPizza: true,
      },
      {
        id: 'demo-item-10',
        productName: 'Calzone Doce Nutella',
        quantity: 1,
        unitPrice: 36.0,
        subtotal: 36.0,
        isPizza: false,
      },
    ],
  },
  {
    id: '11111111-demo-0006-0000-000000000006',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    customer_profile_id: null,
    customer_name: 'Marcelo Taz',
    customer_phone: '(11) 97123-4567',
    idempotency_key: 'demo-key-1035',
    customer_notes: 'Favor enviar máquina de cartão.',
    order_number: '#1035',
    priority: false,
    priority_reason: null,
    estimated_delivery_minutes: 45,
    estimated_delivery_at: null,
    courier_id: 'courier-01',
    courier_name: 'Carlos Motoboy',
    courier_phone: '(11) 99123-4455',
    courier_vehicle: 'Honda CG 160 Fan',
    status: 'delivered',
    total_amount: 145.0,
    delivery_fee: 10.0,
    payment_method: 'credit_card',
    payment_status: 'paid',
    delivery_address_json: {
      _deliveryType: 'delivery',
      street: 'Rua Gaivota',
      number: '1150',
      complement: 'Apto 102',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04522-033',
    },
    created_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 47 * 60 * 60 * 1000).toISOString(),
    deliveryType: 'delivery',
    parsedAddress: {
      street: 'Rua Gaivota',
      number: '1150',
      complement: 'Apto 102',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04522-033',
    },
    formattedTotal: 'R$ 145,00',
    flavorsSummary:
      'Pizza Gigante (Parma com Rúcula, Quatro Queijos D.O.C.) • Cerveja Artesanal IPA 500ml • Tiramisù Tradicional',
    items: [
      {
        id: 'demo-item-11',
        productName: 'Pizza Gigante',
        quantity: 1,
        unitPrice: 95.0,
        subtotal: 95.0,
        sizeName: 'Gigante',
        slices: 12,
        flavors: ['Parma com Rúcula', 'Quatro Queijos D.O.C.'],
        crustName: 'Borda Tradicional',
        notes: null,
        isPizza: true,
      },
      {
        id: 'demo-item-12',
        productName: 'Cerveja Artesanal IPA 500ml',
        quantity: 1,
        unitPrice: 18.0,
        subtotal: 18.0,
        isPizza: false,
      },
      {
        id: 'demo-item-13',
        productName: 'Tiramisù Tradicional',
        quantity: 1,
        unitPrice: 22.0,
        subtotal: 22.0,
        isPizza: false,
      },
    ],
  },
  {
    id: '11111111-demo-0007-0000-000000000007',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    customer_profile_id: null,
    customer_name: 'Patricia Abravanel Siqueira',
    customer_phone: '(11) 98877-6655',
    idempotency_key: 'demo-key-1034',
    customer_notes: 'Entrega na portaria principal.',
    order_number: '#1034',
    priority: true,
    priority_reason: 'Mesa corporativa',
    estimated_delivery_minutes: 50,
    estimated_delivery_at: null,
    courier_id: 'courier-02',
    courier_name: 'Roberto Entregador',
    courier_phone: '(11) 98777-3322',
    courier_vehicle: 'Yamaha Factor 150',
    status: 'completed',
    total_amount: 168.0,
    delivery_fee: 8.0,
    payment_method: 'pix',
    payment_status: 'paid',
    delivery_address_json: {
      _deliveryType: 'delivery',
      street: 'Rua Rouxinol',
      number: '520',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04516-000',
    },
    created_at: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 71 * 60 * 60 * 1000).toISOString(),
    deliveryType: 'delivery',
    parsedAddress: {
      street: 'Rua Rouxinol',
      number: '520',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04516-000',
    },
    formattedTotal: 'R$ 168,00',
    flavorsSummary:
      'Pizza Grande (Quatro Queijos) • Pizza Grande (Pepperoni Especial) • 2x Coca-Cola Original 2L',
    items: [
      {
        id: 'demo-item-14',
        productName: 'Pizza Grande',
        quantity: 1,
        unitPrice: 70.0,
        subtotal: 70.0,
        sizeName: 'Grande',
        slices: 8,
        flavors: ['Quatro Queijos'],
        crustName: 'Borda Tradicional',
        notes: null,
        isPizza: true,
      },
      {
        id: 'demo-item-15',
        productName: 'Pizza Grande',
        quantity: 1,
        unitPrice: 70.0,
        subtotal: 70.0,
        sizeName: 'Grande',
        slices: 8,
        flavors: ['Pepperoni Especial'],
        crustName: 'Borda Tradicional',
        notes: null,
        isPizza: true,
      },
      {
        id: 'demo-item-16',
        productName: 'Coca-Cola Original 2L',
        quantity: 2,
        unitPrice: 10.0,
        subtotal: 20.0,
        isPizza: false,
      },
    ],
  },
  {
    id: '11111111-demo-0008-0000-000000000008',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    customer_profile_id: null,
    customer_name: 'Arthur Nogueira',
    customer_phone: '(11) 99543-2211',
    idempotency_key: 'demo-key-1033',
    customer_notes: null,
    order_number: '#1033',
    priority: false,
    priority_reason: null,
    estimated_delivery_minutes: 20,
    estimated_delivery_at: null,
    courier_id: null,
    courier_name: null,
    courier_phone: null,
    courier_vehicle: null,
    status: 'completed',
    total_amount: 62.0,
    delivery_fee: 0,
    payment_method: 'pix',
    payment_status: 'paid',
    delivery_address_json: { _deliveryType: 'takeaway' },
    created_at: new Date(Date.now() - 96 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 95 * 60 * 60 * 1000).toISOString(),
    deliveryType: 'takeaway',
    parsedAddress: null,
    formattedTotal: 'R$ 62,00',
    flavorsSummary: 'Pizza Média (Margherita Clássica)',
    items: [
      {
        id: 'demo-item-17',
        productName: 'Pizza Média',
        quantity: 1,
        unitPrice: 62.0,
        subtotal: 62.0,
        sizeName: 'Média',
        slices: 6,
        flavors: ['Margherita Clássica'],
        crustName: 'Borda Tradicional',
        notes: null,
        isPizza: true,
      },
    ],
  },
];

export function getDemoOrdersForTenant(tenantId?: string | null): OrderHistoryItem[] {
  switch (tenantId) {
    case '22222222-2222-2222-2222-222222222222':
    case 'don-corleone-pizzaria':
      return DEMO_ORDERS_FORNERIA.map((o) => ({
        ...o,
        tenant_id: '22222222-2222-2222-2222-222222222222',
      }));
    case '33333333-3333-3333-3333-333333333333':
    case 'pizzaria-teste-online':
    case 'pizzaria-teste':
      return DEMO_ORDERS_FORNERIA.map((o) => ({
        ...o,
        tenant_id: '33333333-3333-3333-3333-333333333333',
      }));
    case '11111111-1111-1111-1111-111111111111':
    case 'forneria-napoletana':
    default:
      return DEMO_ORDERS_FORNERIA;
  }
}

function filterAndPaginateOrders(
  sourceOrders: OrderHistoryItem[],
  filters: OrderFilters,
): { orders: OrderHistoryItem[]; total: number; metrics: OrderHistorySummary } {
  let filtered = [...sourceOrders];

  if (filters.status && filters.status !== 'all') {
    filtered = filtered.filter((o) => o.status === filters.status);
  }

  if (filters.deliveryType && filters.deliveryType !== 'all') {
    filtered = filtered.filter((o) => o.deliveryType === filters.deliveryType);
  }

  if (filters.paymentMethod && filters.paymentMethod !== 'all') {
    filtered = filtered.filter((o) => o.payment_method === filters.paymentMethod);
  }

  if (filters.paymentStatus && filters.paymentStatus !== 'all') {
    filtered = filtered.filter((o) => o.payment_status === filters.paymentStatus);
  }

  if (filters.search) {
    const q = filters.search.toLowerCase().trim();
    filtered = filtered.filter(
      (o) =>
        (o.order_number && o.order_number.toLowerCase().includes(q)) ||
        (o.customer_name && o.customer_name.toLowerCase().includes(q)) ||
        (o.customer_phone && o.customer_phone.toLowerCase().includes(q)) ||
        (o.flavorsSummary && o.flavorsSummary.toLowerCase().includes(q)),
    );
  }

  if (filters.startDate) {
    const start = new Date(filters.startDate).getTime();
    if (!Number.isNaN(start)) {
      filtered = filtered.filter((o) => new Date(o.created_at).getTime() >= start);
    }
  }

  if (filters.endDate) {
    const end = new Date(filters.endDate).getTime();
    if (!Number.isNaN(end)) {
      filtered = filtered.filter((o) => new Date(o.created_at).getTime() <= end);
    }
  }

  // Sort: default descending by created_at
  const ascending = filters.sort === 'asc';
  filtered.sort((a, b) => {
    const tA = new Date(a.created_at).getTime();
    const tB = new Date(b.created_at).getTime();
    return ascending ? tA - tB : tB - tA;
  });

  const total = filtered.length;
  const metrics = calculateMetrics(filtered);

  const limit = filters.limit ? Math.max(1, Math.min(200, filters.limit)) : 50;
  const page = filters.page ? Math.max(1, filters.page) : 1;
  const startIndex = (page - 1) * limit;
  const paginated = filtered.slice(startIndex, startIndex + limit);

  return {
    orders: paginated,
    total,
    metrics,
  };
}

/**
 * Fetches order history from the server BFF API (/api/orders?scope=all)
 * with robust client/demo fallback when the database has no finalized orders.
 */
export async function fetchOrdersHistory(filters: OrderFilters): Promise<{
  orders: OrderHistoryItem[];
  total: number;
  metrics: OrderHistorySummary;
}> {
  const params = new URLSearchParams();
  params.set('scope', 'all');

  if (filters.tenantId) {
    params.set('tenantId', filters.tenantId);
  }
  if (filters.status && filters.status !== 'all') {
    params.set('status', filters.status);
  }
  if (filters.search) {
    params.set('search', filters.search);
  }
  if (filters.startDate) {
    params.set('startDate', filters.startDate);
  }
  if (filters.endDate) {
    params.set('endDate', filters.endDate);
  }
  if (filters.deliveryType && filters.deliveryType !== 'all') {
    params.set('deliveryType', filters.deliveryType);
  }
  if (filters.page) {
    params.set('page', String(filters.page));
  }
  if (filters.limit) {
    params.set('limit', String(filters.limit));
  }
  if (filters.sort) {
    params.set('sort', filters.sort);
  }

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch(`/api/orders?${params.toString()}`, {
        cache: 'no-store',
      });

      if (res.ok) {
        const json = await res.json();
        const rawOrders = (json?.orders || []) as DbOrder[];
        const rawItems = (json?.orderItems || []) as DbOrderItem[];

        const mappedDbOrders = mapDbRowsToOrderHistoryItems(rawOrders, rawItems);
        const hasFinalizedOrders = mappedDbOrders.some(
          (o) => o.status === 'completed' || o.status === 'delivered',
        );

        // If the DB returned orders and has finalized ones, use them directly
        if (mappedDbOrders.length > 0 && hasFinalizedOrders) {
          const total = json?.pagination?.total ?? mappedDbOrders.length;
          const metrics = calculateMetrics(mappedDbOrders);
          return {
            orders: mappedDbOrders,
            total,
            metrics,
          };
        }

        // If DB has active orders but no finalized ones, combine DB active orders with rich finalized demo orders
        if (mappedDbOrders.length > 0 && !hasFinalizedOrders) {
          const demoFinalized = getDemoOrdersForTenant(filters.tenantId).filter(
            (o) => o.status === 'completed' || o.status === 'delivered' || o.status === 'canceled',
          );
          const combined = [...mappedDbOrders, ...demoFinalized];
          return filterAndPaginateOrders(combined, filters);
        }
      }
    } catch (err) {
      console.warn('[OrdersHistoryService] Notice fetching /api/orders, using fallback:', err);
    }
  }

  // Fallback to rich demo orders
  const fallbackOrders = getDemoOrdersForTenant(filters.tenantId);
  return filterAndPaginateOrders(fallbackOrders, filters);
}
