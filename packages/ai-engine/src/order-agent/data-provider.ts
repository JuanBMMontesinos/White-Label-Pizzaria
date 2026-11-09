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
 * Contract for all deterministic data lookups and transactional mutations.
 * Guarantees zero hallucination by grounding the agent in authoritative store data.
 */
export interface OrderAgentDataProvider {
  /**
   * Search for an existing customer in tenant_customers by phone.
   */
  findCustomerByPhone(tenantId: string, phone: string): Promise<CustomerContext | null>;

  /**
   * Provisions a new customer in auth.users + profiles + tenant_customers.
   * Guarantees that user_id is strictly NOT NULL.
   */
  provisionCustomer(
    tenantId: string,
    params: {
      phone: string;
      name: string;
      address?: CustomerSavedAddress;
    },
  ): Promise<CustomerContext>;

  /**
   * Returns active catalog items and categories.
   */
  getCatalog(
    tenantId: string,
    category?: string,
    query?: string,
  ): Promise<{
    categories: string[];
    items: CatalogProductItem[];
  }>;

  /**
   * Returns active pizza sizes and stuffed crust choices with rules (slices, max flavors).
   */
  getSizesAndCrusts(tenantId: string): Promise<{
    sizes: CatalogSizeItem[];
    crusts: CatalogCrustItem[];
  }>;

  /**
   * Evaluates the tenant's operating hours and current availability.
   */
  getOperatingHours(tenantId: string): Promise<StoreOperatingHours>;

  /**
   * Calculates dynamic freight and coverage radius based on customer address/CEP.
   */
  calculateFreight(
    tenantId: string,
    address: {
      cep?: string;
      street?: string;
      number?: string;
      neighborhood?: string;
      city?: string;
    },
  ): Promise<DynamicFreightResult>;

  /**
   * Deterministically calculates pizza unit price applying half-and-half rules and crust add-on.
   */
  calculatePizzaPrice(
    tenantId: string,
    params: {
      sizeId: string;
      flavorIds: string[];
      crustId?: string | null;
      quantity?: number;
    },
  ): Promise<PizzaPriceQuoteResult>;

  /**
   * Registers official order in orders and order_items.
   * If payment is 'pix', returns QR Code and status 'pending_payment'.
   * If payment is card machine or cash, status is 'received' and published immediately to KDS!
   */
  createOfficialOrder(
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
  ): Promise<OfficialOrderResult>;

  /**
   * Returns the live status of an order for tracking.
   */
  getOrderStatus(tenantId: string, orderIdOrNumber: string): Promise<OrderStatusResult | null>;

  /**
   * Queries knowledge base (RAG/FAQ) for ingredients, policies, or allergens.
   */
  searchKnowledgeBase(tenantId: string, query: string): Promise<KnowledgeFaqResult>;

  /**
   * Retrieves previous order history and favorite pizzas for returning customers.
   */
  getCustomerOrderHistory(
    tenantId: string,
    customerIdOrPhone: string,
  ): Promise<import('./types.js').CustomerOrderHistorySummary>;
}
