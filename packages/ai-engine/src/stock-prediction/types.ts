import { z } from 'zod';

export type PizzaSizeName = 'Broto' | 'Média' | 'Grande' | 'Gigante' | string;

export interface PizzaSizeBOM {
  slices: number;
  doughGrams: number;
  flourRatio?: number;
  tomatoSauceGrams: number;
  mozzarellaGrams: number;
  boxSizeName: string;
}

export interface FlavorToppingBOM {
  name: string;
  ingredientKey: string;
  gramsPerWholePizza: number;
}

export interface BOMConfig {
  sizes: Record<string, PizzaSizeBOM>;
  flavors: Record<string, FlavorToppingBOM>;
  flourRatioInDough?: number;
  sauceDensityKgPerLiter?: number;
}

export interface DailyHistoricalOrder {
  date: string; // YYYY-MM-DD
  dayOfWeek: number; // 0 = Domingo, 1 = Segunda, ..., 5 = Sexta, 6 = Sábado
  totalOrders: number;
  totalPizzas: number;
  pizzasBySize?: Record<string, number>;
  pizzasByFlavor?: Record<string, number>;
  isRainy?: boolean;
  isDecisiveSoccerMatch?: boolean;
}

export interface DayForecastFactors {
  date: string;
  dayOfWeekName: string;
  dayOfWeekIndex: number;
  isWeekend: boolean;
  baseDemand: number;
  dayMultiplier: number;
  weatherMultiplier: number;
  soccerMultiplier: number;
  combinedMultiplier: number;
  projectedPizzas: number;
}

export interface ExogenousScenarioConditions {
  isRainyFriday?: boolean;
  isRainySaturday?: boolean;
  isRainySunday?: boolean;
  hasSoccerMatchFriday?: boolean;
  hasSoccerMatchSaturday?: boolean;
  hasSoccerMatchSunday?: boolean;
  customRainMultiplier?: number;
  customSoccerMultiplier?: number;
}

export interface RequiredIngredientsSummary {
  flourKg: number;
  cheeseKg: number;
  sauceLiters: number;
  boxesTotal: number;
  boxesBySize: Record<string, number>;
  toppingsKg: Record<string, number>;
}

export interface DemandForecastResult {
  tenantId: string;
  generatedAt: string;
  historicalPeriodDays: number;
  targetPeriod: {
    startDate: string;
    endDate: string;
    label: string;
  };
  dailyForecasts: DayForecastFactors[];
  weekendTotalPizzas: number;
  weeklyTotalPizzas: number;
  sizeDistribution: Record<string, number>;
  flavorDistribution: Record<string, number>;
  requiredWeekendIngredients: RequiredIngredientsSummary;
  requiredWeeklyIngredients: RequiredIngredientsSummary;
}

export interface CurrentStockItem {
  key: string;
  name: string;
  unit: 'kg' | 'litros' | 'unidades';
  currentStock: number;
  minimumStock?: number;
  costPerUnit?: number;
}

export type StockUrgencyLevel = 'CRITICAL' | 'WARNING' | 'ADEQUATE';

export interface StockComparisonItem {
  key: string;
  name: string;
  unit: string;
  requiredAmount: number;
  currentStock: number;
  safetyBufferPercent: number;
  targetStockWithBuffer: number;
  deficit: number;
  recommendedPurchase: number;
  urgency: StockUrgencyLevel;
  alertMessage: string;
}

export interface ExecutiveReport {
  tenantId: string;
  generatedAt: string;
  periodLabel: string;
  projectedPizzasWeekend: number;
  executiveSummary: string;
  comparisonItems: StockComparisonItem[];
  criticalAlerts: string[];
  whatsappMessageFormatted: string;
}

export interface WhatsAppNotificationConfig {
  webhookUrl: string;
  apiToken?: string;
  phoneNumber?: string;
  customHeaders?: Record<string, string>;
}

export interface WhatsAppNotificationResult {
  success: boolean;
  statusCode?: number;
  destinationPhone?: string;
  messagePreview: string;
  payloadSent?: unknown;
  error?: string;
  sentAt: string;
}

// Zod Schemas for Validation and API Contracts

export const PizzaSizeBOMSchema = z.object({
  slices: z.number().int().positive(),
  doughGrams: z.number().positive(),
  flourRatio: z.number().min(0).max(1).default(0.65),
  tomatoSauceGrams: z.number().positive(),
  mozzarellaGrams: z.number().positive(),
  boxSizeName: z.string().min(1),
});

export const FlavorToppingBOMSchema = z.object({
  name: z.string().min(1),
  ingredientKey: z.string().min(1),
  gramsPerWholePizza: z.number().positive(),
});

export const BOMConfigSchema = z.object({
  sizes: z.record(PizzaSizeBOMSchema),
  flavors: z.record(FlavorToppingBOMSchema),
  flourRatioInDough: z.number().min(0).max(1).default(0.65),
  sauceDensityKgPerLiter: z.number().positive().default(1.0),
});

export const CurrentStockItemSchema = z.object({
  key: z.string(),
  name: z.string(),
  unit: z.enum(['kg', 'litros', 'unidades']),
  currentStock: z.number().min(0),
  minimumStock: z.number().min(0).optional(),
  costPerUnit: z.number().min(0).optional(),
});

export const StockPredictionRequestSchema = z.object({
  tenantId: z.string().uuid().or(z.string().min(1)),
  targetWeekendStartDate: z.string().optional(),
  historicalOrders: z
    .array(
      z.object({
        date: z.string(),
        dayOfWeek: z.number().min(0).max(6),
        totalOrders: z.number().min(0),
        totalPizzas: z.number().min(0),
        pizzasBySize: z.record(z.number()).optional(),
        pizzasByFlavor: z.record(z.number()).optional(),
        isRainy: z.boolean().optional(),
        isDecisiveSoccerMatch: z.boolean().optional(),
      }),
    )
    .optional(),
  currentStock: z.array(CurrentStockItemSchema).optional(),
  exogenousConditions: z
    .object({
      isRainyFriday: z.boolean().optional(),
      isRainySaturday: z.boolean().optional(),
      isRainySunday: z.boolean().optional(),
      hasSoccerMatchFriday: z.boolean().optional(),
      hasSoccerMatchSaturday: z.boolean().optional(),
      hasSoccerMatchSunday: z.boolean().optional(),
      customRainMultiplier: z.number().positive().optional(),
      customSoccerMultiplier: z.number().positive().optional(),
    })
    .optional(),
  safetyBufferPercent: z.number().min(0).max(100).optional().default(10),
  customBOM: BOMConfigSchema.optional(),
  whatsappConfig: z
    .object({
      webhookUrl: z.string().url().optional(),
      apiToken: z.string().optional(),
      phoneNumber: z.string().optional(),
    })
    .optional(),
});

export type StockPredictionRequest = z.input<typeof StockPredictionRequestSchema>;
export type StockPredictionValidated = z.infer<typeof StockPredictionRequestSchema>;
