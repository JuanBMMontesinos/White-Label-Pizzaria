import { z } from 'zod';
import {
  OpenHourDaySchema,
  OpenHoursWeeklySchema,
  TenantConfigSchema,
  TenantRegistrationSchema,
  TenantStatusUpdateSchema,
  TenantResponseSchema,
  SaasMetricsFilterSchema,
  SaasMetricsResponseSchema,
  TenantStatsResponseSchema,
  TenantListFilterSchema,
} from '../schemas/tenant.js';
import type { TenantPlan } from '../schemas/enums.js';

export type OpenHourDay = z.infer<typeof OpenHourDaySchema>;
export type OpenHoursWeekly = z.infer<typeof OpenHoursWeeklySchema>;
export type TenantConfig = z.infer<typeof TenantConfigSchema>;
export type TenantConfigUpdateInput = Partial<TenantConfig>;
export type TenantRegistrationRequest = z.infer<typeof TenantRegistrationSchema>;
export type TenantStatusUpdateRequest = z.infer<typeof TenantStatusUpdateSchema>;
export type TenantResponse = z.infer<typeof TenantResponseSchema>;
export type SaasMetricsFilter = z.infer<typeof SaasMetricsFilterSchema>;
export type SaasMetricsResponse = z.infer<typeof SaasMetricsResponseSchema>;
export type TenantStatsResponse = z.infer<typeof TenantStatsResponseSchema>;
export type TenantListFilter = z.infer<typeof TenantListFilterSchema>;

export interface TenantRegistrationResponse {
  tenant: TenantResponse;
  adminUser: {
    id: string;
    email: string;
    fullName: string;
  };
  setupStatus: 'completed' | 'pending_verification';
}

export interface TenantStatusUpdateResponse {
  tenantId: string;
  active: boolean;
  reason: string;
  updatedAt: string;
}

export type { TenantPlan };
