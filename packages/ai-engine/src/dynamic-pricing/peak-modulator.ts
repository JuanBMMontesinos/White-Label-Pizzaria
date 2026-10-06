import type { KitchenCapacityMetrics, PeakModulationState, DynamicPricingConfig } from './types.js';

export const DEFAULT_PEAK_MAX_OVEN_ORDERS_THRESHOLD = 15;
export const DEFAULT_PEAK_MAX_WAIT_MINUTES_THRESHOLD = 50;
export const DEFAULT_PEAK_DELIVERY_SURCHARGE_AMOUNT = 2.0;
export const DEFAULT_PEAK_RECOVERY_WAIT_MINUTES_THRESHOLD = 25;
export const DEFAULT_PEAK_RECOVERY_OVEN_ORDERS_THRESHOLD = 10;

/**
 * Calculates additional buffer minutes added to the client app to prevent
 * late-delivery complaints and ensure transparency during extreme kitchen congestion.
 *
 * @param rawWaitMinutes Base wait time in minutes
 * @param ordersInOven Number of orders currently baking
 */
export function calculateTransparentWaitTime(
  rawWaitMinutes: number,
  ordersInOven: number,
): { adjustedDisplayWaitMinutes: number; addedWaitMinutes: number } {
  // Base buffer for extreme peak: 15 minutes minimum
  // Extra buffer scales with oven congestion over 15 orders (+2 minutes per excess order)
  const excessOvenOrders = Math.max(0, ordersInOven - DEFAULT_PEAK_MAX_OVEN_ORDERS_THRESHOLD);
  const scalingBuffer = Math.round(excessOvenOrders * 2.0);
  const addedWaitMinutes = Math.max(15, 10 + scalingBuffer);

  const adjustedDisplayWaitMinutes = rawWaitMinutes + addedWaitMinutes;

  return {
    adjustedDisplayWaitMinutes,
    addedWaitMinutes,
  };
}

/**
 * Evaluates kitchen congestion for extreme peak modulation.
 *
 * Requirements:
 * - Triggers when ordersInOven > 15 OR estimatedWaitMinutes > 50 min.
 * - Automatically increases estimated wait time displayed in the client app.
 * - Activates temporary peak delivery surcharge (+R$ 2.00).
 * - Implements recovery hysteresis: maintains protection until wait time drops below 25 min.
 *
 * @param metrics Current kitchen queue and oven metrics
 * @param previousState Previous peak modulation state (for hysteresis tracking)
 * @param config Optional configuration overrides
 */
export function evaluatePeakModulation(
  metrics: KitchenCapacityMetrics,
  previousState?: PeakModulationState | null,
  config?: Partial<DynamicPricingConfig>,
): PeakModulationState {
  const maxOvenOrders =
    config?.peakMaxOvenOrdersThreshold ?? DEFAULT_PEAK_MAX_OVEN_ORDERS_THRESHOLD;
  const maxWaitMinutes =
    config?.peakMaxWaitMinutesThreshold ?? DEFAULT_PEAK_MAX_WAIT_MINUTES_THRESHOLD;
  const surchargeAmount =
    config?.peakDeliverySurchargeAmount ?? DEFAULT_PEAK_DELIVERY_SURCHARGE_AMOUNT;
  const recoveryWaitThreshold =
    config?.peakRecoveryWaitMinutesThreshold ?? DEFAULT_PEAK_RECOVERY_WAIT_MINUTES_THRESHOLD;

  const rawWait = metrics.estimatedWaitMinutes;
  const ovenOrders = metrics.ordersInOven;

  // Direct trigger condition: > 15 orders in oven OR wait time > 50 min
  const isDirectPeakTriggered = ovenOrders > maxOvenOrders || rawWait > maxWaitMinutes;

  // Hysteresis tracking: was peak active previously?
  const wasPeakActive =
    previousState?.status === 'PEAK_ACTIVE' || previousState?.status === 'RECOVERING';

  if (isDirectPeakTriggered) {
    // Extreme peak active
    const { adjustedDisplayWaitMinutes, addedWaitMinutes } = calculateTransparentWaitTime(
      rawWait,
      ovenOrders,
    );

    const ovenReason =
      ovenOrders > maxOvenOrders
        ? `${ovenOrders} pedidos simultâneos no forno (> ${maxOvenOrders})`
        : '';
    const waitReason =
      rawWait > maxWaitMinutes
        ? `tempo de espera KDS de ${rawWait} min (> ${maxWaitMinutes} min)`
        : '';
    const combinedReason = [ovenReason, waitReason].filter(Boolean).join(' e ');

    return {
      isPeakExtreme: true,
      ordersInOven: ovenOrders,
      rawWaitMinutes: rawWait,
      adjustedDisplayWaitMinutes,
      addedWaitMinutes,
      peakDeliverySurcharge: surchargeAmount,
      isSurchargeActive: true,
      safeRecoveryThresholdMinutes: recoveryWaitThreshold,
      status: 'PEAK_ACTIVE',
      reason: `Horário de pico extremo detectado: ${combinedReason}. Estimativa de entrega elevada para ${adjustedDisplayWaitMinutes} min e taxa de pico de +R$ ${surchargeAmount.toFixed(2)} ativada para proteger a qualidade do KDS.`,
    };
  }

  // If previously active, check if we have safely cleared below recovery thresholds (< 25 min)
  if (wasPeakActive) {
    const isSafeRecovered =
      rawWait < recoveryWaitThreshold && ovenOrders <= DEFAULT_PEAK_RECOVERY_OVEN_ORDERS_THRESHOLD;

    if (!isSafeRecovered) {
      // Still in recovery phase: retain protection with adjusted time and surcharge
      const { adjustedDisplayWaitMinutes, addedWaitMinutes } = calculateTransparentWaitTime(
        rawWait,
        ovenOrders,
      );

      return {
        isPeakExtreme: false,
        ordersInOven: ovenOrders,
        rawWaitMinutes: rawWait,
        adjustedDisplayWaitMinutes,
        addedWaitMinutes: Math.round(addedWaitMinutes * 0.75), // slightly softened buffer
        peakDeliverySurcharge: surchargeAmount,
        isSurchargeActive: true,
        safeRecoveryThresholdMinutes: recoveryWaitThreshold,
        status: 'RECOVERING',
        reason: `Cozinha em transição de descompressão: fila em ${rawWait} min (aguardando nível seguro < ${recoveryWaitThreshold} min para normalização total da taxa).`,
      };
    }
  }

  // Normal safe kitchen operational conditions
  return {
    isPeakExtreme: false,
    ordersInOven: ovenOrders,
    rawWaitMinutes: rawWait,
    adjustedDisplayWaitMinutes: rawWait,
    addedWaitMinutes: 0,
    peakDeliverySurcharge: 0.0,
    isSurchargeActive: false,
    safeRecoveryThresholdMinutes: recoveryWaitThreshold,
    status: 'NORMAL',
    reason: `Fila da cozinha em níveis normais e seguros (${ovenOrders} pedidos no forno, ${rawWait} min de espera). Sem sobretaxa de entrega.`,
  };
}
