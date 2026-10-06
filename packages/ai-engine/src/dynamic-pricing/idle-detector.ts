import { DayOfWeek } from './types.js';
import type {
  KitchenCapacityMetrics,
  TimeWindowContext,
  FlashSalePromotion,
  DynamicPricingConfig,
  PushCampaignPayload,
} from './types.js';
import { calculateTtlWindow } from './guardrails.js';

export const DEFAULT_IDLE_TARGET_FLAVORS = ['Calabresa', 'Marguerita'];
export const DEFAULT_IDLE_DISCOUNT_PERCENT = 15;
export const DEFAULT_IDLE_DURATION_MINUTES = 45;
export const DEFAULT_IDLE_PUSH_RADIUS_KM = 3.0;

/**
 * Checks whether the given timestamp falls inside an eligible low-demand window:
 * 1. Tuesdays (day 2) or Wednesdays (day 3) at any operating time.
 * 2. Early shift: 18h00 to 19h15 (18:00 - 19:15) on any day.
 *
 * @param date Reference Date object
 */
export function evaluateTimeWindow(date: Date = new Date()): TimeWindowContext {
  const dayOfWeek = date.getDay() as DayOfWeek;
  const hour = date.getHours();
  const minute = date.getMinutes();

  // Tuesdays (2) and Wednesdays (3)
  const isTuesdayOrWednesday = dayOfWeek === DayOfWeek.TUESDAY || dayOfWeek === DayOfWeek.WEDNESDAY;

  // Early shift: 18h00 to 19h15 (inclusive)
  const timeInMinutes = hour * 60 + minute;
  const isEarlyShift = timeInMinutes >= 18 * 60 && timeInMinutes <= 19 * 60 + 15;

  const isIdleEligibleWindow = isTuesdayOrWednesday || isEarlyShift;

  return {
    timestamp: date,
    dayOfWeek,
    hour,
    minute,
    isIdleEligibleWindow,
  };
}

/**
 * Evaluates whether the kitchen queue is below the idle threshold (< 20% of nominal capacity).
 *
 * @param metrics Kitchen capacity and queue measurements
 * @param threshold Utilization threshold (default: 0.20 = 20%)
 */
export function evaluateKitchenIdleState(
  metrics: KitchenCapacityMetrics,
  threshold: number = 0.2,
): {
  isIdle: boolean;
  utilizationRate: number;
  reason: string;
} {
  if (metrics.nominalCapacityPerHour <= 0) {
    return {
      isIdle: false,
      utilizationRate: 1.0,
      reason: 'Capacidade nominal inválida ou não configurada.',
    };
  }

  const utilizationRate = metrics.currentPendingOrders / metrics.nominalCapacityPerHour;
  const roundedUtilization = Math.round(utilizationRate * 1000) / 1000;
  const isIdle = utilizationRate < threshold;

  const pctDisplay = (roundedUtilization * 100).toFixed(1);
  const thresholdPct = (threshold * 100).toFixed(0);

  const reason = isIdle
    ? `Fila da cozinha em ${pctDisplay}% da capacidade nominal (${metrics.currentPendingOrders}/${metrics.nominalCapacityPerHour} pedidos/h), abaixo do limiar de ociosidade (< ${thresholdPct}%).`
    : `Fila da cozinha em ${pctDisplay}% da capacidade nominal (${metrics.currentPendingOrders}/${metrics.nominalCapacityPerHour} pedidos/h), acima do limiar de ociosidade (${thresholdPct}%).`;

  return {
    isIdle,
    utilizationRate: roundedUtilization,
    reason,
  };
}

/**
 * Formats the exact business text description for the flash sale promotion:
 * "Pizza Calabresa e Marguerita com 15% de desconto nos próximos 45 minutos"
 */
export function formatFlashSaleDescription(
  targetFlavors: string[] = DEFAULT_IDLE_TARGET_FLAVORS,
  discountPercent: number = DEFAULT_IDLE_DISCOUNT_PERCENT,
  durationMinutes: number = DEFAULT_IDLE_DURATION_MINUTES,
): string {
  const flavorList =
    targetFlavors.length > 1
      ? `${targetFlavors.slice(0, -1).join(', ')} e ${targetFlavors[targetFlavors.length - 1]}`
      : targetFlavors[0] || 'Selecionadas';

  return `Pizza ${flavorList} com ${discountPercent}% de desconto nos próximos ${durationMinutes} minutos`;
}

/**
 * Creates push notification payload for clients within the target radius (3km)
 */
export function createFlashSalePushPayload(
  targetFlavors: string[],
  discountPercent: number,
  durationMinutes: number,
  expiresAt: string,
  targetRadiusKm: number = DEFAULT_IDLE_PUSH_RADIUS_KM,
): PushCampaignPayload {
  const description = formatFlashSaleDescription(targetFlavors, discountPercent, durationMinutes);

  return {
    title: '🔥 Promoção Relâmpago Exclusiva!',
    body: `${description}. Peça agora pelo app com entrega expressa!`,
    targetRadiusKm,
    channelId: 'pizzaria_promotions',
    data: {
      campaignType: 'FLASH_SALE_IDLE',
      discountPercent: discountPercent.toString(),
      targetFlavors: targetFlavors.join(','),
      expiresAt,
      durationMinutes: durationMinutes.toString(),
    },
  };
}

/**
 * Generates an idle flash sale promotion proposal or active promotion
 */
export function generateIdleFlashSalePromotion(params: {
  tenantId: string;
  config?: Partial<DynamicPricingConfig>;
  referenceTime?: Date;
  autoActivate?: boolean;
}): FlashSalePromotion {
  const { tenantId, config, referenceTime = new Date(), autoActivate = true } = params;

  const discountPercent = config?.idleDiscountPercentage ?? DEFAULT_IDLE_DISCOUNT_PERCENT;
  const durationMinutes = config?.idleFlashSaleDurationMinutes ?? DEFAULT_IDLE_DURATION_MINUTES;
  const targetFlavors = config?.idleTargetFlavors ?? DEFAULT_IDLE_TARGET_FLAVORS;
  const targetRadiusKm = config?.idlePushRadiusKm ?? DEFAULT_IDLE_PUSH_RADIUS_KM;
  const mode = config?.promotionMode ?? (autoActivate ? 'AUTOMATIC' : 'MANAGER_APPROVAL');

  const { activatedAt, expiresAt } = calculateTtlWindow(referenceTime, durationMinutes);
  const description = formatFlashSaleDescription(targetFlavors, discountPercent, durationMinutes);
  const pushNotification = createFlashSalePushPayload(
    targetFlavors,
    discountPercent,
    durationMinutes,
    expiresAt,
    targetRadiusKm,
  );

  return {
    id: `flash_sale_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    tenantId,
    title: 'Promoção Relâmpago de Ociosidade',
    description,
    discountPercentage: discountPercent,
    durationMinutes,
    targetFlavors,
    status: autoActivate ? 'ACTIVE' : 'PENDING_APPROVAL',
    mode,
    activatedAt,
    expiresAt,
    targetRadiusKm,
    pushNotification,
  };
}
