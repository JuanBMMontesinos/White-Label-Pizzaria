import type { PizzaPricingModel, CrustType } from '@pizzaria/api-contracts';

export type { PizzaPricingModel, CrustType };

export interface PizzaSizeDomain {
  id: string;
  name: string;
  slices: number;
  maxFlavors: number;
  basePrice: number;
  active: boolean;
}

export interface ExtraIngredientItem {
  id?: string;
  name: string;
  price: number;
}

export interface PizzaFlavorSelection {
  flavorId: string;
  name?: string;
  additionalPrice: number;
  slices?: number;
  fraction?: number;
  notes?: string;
  extras?: ExtraIngredientItem[];
  active?: boolean;
}

export interface StuffedCrustOption {
  id?: string;
  slug?: string;
  type: CrustType | string;
  name: string;
  additionalPrice: number;
  isDefault?: boolean;
}

export interface PizzaAssemblyCalculation {
  size: {
    id: string;
    name: string;
    slices: number;
    maxFlavors: number;
    basePrice: number;
  };
  pricingModel: PizzaPricingModel;
  flavors: Array<{
    flavorId: string;
    name: string;
    additionalPrice: number;
    slices: number;
    fraction: number;
    notes?: string;
    extras: ExtraIngredientItem[];
  }>;
  crust?: StuffedCrustOption;
  summary: {
    sizeBasePrice: number;
    flavorAdditionalPrice: number;
    crustAdditionalPrice: number;
    extrasAdditionalPrice: number;
    totalPrice: number;
  };
}
