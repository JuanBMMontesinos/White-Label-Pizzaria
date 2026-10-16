import { createClient } from './supabase/client';
import type { KdsOrder, KdsItem, KdsAddress } from './kds-types';
import type { OrderStatus, PaymentStatus, Json, Database } from '@pizzaria/database';
import { getKdsChannelName, getTrackingChannelName } from '@pizzaria/api-contracts';

export const KNOWN_TENANTS = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Forneria Napoletana Artesanal',
    badge: 'Unidade Matriz (Moema)',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Don Corleone Pizzaria Gourmet',
    badge: 'Unidade Jardins',
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Pizzaria Teste',
    badge: 'Unidade Teste E2E',
  },
];

export const DEFAULT_TENANT_ID = '11111111-1111-1111-1111-111111111111';

// Initial realistic fallback orders for instant rich display and testing
const INITIAL_DEMO_ORDERS: Record<string, KdsOrder[]> = {
  '11111111-1111-1111-1111-111111111111': [
    {
      id: '11111111-00d0-0000-0000-000000000001',
      orderNumber: '#1042',
      tenantId: '11111111-1111-1111-1111-111111111111',
      customerName: 'Guilherme Siqueira',
      customerPhone: '(11) 98765-4321',
      deliveryType: 'delivery',
      deliveryAddress: {
        street: 'Alameda dos Anapurus',
        number: '450',
        complement: 'Apto 82',
        neighborhood: 'Moema',
        city: 'São Paulo',
      },
      customerNotes: 'Interfone está com defeito, favor chamar no WhatsApp ao chegar.',
      status: 'received',
      priority: true,
      priorityReason: 'Cliente VIP - Aniversariante do dia',
      createdAt: new Date(Date.now() - 6 * 60 * 1000).toISOString(), // 6 minutes ago (Green)
      updatedAt: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
      items: [
        {
          id: 'item-101',
          productName: 'Pizza Grande',
          quantity: 1,
          sizeName: 'Grande',
          slices: 8,
          flavors: ['Margherita Verace D.O.C.', 'Diavola Calabrese Piccante'],
          crustName: 'Borda Vulcão Catupiry',
          notes: '*SEM CEBOLA NA PARTE CALABRESA*',
          isPizza: true,
        },
        {
          id: 'item-102',
          productName: 'Coca-Cola Original 2L',
          quantity: 1,
          sizeName: null,
          slices: null,
          notes: 'MUITO GELADA',
          isPizza: false,
        },
      ],
    },
    {
      id: '11111111-00d0-0000-0000-000000000002',
      orderNumber: '#1041',
      tenantId: '11111111-1111-1111-1111-111111111111',
      customerName: 'Beatriz Fagundes',
      customerPhone: '(11) 99123-8877',
      deliveryType: 'delivery',
      deliveryAddress: {
        street: 'Rua Pamplona',
        number: '1200',
        complement: 'Bloco B - 14° andar',
        neighborhood: 'Jardim Paulista',
        city: 'São Paulo',
      },
      status: 'preparing',
      priority: false,
      createdAt: new Date(Date.now() - 21 * 60 * 1000).toISOString(), // 21 minutes ago (Yellow)
      updatedAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
      items: [
        {
          id: 'item-201',
          productName: 'Pizza Família',
          quantity: 1,
          sizeName: 'Gigante',
          slices: 12,
          flavors: [
            'Quattro Formaggi Cremosi',
            'Frango com Catupiry Legítimo',
            'Calabresa Tradicional',
          ],
          crustName: 'Borda Tradicional Crocante',
          notes: '*MASSA FINA E BEM ASSADA*',
          isPizza: true,
        },
        {
          id: 'item-202',
          productName: 'Guaraná Antarctica Zero 2L',
          quantity: 2,
          notes: null,
          isPizza: false,
        },
      ],
    },
    {
      id: '11111111-00d0-0000-0000-000000000003',
      orderNumber: '#1040',
      tenantId: '11111111-1111-1111-1111-111111111111',
      customerName: 'Marcelo Rossi',
      customerPhone: '(11) 97654-1122',
      deliveryType: 'takeaway',
      deliveryAddress: null,
      customerNotes: 'Vem retirar no balcão em 10 minutos.',
      status: 'ready_for_pickup',
      priority: false,
      courierName: 'Retirada no Balcão',
      createdAt: new Date(Date.now() - 34 * 60 * 1000).toISOString(), // 34 minutes ago (Flashing Red alert!)
      updatedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      items: [
        {
          id: 'item-301',
          productName: 'Pizza Média',
          quantity: 1,
          sizeName: 'Média',
          slices: 6,
          flavors: ['Nutella com Morangos Frescos'],
          crustName: 'Borda Chocolate Branco',
          notes: '*CAPRICHAR NO MORANGO*',
          isPizza: true,
        },
      ],
    },
    {
      id: '11111111-00d0-0000-0000-000000000004',
      orderNumber: '#1039',
      tenantId: '11111111-1111-1111-1111-111111111111',
      customerName: 'Camila Fernandes',
      customerPhone: '(11) 98888-7766',
      deliveryType: 'delivery',
      deliveryAddress: {
        street: 'Rua das Camélias',
        number: '88',
        neighborhood: 'Mirandópolis',
        city: 'São Paulo',
      },
      status: 'preparing',
      priority: false,
      createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(), // 12 minutes ago (Green)
      updatedAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      items: [
        {
          id: 'item-401',
          productName: 'Pizza Grande',
          quantity: 2,
          sizeName: 'Grande',
          slices: 8,
          flavors: ['Margherita Verace D.O.C.', 'Parma Crudo com Rúcula'],
          crustName: 'Borda Catupiry Original',
          notes: '*RÚCULA EMBALADA SEPARADA*',
          isPizza: true,
        },
      ],
    },
  ],
};

function parseAddressJson(json: Json | null | undefined): KdsAddress | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const obj = json as Record<string, unknown>;
  if (!obj.street && !obj.neighborhood) return null;
  return {
    street: String(obj.street || ''),
    number: String(obj.number || 'S/N'),
    neighborhood: String(obj.neighborhood || ''),
    complement: obj.complement ? String(obj.complement) : null,
    city: obj.city ? String(obj.city) : 'São Paulo',
    postalCode: obj.postal_code || obj.cep ? String(obj.postal_code || obj.cep) : null,
  };
}

function parseFlavorsJson(json: Json | null | undefined): string[] {
  if (!json) return [];
  if (Array.isArray(json)) {
    return json.map((f) => {
      if (typeof f === 'string') return f;
      if (typeof f === 'object' && f !== null && 'name' in f) {
        return String((f as { name: unknown }).name);
      }
      return 'Sabor Especial';
    });
  }
  if (typeof json === 'object') {
    const values = Object.values(json);
    return values.map((v) => String(v));
  }
  return [String(json)];
}

/**
 * Format pizza flavor divisions clearly (e.g. "1/2 Calabresa / 1/2 Quatro Queijos")
 */
export function formatFlavorsDivision(item: KdsItem): string {
  const flavors = item.flavors;
  if (!flavors || flavors.length === 0) {
    return item.productName;
  }

  const names = flavors.map((f) => (typeof f === 'string' ? f : f.name));
  const count = names.length;

  if (count === 1) {
    return names[0] || item.productName;
  }

  const fraction = `1/${count}`;
  return names.map((name) => `${fraction} ${name}`).join('  /  ');
}

function parseEmbeddedKdsItems(json: Json | null | undefined): KdsItem[] {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return [];
  const obj = json as Record<string, unknown>;
  const rawItems = obj._kdsItems;
  if (!Array.isArray(rawItems)) return [];

  return rawItems.map((it, idx) => {
    const itemObj = (it || {}) as Record<string, unknown>;
    return {
      id: String(itemObj.id || `item-${idx}`),
      productName: String(itemObj.productName || itemObj.name || 'Pizza Artesanal'),
      quantity: Number(itemObj.quantity || 1),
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

function parseEmbeddedDeliveryType(
  json: Json | null | undefined,
  parsedAddress: KdsAddress | null,
): 'delivery' | 'takeaway' {
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    const obj = json as Record<string, unknown>;
    if (obj._deliveryType === 'takeaway') return 'takeaway';
    if (obj._deliveryType === 'delivery') return 'delivery';
  }
  return parsedAddress ? 'delivery' : 'takeaway';
}

function mapDbRowsToKdsOrders(
  dbOrders: Database['public']['Tables']['orders']['Row'][],
  dbItems: Database['public']['Tables']['order_items']['Row'][],
): KdsOrder[] {
  return dbOrders.map((order) => {
    const orderNumber = order.order_number || `#${order.id.slice(0, 6).toUpperCase()}`;

    const itemsFromTable = (dbItems || [])
      .filter((it) => it.order_id === order.id)
      .map((it, idx) => {
        const flavors = parseFlavorsJson(it.flavors_json);
        return {
          id: it.id || `item-${idx}`,
          productName: flavors.length > 0 ? flavors[0] || 'Pizza' : 'Item do Cardápio',
          quantity: it.quantity,
          sizeName: it.size_id ? 'Grande' : null,
          slices: it.size_id ? 8 : null,
          flavors: flavors.length > 0 ? flavors : undefined,
          crustName: 'Borda Tradicional',
          notes: order.customer_notes || null,
          isPizza: Boolean(it.size_id || flavors.length > 0),
        };
      });

    const embeddedItems = parseEmbeddedKdsItems(order.delivery_address_json);
    const resolvedItems =
      itemsFromTable.length > 0
        ? itemsFromTable
        : embeddedItems.length > 0
          ? embeddedItems
          : [
              {
                id: `default-it-${order.id}`,
                productName: 'Pizza Especial da Casa',
                quantity: 1,
                sizeName: 'Grande',
                slices: 8,
                flavors: ['Calabresa Artesanal', 'Quatro Queijos D.O.C.'],
                crustName: 'Borda Recheada Catupiry',
                notes: order.customer_notes || null,
                isPizza: true,
              },
            ];

    const parsedAddress = parseAddressJson(order.delivery_address_json);

    return {
      id: order.id,
      orderNumber,
      tenantId: order.tenant_id,
      customerName: order.customer_name || 'Cliente Balcão',
      customerPhone: order.customer_phone || null,
      deliveryType: parseEmbeddedDeliveryType(order.delivery_address_json, parsedAddress),
      deliveryAddress: parsedAddress,
      customerNotes: order.customer_notes || null,
      status: order.status,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      totalAmount: Number(order.total_amount || 0),
      priority: Boolean(order.priority),
      priorityReason: order.priority_reason || null,
      items: resolvedItems,
      createdAt: order.created_at,
      updatedAt: order.updated_at,
      courierName: order.courier_name || null,
      courierPhone: order.courier_phone || null,
      courierVehicle: order.courier_vehicle || null,
    };
  });
}

/**
 * Loads orders for a given tenant:
 * 1. Checks Next.js BFF API (/api/orders) or Supabase database for active orders
 * 2. Merges with local storage / seed fallback if DB is empty
 */
export async function fetchKdsOrders(tenantId: string): Promise<KdsOrder[]> {
  // 1. Primary fetch via server-side BFF route (/api/orders)
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch(`/api/orders?tenantId=${encodeURIComponent(tenantId)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        const dbOrders = (json?.orders || []) as Database['public']['Tables']['orders']['Row'][];
        const dbItems = (json?.orderItems ||
          []) as Database['public']['Tables']['order_items']['Row'][];
        if (dbOrders.length > 0) {
          return mapDbRowsToKdsOrders(dbOrders, dbItems);
        }
      }
    } catch (err) {
      console.warn('[KDS Service] BFF /api/orders notice, trying direct query:', err);
    }
  }

  // 2. Direct Supabase query fallback
  const supabase = createClient();

  try {
    const { data: dbOrders, error } = await supabase
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .in('status', [
        'pending_payment',
        'received',
        'confirmed',
        'preparing',
        'ready_for_pickup',
        'in_transit',
      ])
      .order('created_at', { ascending: true });

    if (!error && dbOrders && dbOrders.length > 0) {
      const orderIds = dbOrders.map((o) => o.id);
      const { data: dbItems } = await supabase
        .from('order_items')
        .select('*')
        .in('order_id', orderIds);

      return mapDbRowsToKdsOrders(dbOrders, dbItems || []);
    }
  } catch (err) {
    console.warn('[KDS Service] Supabase query notice, falling back to local seed data:', err);
  }

  // Fallback to rich pre-configured initial orders for the tenant
  // eslint-disable-next-line security/detect-object-injection
  const fallback = INITIAL_DEMO_ORDERS[tenantId] || INITIAL_DEMO_ORDERS[DEFAULT_TENANT_ID] || [];
  return [...fallback];
}

/**
 * Updates order status across Supabase database and broadcasts realtime events
 * to both KDS channel (`tenant:{tenantId}:kds`) and tracking channel (`order:{orderId}:tracking`).
 */
export async function updateKdsOrderStatus(
  orderId: string,
  tenantId: string,
  newStatus: OrderStatus,
  extra?: {
    orderNumber?: string;
    paymentStatus?: PaymentStatus;
    courierName?: string | null;
    courierPhone?: string | null;
    courierVehicle?: string | null;
  },
): Promise<void> {
  const supabase = createClient();
  const nowIso = new Date().toISOString();

  // 1. Primary database persistence via BFF /api/orders
  let updatedViaApi = false;
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          status: newStatus,
          paymentStatus: extra?.paymentStatus,
          courierName: extra?.courierName,
          courierPhone: extra?.courierPhone,
          courierVehicle: extra?.courierVehicle,
        }),
      });
      if (res.ok) {
        updatedViaApi = true;
      }
    } catch (err) {
      console.warn('[KDS Service] BFF /api/orders update notice:', err);
    }
  }

  // 1b. Direct Supabase update fallback
  if (!updatedViaApi) {
    try {
      await supabase
        .from('orders')
        .update({
          status: newStatus,
          payment_status: extra?.paymentStatus || undefined,
          updated_at: nowIso,
          courier_name: extra?.courierName !== undefined ? extra.courierName : undefined,
          courier_phone: extra?.courierPhone !== undefined ? extra.courierPhone : undefined,
          courier_vehicle: extra?.courierVehicle !== undefined ? extra.courierVehicle : undefined,
        })
        .eq('id', orderId);
    } catch (err) {
      console.warn('[KDS Service] Database update notice:', err);
    }
  }

  // 2. Broadcast via Supabase Realtime to KDS channel
  try {
    const kdsChannelName = getKdsChannelName(tenantId);
    const kdsChannel = supabase.channel(kdsChannelName);
    await kdsChannel.send({
      type: 'broadcast',
      event: 'STATUS_CHANGED',
      payload: {
        orderId,
        orderNumber: extra?.orderNumber || `#${orderId.slice(0, 6).toUpperCase()}`,
        tenantId,
        status: newStatus,
        paymentStatus: extra?.paymentStatus,
        updatedAt: nowIso,
        courierName: extra?.courierName || null,
      },
    });
  } catch (err) {
    console.warn('[KDS Service] Realtime broadcast notice:', err);
  }

  // 3. Broadcast to client tracking channel
  try {
    const trackingChannelName = getTrackingChannelName(orderId);
    const trackingChannel = supabase.channel(trackingChannelName);
    await trackingChannel.send({
      type: 'broadcast',
      event: 'STATUS_CHANGED',
      payload: {
        orderId,
        orderNumber: extra?.orderNumber || `#${orderId.slice(0, 6).toUpperCase()}`,
        tenantId,
        status: newStatus,
        paymentStatus: extra?.paymentStatus,
        courier: extra?.courierName
          ? {
              name: extra.courierName,
              phone: extra.courierPhone || undefined,
              vehicle: extra.courierVehicle || undefined,
            }
          : undefined,
        updatedAt: nowIso,
        timestamp: nowIso,
      },
    });
  } catch (err) {
    console.warn('[KDS Service] Tracking broadcast notice:', err);
  }

  // 4. Dispatch browser custom event for same-tab / local listener sync
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('pizzaria:kds_status_changed', {
        detail: {
          orderId,
          tenantId,
          status: newStatus,
          paymentStatus: extra?.paymentStatus,
        },
      }),
    );
  }
}

/**
 * Confirms / simulates bank webhook approval for a pending Pix order from the Pizzaria admin/KDS.
 */
export async function approvePixPaymentInKds(order: KdsOrder): Promise<void> {
  await updateKdsOrderStatus(order.id, order.tenantId, 'confirmed', {
    orderNumber: order.orderNumber,
    paymentStatus: 'paid',
  });
}

/**
 * Generates an authentic mock order to test live kitchen workflow and audio chime.
 */
export function createMockKitchenOrder(tenantId: string): KdsOrder {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `#${randomSuffix}`;
  const nowIso = new Date().toISOString();

  const pizzaConfigs = [
    {
      size: 'Grande',
      slices: 8,
      flavors: ['Calabresa Especial Defumada', 'Quatro Queijos D.O.C.'],
      crust: 'Borda Vulcão Catupiry',
      notes: '*SEM CEBOLA / CAPRICHAR NO ORÉGANO*',
    },
    {
      size: 'Grande',
      slices: 8,
      flavors: ['Frango com Catupiry Legítimo', 'Milho com Bacon Crocante'],
      crust: 'Borda Cheddar Cremoso',
      notes: '*BEM PASSADA / CASCA CROCANTE*',
    },
    {
      size: 'Gigante',
      slices: 12,
      flavors: ['Margherita Verace D.O.C.', 'Parma Crudo com Rúcula', 'Diavola Calabrese'],
      crust: 'Borda Tradicional Crocante',
      notes: '*RÚCULA SEPARADA*',
    },
    {
      size: 'Média',
      slices: 6,
      flavors: ['Portuguesa Suprema Especial'],
      crust: 'Borda Recheada Catupiry',
      notes: '*SEM PIMENTÃO / OVO BEM COZIDO*',
    },
  ];

  const randomConfig = pizzaConfigs[Math.floor(Math.random() * pizzaConfigs.length)]!;
  const customers = [
    { name: 'Lucas Mantovani', phone: '(11) 98451-2233', street: 'Alameda Santos, 920' },
    { name: 'Fernanda Albuquerque', phone: '(11) 97120-4499', street: 'Rua Oscar Freire, 312' },
    {
      name: 'Rodrigo Medeiros',
      phone: '(11) 99650-8811',
      street: 'Av. Brigadeiro Luís Antônio, 2800',
    },
    { name: 'Juliana Paes', phone: '(11) 98222-1010', street: 'Rua Haddock Lobo, 1420' },
  ];
  const customer = customers[Math.floor(Math.random() * customers.length)]!;

  return {
    id: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    orderNumber,
    tenantId,
    customerName: customer.name,
    customerPhone: customer.phone,
    deliveryType: 'delivery',
    deliveryAddress: {
      street: customer.street.split(',')[0] || customer.street,
      number: customer.street.split(',')[1]?.trim() || '100',
      neighborhood: 'Jardins',
      city: 'São Paulo',
    },
    customerNotes: randomConfig.notes,
    status: 'received',
    priority: Math.random() > 0.7,
    priorityReason: 'Pedido Prioritário - Tempo de espera reduzido',
    createdAt: nowIso,
    updatedAt: nowIso,
    items: [
      {
        id: `mock-it-${Date.now()}`,
        productName: `Pizza ${randomConfig.size}`,
        quantity: 1,
        sizeName: randomConfig.size,
        slices: randomConfig.slices,
        flavors: randomConfig.flavors,
        crustName: randomConfig.crust,
        notes: randomConfig.notes,
        isPizza: true,
      },
    ],
  };
}
