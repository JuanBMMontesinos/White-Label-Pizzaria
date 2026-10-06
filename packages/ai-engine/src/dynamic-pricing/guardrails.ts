import type { ProductPriceInfo, CalculatedProductPrice } from './types.js';

/**
 * Rounds a monetary number to 2 decimal places with epsilon protection
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Safety Guardrail 1: Floor Price Protection
 * Ensures no product is ever sold below its registered minimum cost.
 *
 * If a proposed discount causes the final price to fall below minimumCost,
 * the price is clamped to minimumCost and floorPriceEnforced is flagged as true.
 * If basePrice is already less than or equal to minimumCost, no discount is allowed.
 *
 * @param basePrice Current catalog price in BRL
 * @param proposedDiscountPercent Requested discount percentage (0 - 100)
 * @param minimumCost Registered minimum product cost in BRL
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
    // Floor guardrail triggers: clamp price strictly to minimum cost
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
 * Safety Guardrail 2: Time-to-Live (TTL) Verification
 * Checks if a temporary price change or promotion has expired.
 *
 * @param expiresAt ISO string or Date representing the expiry instant
 * @param referenceTime Instant against which to compare (defaults to now)
 */
export function isTtlExpired(
  expiresAt: string | Date | undefined | null,
  referenceTime: Date = new Date(),
): boolean {
  if (!expiresAt) {
    return true;
  }
  const expiryDate = typeof expiresAt === 'string' ? new Date(expiresAt) : expiresAt;
  return referenceTime.getTime() >= expiryDate.getTime();
}

/**
 * Calculates activation and expiration ISO timestamps given a duration in minutes.
 *
 * @param startTime Start date (default: now)
 * @param durationMinutes TTL in minutes (e.g. 45)
 */
export function calculateTtlWindow(
  startTime: Date = new Date(),
  durationMinutes: number = 45,
): {
  activatedAt: string;
  expiresAt: string;
  remainingSeconds: number;
} {
  const startMs = startTime.getTime();
  const expiresMs = startMs + durationMinutes * 60 * 1000;

  return {
    activatedAt: new Date(startMs).toISOString(),
    expiresAt: new Date(expiresMs).toISOString(),
    remainingSeconds: durationMinutes * 60,
  };
}

/**
 * Applies floor price protection and calculates product pricing outcome
 */
export function calculateSafeProductPrice(
  product: ProductPriceInfo,
  discountPercent: number,
  expiresAt?: string,
): CalculatedProductPrice {
  const result = enforceFloorPrice(product.basePrice, discountPercent, product.minimumCost);

  return {
    productId: product.productId,
    name: product.name,
    basePrice: roundCurrency(product.basePrice),
    minimumCost: roundCurrency(product.minimumCost),
    discountPercent: result.effectiveDiscountPercent,
    finalPrice: result.finalPrice,
    savingsAmount: result.savingsAmount,
    floorPriceEnforced: result.floorPriceEnforced,
    expiresAt,
  };
}
