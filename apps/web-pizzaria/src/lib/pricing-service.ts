import { createClient } from './supabase/client';
import {
  DEFAULT_DYNAMIC_PRICING_CONFIG,
  type KitchenCapacityMetrics,
  type ProductPriceInfo,
  type DynamicPricingConfig,
  type DynamicPricingEvaluationResult,
} from '@pizzaria/ai-engine';
import { fetchKdsOrders } from './kds-service';

export interface ProductItem extends ProductPriceInfo {
  category: string;
  description?: string;
}

export interface TenantDynamicPricingConfig extends DynamicPricingConfig {
  nominalCapacityPerHour?: number;
}

export interface PublishedPricingEvent {
  id: string;
  eventType: 'FLASH_SALE_IDLE' | 'PEAK_MODULATION' | 'PEAK_RECOVERY' | 'FLASH_SALE_EXPIRED';
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'RESOLVED' | 'REJECTED';
  discountPercent?: number | null;
  deliverySurcharge?: number | null;
  addedWaitMinutes?: number | null;
  expiresAt?: string | null;
  activatedAt: string;
  title: string;
  description: string;
}

export const FALLBACK_CATALOG: ProductItem[] = [
  {
    productId: 'prod_calabresa',
    name: 'Pizza Calabresa Especial',
    basePrice: 52.0,
    minimumCost: 40.0,
    isPizza: true,
    category: 'Pizzas Salgadas',
    flavors: ['Calabresa'],
    description: 'Calabresa artesanal fatiada com cebola roxa e muçarela especial.',
  },
  {
    productId: 'prod_marguerita',
    name: 'Pizza Marguerita Tradicional',
    basePrice: 56.0,
    minimumCost: 32.0,
    isPizza: true,
    category: 'Pizzas Salgadas',
    flavors: ['Marguerita'],
    description: 'Molho de tomate San Marzano, muçarela, rodelas de tomate e manjericão fresco.',
  },
  {
    productId: 'prod_quatro_queijos',
    name: 'Pizza Quatro Queijos Nobre',
    basePrice: 66.0,
    minimumCost: 46.0,
    isPizza: true,
    category: 'Pizzas Especiais',
    flavors: ['Quatro Queijos'],
    description: 'Fior di latte, gorgonzola dolce DOP, fontina e parmigiano reggiano.',
  },
  {
    productId: 'prod_frango_catupiry',
    name: 'Pizza Frango com Catupiry',
    basePrice: 58.0,
    minimumCost: 38.0,
    isPizza: true,
    category: 'Pizzas Salgadas',
    flavors: ['Frango com Catupiry'],
    description: 'Peito de frango desfiado temperado com ervas e requeijão Catupiry legítimo.',
  },
  {
    productId: 'prod_bacon',
    name: 'Pizza Bacon Supremo',
    basePrice: 62.0,
    minimumCost: 42.0,
    isPizza: true,
    category: 'Pizzas Especiais',
    flavors: ['Bacon'],
    description: 'Bacon crocante artesanal, muçarela derretida e toque suave de barbecue.',
  },
  {
    productId: 'prod_coca_cola',
    name: 'Coca-Cola 2L Gelada',
    basePrice: 14.0,
    minimumCost: 8.5,
    isPizza: false,
    category: 'Bebidas',
    description: 'Refrigerante garrafa pet 2 litros trincando de gelada.',
  },
];

/**
 * Fetches real active products for the tenant, falling back to local demo catalog if offline.
 */
export async function fetchTenantPricingCatalog(tenantId: string): Promise<ProductItem[]> {
  const supabase = createClient();

  try {
    const { data: dbProducts, error } = await supabase
      .from('products')
      .select('id, name, description, is_pizza, base_price, min_cost_price, active, category_id')
      .eq('tenant_id', tenantId)
      .eq('active', true)
      .order('is_pizza', { ascending: false });

    if (!error && dbProducts && dbProducts.length > 0) {
      return dbProducts.map((p) => {
        const basePrice = Number(p.base_price) > 0 ? Number(p.base_price) : 52.0;
        const minCost =
          Number(p.min_cost_price) > 0 ? Number(p.min_cost_price) : p.is_pizza ? 35.0 : 8.0;

        return {
          productId: p.id,
          name: p.name,
          basePrice,
          minimumCost: minCost,
          isPizza: p.is_pizza,
          category: p.is_pizza ? 'Pizzas Artesanais' : 'Bebidas & Outros',
          description: p.description || '',
          flavors: [p.name],
        };
      });
    }
  } catch (err) {
    console.warn('[Pricing Service] Supabase catalog fetch notice, using fallback:', err);
  }

  return [...FALLBACK_CATALOG];
}

/**
 * Fetches configured dynamic pricing parameters from Supabase.
 */
export async function fetchDynamicPricingConfig(
  tenantId: string,
): Promise<TenantDynamicPricingConfig> {
  const supabase = createClient();

  try {
    const { data, error } = await supabase
      .from('dynamic_pricing_configs')
      .select('*')
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!error && data) {
      return {
        nominalCapacityPerHour: data.nominal_capacity_per_hour
          ? Number(data.nominal_capacity_per_hour)
          : 40,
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
    }
  } catch (err) {
    console.warn('[Pricing Service] Error fetching dynamic pricing config:', err);
  }

  return { ...DEFAULT_DYNAMIC_PRICING_CONFIG, nominalCapacityPerHour: 40 };
}

/**
 * Fetches currently active pricing event (flash sale or peak modulation) for the tenant.
 */
export async function fetchActivePricingEvent(
  tenantId: string,
): Promise<PublishedPricingEvent | null> {
  const supabase = createClient();

  try {
    const { data, error } = await supabase
      .from('dynamic_pricing_events')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('status', 'ACTIVE')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      // Check if flash sale has expired by TTL
      if (data.expires_at) {
        const expiresAtDate = new Date(data.expires_at);
        if (Date.now() >= expiresAtDate.getTime()) {
          // Auto-mark as expired in background
          void supabase
            .from('dynamic_pricing_events')
            .update({ status: 'EXPIRED' })
            .eq('id', data.id);
          return null;
        }
      }

      let title = 'Evento de Precificação';
      let description = 'Modulação dinâmica em andamento';

      if (data.event_type === 'FLASH_SALE_IDLE') {
        title = `Promoção Relâmpago (-${data.discount_percent || 15}%)`;
        description = `Desconto relâmpago de ${data.discount_percent || 15}% ativo no portal`;
      } else if (data.event_type === 'PEAK_MODULATION') {
        title = 'Modulação de Pico Extremo';
        description = `Taxa de pico (+R$ ${Number(data.delivery_surcharge || 2).toFixed(2)}) e tempo de espera ajustados`;
      }

      return {
        id: data.id,
        eventType: data.event_type as PublishedPricingEvent['eventType'],
        status: data.status as PublishedPricingEvent['status'],
        discountPercent: data.discount_percent,
        deliverySurcharge: data.delivery_surcharge,
        addedWaitMinutes: data.added_wait_minutes,
        expiresAt: data.expires_at,
        activatedAt: data.activated_at,
        title,
        description,
      };
    }
  } catch (err) {
    console.warn('[Pricing Service] Error fetching active pricing event:', err);
  }

  return null;
}

/**
 * Calculates real-time kitchen capacity metrics directly from the live KDS orders queue.
 */
export async function fetchLiveKdsMetrics(
  tenantId: string,
  nominalCapacity = 40,
): Promise<KitchenCapacityMetrics> {
  try {
    const orders = await fetchKdsOrders(tenantId);

    // Pending orders: received, confirmed, preparing
    const pendingOrdersList = orders.filter((o) =>
      ['received', 'confirmed', 'preparing'].includes(o.status),
    );
    const currentPendingOrders = pendingOrdersList.length;

    // Orders currently baking in the oven: preparing
    const ovenOrdersList = orders.filter((o) => o.status === 'preparing');
    const ordersInOven = ovenOrdersList.length;

    // Estimate realistic wait time in minutes
    // Base 12 min + 2.5 min per pending order
    const calculatedWait = Math.round(12 + currentPendingOrders * 2.5);
    const estimatedWaitMinutes = Math.min(80, Math.max(10, calculatedWait));

    return {
      nominalCapacityPerHour: nominalCapacity > 0 ? nominalCapacity : 40,
      currentPendingOrders,
      ordersInOven,
      estimatedWaitMinutes,
      utilizationRate: currentPendingOrders / (nominalCapacity > 0 ? nominalCapacity : 40),
    };
  } catch (err) {
    console.warn('[Pricing Service] Live KDS metrics fetch fallback:', err);
    return {
      nominalCapacityPerHour: nominalCapacity,
      currentPendingOrders: 4,
      ordersInOven: 2,
      estimatedWaitMinutes: 14,
      utilizationRate: 0.1,
    };
  }
}

/**
 * Persists updated product minimum cost (floor price) in Supabase products table.
 */
export async function updateProductMinCost(
  tenantId: string,
  productId: string,
  newMinCost: number,
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const safeCost = Math.max(0, Math.round(newMinCost * 100) / 100);

  try {
    const { error } = await supabase
      .from('products')
      .update({
        min_cost_price: safeCost,
        updated_at: new Date().toISOString(),
      })
      .eq('id', productId)
      .eq('tenant_id', tenantId);

    if (error) {
      console.error('[Pricing Service] Failed to update min_cost_price:', error);
      return { success: false, error: error.message };
    }

    // Broadcast update via Realtime channel
    const channel = supabase.channel(`catalog:${tenantId}:updates`);
    await channel.send({
      type: 'broadcast',
      event: 'ITEM_UPDATED',
      payload: {
        productId,
        minCostPrice: safeCost,
        timestamp: new Date().toISOString(),
      },
    });

    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao atualizar custo mínimo';
    return { success: false, error: msg };
  }
}

/**
 * Publishes the evaluated dynamic pricing state to Supabase dynamic_pricing_events
 * and updates dynamic_pricing_configs, immediately broadcasting to all client storefronts.
 */
export async function publishPricingState(
  tenantId: string,
  evaluationResult: DynamicPricingEvaluationResult,
  config: DynamicPricingConfig,
): Promise<{ success: boolean; eventId?: string; error?: string }> {
  const supabase = createClient();

  try {
    // 1. Upsert configuration parameters
    await supabase.from('dynamic_pricing_configs').upsert({
      tenant_id: tenantId,
      nominal_capacity_per_hour: evaluationResult.metrics.nominalCapacityPerHour,
      idle_capacity_threshold: config.idleCapacityThreshold,
      idle_discount_percent: config.idleDiscountPercentage,
      idle_duration_minutes: config.idleFlashSaleDurationMinutes,
      idle_target_flavors: config.idleTargetFlavors,
      idle_push_radius_km: config.idlePushRadiusKm,
      peak_oven_threshold: config.peakMaxOvenOrdersThreshold,
      peak_wait_minutes_threshold: config.peakMaxWaitMinutesThreshold,
      peak_delivery_surcharge: config.peakDeliverySurchargeAmount,
      peak_recovery_wait_threshold: config.peakRecoveryWaitMinutesThreshold,
      promotion_mode: config.promotionMode,
      updated_at: new Date().toISOString(),
    });

    // 2. Mark any previous ACTIVE events for this tenant as RESOLVED
    await supabase
      .from('dynamic_pricing_events')
      .update({ status: 'RESOLVED' })
      .eq('tenant_id', tenantId)
      .eq('status', 'ACTIVE');

    let newEventId: string | undefined;

    // 3. Insert new ACTIVE event if Peak Extreme or Flash Sale is active
    if (evaluationResult.congestionLevel === 'PEAK_EXTREME') {
      const { data: newEvent } = await supabase
        .from('dynamic_pricing_events')
        .insert({
          tenant_id: tenantId,
          event_type: 'PEAK_MODULATION',
          status: 'ACTIVE',
          metrics_snapshot_json: JSON.parse(JSON.stringify(evaluationResult.metrics)),
          details_json: JSON.parse(
            JSON.stringify({
              peakModulation: evaluationResult.peakModulation,
              reason: evaluationResult.peakModulation.reason,
            }),
          ),
          delivery_surcharge: evaluationResult.peakModulation.peakDeliverySurcharge,
          added_wait_minutes: evaluationResult.peakModulation.addedWaitMinutes,
          activated_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      newEventId = newEvent?.id;
    } else if (
      evaluationResult.idlePromotion.promotion &&
      evaluationResult.idlePromotion.promotion.status === 'ACTIVE'
    ) {
      const promo = evaluationResult.idlePromotion.promotion;
      const { data: newEvent } = await supabase
        .from('dynamic_pricing_events')
        .insert({
          tenant_id: tenantId,
          event_type: 'FLASH_SALE_IDLE',
          status: 'ACTIVE',
          metrics_snapshot_json: JSON.parse(JSON.stringify(evaluationResult.metrics)),
          details_json: JSON.parse(
            JSON.stringify({
              promotion: promo,
              priceCalculations: evaluationResult.priceCalculations,
              targetFlavors: promo.targetFlavors,
            }),
          ),
          discount_percent: promo.discountPercentage,
          expires_at: promo.expiresAt || null,
          activated_at: promo.activatedAt || new Date().toISOString(),
        })
        .select('id')
        .single();

      newEventId = newEvent?.id;
    }

    // 4. Broadcast Realtime notification to all storefronts and terminals
    const channel = supabase.channel(`catalog:${tenantId}:updates`);
    await channel.send({
      type: 'broadcast',
      event: 'PRICING_STATE_UPDATED',
      payload: {
        tenantId,
        congestionLevel: evaluationResult.congestionLevel,
        hasActivePromotion: Boolean(evaluationResult.idlePromotion.promotion?.status === 'ACTIVE'),
        discountPercent: evaluationResult.idlePromotion.promotion?.discountPercentage ?? 0,
        isPeakActive: evaluationResult.congestionLevel === 'PEAK_EXTREME',
        peakDeliverySurcharge: evaluationResult.peakModulation.isPeakExtreme
          ? evaluationResult.peakModulation.peakDeliverySurcharge
          : 0,
        timestamp: new Date().toISOString(),
      },
    });

    return { success: true, eventId: newEventId };
  } catch (err) {
    console.error('[Pricing Service] Error publishing pricing state:', err);
    const msg = err instanceof Error ? err.message : 'Erro ao publicar precificação no portal';
    return { success: false, error: msg };
  }
}

/**
 * Restores regular catalog prices by resolving all active pricing events.
 */
export async function restoreRegularPricing(tenantId: string): Promise<boolean> {
  const supabase = createClient();

  try {
    await supabase
      .from('dynamic_pricing_events')
      .update({ status: 'RESOLVED' })
      .eq('tenant_id', tenantId)
      .eq('status', 'ACTIVE');

    // Broadcast Realtime restoration message
    const channel = supabase.channel(`catalog:${tenantId}:updates`);
    await channel.send({
      type: 'broadcast',
      event: 'PRICING_STATE_UPDATED',
      payload: {
        tenantId,
        congestionLevel: 'OPTIMAL',
        hasActivePromotion: false,
        isPeakActive: false,
        timestamp: new Date().toISOString(),
      },
    });

    return true;
  } catch (err) {
    console.error('[Pricing Service] Error restoring regular pricing:', err);
    return false;
  }
}
