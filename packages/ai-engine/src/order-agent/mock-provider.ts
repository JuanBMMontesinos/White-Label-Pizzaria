import type { OrderAgentDataProvider } from './data-provider.js';
import type {
  CatalogCrustItem,
  CatalogProductItem,
  CatalogSizeItem,
  CustomerContext,
  CustomerSavedAddress,
  DeliveryState,
  DynamicFreightResult,
  KnowledgeFaqResult,
  OfficialOrderResult,
  OrderCart,
  OrderStatusResult,
  PizzaPriceQuoteResult,
  StoreOperatingHours,
  AgentChannel,
} from './types.js';

/**
 * Mock Data Provider for offline tests, sandboxes, and deterministic verification.
 */
export class MockOrderAgentDataProvider implements OrderAgentDataProvider {
  public customers = new Map<string, CustomerContext>();
  public catalogProducts: CatalogProductItem[] = [
    {
      id: 'prod_calabresa',
      name: 'Pizza Calabresa Especial',
      description: 'Molho de tomate pelado, mussarela premium, calabresa artesanal e cebola roxa.',
      category: 'pizzas_salgadas',
      basePrice: 59.9,
      isPizza: true,
      active: true,
    },
    {
      id: 'prod_margherita',
      name: 'Pizza Margherita Verace',
      description: 'Molho de tomate italiano, mussarela de búfala, manjericão fresco e azeite.',
      category: 'pizzas_salgadas',
      basePrice: 64.9,
      isPizza: true,
      active: true,
    },
    {
      id: 'prod_4queijos',
      name: 'Pizza Quatro Queijos',
      description: 'Mussarela, provolone, gorgonzola e catupiry original.',
      category: 'pizzas_salgadas',
      basePrice: 69.9,
      isPizza: true,
      active: true,
    },
    {
      id: 'prod_brigadeiro',
      name: 'Pizza Brigadeiro com Morango',
      description: 'Chocolate ao leite artesanal, granulado e morangos frescos.',
      category: 'pizzas_doces',
      basePrice: 54.9,
      isPizza: true,
      active: true,
    },
    {
      id: 'prod_coca_cola_2l',
      name: 'Coca-Cola 2L',
      description: 'Refrigerante Coca-Cola garrafa 2 litros gelada.',
      category: 'bebidas',
      basePrice: 14.0,
      isPizza: false,
      active: true,
    },
    {
      id: 'prod_guarana_2l',
      name: 'Guaraná Antarctica 2L',
      description: 'Refrigerante Guaraná Antarctica garrafa 2 litros gelada.',
      category: 'bebidas',
      basePrice: 12.0,
      isPizza: false,
      active: true,
    },
  ];

  public sizes: CatalogSizeItem[] = [
    {
      id: 'size_broto',
      name: 'Broto (4 fatias)',
      slices: 4,
      maxFlavors: 1,
      basePrice: 39.9,
      active: true,
    },
    {
      id: 'size_media',
      name: 'Média (6 fatias)',
      slices: 6,
      maxFlavors: 2,
      basePrice: 54.9,
      active: true,
    },
    {
      id: 'size_grande',
      name: 'Grande (8 fatias)',
      slices: 8,
      maxFlavors: 2,
      basePrice: 64.9,
      active: true,
    },
    {
      id: 'size_gigante',
      name: 'Gigante (12 fatias)',
      slices: 12,
      maxFlavors: 3,
      basePrice: 79.9,
      active: true,
    },
  ];

  public crusts: CatalogCrustItem[] = [
    {
      id: 'crust_catupiry',
      name: 'Borda Recheada Catupiry Original',
      additionalPrice: 12.0,
      description: 'Catupiry cremoso autêntico.',
      active: true,
    },
    {
      id: 'crust_cheddar',
      name: 'Borda Recheada Cheddar Cremoso',
      additionalPrice: 10.0,
      description: 'Cheddar derretido cremoso.',
      active: true,
    },
    {
      id: 'crust_chocolate',
      name: 'Borda Recheada Chocolate ao Leite',
      additionalPrice: 14.0,
      description: 'Chocolate ao leite nobre.',
      active: true,
    },
  ];

  public orders = new Map<string, OfficialOrderResult>();

  public async findCustomerByPhone(
    _tenantId: string,
    phone: string,
  ): Promise<CustomerContext | null> {
    const cleanPhone = phone.replace(/\D/g, '');
    for (const customer of this.customers.values()) {
      if (customer.phone.replace(/\D/g, '') === cleanPhone) {
        return customer;
      }
    }
    return null;
  }

  public async provisionCustomer(
    _tenantId: string,
    params: {
      phone: string;
      name: string;
      address?: CustomerSavedAddress;
    },
  ): Promise<CustomerContext> {
    const cleanPhone = params.phone.replace(/\D/g, '');
    const id = `cust_${Date.now()}`;
    const userId = `usr_auth_${Date.now()}`; // Guarantees user_id is NOT NULL!

    const newCust: CustomerContext = {
      id,
      userId,
      name: params.name,
      phone: cleanPhone,
      email: `cliente_${cleanPhone}@pizzaria.internal`,
      savedAddresses: params.address ? [params.address] : [],
      isNewCustomer: true,
    };

    this.customers.set(id, newCust);
    return newCust;
  }

  public async getCatalog(
    _tenantId: string,
    category?: string,
    query?: string,
  ): Promise<{ categories: string[]; items: CatalogProductItem[] }> {
    let items = this.catalogProducts.filter((p) => p.active);

    if (category) {
      const lowerCat = category.toLowerCase();
      items = items.filter((p) => p.category.toLowerCase().includes(lowerCat));
    }

    if (query) {
      const lowerQuery = query.toLowerCase();
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(lowerQuery) ||
          (p.description && p.description.toLowerCase().includes(lowerQuery)),
      );
    }

    const categories = Array.from(new Set(this.catalogProducts.map((p) => p.category)));
    return { categories, items };
  }

  public async getSizesAndCrusts(
    _tenantId: string,
  ): Promise<{ sizes: CatalogSizeItem[]; crusts: CatalogCrustItem[] }> {
    return {
      sizes: this.sizes.filter((s) => s.active),
      crusts: this.crusts.filter((c) => c.active),
    };
  }

  public async getOperatingHours(_tenantId: string): Promise<StoreOperatingHours> {
    return {
      isOpen: true,
      todaySchedule: '18:00 às 23:30',
      message: 'A pizzaria está aberta e os fornos estão quentes!',
    };
  }

  public async calculateFreight(
    _tenantId: string,
    address: {
      cep?: string;
      street?: string;
      number?: string;
      neighborhood?: string;
      city?: string;
    },
  ): Promise<DynamicFreightResult> {
    const deliveryFee = 7.5;
    const estimatedMinutes = 35;
    return {
      available: true,
      deliveryFee,
      estimatedMinutes,
      distanceKm: 3.2,
      message: `Entrega disponível para ${address.neighborhood || address.street}. Taxa R$ ${deliveryFee.toFixed(2)}, tempo estimado de ${estimatedMinutes} minutos.`,
    };
  }

  public async calculatePizzaPrice(
    _tenantId: string,
    params: {
      sizeId: string;
      flavorIds: string[];
      crustId?: string | null;
      quantity?: number;
    },
  ): Promise<PizzaPriceQuoteResult> {
    const size = this.sizes.find((s) => s.id === params.sizeId) || this.sizes[2];
    const sizeName = size?.name ?? 'Grande';
    const quantity = params.quantity ?? 1;

    const matchedFlavors = this.catalogProducts.filter((p) => params.flavorIds.includes(p.id));
    const flavorNames = matchedFlavors.map((f) => f.name);

    // Rule: Highest flavor price
    const highestFlavorPrice =
      matchedFlavors.length > 0 ? Math.max(...matchedFlavors.map((f) => f.basePrice)) : 60.0;

    let crustPrice = 0;
    let crustName: string | undefined;
    if (params.crustId) {
      const crust = this.crusts.find((c) => c.id === params.crustId);
      if (crust) {
        crustPrice = crust.additionalPrice;
        crustName = crust.name;
      }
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
      calculationBreakdown: `Maior sabor (R$ ${highestFlavorPrice.toFixed(2)}) + Borda (R$ ${crustPrice.toFixed(2)}) = R$ ${unitPrice.toFixed(2)} un.`,
    };
  }

  public async createOfficialOrder(
    _tenantId: string,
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
    const orderId = `ord_${Date.now()}`;
    const orderNumber = `#${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const status = params.paymentMethod === 'pix' ? 'pending_payment' : 'received';

    const orderResult: OfficialOrderResult = {
      orderId,
      orderNumber,
      status,
      totalAmount: params.cart.totalAmount,
      deliveryFee: params.cart.deliveryFee,
      estimatedMinutes: params.delivery.estimatedMinutes || 35,
      pixDetails:
        params.paymentMethod === 'pix'
          ? {
              qrCodeText: `00020101021226580014br.gov.bcb.pix2536pix.pizzaria.internal/${orderId}520400005303986540${params.cart.totalAmount.toFixed(2)}5802BR5913Pizzaria6009Sao Paulo62070503***6304ABCD`,
              copyPaste: `00020101021226580014br.gov.bcb.pix2536pix.pizzaria.internal/${orderId}520400005303986540${params.cart.totalAmount.toFixed(2)}5802BR5913Pizzaria6009Sao Paulo62070503***6304ABCD`,
              expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            }
          : undefined,
      confirmationMessage:
        status === 'received'
          ? `Pedido ${orderNumber} confirmado e enviado para o KDS da cozinha!`
          : `Pedido ${orderNumber} gerado! Realize o pagamento via PIX para o preparo iniciar imediatamente.`,
    };

    this.orders.set(orderId, orderResult);
    return orderResult;
  }

  public async getOrderStatus(
    _tenantId: string,
    orderIdOrNumber: string,
  ): Promise<OrderStatusResult | null> {
    for (const [id, ord] of this.orders.entries()) {
      if (id === orderIdOrNumber || ord.orderNumber === orderIdOrNumber) {
        return {
          orderId: id,
          orderNumber: ord.orderNumber,
          status: ord.status,
          statusLabel: ord.status === 'received' ? 'Recebido na Cozinha (KDS)' : 'Aguardando PIX',
          estimatedDeliveryMinutes: ord.estimatedMinutes,
          createdAt: new Date().toISOString(),
        };
      }
    }
    return null;
  }

  public async searchKnowledgeBase(_tenantId: string, query: string): Promise<KnowledgeFaqResult> {
    const lower = query.toLowerCase();
    if (lower.includes('borda') || lower.includes('catupiry')) {
      return {
        answer:
          'Nossas bordas recheadas utilizam Catupiry Original autêntico e Cheddar derretido cremoso.',
        sources: ['Políticas de Ingredientes'],
      };
    }
    if (lower.includes('massa') || lower.includes('fermenta')) {
      return {
        answer:
          'Nossa massa tradicional italiana passa por fermentação lenta e natural de 48 horas.',
        sources: ['Manual de Massas'],
      };
    }
    return {
      answer:
        'Oferecemos pizzas com ingredientes frescos e opções vegetarianas e sem glúten sob consulta.',
      sources: ['FAQ Geral'],
    };
  }

  public async getCustomerOrderHistory(
    _tenantId: string,
    customerIdOrPhone: string,
  ): Promise<import('./types.js').CustomerOrderHistorySummary> {
    let customer = await this.findCustomerByPhone(_tenantId, customerIdOrPhone);
    if (!customer) {
      for (const c of this.customers.values()) {
        if (c.userId === customerIdOrPhone || c.id === customerIdOrPhone) {
          customer = c;
          break;
        }
      }
    }

    const hasOrders = customer
      ? !customer.isNewCustomer
      : customerIdOrPhone.includes('123') ||
        customerIdOrPhone.includes('registered') ||
        customerIdOrPhone.includes('8888');

    if (!hasOrders) {
      return {
        hasPreviousOrders: false,
        totalOrdersCount: 0,
        favoriteFlavors: [],
      };
    }

    return {
      hasPreviousOrders: true,
      totalOrdersCount: 3,
      favoriteFlavors: ['Pizza Calabresa Especial', 'Pizza Margherita Verace'],
      lastOrder: {
        id: 'ord_mock_prev_1',
        orderNumber: '#B7F102',
        createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
        itemsDescription:
          '1x Pizza Grande (Calabresa Especial) com Borda Catupiry + 1x Coca-Cola 2L',
        totalAmount: 90.9,
        deliveryAddress: 'Rua Augusta, 500 - Consolação',
        pizzas: [
          {
            id: 'pizza_prev_1',
            sizeId: 'size_grande',
            sizeName: 'Grande (8 fatias)',
            flavorIds: ['prod_calabresa'],
            flavorNames: ['Pizza Calabresa Especial'],
            crustId: 'crust_catupiry',
            crustName: 'Catupiry Original',
            quantity: 1,
            unitPrice: 71.9,
            subtotal: 71.9,
          },
        ],
        items: [
          {
            id: 'item_prev_1',
            productId: 'prod_coca_cola_2l',
            productName: 'Coca-Cola 2L',
            quantity: 1,
            unitPrice: 14.0,
            subtotal: 14.0,
          },
        ],
      },
    };
  }
}
