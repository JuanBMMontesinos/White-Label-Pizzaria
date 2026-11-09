/**
 * Domain types and interfaces for the Pizzaria AI Order Agent (Luigi).
 * Supports multi-tenant isolation, dynamic customer onboarding, deterministic pricing,
 * and multi-channel chat (WhatsApp, Telegram, Web).
 */

export type AgentChannel = 'whatsapp' | 'telegram' | 'web';

export type AgentTone = 'cordial_e_agil' | 'tradicional_italiano' | 'descontraido';

export type PizzariaAgentStage =
  | 'greeting'
  | 'browsing_menu'
  | 'configuring_pizza'
  | 'reviewing_cart'
  | 'collecting_address'
  | 'calculating_delivery'
  | 'selecting_payment'
  | 'awaiting_payment'
  | 'tracking_order'
  | 'human_handoff';

export interface CartPizzaItem {
  id: string;
  sizeId: string;
  sizeName: string;
  flavorIds: string[];
  flavorNames: string[];
  crustId?: string | null;
  crustName?: string | null;
  removedIngredients?: string[];
  notes?: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface CartGenericItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  notes?: string;
}

export interface OrderCart {
  pizzas: CartPizzaItem[];
  items: CartGenericItem[];
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  couponCode?: string;
}

export interface DeliveryState {
  type: 'delivery' | 'pickup';
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  referencePoint?: string;
  estimatedMinutes?: number;
  isValidCoverage: boolean;
}

export interface CustomerSavedAddress {
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  cep?: string;
  referencePoint?: string;
}

export interface CustomerOrderHistorySummary {
  hasPreviousOrders: boolean;
  totalOrdersCount: number;
  favoriteFlavors: string[];
  lastOrder?: {
    id: string;
    orderNumber: string;
    createdAt: string;
    itemsDescription: string;
    totalAmount: number;
    deliveryAddress?: string;
    pizzas: CartPizzaItem[];
    items: CartGenericItem[];
  };
}

export interface CustomerContext {
  id: string;
  userId: string; // Strictly NOT NULL!
  name: string;
  phone: string;
  email?: string | null;
  savedAddresses?: CustomerSavedAddress[];
  isNewCustomer: boolean;
  orderHistory?: CustomerOrderHistorySummary;
}

export interface CatalogSizeItem {
  id: string;
  name: string;
  slices: number;
  maxFlavors: number;
  basePrice: number;
  active: boolean;
}

export interface CatalogFlavorItem {
  id: string;
  productId: string;
  name: string;
  additionalPrice: number;
  category?: string;
  description?: string;
  active: boolean;
}

export interface CatalogCrustItem {
  id: string;
  name: string;
  additionalPrice: number;
  description?: string;
  active: boolean;
}

export interface CatalogProductItem {
  id: string;
  name: string;
  description?: string;
  category: string;
  basePrice: number;
  isPizza: boolean;
  active: boolean;
}

export interface StoreOperatingHours {
  isOpen: boolean;
  todaySchedule?: string;
  nextOpening?: string;
  message: string;
}

export interface DynamicFreightResult {
  available: boolean;
  deliveryFee: number;
  estimatedMinutes: number;
  distanceKm?: number;
  message?: string;
}

export interface PizzaPriceQuoteResult {
  valid: boolean;
  sizeName: string;
  flavorNames: string[];
  crustName?: string;
  unitPrice: number;
  totalPrice: number;
  calculationBreakdown: string;
}

export interface OfficialOrderResult {
  orderId: string;
  orderNumber: string;
  status: 'pending_payment' | 'received' | 'confirmed';
  totalAmount: number;
  deliveryFee: number;
  estimatedMinutes: number;
  pixDetails?: {
    qrCodeText: string;
    copyPaste: string;
    expiresAt: string;
  };
  confirmationMessage: string;
}

export interface OrderStatusResult {
  orderId: string;
  orderNumber: string;
  status: string;
  statusLabel: string;
  estimatedDeliveryMinutes?: number;
  courierName?: string;
  createdAt: string;
}

export interface KnowledgeFaqResult {
  answer: string;
  sources?: string[];
}

export interface OrderAgentExecutionResult {
  replyText: string;
  stage: PizzariaAgentStage;
  cart: OrderCart;
  delivery: DeliveryState;
  customer?: CustomerContext;
  orderId?: string;
  isHumanHandoff: boolean;
  handoffReason?: string;
}
