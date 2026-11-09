import crypto from 'node:crypto';
import {
  type OrderAgentDataProvider,
  type CatalogCrustItem,
  type CatalogProductItem,
  type CatalogSizeItem,
  type CustomerContext,
  type CustomerSavedAddress,
  type CustomerOrderHistorySummary,
  type CartPizzaItem,
  type CartGenericItem,
  type DeliveryState,
  type DynamicFreightResult,
  type KnowledgeFaqResult,
  type OfficialOrderResult,
  type OrderCart,
  type OrderStatusResult,
  type PizzaPriceQuoteResult,
  type StoreOperatingHours,
  type AgentChannel,
  getAiEngineClient,
} from '@pizzaria/ai-engine';
import type { CreateOrderRequest, OrderItemInput } from '@pizzaria/api-contracts';
import { supabaseAdmin } from '../../../lib/supabase.js';
import { customerProvisioningService } from './customer-provisioning.service.js';
import { orderService } from '../../orders/services/order.service.js';
import { DeliveryCalculator } from '../../orders/domain/delivery-calculator.js';
import { TenantOperatingHoursEvaluator } from '../../orders/domain/tenant-operating-hours.js';
import { logger } from '../../../lib/logger.js';

export class SupabaseOrderAgentDataProvider implements OrderAgentDataProvider {
  /**
   * Search for an existing customer in tenant_customers by phone.
   */
  public async findCustomerByPhone(
    tenantId: string,
    phone: string,
  ): Promise<CustomerContext | null> {
    const cleanPhone = phone.replace(/\D/g, '');

    const { data, error } = await supabaseAdmin
      .from('tenant_customers')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('phone', cleanPhone)
      .maybeSingle();

    if (error) {
      logger.error(
        { err: error, tenantId, cleanPhone },
        '[SupabaseProvider] Erro ao buscar cliente',
      );
      return null;
    }

    if (!data) return null;

    const savedAddresses: CustomerSavedAddress[] = [];
    if (data.street && data.number) {
      savedAddresses.push({
        street: data.street,
        number: data.number,
        complement: data.complement || undefined,
        neighborhood: data.neighborhood || '',
        city: data.city || 'São Paulo',
        state: data.state || 'SP',
        cep: data.cep || undefined,
        referencePoint: data.reference_point || undefined,
      });
    }

    return {
      id: data.id,
      userId: data.user_id, // Strictly NOT NULL
      name: data.full_name,
      phone: data.phone || cleanPhone,
      email: data.email,
      savedAddresses,
      isNewCustomer: false,
    };
  }

  /**
   * Provisions a new customer guaranteeing user_id is strictly NOT NULL.
   */
  public async provisionCustomer(
    tenantId: string,
    params: {
      phone: string;
      name: string;
      address?: CustomerSavedAddress;
    },
  ): Promise<CustomerContext> {
    const record = await customerProvisioningService.getOrCreateCustomer({
      tenantId,
      phone: params.phone,
      fullName: params.name,
      channelOrigin: 'whatsapp',
      address: params.address
        ? {
            cep: params.address.cep,
            street: params.address.street,
            number: params.address.number,
            complement: params.address.complement,
            neighborhood: params.address.neighborhood,
            city: params.address.city,
            state: params.address.state,
            referencePoint: params.address.referencePoint,
          }
        : undefined,
    });

    const savedAddresses: CustomerSavedAddress[] = [];
    if (record.street && record.number) {
      savedAddresses.push({
        street: record.street,
        number: record.number,
        complement: record.complement || undefined,
        neighborhood: record.neighborhood || '',
        city: record.city || 'São Paulo',
        state: record.state || 'SP',
        cep: record.cep || undefined,
        referencePoint: record.reference_point || undefined,
      });
    }

    return {
      id: record.id,
      userId: record.user_id,
      name: record.full_name,
      phone: record.phone || params.phone,
      email: record.email,
      savedAddresses,
      isNewCustomer: true,
    };
  }

  /**
   * Returns active catalog products.
   */
  public async getCatalog(
    tenantId: string,
    category?: string,
    query?: string,
  ): Promise<{ categories: string[]; items: CatalogProductItem[] }> {
    let q = supabaseAdmin
      .from('products')
      .select('id, name, description, base_price, is_pizza, active, categories(name, slug)')
      .eq('tenant_id', tenantId)
      .eq('active', true);

    if (query && query.trim()) {
      q = q.ilike('name', `%${query.trim()}%`);
    }

    const { data, error } = await q;
    if (error || !data) {
      logger.error({ err: error, tenantId }, '[SupabaseProvider] Falha ao consultar cardápio');
      return { categories: [], items: [] };
    }

    const items: CatalogProductItem[] = [];
    const categoriesSet = new Set<string>();

    for (const row of data) {
      const catObj = row.categories as { name?: string; slug?: string } | null;
      const catName = catObj?.name || 'Geral';
      categoriesSet.add(catName);

      if (category && !catName.toLowerCase().includes(category.toLowerCase())) {
        continue;
      }

      items.push({
        id: row.id,
        name: row.name,
        description: row.description || undefined,
        category: catName,
        basePrice: Number(row.base_price || 0),
        isPizza: Boolean(row.is_pizza),
        active: Boolean(row.active),
      });
    }

    return {
      categories: Array.from(categoriesSet),
      items,
    };
  }

  /**
   * Returns active pizza sizes and stuffed crust choices.
   */
  public async getSizesAndCrusts(
    tenantId: string,
  ): Promise<{ sizes: CatalogSizeItem[]; crusts: CatalogCrustItem[] }> {
    const [sizesRes, crustsRes] = await Promise.all([
      supabaseAdmin
        .from('pizza_sizes')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('active', true)
        .order('slices', { ascending: true }),
      supabaseAdmin
        .from('products')
        .select('id, name, description, base_price, active')
        .eq('tenant_id', tenantId)
        .eq('active', true)
        .ilike('name', '%borda%'),
    ]);

    const sizes: CatalogSizeItem[] = (sizesRes.data || []).map((s) => ({
      id: s.id,
      name: s.name,
      slices: s.slices,
      maxFlavors: s.max_flavors,
      basePrice: Number(s.base_price || 0),
      active: Boolean(s.active),
    }));

    const crusts: CatalogCrustItem[] = (crustsRes.data || []).map((c) => ({
      id: c.id,
      name: c.name,
      additionalPrice: Number(c.base_price || 0),
      description: c.description || undefined,
      active: Boolean(c.active),
    }));

    return { sizes, crusts };
  }

  /**
   * Evaluates store operating hours.
   */
  public async getOperatingHours(tenantId: string): Promise<StoreOperatingHours> {
    const { data } = await supabaseAdmin
      .from('tenant_settings')
      .select('open_hours_json')
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!data || !data.open_hours_json) {
      return {
        isOpen: true,
        message: 'Pizzaria aberta para pedidos.',
      };
    }

    const evaluation = TenantOperatingHoursEvaluator.evaluate(data.open_hours_json);
    return {
      isOpen: evaluation.isOpen,
      todaySchedule: evaluation.scheduleToday || undefined,
      message: evaluation.isOpen
        ? 'A pizzaria está aberta e pronta para preparar seu pedido!'
        : `A pizzaria está fechada no momento.${evaluation.scheduleToday ? ` Horário: ${evaluation.scheduleToday}` : ''}`,
    };
  }

  /**
   * Calculates dynamic freight and coverage availability.
   */
  public async calculateFreight(
    tenantId: string,
    address: {
      cep?: string;
      street?: string;
      number?: string;
      neighborhood?: string;
      city?: string;
    },
  ): Promise<DynamicFreightResult> {
    const { data } = await supabaseAdmin
      .from('tenant_settings')
      .select('delivery_fee_base, delivery_radius_km, delivery_rules_json')
      .eq('tenant_id', tenantId)
      .maybeSingle();

    const calculation = DeliveryCalculator.calculate(
      {
        deliveryFeeBase: Number(data?.delivery_fee_base ?? 6.0),
        deliveryRadiusKm: Number(data?.delivery_radius_km ?? 10.0),
        deliveryRulesJson: data?.delivery_rules_json,
      },
      {
        zipCode: (address.cep || '01001000').replace(/\D/g, '').padStart(8, '0'),
        neighborhood: address.neighborhood,
        city: address.city,
      },
    );

    return {
      available: calculation.available,
      deliveryFee: calculation.deliveryFee,
      estimatedMinutes: calculation.estimatedMinutes,
      distanceKm: calculation.distanceKm,
      message: calculation.message,
    };
  }

  /**
   * Deterministically calculates pizza unit price.
   */
  public async calculatePizzaPrice(
    _tenantId: string,
    params: {
      sizeId: string;
      flavorIds: string[];
      crustId?: string | null;
      quantity?: number;
    },
  ): Promise<PizzaPriceQuoteResult> {
    const { sizeId, flavorIds, crustId, quantity = 1 } = params;

    const [sizeRes, flavorsRes, crustRes] = await Promise.all([
      supabaseAdmin.from('pizza_sizes').select('*').eq('id', sizeId).maybeSingle(),
      supabaseAdmin.from('products').select('*').in('id', flavorIds),
      crustId
        ? supabaseAdmin.from('products').select('*').eq('id', crustId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const size = sizeRes.data;
    const sizeName = size?.name || 'Grande';
    const flavors = flavorsRes.data || [];
    const flavorNames = flavors.map((f) => f.name);

    // Rule: Highest flavor price (Brazilian standard)
    const highestFlavorPrice =
      flavors.length > 0 ? Math.max(...flavors.map((f) => Number(f.base_price || 0))) : 50.0;

    let crustPrice = 0;
    let crustName: string | undefined;
    if (crustRes.data) {
      crustPrice = Number(crustRes.data.base_price || 0);
      crustName = crustRes.data.name;
    }

    const unitPrice = highestFlavorPrice + crustPrice;
    const totalPrice = unitPrice * quantity;

    return {
      valid: true,
      sizeName,
      flavorNames,
      crustName,
      unitPrice,
      totalPrice,
      calculationBreakdown: `Maior sabor (R$ ${highestFlavorPrice.toFixed(2)}) + Borda (R$ ${crustPrice.toFixed(2)}) = R$ ${unitPrice.toFixed(2)}`,
    };
  }

  /**
   * Creates the official order in orders and order_items and triggers KDS!
   */
  public async createOfficialOrder(
    tenantId: string,
    params: {
      customer: CustomerContext;
      cart: OrderCart;
      delivery: DeliveryState;
      paymentMethod: 'pix' | 'credit_card' | 'debit_card' | 'cash';
      cashChangeFor?: number;
      origin: AgentChannel;
      conversationId?: string;
      customerNotes?: string;
    },
  ): Promise<OfficialOrderResult> {
    const idempotencyKey = crypto.randomUUID();
    const items: OrderItemInput[] = [];

    for (const pizza of params.cart.pizzas) {
      items.push({
        productId: pizza.flavorIds[0] || pizza.id,
        sizeId: pizza.sizeId,
        flavorIds: pizza.flavorIds,
        quantity: pizza.quantity,
        notes: pizza.notes || (pizza.crustName ? `Borda: ${pizza.crustName}` : undefined),
      });
    }

    for (const item of params.cart.items) {
      items.push({
        productId: item.productId,
        quantity: item.quantity,
        notes: item.notes,
      });
    }

    const cleanCep = (params.delivery.cep || '01310100').replace(/\D/g, '').padStart(8, '0');

    const orderPayload: CreateOrderRequest = {
      items,
      deliveryAddress: {
        street: params.delivery.street || 'Rua Principal',
        number: params.delivery.number || '1',
        complement: params.delivery.complement || undefined,
        neighborhood: params.delivery.neighborhood || 'Centro',
        city: params.delivery.city || 'São Paulo',
        state: params.delivery.state || 'SP',
        zipCode: cleanCep,
        referencePoint: params.delivery.referencePoint || undefined,
      },
      paymentMethod: params.paymentMethod,
      changeFor: params.paymentMethod === 'cash' ? params.cashChangeFor : undefined,
      customerNotes: params.customerNotes,
      customerName: params.customer.name,
      customerPhone: params.customer.phone,
    };

    const created = await orderService.createOrder({
      tenantId,
      idempotencyKey,
      payload: orderPayload,
      user: {
        id: params.customer.userId,
        email: params.customer.email || `cliente_${params.customer.phone}@pizzaria.internal`,
        role: 'customer',
        fullName: params.customer.name,
        tenantId,
      },
    });

    const isPendingPix = params.paymentMethod === 'pix';
    const status = isPendingPix ? 'pending_payment' : 'received';

    // Se PIX, gera payload Copia e Cola dinâmico
    const pixDetails = isPendingPix
      ? {
          qrCodeText:
            created.paymentAction?.pixQrCode ||
            `00020101021226580014br.gov.bcb.pix2536pix.pizzaria.internal/${created.order.id}520400005303986540${created.order.totalAmount.toFixed(2)}5802BR5913Pizzaria6009Sao Paulo62070503***6304ABCD`,
          copyPaste:
            created.paymentAction?.pixCopiaECola ||
            `00020101021226580014br.gov.bcb.pix2536pix.pizzaria.internal/${created.order.id}520400005303986540${created.order.totalAmount.toFixed(2)}5802BR5913Pizzaria6009Sao Paulo62070503***6304ABCD`,
          expiresAt:
            created.paymentAction?.expiresAt || new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        }
      : undefined;

    return {
      orderId: created.order.id,
      orderNumber:
        (created.order as { orderNumber?: string }).orderNumber || created.order.id.slice(0, 6),
      status,
      totalAmount: created.order.totalAmount,
      deliveryFee: created.order.deliveryFee,
      estimatedMinutes: 35,
      pixDetails,
      confirmationMessage:
        status === 'received'
          ? `Pedido confirmado com sucesso e já enviado ao KDS da cozinha!`
          : `Pedido gerado com sucesso! Realize o pagamento via PIX para iniciarmos o preparo no forno imediatamente.`,
    };
  }

  /**
   * Returns live order tracking status.
   */
  public async getOrderStatus(
    tenantId: string,
    orderIdOrNumber: string,
  ): Promise<OrderStatusResult | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      orderIdOrNumber,
    );

    let query = supabaseAdmin
      .from('orders')
      .select('id, order_number, status, estimated_delivery_minutes, courier_name, created_at')
      .eq('tenant_id', tenantId);

    if (isUuid) {
      query = query.eq('id', orderIdOrNumber);
    } else {
      query = query.eq('order_number', orderIdOrNumber.toUpperCase());
    }

    const { data } = await query.maybeSingle();
    if (!data) return null;

    let statusLabel = 'Recebido na Cozinha';
    switch (data.status) {
      case 'pending_payment':
        statusLabel = 'Aguardando Pagamento PIX';
        break;
      case 'received':
        statusLabel = 'Recebido na Cozinha';
        break;
      case 'preparing':
        statusLabel = 'No Forno / Em Preparo';
        break;
      case 'ready_for_pickup':
        statusLabel = 'Pronto para Retirada / Expedição';
        break;
      case 'in_transit':
        statusLabel = 'A Caminho com o Entregador';
        break;
      case 'delivered':
      case 'completed':
        statusLabel = 'Entregue com Sucesso';
        break;
      case 'canceled':
        statusLabel = 'Pedido Cancelado';
        break;
    }

    return {
      orderId: data.id,
      orderNumber: data.order_number || data.id.slice(0, 6),
      status: data.status,
      statusLabel,
      estimatedDeliveryMinutes: data.estimated_delivery_minutes || undefined,
      courierName: data.courier_name || undefined,
      createdAt: data.created_at,
    };
  }

  /**
   * Search knowledge base using Gemini semantic embeddings and pgvector cosine search (RAG).
   * Gracefully falls back to text search if vector search is unavailable.
   */
  public async searchKnowledgeBase(tenantId: string, query: string): Promise<KnowledgeFaqResult> {
    try {
      // 1. Gera embedding vetorial com text-embedding-004
      const aiClient = getAiEngineClient();
      const embedding = await aiClient.generateEmbedding(query);

      if (embedding && embedding.length === 768) {
        const vectorLiteral = `[${embedding.join(',')}]`;

        const { data: vectorMatches, error: rpcErr } = await supabaseAdmin.rpc(
          'match_tenant_knowledge_base',
          {
            query_embedding: vectorLiteral,
            filter_tenant_id: tenantId,
            match_count: 2,
            similarity_threshold: 0.35,
          },
        );

        if (!rpcErr && vectorMatches && vectorMatches.length > 0) {
          const answer = vectorMatches.map((m) => `${m.title}: ${m.content}`).join('\n\n');
          const sources = vectorMatches.map((m) => m.title);
          return { answer, sources };
        }
      }
    } catch (embErr) {
      logger.warn(
        { err: embErr, tenantId },
        '[SupabaseProvider] Falha na consulta semântica vetorial, aplicando fallback textual',
      );
    }

    // 2. Fallback resiliente: busca textual ILIKE
    const { data } = await supabaseAdmin
      .from('ai_knowledge_base')
      .select('title, content')
      .eq('tenant_id', tenantId)
      .eq('active', true)
      .ilike('content', `%${query.trim()}%`)
      .limit(2);

    if (!data || data.length === 0) {
      return {
        answer:
          'Todas as nossas massas são de fermentação natural de 48h e trabalhamos com ingredientes selecionados e bordas com Catupiry Original.',
        sources: ['Informações Gerais'],
      };
    }

    const answer = data.map((d) => `${d.title}: ${d.content}`).join('\n\n');
    const sources = data.map((d) => d.title);

    return { answer, sources };
  }

  /**
   * Retrieves previous order history and favorite pizzas for returning customers.
   */
  public async getCustomerOrderHistory(
    tenantId: string,
    customerIdOrPhone: string,
  ): Promise<CustomerOrderHistorySummary> {
    const cleanPhone = customerIdOrPhone.replace(/\D/g, '');
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      customerIdOrPhone,
    );

    let customerQuery = supabaseAdmin
      .from('tenant_customers')
      .select('id, user_id, phone, full_name')
      .eq('tenant_id', tenantId);

    if (isUuid) {
      customerQuery = customerQuery.eq('id', customerIdOrPhone);
    } else {
      customerQuery = customerQuery.eq('phone', cleanPhone);
    }

    const { data: customer } = await customerQuery.maybeSingle();

    if (!customer) {
      return {
        hasPreviousOrders: false,
        totalOrdersCount: 0,
        favoriteFlavors: [],
      };
    }

    // Busca pedidos anteriores na tabela orders
    const { data: previousOrders, error } = await supabaseAdmin
      .from('orders')
      .select('id, order_number, total_amount, status, created_at, delivery_address_json')
      .eq('tenant_id', tenantId)
      .or(`customer_profile_id.eq.${customer.user_id},customer_phone.eq.${customer.phone}`)
      .neq('status', 'canceled')
      .order('created_at', { ascending: false })
      .limit(5);

    if (error || !previousOrders || previousOrders.length === 0) {
      return {
        hasPreviousOrders: false,
        totalOrdersCount: 0,
        favoriteFlavors: [],
      };
    }

    // Busca itens do pedido mais recente
    const mostRecentOrder = previousOrders[0];
    if (!mostRecentOrder) {
      return {
        hasPreviousOrders: false,
        totalOrdersCount: 0,
        favoriteFlavors: [],
      };
    }

    const { data: recentItems } = await supabaseAdmin
      .from('order_items')
      .select(
        'id, product_id, size_id, flavors_json, quantity, unit_price, subtotal, products(name), pizza_sizes(name)',
      )
      .eq('order_id', mostRecentOrder.id);

    const pizzas: CartPizzaItem[] = [];
    const items: CartGenericItem[] = [];
    const flavorsCount = new Map<string, number>();

    if (recentItems) {
      for (const item of recentItems) {
        const prodObj = item.products as { name?: string } | null;
        const sizeObj = item.pizza_sizes as { name?: string } | null;
        const productName = prodObj?.name || 'Item';
        const sizeName = sizeObj?.name;

        if (sizeName) {
          const flavorsArray = Array.isArray(item.flavors_json) ? item.flavors_json : [];
          const flavorNames: string[] = [];

          for (const f of flavorsArray) {
            const name = typeof f === 'object' && f && 'name' in f ? String(f.name) : productName;
            flavorsCount.set(name, (flavorsCount.get(name) || 0) + 1);
            flavorNames.push(name);
          }

          if (flavorNames.length === 0) {
            flavorNames.push(productName);
            flavorsCount.set(productName, (flavorsCount.get(productName) || 0) + 1);
          }

          pizzas.push({
            id: `pizza_rep_${item.id}`,
            sizeId: item.size_id || 'size_grande',
            sizeName,
            flavorIds: [item.product_id],
            flavorNames,
            quantity: item.quantity,
            unitPrice: Number(item.unit_price),
            subtotal: Number(item.subtotal),
          });
        } else {
          items.push({
            id: `item_rep_${item.id}`,
            productId: item.product_id,
            productName,
            quantity: item.quantity,
            unitPrice: Number(item.unit_price),
            subtotal: Number(item.subtotal),
          });
        }
      }
    }

    const favoriteFlavors = Array.from(flavorsCount.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name)
      .slice(0, 3);

    const itemsSummary = [
      ...pizzas.map((p) => `${p.quantity}x ${p.sizeName} (${p.flavorNames.join('/')})`),
      ...items.map((i) => `${i.quantity}x ${i.productName}`),
    ].join(' + ');

    const addr = mostRecentOrder.delivery_address_json as {
      street?: string;
      number?: string;
      neighborhood?: string;
    } | null;
    const deliveryAddressStr = addr
      ? `${addr.street || ''}, ${addr.number || ''} - ${addr.neighborhood || ''}`
      : undefined;

    return {
      hasPreviousOrders: true,
      totalOrdersCount: previousOrders.length,
      favoriteFlavors,
      lastOrder: {
        id: mostRecentOrder.id,
        orderNumber: mostRecentOrder.order_number || mostRecentOrder.id.slice(0, 6),
        createdAt: mostRecentOrder.created_at,
        itemsDescription: itemsSummary || 'Pedido anterior',
        totalAmount: Number(mostRecentOrder.total_amount),
        deliveryAddress: deliveryAddressStr,
        pizzas,
        items,
      },
    };
  }
}

export const supabaseOrderAgentDataProvider = new SupabaseOrderAgentDataProvider();
