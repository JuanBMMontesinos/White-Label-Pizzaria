import { z } from 'zod';
import {
  sanitizedString,
  SlugSchema,
  CnpjSchema,
  HexColorSchema,
  UuidSchema,
  NonNegativeMoneySchema,
  PhoneSchema,
  PaginationQuerySchema,
} from './common.js';
import { TenantPlanSchema } from './enums.js';

/**
 * Grade diária de funcionamento
 */
export const OpenHourDaySchema = z.object({
  isOpen: z.boolean().default(true),
  openTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Formato de hora deve ser HH:mm (ex: 18:00)')
    .default('18:00'),
  closeTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Formato de hora deve ser HH:mm (ex: 23:30)')
    .default('23:30'),
});

export const OpenHoursWeeklySchema = z.object({
  monday: OpenHourDaySchema,
  tuesday: OpenHourDaySchema,
  wednesday: OpenHourDaySchema,
  thursday: OpenHourDaySchema,
  friday: OpenHourDaySchema,
  saturday: OpenHourDaySchema,
  sunday: OpenHourDaySchema,
});

/**
 * Configurações visuais, operacionais e de branding do Tenant (TenantConfigSchema)
 */
export const TenantConfigSchema = z.object({
  primaryColor: HexColorSchema.describe('Cor primária do tema da pizzaria'),
  secondaryColor: HexColorSchema.describe('Cor secundária / destaque da pizzaria'),
  logoUrl: z.string().url('URL do logotipo deve ser válida').nullable().optional(),
  deliveryFeeBase: NonNegativeMoneySchema.describe('Taxa de entrega base padrão'),
  openHours: OpenHoursWeeklySchema.describe('Grade de funcionamento semanal'),
});

/**
 * Onboarding / Cadastro de novo Tenant White-Label (Backoffice SaaS)
 */
export const TenantRegistrationSchema = z.object({
  businessName: sanitizedString({
    min: 3,
    max: 120,
    message: 'Razão social ou nome fantasia deve ter entre 3 e 120 caracteres',
  }),
  slug: SlugSchema,
  cnpj: CnpjSchema,
  plan: TenantPlanSchema.default('starter'),
  adminFullName: sanitizedString({
    min: 3,
    max: 100,
    message: 'Nome completo do gestor inicial deve ter entre 3 e 100 caracteres',
  }),
  adminEmail: z
    .string({ required_error: 'E-mail do administrador é obrigatório' })
    .trim()
    .toLowerCase()
    .email('E-mail do administrador inválido'),
  adminPassword: z
    .string({ required_error: 'Senha do administrador é obrigatória' })
    .min(8, 'Senha deve ter pelo menos 8 caracteres')
    .regex(/[A-Z]/, 'Senha deve conter pelo menos uma letra maiúscula')
    .regex(/[0-9]/, 'Senha deve conter pelo menos um número'),
  adminPhone: PhoneSchema,
  branding: z
    .object({
      primaryColor: HexColorSchema.optional().default('#E11D48'),
      secondaryColor: HexColorSchema.optional().default('#1E293B'),
      logoUrl: z.string().url('URL do logotipo inválida').optional().nullable(),
      deliveryFeeBase: NonNegativeMoneySchema.optional().default(5.0),
    })
    .optional(),
});

/**
 * Atualização de Status Operacional do Tenant (Bloqueio / Desbloqueio por Inadimplência ou Manutenção)
 */
export const TenantStatusUpdateSchema = z.object({
  active: z.boolean({
    required_error: 'Defina o status ativo (true para liberado, false para bloqueado)',
  }),
  reason: sanitizedString({
    min: 5,
    max: 255,
    message: 'Justificativa do bloqueio/desbloqueio deve ter entre 5 e 255 caracteres',
  }),
});

/**
 * Resposta de Tenant no Backoffice SaaS
 */
export const TenantResponseSchema = z.object({
  id: UuidSchema,
  slug: z.string(),
  businessName: z.string(),
  cnpjHash: z.string(),
  active: z.boolean(),
  plan: TenantPlanSchema,
  settings: TenantConfigSchema.optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/**
 * Filtro e Métricas Globais do SaaS
 */
export const SaasMetricsFilterSchema = z.object({
  period: z
    .enum(['today', 'last_7_days', 'last_30_days', 'this_month', 'all_time'])
    .default('last_30_days'),
});

export const SaasMetricsResponseSchema = z.object({
  period: z.string(),
  totalTenants: z.number().int(),
  activeTenants: z.number().int(),
  delinquentTenants: z.number().int(),
  totalOrders: z.number().int(),
  grossMerchandiseValue: z.number(), // GMV em reais
  averageTicket: z.number(),
  platformRevenueEstimate: z.number(),
});

/**
 * Estatísticas Específicas de Vendas de um Tenant
 */
export const TenantStatsResponseSchema = z.object({
  tenantId: UuidSchema,
  businessName: z.string(),
  totalOrdersCount: z.number().int(),
  completedOrdersCount: z.number().int(),
  canceledOrdersCount: z.number().int(),
  totalSalesVolume: z.number(),
  averageTicket: z.number(),
  topSellingProducts: z.array(
    z.object({
      productId: UuidSchema,
      productName: z.string(),
      ordersCount: z.number().int(),
      totalRevenue: z.number(),
    }),
  ),
});

export const TenantListFilterSchema = PaginationQuerySchema.extend({
  search: z.string().trim().optional(),
  active: z.coerce.boolean().optional(),
  plan: TenantPlanSchema.optional(),
});
