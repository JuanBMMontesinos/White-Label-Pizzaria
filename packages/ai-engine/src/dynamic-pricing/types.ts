import { z } from 'zod';

/**
 * Days of the week in JavaScript Date standard (0 = Sunday, 1 = Monday, 2 = Tuesday, etc.)
 */
export enum DayOfWeek {
  SUNDAY = 0,
  MONDAY = 1,
  TUESDAY = 2,
  WEDNESDAY = 3,
  THURSDAY = 4,
  FRIDAY = 5,
  SATURDAY = 6,
}

/**
 * Kitchen congestion operational state
 */
export type KitchenCongestionLevel =
  | 'IDLE' // < 20% capacity utilization
  | 'OPTIMAL' // 20% - 75% capacity utilization
  | 'HEAVY' // 75% - 100% capacity utilization
  | 'PEAK_EXTREME' // > 15 orders in oven OR wait time > 50 min
  | 'RECOVERING'; // returning to safe levels (< 25 min wait time)

/**
 * Promotion execution mode
 */
export type PromotionMode = 'AUTOMATIC' | 'MANAGER_APPROVAL';

/**
 * Status of a flash sale promotion
 */
export type FlashSaleStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'REJECTED';

/**
 * Kitchen real-time capacity and queue metrics
 */
export interface KitchenCapacityMetrics {
  /** Nominal throughput capacity of the kitchen in pizzas/orders per hour (e.g., 40 or 50) */
  nominalCapacityPerHour: number;
  /** Current pending orders in the kitchen queue (prep + baking) */
  currentPendingOrders: number;
  /** Orders currently inside the baking ovens simultaneously */
  ordersInOven: number;
  /** Estimated wait time reported by KDS in minutes */
  estimatedWaitMinutes: number;
  /** Calculated utilization rate (0.0 to 1.0+) */
  utilizationRate?: number;
}

/**
 * Time context for rule evaluation
 */
export interface TimeWindowContext {
  timestamp: Date;
  dayOfWeek: DayOfWeek;
  hour: number;
  minute: number;
  /** True if Tuesday (2) or Wednesday (3), or early shift 18:00 to 19:15 */
  isIdleEligibleWindow: boolean;
}

/**
 * Product price and minimum floor cost information
 */
export interface ProductPriceInfo {
  productId: string;
  name: string;
  basePrice: number;
  /** Minimum registered cost (floor price guardrail). Cannot sell below this value! */
  minimumCost: number;
  category?: string;
  isPizza: boolean;
  flavors?: string[];
}

/**
 * Calculated price outcome for a single product with guardrails applied
 */
export interface CalculatedProductPrice {
  productId: string;
  name: string;
  basePrice: number;
  minimumCost: number;
  discountPercent: number;
  finalPrice: number;
  savingsAmount: number;
  /** Whether the floor price guardrail prevented a lower price */
  floorPriceEnforced: boolean;
  /** Time when this temporary price modification expires */
  expiresAt?: string;
}

/**
 * Push notification payload for nearby customers
 */
export interface PushCampaignPayload {
  title: string;
  body: string;
  targetRadiusKm: number;
  channelId: string;
  data: {
    campaignType: 'FLASH_SALE_IDLE';
    discountPercent: string;
    targetFlavors: string;
    expiresAt: string;
    durationMinutes: string;
  };
}

/**
 * Flash sale promotion entity
 */
export interface FlashSalePromotion {
  id: string;
  tenantId: string;
  title: string;
  description: string;
  discountPercentage: number;
  durationMinutes: number;
  targetFlavors: string[];
  targetProductIds?: string[];
  status: FlashSaleStatus;
  mode: PromotionMode;
  activatedAt?: string;
  expiresAt?: string;
  targetRadiusKm: number;
  pushNotification: PushCampaignPayload;
}

/**
 * Peak modulation status and quality protection adjustments
 */
export interface PeakModulationState {
  /** True when extreme peak triggers (> 15 orders in oven OR wait time > 50 min) */
  isPeakExtreme: boolean;
  /** Current orders in oven */
  ordersInOven: number;
  /** Raw estimated wait time in minutes */
  rawWaitMinutes: number;
  /** Adjusted wait time shown in the customer app to avoid delay complaints */
  adjustedDisplayWaitMinutes: number;
  /** Additional minutes added to display for transparency */
  addedWaitMinutes: number;
  /** Temporary peak delivery surcharge in BRL (e.g., +2.00) */
  peakDeliverySurcharge: number;
  /** Whether peak delivery surcharge is currently active */
  isSurchargeActive: boolean;
  /** Safe wait time threshold for recovery (< 25 min) */
  safeRecoveryThresholdMinutes: number;
  /** Current status */
  status: 'NORMAL' | 'PEAK_ACTIVE' | 'RECOVERING';
  /** Human-readable explanation of current peak modulation */
  reason: string;
}

/**
 * Configuration options for the Dynamic Pricing Engine
 */
export interface DynamicPricingConfig {
  /** Threshold below which kitchen is considered idle (default: 0.20 = 20%) */
  idleCapacityThreshold: number;
  /** Default flash sale discount percentage (default: 15%) */
  idleDiscountPercentage: number;
  /** Flash sale duration / TTL in minutes (default: 45) */
  idleFlashSaleDurationMinutes: number;
  /** Target flavors for idle flash sale (default: ['Calabresa', 'Marguerita']) */
  idleTargetFlavors: string[];
  /** Radius in km for customer push notification (default: 3.0) */
  idlePushRadiusKm: number;
  /** Peak threshold: maximum simultaneous orders in oven (default: 15) */
  peakMaxOvenOrdersThreshold: number;
  /** Peak threshold: wait time in minutes triggering modulation (default: 50) */
  peakMaxWaitMinutesThreshold: number;
  /** Peak delivery surcharge in BRL (default: 2.00) */
  peakDeliverySurchargeAmount: number;
  /** Recovery wait time threshold in minutes to disable peak measures (default: 25) */
  peakRecoveryWaitMinutesThreshold: number;
  /** Promotion activation mode (AUTOMATIC or MANAGER_APPROVAL, default: AUTOMATIC) */
  promotionMode: PromotionMode;
}

/**
 * Full result of a dynamic pricing evaluation run
 */
export interface DynamicPricingEvaluationResult {
  tenantId: string;
  evaluatedAt: string;
  congestionLevel: KitchenCongestionLevel;
  metrics: KitchenCapacityMetrics & { utilizationRate: number };
  timeWindow: TimeWindowContext;
  idlePromotion: {
    isTriggered: boolean;
    promotion: FlashSalePromotion | null;
    actionRequired: 'NONE' | 'AUTO_ACTIVATED' | 'AWAITING_MANAGER_APPROVAL';
  };
  peakModulation: PeakModulationState;
  priceCalculations: CalculatedProductPrice[];
  guardrailsSummary: {
    totalProductsEvaluated: number;
    floorPriceProtectedCount: number;
    activePromotionsCount: number;
  };
}

// ==============================================================================
// Zod Schemas for Runtime Validation
// ==============================================================================

export const KitchenCapacityMetricsSchema = z.object({
  nominalCapacityPerHour: z.number().positive('Capacidade nominal deve ser positiva'),
  currentPendingOrders: z.number().nonnegative('Pedidos pendentes não podem ser negativos'),
  ordersInOven: z.number().nonnegative('Pedidos no forno não podem ser negativos'),
  estimatedWaitMinutes: z.number().nonnegative('Tempo de espera não pode ser negativo'),
});

export const ProductPriceInfoSchema = z.object({
  productId: z.string().min(1),
  name: z.string().min(1),
  basePrice: z.number().positive('Preço base deve ser positivo'),
  minimumCost: z.number().nonnegative('Custo mínimo não pode ser negativo'),
  category: z.string().optional(),
  isPizza: z.boolean(),
  flavors: z.array(z.string()).optional(),
});

export const DynamicPricingConfigSchema = z.object({
  idleCapacityThreshold: z.number().min(0.05).max(0.5).default(0.2),
  idleDiscountPercentage: z.number().min(5).max(50).default(15),
  idleFlashSaleDurationMinutes: z.number().min(10).max(120).default(45),
  idleTargetFlavors: z.array(z.string()).default(['Calabresa', 'Marguerita']),
  idlePushRadiusKm: z.number().positive().default(3.0),
  peakMaxOvenOrdersThreshold: z.number().positive().default(15),
  peakMaxWaitMinutesThreshold: z.number().positive().default(50),
  peakDeliverySurchargeAmount: z.number().nonnegative().default(2.0),
  peakRecoveryWaitMinutesThreshold: z.number().positive().default(25),
  promotionMode: z.enum(['AUTOMATIC', 'MANAGER_APPROVAL']).default('AUTOMATIC'),
});

export const DynamicPricingEvaluationRequestSchema = z.object({
  tenantId: z.string().min(1),
  metrics: KitchenCapacityMetricsSchema,
  products: z.array(ProductPriceInfoSchema).optional(),
  config: DynamicPricingConfigSchema.optional(),
  simulatedTime: z.string().datetime().optional(),
});
