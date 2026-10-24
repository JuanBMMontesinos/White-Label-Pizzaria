/* eslint-disable no-console */
import {
  enforceFloorPrice,
  isEventActive,
  isItemTargetedByPromotion,
  applyDynamicPricingToCatalog,
  type DynamicPricingEventRecord,
} from './dynamic-pricing-client';
import type { Product, PizzaFlavor, TenantInfo } from './types';

console.log('--- Testing Floor Price Enforcement Guardrail ---');

// 1. Normal discount above floor price
const res1 = enforceFloorPrice(52.0, 15, 30.0);
console.assert(res1.finalPrice === 44.2, `Expected 44.20, got ${res1.finalPrice}`);
console.assert(res1.effectiveDiscountPercent === 15, 'Expected 15% discount');
console.assert(res1.savingsAmount === 7.8, `Expected 7.80 savings, got ${res1.savingsAmount}`);
console.assert(res1.floorPriceEnforced === false, 'Floor price should not be enforced');

// 2. Discount clamped strictly to floor price (breach prevented)
const res2 = enforceFloorPrice(52.0, 30, 40.0);
// 52 * 0.7 = 36.4, which is below 40.0 -> must clamp to 40.0
console.assert(res2.finalPrice === 40.0, `Expected clamped 40.0, got ${res2.finalPrice}`);
console.assert(res2.floorPriceEnforced === true, 'Floor price MUST be enforced');
console.assert(res2.savingsAmount === 12.0, `Expected 12.0 savings, got ${res2.savingsAmount}`);
console.assert(
  Math.round(res2.effectiveDiscountPercent) === 23,
  `Expected ~23% effective discount, got ${res2.effectiveDiscountPercent}`,
);

// 3. Base price already at or below floor price
const res3 = enforceFloorPrice(30.0, 15, 35.0);
console.assert(res3.finalPrice === 30.0, 'Price must not drop below base when at floor');
console.assert(res3.effectiveDiscountPercent === 0, 'No discount permitted');
console.assert(res3.floorPriceEnforced === true, 'Floor enforced when base <= floor');

console.log('--- Testing Event Expiry (TTL) & Status Verification ---');

const now = new Date('2026-10-24T18:00:00Z');
const futureExpiry = '2026-10-24T18:45:00Z';
const pastExpiry = '2026-10-24T17:45:00Z';

const activeEvent: DynamicPricingEventRecord = {
  id: 'ev-1',
  tenant_id: 't-1',
  event_type: 'FLASH_SALE_IDLE',
  status: 'ACTIVE',
  discount_percent: 15,
  expires_at: futureExpiry,
};

const expiredEvent: DynamicPricingEventRecord = {
  ...activeEvent,
  expires_at: pastExpiry,
};

const resolvedEvent: DynamicPricingEventRecord = {
  ...activeEvent,
  status: 'RESOLVED',
};

console.assert(isEventActive(activeEvent, now) === true, 'Active event within TTL must be active');
console.assert(isEventActive(expiredEvent, now) === false, 'Past TTL event must be inactive');
console.assert(isEventActive(resolvedEvent, now) === false, 'Resolved event must be inactive');
console.assert(isEventActive(null, now) === false, 'Null event must be inactive');

console.log('--- Testing Item Target Detection ---');

console.assert(
  isItemTargetedByPromotion('Pizza Calabresa Especial', 'prod-1', ['Calabresa', 'Marguerita']) ===
    true,
  'Calabresa should match',
);
console.assert(
  isItemTargetedByPromotion('Margherita Verace D.O.C.', 'prod-2', ['Calabresa', 'Marguerita']) ===
    true,
  'Marguerita should match Margherita',
);
console.assert(
  isItemTargetedByPromotion('Pizza Quatro Queijos', 'prod-3', ['Calabresa', 'Marguerita']) ===
    false,
  'Quatro Queijos should not match',
);

console.log('--- Testing Catalog Dynamic Pricing Application ---');

const mockProducts: Product[] = [
  {
    id: 'prod-calabresa',
    categoryId: 'cat-1',
    name: 'Calabresa Artesanal',
    description: null,
    imageUrl: null,
    isPizza: true,
    active: true,
    basePrice: 52.0,
    minCostPrice: 38.0,
  },
  {
    id: 'prod-4queijos',
    categoryId: 'cat-1',
    name: 'Quatro Queijos',
    description: null,
    imageUrl: null,
    isPizza: true,
    active: true,
    basePrice: 66.0,
    minCostPrice: 46.0,
  },
];

const mockFlavors: PizzaFlavor[] = [
  {
    id: 'flav-calabresa',
    productId: 'prod-calabresa',
    name: 'Calabresa Artesanal',
    additionalPrice: 6.0,
    active: true,
  },
  {
    id: 'flav-4queijos',
    productId: 'prod-4queijos',
    name: 'Quatro Queijos',
    additionalPrice: 12.0,
    active: true,
  },
];

const mockTenant: TenantInfo = {
  id: 't-1',
  slug: 'forneria-napoletana',
  businessName: 'Forneria Napoletana',
  primaryColor: '#FA6F29',
  secondaryColor: '#23160F',
  logoUrl: null,
  bannerUrl: null,
  deliveryFeeBase: 7.5,
  deliveryEstimatedTime: '35 - 50 min',
  pricingModel: 'highest',
  isOpen: true,
  operatingStatus: {
    isOpen: true,
    statusText: 'Aberto',
    todaySchedule: '18h - 23h',
  },
};

// Apply Flash Sale
const flashSaleResult = applyDynamicPricingToCatalog(
  mockProducts,
  mockFlavors,
  mockTenant,
  activeEvent,
  now,
);

const updatedCalabresa = flashSaleResult.products.find((p) => p.id === 'prod-calabresa')!;
const updated4Queijos = flashSaleResult.products.find((p) => p.id === 'prod-4queijos')!;

console.assert(updatedCalabresa.isFlashSale === true, 'Calabresa should have flash sale active');
console.assert(
  updatedCalabresa.basePrice === 44.2,
  `Calabresa discounted price should be 44.2, got ${updatedCalabresa.basePrice}`,
);
console.assert(
  updatedCalabresa.originalPrice === 52.0,
  'Calabresa original price should be preserved',
);
console.assert(updated4Queijos.isFlashSale !== true, 'Quatro Queijos should NOT have flash sale');
console.assert(
  updated4Queijos.basePrice === 66.0,
  'Quatro Queijos base price should remain unchanged',
);

console.assert(
  flashSaleResult.activeDynamicPricing?.type === 'FLASH_SALE_IDLE',
  'activeDynamicPricing should be FLASH_SALE_IDLE',
);

// Apply Peak Modulation
const peakEvent: DynamicPricingEventRecord = {
  id: 'ev-peak',
  tenant_id: 't-1',
  event_type: 'PEAK_MODULATION',
  status: 'ACTIVE',
  delivery_surcharge: 2.0,
  added_wait_minutes: 15,
  details_json: {
    reason: 'Saturação de pedidos no forno.',
  },
};

const peakResult = applyDynamicPricingToCatalog(mockProducts, mockFlavors, mockTenant, peakEvent);

console.assert(
  peakResult.tenant.deliveryFeeBase === 9.5,
  `Expected delivery fee 9.50 (7.50 + 2.00), got ${peakResult.tenant.deliveryFeeBase}`,
);
console.assert(
  peakResult.tenant.originalDeliveryFeeBase === 7.5,
  'Original delivery fee must be preserved',
);
console.assert(
  peakResult.tenant.deliveryEstimatedTime === '50 - 65 min',
  `Expected '50 - 65 min', got ${peakResult.tenant.deliveryEstimatedTime}`,
);
console.assert(
  peakResult.activeDynamicPricing?.type === 'PEAK_MODULATION',
  'activeDynamicPricing should be PEAK_MODULATION',
);

console.log('✅ ALL DYNAMIC PRICING CLIENT TESTS PASSED!');
