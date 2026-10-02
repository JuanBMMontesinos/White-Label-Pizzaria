import type { TenantPlan } from '@pizzaria/api-contracts';

export interface TenantContext {
  id: string;
  slug: string;
  businessName: string;
  cnpjHash: string;
  active: boolean;
  plan: TenantPlan | string;
  createdAt: string;
  updatedAt: string;
}

export interface TenantSettingsContext {
  tenantId: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
  deliveryFeeBase: number;
  openHoursJson: Record<string, unknown> | null;
}
