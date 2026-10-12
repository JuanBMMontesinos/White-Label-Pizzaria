export type PizzaPricingModel = 'highest' | 'weighted_average';

export interface TenantOperatingStatus {
  isOpen: boolean;
  statusText: string;
  todaySchedule: string;
  nextOpening?: string;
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
  deliveryEstimatedTime: string;
  pricingModel: PizzaPricingModel;
  isOpen: boolean;
  operatingStatus: TenantOperatingStatus;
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
  tag?: string;
  flavor?: ProductFlavorInfo | null;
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
}

export interface CartFlavorSelection {
  flavorId: string;
  productId: string;
  name: string;
  additionalPrice: number;
  fraction: number;
  slices: number;
  notes?: string;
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
  subtotal: number;
  size?: CartSizeSelection;
  flavors?: CartFlavorSelection[];
  crust?: CartCrustSelection;
  notes?: string;
}
