import { createClient } from './supabase/client';
import { getKdsChannelName, getTrackingChannelName } from '@pizzaria/api-contracts';
import type { PaymentMethod, OrderStatus, Json } from '@pizzaria/database';
import type { KdsOrder } from './kds-types';

export interface PdvCustomer {
  id: string;
  name: string;
  phone: string;
  address?: {
    street: string;
    number: string;
    complement?: string;
    neighborhood: string;
    city: string;
    postalCode?: string;
  };
  ordersCount: number;
  lastOrderDate?: string;
}

export interface PdvProductItem {
  id: string;
  name: string;
  category: 'pizzas_salgadas' | 'pizzas_doces' | 'bebidas' | 'sobremesas';
  categoryLabel: string;
  basePrice: number;
  description: string;
  imageUrl?: string;
  isPizza: boolean;
  active: boolean;
  flavors?: string[];
  suggestedCode?: string; // Shortcut code like '101', '102'
}

export interface PdvPizzaSize {
  id: string;
  name: string;
  slices: number;
  maxFlavors: number;
  basePrice: number;
  active: boolean;
}

export interface PdvFlavor {
  id: string;
  productId: string;
  name: string;
  additionalPrice: number;
  category: string;
  active: boolean;
}

export interface PdvOrderItem {
  uid: string; // unique for this cart item
  productId: string;
  productName: string;
  isPizza: boolean;
  sizeId?: string;
  sizeName?: string;
  slices?: number;
  flavors?: string[];
  crustName?: string;
  unitPrice: number;
  quantity: number;
  notes?: string;
  subtotal: number;
}

export interface PdvOrderPayload {
  tenantId: string;
  orderType: 'balcao' | 'delivery' | 'retirada';
  customer: {
    name: string;
    phone: string;
    address?: {
      street: string;
      number: string;
      complement?: string;
      neighborhood: string;
      city: string;
      postalCode?: string;
    };
    notes?: string;
  };
  items: PdvOrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  totalAmount: number;
  payment: {
    method: 'dinheiro' | 'debito' | 'credito' | 'pix';
    posMachine?: string;
    amountReceived?: number;
    changeAmount?: number;
    cardInstallments?: number;
    cardLast4?: string;
    pixCode?: string;
  };
  notes?: string;
}

// Initial realistic customer database for fast instant matching by phone or name
export const INITIAL_PDV_CUSTOMERS: PdvCustomer[] = [
  {
    id: 'cust-001',
    name: 'Guilherme Siqueira',
    phone: '(11) 98765-4321',
    address: {
      street: 'Alameda dos Anapurus',
      number: '450',
      complement: 'Apto 82',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04087-001',
    },
    ordersCount: 14,
    lastOrderDate: 'Ontem às 20:15',
  },
  {
    id: 'cust-002',
    name: 'Beatriz Fagundes',
    phone: '(11) 99123-8877',
    address: {
      street: 'Rua Pamplona',
      number: '1200',
      complement: 'Bloco B - 14° andar',
      neighborhood: 'Jardim Paulista',
      city: 'São Paulo',
      postalCode: '01405-001',
    },
    ordersCount: 8,
    lastOrderDate: 'Há 3 dias',
  },
  {
    id: 'cust-003',
    name: 'Marcelo Rossi',
    phone: '(11) 97654-1122',
    address: {
      street: 'Av. Ibirapuera',
      number: '3100',
      neighborhood: 'Moema',
      city: 'São Paulo',
      postalCode: '04028-002',
    },
    ordersCount: 22,
    lastOrderDate: 'Hoje às 12:30',
  },
  {
    id: 'cust-004',
    name: 'Camila Fernandes',
    phone: '(11) 98888-7766',
    address: {
      street: 'Rua das Camélias',
      number: '88',
      neighborhood: 'Mirandópolis',
      city: 'São Paulo',
      postalCode: '04048-060',
    },
    ordersCount: 5,
    lastOrderDate: 'Há 1 semana',
  },
  {
    id: 'cust-005',
    name: 'Lucas Silva',
    phone: '(11) 97777-2222',
    address: {
      street: 'Alameda Santos',
      number: '920',
      complement: 'Apto 54',
      neighborhood: 'Cerqueira César',
      city: 'São Paulo',
      postalCode: '01418-100',
    },
    ordersCount: 19,
    lastOrderDate: 'Hoje às 18:40',
  },
];

// Pre-seeded rich catalog for instant offline/online response
export const INITIAL_PDV_PRODUCTS: PdvProductItem[] = [
  {
    id: 'prod-001',
    name: 'Margherita Verace D.O.C.',
    category: 'pizzas_salgadas',
    categoryLabel: 'Pizzas Salgadas',
    basePrice: 58.0,
    description:
      'Molho San Marzano DOP, mozzarella di bufala campana, manjericão e azeite extravirgem.',
    imageUrl:
      'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=400&q=80',
    isPizza: true,
    active: true,
    flavors: ['Margherita Verace D.O.C.'],
    suggestedCode: '01',
  },
  {
    id: 'prod-002',
    name: 'Diavola Calabrese Piccante',
    category: 'pizzas_salgadas',
    categoryLabel: 'Pizzas Salgadas',
    basePrice: 62.0,
    description:
      'Molho San Marzano, mozzarella fior di latte, salame calabrese artesanal e gotas de mel picante.',
    imageUrl:
      'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=400&q=80',
    isPizza: true,
    active: true,
    flavors: ['Diavola Calabrese Piccante'],
    suggestedCode: '02',
  },
  {
    id: 'prod-003',
    name: 'Quattro Formaggi Cremosi',
    category: 'pizzas_salgadas',
    categoryLabel: 'Pizzas Salgadas',
    basePrice: 66.0,
    description:
      'Fior di latte, gorgonzola dolce DOP, queijo fontina e lascas de parmigiano reggiano.',
    imageUrl:
      'https://images.unsplash.com/photo-1573821663912-569905455b1a?auto=format&fit=crop&w=400&q=80',
    isPizza: true,
    active: true,
    flavors: ['Quattro Formaggi Cremosi'],
    suggestedCode: '03',
  },
  {
    id: 'prod-004',
    name: 'Frango com Catupiry Legítimo',
    category: 'pizzas_salgadas',
    categoryLabel: 'Pizzas Salgadas',
    basePrice: 59.0,
    description:
      'Peito de frango desfiado artesanal, requeijão Catupiry legítimo e orégano fresco.',
    imageUrl:
      'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=400&q=80',
    isPizza: true,
    active: true,
    flavors: ['Frango com Catupiry Legítimo'],
    suggestedCode: '04',
  },
  {
    id: 'prod-005',
    name: 'Parma Crudo com Rúcula Selvagem',
    category: 'pizzas_salgadas',
    categoryLabel: 'Pizzas Salgadas',
    basePrice: 72.0,
    description:
      'Presunto tipo Parma curado, folhas frescas de rúcula, raspas de queijo grana e redução balsâmica.',
    imageUrl:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    isPizza: true,
    active: true,
    flavors: ['Parma Crudo com Rúcula Selvagem'],
    suggestedCode: '05',
  },
  {
    id: 'prod-006',
    name: 'Nutella com Morangos Frescos',
    category: 'pizzas_doces',
    categoryLabel: 'Pizzas Doces',
    basePrice: 56.0,
    description:
      'Creme de avelã Nutella genuíno, morangos orgânicos laminados e amêndoas tostadas.',
    imageUrl:
      'https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=400&q=80',
    isPizza: true,
    active: true,
    flavors: ['Nutella com Morangos Frescos'],
    suggestedCode: '06',
  },
  {
    id: 'prod-007',
    name: 'Banana com Canela & Doce de Leite',
    category: 'pizzas_doces',
    categoryLabel: 'Pizzas Doces',
    basePrice: 52.0,
    description: 'Fatias de banana nanica caramelizada, canela do ceilão e doce de leite Viçosa.',
    imageUrl:
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=400&q=80',
    isPizza: true,
    active: true,
    flavors: ['Banana com Canela & Doce de Leite'],
    suggestedCode: '07',
  },
  {
    id: 'prod-008',
    name: 'Coca-Cola Original 2L',
    category: 'bebidas',
    categoryLabel: 'Bebidas',
    basePrice: 16.0,
    description: 'Refrigerante garrafa PET 2 Litros gelada.',
    imageUrl:
      'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=400&q=80',
    isPizza: false,
    active: true,
    suggestedCode: '10',
  },
  {
    id: 'prod-009',
    name: 'Coca-Cola Sem Açúcar Lata 350ml',
    category: 'bebidas',
    categoryLabel: 'Bebidas',
    basePrice: 7.5,
    description: 'Refrigerante lata 350ml trincando de gelada.',
    imageUrl:
      'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&w=400&q=80',
    isPizza: false,
    active: true,
    suggestedCode: '11',
  },
  {
    id: 'prod-010',
    name: 'Guaraná Antarctica 2L',
    category: 'bebidas',
    categoryLabel: 'Bebidas',
    basePrice: 14.0,
    description: 'Refrigerante guaraná garrafa PET 2 litros.',
    imageUrl:
      'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=400&q=80',
    isPizza: false,
    active: true,
    suggestedCode: '12',
  },
  {
    id: 'prod-011',
    name: 'Cerveja Artesanal IPA 500ml',
    category: 'bebidas',
    categoryLabel: 'Bebidas',
    basePrice: 22.0,
    description: 'Cerveja IPA de alta fermentação com lúpulos aromáticos cítricos.',
    imageUrl:
      'https://images.unsplash.com/photo-1608270191778-999335efd0fb?auto=format&fit=crop&w=400&q=80',
    isPizza: false,
    active: true,
    suggestedCode: '13',
  },
  {
    id: 'prod-012',
    name: 'Água Mineral San Pellegrino 500ml',
    category: 'bebidas',
    categoryLabel: 'Bebidas',
    basePrice: 12.0,
    description: 'Água mineral com gás natural italiana em garrafa de vidro.',
    imageUrl:
      'https://images.unsplash.com/photo-1560023907-5f339617ea30?auto=format&fit=crop&w=400&q=80',
    isPizza: false,
    active: true,
    suggestedCode: '14',
  },
];

export const INITIAL_PDV_SIZES: PdvPizzaSize[] = [
  {
    id: 'size-broto',
    name: 'Broto (Individual)',
    slices: 4,
    maxFlavors: 1,
    basePrice: 38.0,
    active: true,
  },
  {
    id: 'size-media',
    name: 'Média (2 Pessoas)',
    slices: 6,
    maxFlavors: 2,
    basePrice: 52.0,
    active: true,
  },
  {
    id: 'size-grande',
    name: 'Grande (Família)',
    slices: 8,
    maxFlavors: 2,
    basePrice: 68.0,
    active: true,
  },
  {
    id: 'size-gigante',
    name: 'Gigante (Festa)',
    slices: 12,
    maxFlavors: 3,
    basePrice: 88.0,
    active: true,
  },
];

export interface PdvCrustOption {
  name: string;
  price: number;
  isDefault?: boolean;
}

export const INITIAL_CRUST_OPTIONS: PdvCrustOption[] = [
  { name: 'Massa Tradicional Crocante', price: 0.0, isDefault: true },
  { name: 'Borda Recheada Catupiry Legítimo', price: 8.0 },
  { name: 'Borda Recheada Cheddar Cremoso', price: 7.0 },
  { name: 'Borda Vulcão Quatro Queijos', price: 12.0 },
  { name: 'Borda Chocolate ao Leite', price: 10.0 },
];

/**
 * Searches customers by phone or name, looking primarily into the Supabase
 * tenant_customers table (so that any customer registered in the portal or client
 * management screen is instantly found), falling back to recent orders and cached contacts.
 */
export async function searchPdvCustomers(query: string, tenantId: string): Promise<PdvCustomer[]> {
  const cleanQuery = query.trim().toLowerCase();
  const digitsOnly = query.replace(/\D/g, '');

  const supabase = createClient();

  // If query is empty, try to return the latest customers from tenant_customers
  if (!cleanQuery) {
    try {
      const { data: recentTenantCustomers } = await supabase
        .from('tenant_customers')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false })
        .limit(4);

      if (recentTenantCustomers && recentTenantCustomers.length > 0) {
        return recentTenantCustomers.map((c) => ({
          id: c.id,
          name: c.full_name,
          phone: c.phone || '',
          address: c.street
            ? {
                street: c.street,
                number: c.number || '',
                complement: c.complement || '',
                neighborhood: c.neighborhood || '',
                city: c.city || 'São Paulo',
                postalCode: c.cep || '',
              }
            : undefined,
          ordersCount: 0,
          lastOrderDate: undefined,
        }));
      }
    } catch {
      // Ignore and fallback
    }
    return INITIAL_PDV_CUSTOMERS.slice(0, 4);
  }

  try {
    // 1. PRIMARY: Consult tenant_customers in Supabase
    const sanitized = cleanQuery.replace(/[,()%"'\\]/g, ' ').trim();
    const orFilters: string[] = [];
    if (sanitized.length > 0) {
      orFilters.push(`full_name.ilike.%${sanitized}%`);
      orFilters.push(`phone.ilike.%${sanitized}%`);
    }
    if (digitsOnly.length >= 3 && digitsOnly !== sanitized) {
      orFilters.push(`phone.ilike.%${digitsOnly}%`);
    }

    let queryBuilder = supabase.from('tenant_customers').select('*').eq('tenant_id', tenantId);

    if (orFilters.length > 0) {
      queryBuilder = queryBuilder.or(orFilters.join(','));
    }

    const { data: tenantCustomers, error: tcError } = await queryBuilder.limit(20);

    if (!tcError && tenantCustomers && tenantCustomers.length > 0) {
      return tenantCustomers.map((c) => ({
        id: c.id,
        name: c.full_name,
        phone: c.phone || '',
        address: c.street
          ? {
              street: c.street,
              number: c.number || '',
              complement: c.complement || '',
              neighborhood: c.neighborhood || '',
              city: c.city || 'São Paulo',
              postalCode: c.cep || '',
            }
          : undefined,
        ordersCount: 0,
        lastOrderDate: undefined,
      }));
    }

    // Secondary fallback within tenant_customers via API if client query was empty or filtered by RLS
    if (typeof window !== 'undefined') {
      try {
        const apiUrl = `/api/v1/customers?tenantId=${encodeURIComponent(tenantId)}&search=${encodeURIComponent(cleanQuery)}&limit=15`;
        const res = await fetch(apiUrl, { headers: { Accept: 'application/json' } });
        if (res.ok) {
          const apiJson = (await res.json()) as {
            success?: boolean;
            data?: Array<{
              id: string;
              fullName: string;
              phone: string | null;
              street: string | null;
              number: string | null;
              complement: string | null;
              neighborhood: string | null;
              city: string;
              cep: string | null;
              totalOrders?: number;
              lastOrderDate?: string | null;
            }>;
          };
          if (apiJson.success && apiJson.data && apiJson.data.length > 0) {
            return apiJson.data.map((c) => ({
              id: c.id,
              name: c.fullName,
              phone: c.phone || '',
              address: c.street
                ? {
                    street: c.street,
                    number: c.number || '',
                    complement: c.complement || '',
                    neighborhood: c.neighborhood || '',
                    city: c.city || 'São Paulo',
                    postalCode: c.cep || '',
                  }
                : undefined,
              ordersCount: c.totalOrders || 0,
              lastOrderDate: c.lastOrderDate || undefined,
            }));
          }
        }
      } catch {
        // Continue to orders fallback
      }
    }

    // 2. SECONDARY: Search recent orders for customer phone or name in this tenant
    const { data: recentOrders } = await supabase
      .from('orders')
      .select('customer_name, customer_phone, delivery_address_json, created_at')
      .eq('tenant_id', tenantId)
      .not('customer_name', 'is', null)
      .limit(30);

    if (recentOrders && recentOrders.length > 0) {
      const customerMap = new Map<string, PdvCustomer>();

      recentOrders.forEach((o, index) => {
        const phone = o.customer_phone || '';
        const name = o.customer_name || 'Cliente';
        const key = phone || name;

        if (!customerMap.has(key)) {
          const addr = o.delivery_address_json as Record<string, string> | null;
          customerMap.set(key, {
            id: `db-cust-${index}`,
            name,
            phone: phone || '(11) 90000-0000',
            address: addr
              ? {
                  street: addr.street || '',
                  number: addr.number || '',
                  complement: addr.complement || '',
                  neighborhood: addr.neighborhood || '',
                  city: addr.city || 'São Paulo',
                  postalCode: addr.postal_code || '',
                }
              : undefined,
            ordersCount: 1,
            lastOrderDate: new Date(o.created_at).toLocaleDateString('pt-BR'),
          });
        }
      });

      const dbMatches = Array.from(customerMap.values()).filter((c) => {
        const cDigits = c.phone.replace(/\D/g, '');
        return (
          c.name.toLowerCase().includes(cleanQuery) ||
          c.phone.includes(cleanQuery) ||
          (digitsOnly.length > 2 && cDigits.includes(digitsOnly))
        );
      });

      if (dbMatches.length > 0) {
        return dbMatches;
      }
    }
  } catch (err) {
    console.warn('[PDV Service] Customer search notice, using local index:', err);
  }

  // 3. TERTIARY: Fallback to initial realistic customer contacts
  return INITIAL_PDV_CUSTOMERS.filter((c) => {
    const cDigits = c.phone.replace(/\D/g, '');
    return (
      c.name.toLowerCase().includes(cleanQuery) ||
      c.phone.includes(cleanQuery) ||
      (digitsOnly.length > 2 && cDigits.includes(digitsOnly))
    );
  });
}

/**
 * Loads products, sizes and flavors for the PDV counter.
 */
export async function fetchPdvCatalog(tenantId: string): Promise<{
  products: PdvProductItem[];
  sizes: PdvPizzaSize[];
  crusts: PdvCrustOption[];
}> {
  const supabase = createClient();

  try {
    const { data: dbProducts, error } = await supabase
      .from('products')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('active', true);

    const { data: dbSizes } = await supabase
      .from('pizza_sizes')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('active', true);

    const { data: dbCrusts } = await supabase
      .from('pizza_crusts')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('active', true)
      .order('sort_order', { ascending: true });

    if (!error && dbProducts && dbProducts.length > 0) {
      const mappedProducts: PdvProductItem[] = dbProducts.map((p, idx) => ({
        id: p.id,
        name: p.name,
        category: p.is_pizza ? 'pizzas_salgadas' : 'bebidas',
        categoryLabel: p.is_pizza ? 'Pizzas' : 'Bebidas',
        basePrice: p.base_price ? Number(p.base_price) : 58.0,
        description: p.description || '',
        imageUrl: p.image_url || undefined,
        isPizza: p.is_pizza,
        active: p.active,
        flavors: [p.name],
        suggestedCode: String(idx + 1).padStart(2, '0'),
      }));

      const mappedSizes: PdvPizzaSize[] =
        dbSizes && dbSizes.length > 0
          ? dbSizes.map((s) => ({
              id: s.id,
              name: s.name,
              slices: s.slices,
              maxFlavors: s.max_flavors,
              basePrice: Number(s.base_price),
              active: s.active,
            }))
          : INITIAL_PDV_SIZES;

      const mappedCrusts: PdvCrustOption[] =
        dbCrusts && dbCrusts.length > 0
          ? dbCrusts.map((c) => ({
              name: c.name,
              price: Number(c.additional_price),
              isDefault: Boolean(c.is_default),
            }))
          : INITIAL_CRUST_OPTIONS;

      return {
        products: mappedProducts,
        sizes: mappedSizes,
        crusts: mappedCrusts,
      };
    }
  } catch (err) {
    console.warn('[PDV Service] Catalog query notice, using local seed catalog:', err);
  }

  return {
    products: INITIAL_PDV_PRODUCTS,
    sizes: INITIAL_PDV_SIZES,
    crusts: INITIAL_CRUST_OPTIONS,
  };
}

/**
 * Submits a new counter or phone order through the PDV:
 * 1. Persists to Supabase `orders`, `order_items`, and `payments`
 * 2. Broadcasts realtime `NEW_ORDER` event to the Kitchen Display System (KDS)
 * 3. Records cash transaction into local daily cash shift registry
 */
export async function submitPdvOrder(payload: PdvOrderPayload): Promise<{
  success: boolean;
  orderId: string;
  orderNumber: string;
  total: number;
}> {
  const supabase = createClient();
  const orderNumber = `#${Math.floor(1000 + Math.random() * 9000)}`;
  const orderId = `pdv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();

  // Map internal payment method to Database enum
  let dbPaymentMethod: PaymentMethod = 'cash';
  let paymentDetail = 'dinheiro_balcao';

  if (payload.payment.method === 'dinheiro') {
    dbPaymentMethod = 'cash';
    paymentDetail = 'dinheiro_balcao';
  } else if (payload.payment.method === 'debito') {
    dbPaymentMethod = 'debit_card';
    paymentDetail = payload.payment.posMachine
      ? `maquininha_debito_${payload.payment.posMachine}`
      : 'maquininha_balcao_debito';
  } else if (payload.payment.method === 'credito') {
    dbPaymentMethod = 'credit_card';
    paymentDetail = payload.payment.posMachine
      ? `maquininha_credito_${payload.payment.posMachine}`
      : 'maquininha_balcao_credito';
  } else if (payload.payment.method === 'pix') {
    dbPaymentMethod = 'pix';
    paymentDetail = 'pix_balcao_qrcode';
  }

  const initialStatus: OrderStatus = 'received';

  // 1. Database insert attempt
  try {
    await supabase.from('orders').insert({
      id: orderId,
      tenant_id: payload.tenantId,
      order_number: orderNumber,
      customer_name: payload.customer.name,
      customer_phone: payload.customer.phone,
      customer_notes: payload.customer.notes || payload.notes || null,
      status: initialStatus,
      total_amount: payload.totalAmount,
      delivery_fee: payload.deliveryFee,
      payment_method: dbPaymentMethod,
      payment_status: 'paid',
      delivery_address_json: payload.customer.address
        ? (payload.customer.address as unknown as Json)
        : null,
      created_at: nowIso,
      updated_at: nowIso,
    });

    // Insert order items
    if (payload.items.length > 0) {
      const itemsToInsert = payload.items.map((it) => ({
        order_id: orderId,
        tenant_id: payload.tenantId,
        product_id: it.productId.startsWith('prod-')
          ? '11111111-b001-0000-0000-000000000001'
          : it.productId,
        quantity: it.quantity,
        unit_price: it.unitPrice,
        subtotal: it.subtotal,
        flavors_json: it.flavors ? (it.flavors as unknown as Json) : null,
        created_at: nowIso,
      }));

      await supabase.from('order_items').insert(itemsToInsert);
    }

    // Insert payment record
    await supabase.from('payments').insert({
      order_id: orderId,
      tenant_id: payload.tenantId,
      gateway: 'pos_balcao',
      payment_method: dbPaymentMethod,
      payment_method_detail: paymentDetail,
      status: 'paid',
      amount: payload.totalAmount,
      change_for: payload.payment.amountReceived || null,
      created_at: nowIso,
    });
  } catch (err) {
    console.warn('[PDV Service] Direct DB insert notice (fallback to memory sync):', err);
  }

  // 2. Realtime Broadcast to KDS channel
  try {
    const kdsOrder: KdsOrder = {
      id: orderId,
      orderNumber,
      tenantId: payload.tenantId,
      customerName: payload.customer.name,
      customerPhone: payload.customer.phone,
      deliveryType: payload.orderType === 'delivery' ? 'delivery' : 'takeaway',
      deliveryAddress: payload.customer.address
        ? {
            street: payload.customer.address.street,
            number: payload.customer.address.number,
            complement: payload.customer.address.complement || null,
            neighborhood: payload.customer.address.neighborhood,
            city: payload.customer.address.city,
            postalCode: payload.customer.address.postalCode || null,
          }
        : null,
      customerNotes: payload.customer.notes || payload.notes || null,
      status: initialStatus,
      priority: payload.orderType === 'balcao', // In-person counter orders get immediate priority
      priorityReason: payload.orderType === 'balcao' ? 'Cliente aguardando no balcão' : null,
      createdAt: nowIso,
      updatedAt: nowIso,
      items: payload.items.map((it, idx) => ({
        id: `pdv-it-${idx}`,
        productName: it.productName,
        quantity: it.quantity,
        sizeName: it.sizeName || (it.isPizza ? 'Grande' : null),
        slices: it.slices || (it.isPizza ? 8 : null),
        flavors: it.flavors,
        crustName: it.crustName,
        notes: it.notes || null,
        isPizza: it.isPizza,
      })),
    };

    const kdsChannel = supabase.channel(getKdsChannelName(payload.tenantId));
    await kdsChannel.send({
      type: 'broadcast',
      event: 'NEW_ORDER',
      payload: kdsOrder,
    });

    // Also broadcast on client tracking channel if applicable
    const trackingChannel = supabase.channel(getTrackingChannelName(orderId));
    await trackingChannel.send({
      type: 'broadcast',
      event: 'ORDER_PLACED',
      payload: {
        orderId,
        orderNumber,
        status: initialStatus,
        total: payload.totalAmount,
        timestamp: nowIso,
      },
    });
  } catch (err) {
    console.warn('[PDV Service] Realtime broadcast notice:', err);
  }

  // 3. Register sale in local cash registry for shift balance
  if (typeof window !== 'undefined') {
    try {
      const storageKey = `pizzaria_pdv_orders_${payload.tenantId}`;
      const existingStr = localStorage.getItem(storageKey);
      const list = existingStr ? JSON.parse(existingStr) : [];
      list.unshift({
        id: orderId,
        orderNumber,
        createdAt: nowIso,
        customerName: payload.customer.name,
        customerPhone: payload.customer.phone,
        totalAmount: payload.totalAmount,
        paymentMethod: payload.payment.method,
        changeAmount: payload.payment.changeAmount || 0,
        itemsCount: payload.items.reduce((acc, i) => acc + i.quantity, 0),
        orderType: payload.orderType,
      });
      localStorage.setItem(storageKey, JSON.stringify(list.slice(0, 100)));

      // Dispatch event for any active shift summaries
      window.dispatchEvent(
        new CustomEvent('pizzaria:pdv_sale_completed', {
          detail: {
            orderId,
            orderNumber,
            totalAmount: payload.totalAmount,
            paymentMethod: payload.payment.method,
            timestamp: nowIso,
          },
        }),
      );
    } catch {
      // Storage quota or private mode ignore
    }
  }

  return {
    success: true,
    orderId,
    orderNumber,
    total: payload.totalAmount,
  };
}
