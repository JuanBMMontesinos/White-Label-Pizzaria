import type { ActiveDynamicPricing, PizzaFlavor, Product, TenantInfo } from './types';

export interface DynamicPricingDetailsPayload {
  reason?: string;
  targetFlavors?: string[];
  targetProductIds?: string[];
  promotion?: {
    title?: string;
    description?: string;
    discountPercentage?: number;
    targetFlavors?: string[];
    targetProductIds?: string[];
    expiresAt?: string;
  };
}

export interface DynamicPricingEventRecord {
  id: string;
  tenant_id: string;
  event_type:
    'FLASH_SALE_IDLE' | 'PEAK_MODULATION' | 'PEAK_RECOVERY' | 'FLASH_SALE_EXPIRED' | string;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'RESOLVED' | 'REJECTED' | string;
  discount_percent?: number | null;
  delivery_surcharge?: number | null;
  added_wait_minutes?: number | null;
  activated_at?: string | null;
  expires_at?: string | null;
  details_json?: unknown;
}

/**
 * Rounds a monetary number to 2 decimal places with epsilon protection
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Safety Guardrail: Floor Price Protection
 * Ensures no product or flavor is ever sold below its registered minimum cost.
 */
export function enforceFloorPrice(
  basePrice: number,
  proposedDiscountPercent: number,
  minimumCost: number,
): {
  finalPrice: number;
  effectiveDiscountPercent: number;
  savingsAmount: number;
  floorPriceEnforced: boolean;
} {
  const safeBase = Math.max(0, roundCurrency(basePrice));
  const safeCost = Math.max(0, roundCurrency(minimumCost));

  // If base price is already at or below minimum cost, no discount can ever be granted
  if (safeBase <= safeCost) {
    return {
      finalPrice: safeBase,
      effectiveDiscountPercent: 0,
      savingsAmount: 0,
      floorPriceEnforced: true,
    };
  }

  // Calculate standard discounted price
  const discountFactor = Math.max(0, Math.min(100, proposedDiscountPercent)) / 100;
  const rawDiscountedPrice = safeBase * (1 - discountFactor);
  const roundedDiscountedPrice = roundCurrency(rawDiscountedPrice);

  // Check if discounted price breaches minimum cost floor
  if (roundedDiscountedPrice < safeCost) {
    const effectiveSavings = roundCurrency(safeBase - safeCost);
    const effectivePercent = roundCurrency((effectiveSavings / safeBase) * 100);

    return {
      finalPrice: safeCost,
      effectiveDiscountPercent: effectivePercent,
      savingsAmount: effectiveSavings,
      floorPriceEnforced: true,
    };
  }

  // Discount is completely safe and above minimum cost floor
  const savings = roundCurrency(safeBase - roundedDiscountedPrice);
  return {
    finalPrice: roundedDiscountedPrice,
    effectiveDiscountPercent: roundCurrency(proposedDiscountPercent),
    savingsAmount: savings,
    floorPriceEnforced: false,
  };
}

/**
 * Checks if a promotion event is currently active and within its TTL.
 */
export function isEventActive(
  event: DynamicPricingEventRecord | null | undefined,
  referenceTime: Date = new Date(),
): boolean {
  if (!event || event.status !== 'ACTIVE') {
    return false;
  }
  if (event.expires_at) {
    const expiryDate = new Date(event.expires_at);
    if (referenceTime.getTime() >= expiryDate.getTime()) {
      return false;
    }
  }
  return true;
}

/**
 * Normalizes flavor names removing accents and aligning common phonetic aliases (e.g. Marguerita/Margherita).
 */
export function normalizeFlavorToken(token: string): string {
  return token
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/marguerita/g, 'margherita')
    .replace(/margarita/g, 'margherita');
}

/**
 * Checks if a product or flavor is targeted by the flash sale promotion.
 */
export function isItemTargetedByPromotion(
  name: string,
  productId: string,
  targetFlavors: string[] = [],
  targetProductIds: string[] = [],
): boolean {
  if (targetProductIds.length > 0 && targetProductIds.includes(productId)) {
    return true;
  }

  const normalizedName = normalizeFlavorToken(name);

  return targetFlavors.some((tf) => {
    const cleanTf = normalizeFlavorToken(tf);
    if (!cleanTf) return false;
    return normalizedName.includes(cleanTf) || cleanTf.includes(normalizedName);
  });
}

/**
 * Applies active dynamic pricing (Flash Sale or Peak Modulation) to the catalog entities.
 */
export function applyDynamicPricingToCatalog(
  products: Product[],
  flavors: PizzaFlavor[],
  tenant: TenantInfo,
  event: DynamicPricingEventRecord | null | undefined,
  referenceTime: Date = new Date(),
): {
  products: Product[];
  flavors: PizzaFlavor[];
  tenant: TenantInfo;
  activeDynamicPricing: ActiveDynamicPricing | null;
} {
  if (!isEventActive(event, referenceTime) || !event) {
    return {
      products,
      flavors,
      tenant: {
        ...tenant,
        activeDynamicPricing: null,
      },
      activeDynamicPricing: null,
    };
  }

  const details = (event.details_json as DynamicPricingDetailsPayload) || {};

  // CASE 1: FLASH SALE (IDLE CAPACITY DISCOUNT)
  if (event.event_type === 'FLASH_SALE_IDLE') {
    const discountPercent = Number(event.discount_percent) || 15;
    const targetFlavors = details.targetFlavors ||
      details.promotion?.targetFlavors || ['Calabresa', 'Marguerita'];
    const targetProductIds = details.targetProductIds || details.promotion?.targetProductIds || [];
    const expiresAt = event.expires_at || undefined;
    const activatedAt = event.activated_at || undefined;
    const title = details.promotion?.title || '⚡ Promoção Relâmpago!';
    const description =
      details.promotion?.description ||
      'Desconto exclusivo de ociosidade nos sabores selecionados!';

    const activePricing: ActiveDynamicPricing = {
      type: 'FLASH_SALE_IDLE',
      title,
      description,
      discountPercent,
      targetFlavors,
      targetProductIds,
      expiresAt,
      activatedAt,
    };

    // Apply floor price and discount to matching products
    const updatedProducts: Product[] = products.map((p) => {
      const isTargeted =
        p.isPizza && isItemTargetedByPromotion(p.name, p.id, targetFlavors, targetProductIds);

      if (!isTargeted) {
        return p;
      }

      const minCost = p.minCostPrice ? Number(p.minCostPrice) : 32.0;
      const guardrail = enforceFloorPrice(p.basePrice, discountPercent, minCost);

      if (guardrail.effectiveDiscountPercent <= 0) {
        return p;
      }

      return {
        ...p,
        originalPrice: p.basePrice,
        basePrice: guardrail.finalPrice,
        discountPercent: guardrail.effectiveDiscountPercent,
        savingsAmount: guardrail.savingsAmount,
        floorPriceEnforced: guardrail.floorPriceEnforced,
        isFlashSale: true,
        promotionExpiresAt: expiresAt,
      };
    });

    // Apply promotion markers to pizza flavors
    const updatedFlavors: PizzaFlavor[] = flavors.map((f) => {
      const isTargeted = isItemTargetedByPromotion(
        f.name,
        f.productId,
        targetFlavors,
        targetProductIds,
      );

      if (!isTargeted) {
        return f;
      }

      return {
        ...f,
        isFlashSale: true,
        discountPercent,
        promotionExpiresAt: expiresAt,
      };
    });

    return {
      products: updatedProducts,
      flavors: updatedFlavors,
      tenant: {
        ...tenant,
        activeDynamicPricing: activePricing,
      },
      activeDynamicPricing: activePricing,
    };
  }

  // CASE 2: PEAK MODULATION (KITCHEN CONGESTION SURCHARGE & TIME ADJUSTMENT)
  if (event.event_type === 'PEAK_MODULATION') {
    const deliverySurcharge = Number(event.delivery_surcharge) || 2.0;
    const addedWaitMinutes = Number(event.added_wait_minutes) || 15;
    const reason =
      details.reason ||
      'Devido ao alto volume de pedidos no forno, aplicamos uma modulação temporária para proteger a qualidade artesanal das pizzas.';

    const originalDeliveryFeeBase = tenant.deliveryFeeBase;
    const newDeliveryFeeBase = roundCurrency(originalDeliveryFeeBase + deliverySurcharge);

    // Calculate transparent delivery estimated time
    let adjustedEstimatedTime = '50 - 65 min';
    if (tenant.deliveryEstimatedTime.includes('-')) {
      const parts = tenant.deliveryEstimatedTime
        .replace(/[^0-9-]/g, '')
        .split('-')
        .map(Number);
      const minTime = parts.at(0);
      const maxTime = parts.at(1);
      if (
        minTime !== undefined &&
        maxTime !== undefined &&
        !Number.isNaN(minTime) &&
        !Number.isNaN(maxTime)
      ) {
        adjustedEstimatedTime = `${minTime + addedWaitMinutes} - ${maxTime + addedWaitMinutes} min`;
      }
    }

    const activePricing: ActiveDynamicPricing = {
      type: 'PEAK_MODULATION',
      title: '🔥 Alta Demanda na Cozinha',
      description: reason,
      peakDeliverySurcharge: deliverySurcharge,
      addedWaitMinutes,
      adjustedWaitMinutes: 50 + addedWaitMinutes,
      activatedAt: event.activated_at || undefined,
    };

    return {
      products,
      flavors,
      tenant: {
        ...tenant,
        deliveryFeeBase: newDeliveryFeeBase,
        originalDeliveryFeeBase,
        deliveryEstimatedTime: adjustedEstimatedTime,
        activeDynamicPricing: activePricing,
      },
      activeDynamicPricing: activePricing,
    };
  }

  // Fallback for other event types
  return {
    products,
    flavors,
    tenant: {
      ...tenant,
      activeDynamicPricing: null,
    },
    activeDynamicPricing: null,
  };
}
