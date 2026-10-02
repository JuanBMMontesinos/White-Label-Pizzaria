import { BadRequestError } from '../../../lib/errors.js';

export interface StoreDeliveryConfig {
  storeLat?: number | null;
  storeLng?: number | null;
  storeCep?: string | null;
  deliveryFeeBase: number;
  deliveryRadiusKm?: number;
  deliveryRulesJson?: unknown;
}

export interface CustomerDeliveryTarget {
  zipCode: string; // 8 clean digits
  coordinates?: {
    latitude: number;
    longitude: number;
  } | null;
  neighborhood?: string;
  city?: string;
}

export interface DeliveryCalculationResult {
  deliveryFee: number;
  distanceKm?: number;
  estimatedMinutes: number;
  available: boolean;
  message?: string;
}

interface CepRule {
  minCep: string;
  maxCep: string;
  fee: number;
  maxKm?: number;
  estimatedMinutes?: number;
}

interface DistanceTier {
  maxKm: number;
  fee: number;
}

export class DeliveryCalculator {
  private static readonly DEFAULT_STORE_LAT = -23.55052; // Praça da Sé, SP (Fallback)
  private static readonly DEFAULT_STORE_LNG = -46.633308;
  private static readonly DEFAULT_MAX_RADIUS_KM = 10.0;
  private static readonly DEFAULT_BASE_PREP_MINUTES = 25;
  private static readonly DEFAULT_MINUTES_PER_KM = 3;

  /**
   * Calculates dynamic freight and validates customer is within the store's delivery coverage.
   */
  public static calculate(
    storeConfig: StoreDeliveryConfig,
    customerTarget: CustomerDeliveryTarget,
  ): DeliveryCalculationResult {
    const cleanCep = customerTarget.zipCode.replace(/\D/g, '').padStart(8, '0');
    const maxRadiusKm = storeConfig.deliveryRadiusKm ?? this.DEFAULT_MAX_RADIUS_KM;
    const baseFee = Number(storeConfig.deliveryFeeBase ?? 0);

    const rules = (
      storeConfig.deliveryRulesJson && typeof storeConfig.deliveryRulesJson === 'object'
        ? storeConfig.deliveryRulesJson
        : {}
    ) as Record<string, unknown>;

    const basePrepMinutes =
      typeof rules.basePrepMinutes === 'number'
        ? rules.basePrepMinutes
        : this.DEFAULT_BASE_PREP_MINUTES;

    const minutesPerKm =
      typeof rules.minutesPerKm === 'number' ? rules.minutesPerKm : this.DEFAULT_MINUTES_PER_KM;

    const feePerKm = typeof rules.feePerKm === 'number' ? rules.feePerKm : 1.5;

    // 1. Distance Calculation via Geographical Coordinates (Haversine)
    if (
      customerTarget.coordinates &&
      customerTarget.coordinates.latitude &&
      customerTarget.coordinates.longitude
    ) {
      const storeLat = storeConfig.storeLat ?? this.DEFAULT_STORE_LAT;
      const storeLng = storeConfig.storeLng ?? this.DEFAULT_STORE_LNG;

      const distanceKm = this.calculateHaversineDistanceKm(
        storeLat,
        storeLng,
        customerTarget.coordinates.latitude,
        customerTarget.coordinates.longitude,
      );

      // Validate store delivery radius
      if (distanceKm > maxRadiusKm) {
        throw new BadRequestError(
          `Endereço de entrega fora do raio máximo de atendimento da loja (${distanceKm.toFixed(1)} km calculado, raio máximo permitido: ${maxRadiusKm.toFixed(1)} km).`,
          'OUT_OF_DELIVERY_RADIUS',
        );
      }

      // Check configured distance tiers if present
      let fee = baseFee;
      const tiers = Array.isArray(rules.distanceTiers)
        ? (rules.distanceTiers as DistanceTier[])
        : null;

      if (tiers && tiers.length > 0) {
        const sortedTiers = [...tiers].sort((a, b) => a.maxKm - b.maxKm);
        const matchedTier = sortedTiers.find((t) => distanceKm <= t.maxKm);
        if (matchedTier) {
          fee = matchedTier.fee;
        } else {
          // Beyond all defined tiers but within maxRadiusKm: base fee + linear addition
          fee = baseFee + distanceKm * feePerKm;
        }
      } else {
        // Base fee applies up to 2km; beyond that, add feePerKm
        const extraKm = Math.max(0, distanceKm - 2);
        fee = baseFee + extraKm * feePerKm;
      }

      const roundedFee = Math.round((fee + Number.EPSILON) * 100) / 100;
      const estimatedMinutes = basePrepMinutes + Math.ceil(distanceKm * minutesPerKm);

      return {
        deliveryFee: roundedFee,
        distanceKm: Math.round(distanceKm * 100) / 100,
        estimatedMinutes,
        available: true,
        message: `Entrega expressa calculada para ${distanceKm.toFixed(1)} km.`,
      };
    }

    // 2. CEP-based calculation
    const cepRules = Array.isArray(rules.cepRules) ? (rules.cepRules as CepRule[]) : [];
    if (cepRules.length > 0) {
      const matchedRule = cepRules.find(
        (rule) =>
          cleanCep >= rule.minCep.replace(/\D/g, '') && cleanCep <= rule.maxCep.replace(/\D/g, ''),
      );

      if (matchedRule) {
        return {
          deliveryFee: matchedRule.fee,
          estimatedMinutes: matchedRule.estimatedMinutes ?? basePrepMinutes + 15,
          available: true,
          message: `Taxa por faixa de CEP (${cleanCep}) aplicada.`,
        };
      }
    }

    // Check allowed CEP prefixes if defined
    if (Array.isArray(rules.allowedCepPrefixes) && rules.allowedCepPrefixes.length > 0) {
      const prefixes = rules.allowedCepPrefixes as string[];
      const isAllowed = prefixes.some((prefix) => cleanCep.startsWith(prefix.replace(/\D/g, '')));
      if (!isAllowed) {
        throw new BadRequestError(
          `O CEP '${cleanCep}' não é atendido pela área de cobertura deste estabelecimento.`,
          'CEP_OUT_OF_DELIVERY_AREA',
        );
      }
    }

    // Default CEP Dynamic calculation based on standard base fee
    return {
      deliveryFee: baseFee,
      estimatedMinutes: basePrepMinutes + 15,
      available: true,
      message: `Taxa base de entrega aplicada para o CEP ${cleanCep}.`,
    };
  }

  /**
   * Great-Circle Distance using Haversine formula (Earth radius ~6371 km)
   */
  public static calculateHaversineDistanceKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371.0; // Earth radius in km
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) *
        Math.cos(this.toRadians(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private static toRadians(deg: number): number {
    return (deg * Math.PI) / 180;
  }
}
