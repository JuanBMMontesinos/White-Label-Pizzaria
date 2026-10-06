import {
  DynamicPricingEngine,
  DEFAULT_DYNAMIC_PRICING_CONFIG,
  prepareFlashSalePushCampaign,
} from '@pizzaria/ai-engine';
import type {
  KitchenCapacityMetrics,
  ProductPriceInfo,
  DynamicPricingEvaluationResult,
  FlashSalePromotion,
  DynamicPricingConfig,
} from '@pizzaria/ai-engine';
import { supabaseAdmin } from '../../../lib/supabase.js';
import type { Json } from '@pizzaria/database';
import { logger } from '../../../lib/logger.js';

export interface IDynamicPricingService {
  evaluateTenant(
    tenantId: string,
    metrics: KitchenCapacityMetrics,
    options?: { simulatedTime?: string },
  ): Promise<DynamicPricingEvaluationResult>;
  approveFlashSale(tenantId: string, promotionId: string): Promise<FlashSalePromotion>;
  getConfig(tenantId: string): Promise<DynamicPricingConfig>;
  updateConfig(
    tenantId: string,
    config: Partial<DynamicPricingConfig>,
  ): Promise<DynamicPricingConfig>;
  getActiveState(tenantId: string): Promise<{
    activePromotion: FlashSalePromotion | null;
    isPeakActive: boolean;
    peakDeliverySurcharge: number;
    adjustedWaitMinutes: number;
  }>;
}

export class DynamicPricingService implements IDynamicPricingService {
  private engine = new DynamicPricingEngine();
  // In-memory cache for fast active state tracking per tenant
  private activePromotions = new Map<string, FlashSalePromotion>();

  public async evaluateTenant(
    tenantId: string,
    metrics: KitchenCapacityMetrics,
    options: { simulatedTime?: string } = {},
  ): Promise<DynamicPricingEvaluationResult> {
    const config = await this.getConfig(tenantId);
    const products = await this.getTenantProducts(tenantId);
    const currentFlashSale = this.activePromotions.get(tenantId) || null;

    const result = this.engine.evaluate(metrics, products, {
      tenantId,
      config,
      simulatedTime: options.simulatedTime,
      currentFlashSale,
    });

    // If an auto-activated promotion was generated, update memory and record event
    if (
      result.idlePromotion.actionRequired === 'AUTO_ACTIVATED' &&
      result.idlePromotion.promotion
    ) {
      this.activePromotions.set(tenantId, result.idlePromotion.promotion);

      const pushCampaign = prepareFlashSalePushCampaign(result.idlePromotion.promotion);
      logger.info(
        {
          tenantId,
          promotionId: result.idlePromotion.promotion.id,
          targetRadiusKm: pushCampaign.targetRadiusKm,
          devicesTargeted: pushCampaign.devicesTargetedEstimate,
        },
        '[DynamicPricing] Promoção relâmpago de ociosidade ativada automaticamente com push para raio de 3km',
      );

      await this.recordEvent(tenantId, {
        eventType: 'FLASH_SALE_IDLE',
        status: 'ACTIVE',
        metrics: result.metrics,
        details: {
          promotion: result.idlePromotion.promotion,
          pushCampaign,
        },
        discountPercent: result.idlePromotion.promotion.discountPercentage,
        expiresAt: result.idlePromotion.promotion.expiresAt,
      });
    } else if (
      result.idlePromotion.actionRequired === 'AWAITING_MANAGER_APPROVAL' &&
      result.idlePromotion.promotion
    ) {
      this.activePromotions.set(tenantId, result.idlePromotion.promotion);

      await this.recordEvent(tenantId, {
        eventType: 'FLASH_SALE_IDLE',
        status: 'PENDING_APPROVAL',
        metrics: result.metrics,
        details: {
          promotion: result.idlePromotion.promotion,
        },
        discountPercent: result.idlePromotion.promotion.discountPercentage,
      });
    }

    // Record peak modulation triggers
    if (result.peakModulation.status === 'PEAK_ACTIVE') {
      logger.warn(
        {
          tenantId,
          ordersInOven: result.peakModulation.ordersInOven,
          rawWaitMinutes: result.peakModulation.rawWaitMinutes,
          adjustedDisplayWaitMinutes: result.peakModulation.adjustedDisplayWaitMinutes,
          surcharge: result.peakModulation.peakDeliverySurcharge,
        },
        '[DynamicPricing] Horário de pico extremo detectado: elevando estimativa de entrega e ativando taxa de pico',
      );

      await this.recordEvent(tenantId, {
        eventType: 'PEAK_MODULATION',
        status: 'ACTIVE',
        metrics: result.metrics,
        details: {
          peakModulation: result.peakModulation,
        },
        deliverySurcharge: result.peakModulation.peakDeliverySurcharge,
        addedWaitMinutes: result.peakModulation.addedWaitMinutes,
      });
    }

    return result;
  }

  public async approveFlashSale(
    tenantId: string,
    promotionId: string,
  ): Promise<FlashSalePromotion> {
    const promotion = this.activePromotions.get(tenantId);
    if (!promotion || promotion.id !== promotionId) {
      // Create fresh promotion on-demand if approved directly
      const approved = this.engine.approveFlashSale({
        id: promotionId,
        tenantId,
        title: 'Promoção Relâmpago de Ociosidade',
        description: 'Pizza Calabresa e Marguerita com 15% de desconto nos próximos 45 minutos',
        discountPercentage: 15,
        durationMinutes: 45,
        targetFlavors: ['Calabresa', 'Marguerita'],
        status: 'ACTIVE',
        mode: 'MANAGER_APPROVAL',
        targetRadiusKm: 3.0,
        pushNotification: {
          title: '🔥 Promoção Relâmpago Exclusiva!',
          body: 'Pizza Calabresa e Marguerita com 15% de desconto nos próximos 45 minutos. Peça agora pelo app!',
          targetRadiusKm: 3.0,
          channelId: 'pizzaria_promotions',
          data: {
            campaignType: 'FLASH_SALE_IDLE',
            discountPercent: '15',
            targetFlavors: 'Calabresa,Marguerita',
            expiresAt: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
            durationMinutes: '45',
          },
        },
      });

      this.activePromotions.set(tenantId, approved);
      return approved;
    }

    const approved = this.engine.approveFlashSale(promotion);
    this.activePromotions.set(tenantId, approved);

    logger.info(
      { tenantId, promotionId, expiresAt: approved.expiresAt },
      '[DynamicPricing] Promoção relâmpago aprovada pelo gerente e ativada por 45 minutos',
    );

    return approved;
  }

  public async getConfig(tenantId: string): Promise<DynamicPricingConfig> {
    try {
      const { data, error } = await supabaseAdmin
        .from('dynamic_pricing_configs')
        .select('*')
        .eq('tenant_id', tenantId)
        .maybeSingle();

      if (error || !data) {
        return DEFAULT_DYNAMIC_PRICING_CONFIG;
      }

      return {
        idleCapacityThreshold: Number(data.idle_capacity_threshold),
        idleDiscountPercentage: Number(data.idle_discount_percent),
        idleFlashSaleDurationMinutes: Number(data.idle_duration_minutes),
        idleTargetFlavors:
          (data.idle_target_flavors as string[]) ||
          DEFAULT_DYNAMIC_PRICING_CONFIG.idleTargetFlavors,
        idlePushRadiusKm: Number(data.idle_push_radius_km),
        peakMaxOvenOrdersThreshold: Number(data.peak_oven_threshold),
        peakMaxWaitMinutesThreshold: Number(data.peak_wait_minutes_threshold),
        peakDeliverySurchargeAmount: Number(data.peak_delivery_surcharge),
        peakRecoveryWaitMinutesThreshold: Number(data.peak_recovery_wait_threshold),
        promotionMode: (data.promotion_mode as 'AUTOMATIC' | 'MANAGER_APPROVAL') || 'AUTOMATIC',
      };
    } catch {
      return DEFAULT_DYNAMIC_PRICING_CONFIG;
    }
  }

  public async updateConfig(
    tenantId: string,
    config: Partial<DynamicPricingConfig>,
  ): Promise<DynamicPricingConfig> {
    const current = await this.getConfig(tenantId);
    const merged = { ...current, ...config };

    try {
      await supabaseAdmin.from('dynamic_pricing_configs').upsert({
        tenant_id: tenantId,
        nominal_capacity_per_hour: 40,
        idle_capacity_threshold: merged.idleCapacityThreshold,
        idle_discount_percent: merged.idleDiscountPercentage,
        idle_duration_minutes: merged.idleFlashSaleDurationMinutes,
        idle_target_flavors: merged.idleTargetFlavors,
        idle_push_radius_km: merged.idlePushRadiusKm,
        peak_oven_threshold: merged.peakMaxOvenOrdersThreshold,
        peak_wait_minutes_threshold: merged.peakMaxWaitMinutesThreshold,
        peak_delivery_surcharge: merged.peakDeliverySurchargeAmount,
        peak_recovery_wait_threshold: merged.peakRecoveryWaitMinutesThreshold,
        promotion_mode: merged.promotionMode,
        updated_at: new Date().toISOString(),
      });
    } catch (err) {
      logger.error({ tenantId, err }, '[DynamicPricing] Erro ao salvar configurações no banco');
    }

    return merged;
  }

  public async getActiveState(tenantId: string): Promise<{
    activePromotion: FlashSalePromotion | null;
    isPeakActive: boolean;
    peakDeliverySurcharge: number;
    adjustedWaitMinutes: number;
  }> {
    const promo = this.activePromotions.get(tenantId) || null;
    return {
      activePromotion: promo,
      isPeakActive: false,
      peakDeliverySurcharge: 0.0,
      adjustedWaitMinutes: 35,
    };
  }

  private async getTenantProducts(tenantId: string): Promise<ProductPriceInfo[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('products')
        .select('id, name, base_price, min_cost_price, is_pizza')
        .eq('tenant_id', tenantId)
        .eq('active', true);

      if (error || !data || data.length === 0) {
        return this.getFallbackCatalog();
      }

      return data.map((item) => ({
        productId: item.id,
        name: item.name,
        basePrice: Number(item.base_price || 50.0),
        minimumCost: Number(item.min_cost_price || 32.0),
        isPizza: item.is_pizza,
        flavors: [item.name],
      }));
    } catch {
      return this.getFallbackCatalog();
    }
  }

  private getFallbackCatalog(): ProductPriceInfo[] {
    return [
      {
        productId: 'prod_calabresa',
        name: 'Pizza Calabresa',
        basePrice: 52.0,
        minimumCost: 35.0,
        isPizza: true,
        flavors: ['Calabresa'],
      },
      {
        productId: 'prod_marguerita',
        name: 'Pizza Marguerita',
        basePrice: 55.0,
        minimumCost: 32.0,
        isPizza: true,
        flavors: ['Marguerita'],
      },
      {
        productId: 'prod_quatro_queijos',
        name: 'Pizza Quatro Queijos',
        basePrice: 65.0,
        minimumCost: 45.0,
        isPizza: true,
        flavors: ['Quatro Queijos'],
      },
      {
        productId: 'prod_frango_catupiry',
        name: 'Pizza Frango com Catupiry',
        basePrice: 58.0,
        minimumCost: 38.0,
        isPizza: true,
        flavors: ['Frango com Catupiry'],
      },
    ];
  }

  private async recordEvent(
    tenantId: string,
    event: {
      eventType: 'FLASH_SALE_IDLE' | 'PEAK_MODULATION' | 'PEAK_RECOVERY' | 'FLASH_SALE_EXPIRED';
      status: 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'RESOLVED' | 'REJECTED';
      metrics: unknown;
      details: unknown;
      discountPercent?: number;
      deliverySurcharge?: number;
      addedWaitMinutes?: number;
      expiresAt?: string;
    },
  ): Promise<void> {
    try {
      await supabaseAdmin.from('dynamic_pricing_events').insert({
        tenant_id: tenantId,
        event_type: event.eventType,
        status: event.status,
        metrics_snapshot_json: (event.metrics as unknown as Json) || {},
        details_json: (event.details as unknown as Json) || {},
        discount_percent: event.discountPercent || null,
        delivery_surcharge: event.deliverySurcharge || null,
        added_wait_minutes: event.addedWaitMinutes || null,
        expires_at: event.expiresAt || null,
      });
    } catch (err) {
      logger.error(
        { tenantId, err },
        '[DynamicPricing] Falha ao registrar log de evento de precificação',
      );
    }
  }
}

export const dynamicPricingService: IDynamicPricingService = new DynamicPricingService();
