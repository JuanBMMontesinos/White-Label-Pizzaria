import type {
  KitchenCapacityMetrics,
  ProductPriceInfo,
  CalculatedProductPrice,
  FlashSalePromotion,
  PeakModulationState,
  DynamicPricingConfig,
  DynamicPricingEvaluationResult,
  KitchenCongestionLevel,
} from './types.js';
import {
  evaluateTimeWindow,
  evaluateKitchenIdleState,
  generateIdleFlashSalePromotion,
} from './idle-detector.js';
import { evaluatePeakModulation } from './peak-modulator.js';
import { calculateSafeProductPrice, isTtlExpired } from './guardrails.js';

export const DEFAULT_DYNAMIC_PRICING_CONFIG: DynamicPricingConfig = {
  idleCapacityThreshold: 0.2, // 20% of nominal capacity
  idleDiscountPercentage: 15, // 15% flash sale discount
  idleFlashSaleDurationMinutes: 45, // 45 minutes TTL
  idleTargetFlavors: ['Calabresa', 'Marguerita'],
  idlePushRadiusKm: 3.0, // 3 km radius for push notifications
  peakMaxOvenOrdersThreshold: 15, // > 15 orders in oven
  peakMaxWaitMinutesThreshold: 50, // > 50 min wait time
  peakDeliverySurchargeAmount: 2.0, // +R$ 2.00
  peakRecoveryWaitMinutesThreshold: 25, // < 25 min recovery threshold
  promotionMode: 'AUTOMATIC',
};

export interface DynamicPricingEngineOptions {
  tenantId?: string;
  config?: Partial<DynamicPricingConfig>;
  simulatedTime?: Date | string;
  previousPeakState?: PeakModulationState | null;
  currentFlashSale?: FlashSalePromotion | null;
}

/**
 * Dynamic Pricing and Peak Management Engine
 *
 * Implements:
 * 1. Low-demand idle discounts on Tuesdays/Wednesdays or early shift (18h-19h15) when queue < 20%.
 * 2. Flash sale generation with 15% discount for 45 minutes and 3km push notification.
 * 3. Extreme peak modulation with transparent wait time increase and +R$ 2.00 delivery surcharge.
 * 4. Safety guardrails: Floor price protection (cannot sell below minimum cost) and strict TTL expiration.
 */
export class DynamicPricingEngine {
  private config: DynamicPricingConfig;

  constructor(customConfig?: Partial<DynamicPricingConfig>) {
    this.config = {
      ...DEFAULT_DYNAMIC_PRICING_CONFIG,
      ...customConfig,
    };
  }

  /**
   * Evaluates the current operational state of the kitchen, computes dynamic pricing decisions,
   * generates promotions if conditions are met, and applies safety guardrails across the catalog.
   */
  public evaluate(
    metrics: KitchenCapacityMetrics,
    products: ProductPriceInfo[] = [],
    options: DynamicPricingEngineOptions = {},
  ): DynamicPricingEvaluationResult {
    const tenantId = options.tenantId || 'tenant_default';
    const mergedConfig: DynamicPricingConfig = {
      ...this.config,
      ...options.config,
    };

    const refDate = options.simulatedTime
      ? typeof options.simulatedTime === 'string'
        ? new Date(options.simulatedTime)
        : options.simulatedTime
      : new Date();

    // 1. Evaluate Time Window (Tuesdays/Wednesdays OR 18:00 to 19:15)
    const timeWindow = evaluateTimeWindow(refDate);

    // 2. Evaluate Kitchen Idle State (< 20% utilization)
    const idleCheck = evaluateKitchenIdleState(metrics, mergedConfig.idleCapacityThreshold);

    // 3. Evaluate Peak Modulation (> 15 orders in oven OR wait time > 50 min)
    const peakModulation = evaluatePeakModulation(metrics, options.previousPeakState, mergedConfig);

    // 4. Determine Congestion Level
    let congestionLevel: KitchenCongestionLevel = 'OPTIMAL';
    if (peakModulation.status === 'PEAK_ACTIVE') {
      congestionLevel = 'PEAK_EXTREME';
    } else if (peakModulation.status === 'RECOVERING') {
      congestionLevel = 'RECOVERING';
    } else if (idleCheck.isIdle) {
      congestionLevel = 'IDLE';
    } else if (idleCheck.utilizationRate >= 0.75) {
      congestionLevel = 'HEAVY';
    }

    // 5. Evaluate Flash Sale Promotion State & TTL Expiry
    let activePromotion: FlashSalePromotion | null = options.currentFlashSale || null;
    let isIdlePromotionTriggered = false;
    let actionRequired: 'NONE' | 'AUTO_ACTIVATED' | 'AWAITING_MANAGER_APPROVAL' = 'NONE';

    // Check if previously active promotion has expired
    if (activePromotion && isTtlExpired(activePromotion.expiresAt, refDate)) {
      activePromotion = {
        ...activePromotion,
        status: 'EXPIRED',
      };
    }

    // If kitchen is in idle window & queue is < 20%, trigger promotion (unless an active one is running)
    const hasRunningActivePromotion = activePromotion?.status === 'ACTIVE';

    if (
      timeWindow.isIdleEligibleWindow &&
      idleCheck.isIdle &&
      congestionLevel !== 'PEAK_EXTREME' &&
      !hasRunningActivePromotion
    ) {
      isIdlePromotionTriggered = true;
      const autoActivate = mergedConfig.promotionMode === 'AUTOMATIC';

      activePromotion = generateIdleFlashSalePromotion({
        tenantId,
        config: mergedConfig,
        referenceTime: refDate,
        autoActivate,
      });

      actionRequired = autoActivate ? 'AUTO_ACTIVATED' : 'AWAITING_MANAGER_APPROVAL';
    }

    // 6. Apply Pricing Calculations & Floor Price Guardrails
    const isPromoActive = activePromotion?.status === 'ACTIVE';
    const targetFlavorsLower = (
      activePromotion?.targetFlavors || mergedConfig.idleTargetFlavors
    ).map((f) => f.toLowerCase().trim());

    let floorPriceProtectedCount = 0;
    const priceCalculations: CalculatedProductPrice[] = products.map((product) => {
      // Check if product qualifies for promotion
      const productNameLower = product.name.toLowerCase();
      const productFlavorsLower = (product.flavors || []).map((f) => f.toLowerCase());

      const matchesTarget =
        targetFlavorsLower.some(
          (target) =>
            productNameLower.includes(target) ||
            productFlavorsLower.some((f) => f.includes(target)),
        ) ||
        (activePromotion?.targetProductIds &&
          activePromotion.targetProductIds.includes(product.productId));

      const discountToApply =
        isPromoActive && matchesTarget
          ? (activePromotion?.discountPercentage ?? mergedConfig.idleDiscountPercentage)
          : 0;

      const calc = calculateSafeProductPrice(
        product,
        discountToApply,
        isPromoActive && matchesTarget ? activePromotion?.expiresAt : undefined,
      );

      if (calc.floorPriceEnforced && discountToApply > 0) {
        floorPriceProtectedCount++;
      }

      return calc;
    });

    const activePromotionsCount = isPromoActive ? 1 : 0;

    return {
      tenantId,
      evaluatedAt: refDate.toISOString(),
      congestionLevel,
      metrics: {
        ...metrics,
        utilizationRate: idleCheck.utilizationRate,
      },
      timeWindow,
      idlePromotion: {
        isTriggered: isIdlePromotionTriggered,
        promotion: activePromotion,
        actionRequired,
      },
      peakModulation,
      priceCalculations,
      guardrailsSummary: {
        totalProductsEvaluated: products.length,
        floorPriceProtectedCount,
        activePromotionsCount,
      },
    };
  }

  /**
   * Approves a pending flash sale promotion by a manager and activates its TTL
   */
  public approveFlashSale(
    promotion: FlashSalePromotion,
    approvalTime: Date = new Date(),
  ): FlashSalePromotion {
    const { activatedAt, expiresAt } = {
      activatedAt: approvalTime.toISOString(),
      expiresAt: new Date(
        approvalTime.getTime() + promotion.durationMinutes * 60 * 1000,
      ).toISOString(),
    };

    return {
      ...promotion,
      status: 'ACTIVE',
      activatedAt,
      expiresAt,
      pushNotification: {
        ...promotion.pushNotification,
        data: {
          ...promotion.pushNotification.data,
          expiresAt,
        },
      },
    };
  }
}
