export type PizzaPricingModel = 'highest' | 'weighted_average';

export interface TenantOperatingStatus {
  isOpen: boolean;
  statusText: string;
  todaySchedule: string;
  nextOpening?: string;
}

export interface ActiveDynamicPricing {
  type: 'FLASH_SALE_IDLE' | 'PEAK_MODULATION';
  title: string;
  description: string;
  discountPercent?: number;
  targetFlavors?: string[];
  targetProductIds?: string[];
  expiresAt?: string;
  activatedAt?: string;
  peakDeliverySurcharge?: number;
  addedWaitMinutes?: number;
  adjustedWaitMinutes?: number;
}

export interface TenantChannelsInfo {
  whatsappEnabled: boolean;
  whatsappPhoneNumber?: string | null;
  whatsappPhoneNumberClean?: string | null;
  telegramEnabled: boolean;
  telegramBotUsername?: string | null;
  agentName: string;
  agentWelcomeMessage?: string | null;
  allowAiOrders: boolean;
}

export interface TenantInfo {
  id: string;
  slug: string;
  businessName: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  deliveryFeeBase: number;
  originalDeliveryFeeBase?: number;
  deliveryEstimatedTime: string;
  pricingModel: PizzaPricingModel;
  isOpen: boolean;
  isSuspended?: boolean;
  suspensionReason?: string | null;
  operatingStatus: TenantOperatingStatus;
  activeDynamicPricing?: ActiveDynamicPricing | null;
  channels?: TenantChannelsInfo;
}

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
  icon?: string;
}

export interface ProductFlavorInfo {
  id: string;
  additionalPrice: number;
  active: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isPizza: boolean;
  active: boolean;
  basePrice: number;
  minCostPrice?: number;
  tag?: string;
  flavor?: ProductFlavorInfo | null;
  // Dynamic Pricing & Promotions
  originalPrice?: number;
  discountPercent?: number;
  savingsAmount?: number;
  floorPriceEnforced?: boolean;
  isFlashSale?: boolean;
  promotionExpiresAt?: string;
}

export interface PizzaSize {
  id: string;
  name: string;
  slices: number;
  maxFlavors: number;
  basePrice: number;
  active: boolean;
}

export interface PizzaFlavor {
  id: string;
  productId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  additionalPrice: number;
  active: boolean;
  minCostPrice?: number;
  // Dynamic Pricing & Promotions
  originalAdditionalPrice?: number;
  discountPercent?: number;
  savingsAmount?: number;
  floorPriceEnforced?: boolean;
  isFlashSale?: boolean;
  promotionExpiresAt?: string;
}

export interface CrustOption {
  type: string;
  name: string;
  additionalPrice: number;
}

export interface CatalogData {
  tenant: TenantInfo;
  categories: Category[];
  products: Product[];
  pizzaSizes: PizzaSize[];
  pizzaFlavors: PizzaFlavor[];
  crusts: CrustOption[];
  pricingModel: PizzaPricingModel;
  activeDynamicPricing?: ActiveDynamicPricing | null;
}

export interface CartFlavorSelection {
  flavorId: string;
  productId: string;
  name: string;
  additionalPrice: number;
  originalAdditionalPrice?: number;
  fraction: number;
  slices: number;
  notes?: string;
  isFlashSale?: boolean;
  discountPercent?: number;
}

export interface CartCrustSelection {
  type: string;
  name: string;
  additionalPrice: number;
}

export interface CartSizeSelection {
  id: string;
  name: string;
  slices: number;
  basePrice: number;
}

export interface CartItem {
  id: string;
  productId: string;
  tenantId?: string;
  tenantSlug?: string;
  name: string;
  description?: string;
  imageUrl?: string;
  isPizza: boolean;
  quantity: number;
  unitPrice: number;
  originalUnitPrice?: number;
  subtotal: number;
  size?: CartSizeSelection;
  flavors?: CartFlavorSelection[];
  crust?: CartCrustSelection;
  notes?: string;
  isFlashSale?: boolean;
  discountPercent?: number;
  savingsAmount?: number;
}
