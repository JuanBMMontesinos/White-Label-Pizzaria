import { createClient } from './supabase/server';
import { normalizeTenantSlug } from './tenant';
import { applyDynamicPricingToCatalog } from './dynamic-pricing-client';
import type {
  CatalogData,
  Category,
  CrustOption,
  PizzaFlavor,
  PizzaSize,
  Product,
  TenantInfo,
  TenantOperatingStatus,
} from './types';

export const DEFAULT_CRUST_OPTIONS: CrustOption[] = [
  {
    type: 'traditional',
    name: 'Massa Tradicional (Sem borda recheada)',
    additionalPrice: 0.0,
  },
  {
    type: 'stuffed_catupiry',
    name: 'Borda Recheada de Catupiry Original',
    additionalPrice: 10.0,
  },
  {
    type: 'stuffed_cheddar',
    name: 'Borda Recheada de Cheddar Cremoso',
    additionalPrice: 10.0,
  },
  {
    type: 'stuffed_chocolate',
    name: 'Borda Recheada de Chocolate ao Leite',
    additionalPrice: 12.0,
  },
];

export const FALLBACK_PIZZA_SIZES: PizzaSize[] = [
  {
    id: 'size-broto',
    name: 'Broto',
    slices: 4,
    maxFlavors: 1,
    basePrice: 38.0,
    active: true,
  },
  {
    id: 'size-media',
    name: 'Média',
    slices: 6,
    maxFlavors: 2,
    basePrice: 54.0,
    active: true,
  },
  {
    id: 'size-grande',
    name: 'Grande',
    slices: 8,
    maxFlavors: 3,
    basePrice: 68.0,
    active: true,
  },
  {
    id: 'size-gigante',
    name: 'Gigante',
    slices: 12,
    maxFlavors: 4,
    basePrice: 88.0,
    active: true,
  },
];

export const FALLBACK_CATEGORIES: Category[] = [
  {
    id: 'cat-salgadas-tradicionais',
    name: 'Pizzas Tradicionais',
    sortOrder: 1,
    icon: 'local_pizza',
  },
  {
    id: 'cat-especiais',
    name: 'Pizzas Especiais',
    sortOrder: 2,
    icon: 'star',
  },
  {
    id: 'cat-doces',
    name: 'Pizzas Doces',
    sortOrder: 3,
    icon: 'cake',
  },
  {
    id: 'cat-bebidas',
    name: 'Bebidas',
    sortOrder: 4,
    icon: 'local_bar',
  },
  {
    id: 'cat-sobremesas',
    name: 'Sobremesas',
    sortOrder: 5,
    icon: 'icecream',
  },
];

export const FALLBACK_PRODUCTS: Product[] = [
  {
    id: 'prod-margherita',
    categoryId: 'cat-salgadas-tradicionais',
    name: 'Margherita Verace D.O.C.',
    description:
      'Molho de tomate San Marzano DOP, mozzarella di bufala campana, manjericão fresco e azeite extravirgem.',
    imageUrl:
      'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=800&q=80',
    isPizza: true,
    active: true,
    basePrice: 38.0,
    tag: 'Mais Pedida',
    flavor: {
      id: 'flav-margherita',
      additionalPrice: 0.0,
      active: true,
    },
  },
  {
    id: 'prod-diavola',
    categoryId: 'cat-salgadas-tradicionais',
    name: 'Calabresa Artesanal',
    description:
      'Molho San Marzano, mozzarella fior di latte, linguiça calabresa defumada fatiada e cebola roxa.',
    imageUrl:
      'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=800&q=80',
    isPizza: true,
    active: true,
    basePrice: 44.0,
    tag: 'Artesanal',
    flavor: {
      id: 'flav-diavola',
      additionalPrice: 6.0,
      active: true,
    },
  },
  {
    id: 'prod-quattro-formaggi',
    categoryId: 'cat-especiais',
    name: 'Quatro Queijos Cremosi',
    description:
      'Fior di latte, gorgonzola dolce DOP, queijo fontina e lascas generosas de parmigiano reggiano 24 meses.',
    imageUrl:
      'https://images.unsplash.com/photo-1573821663912-569905455b1a?auto=format&fit=crop&w=800&q=80',
    isPizza: true,
    active: true,
    basePrice: 43.0,
    tag: 'Especial Chef',
    flavor: {
      id: 'flav-quattro-formaggi',
      additionalPrice: 5.0,
      active: true,
    },
  },
  {
    id: 'prod-parma-rucula',
    categoryId: 'cat-especiais',
    name: 'Parma Crudo com Rúcula Selvagem',
    description:
      'Presunto Parma italiano maturado 18 meses, folhas frescas de rúcula selvagem, lâminas de grana padano e redução balsâmica.',
    imageUrl:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
    isPizza: true,
    active: true,
    basePrice: 48.0,
    tag: 'Premium D.O.C.',
    flavor: {
      id: 'flav-parma-rucula',
      additionalPrice: 10.0,
      active: true,
    },
  },
  {
    id: 'prod-nutella-morangos',
    categoryId: 'cat-doces',
    name: 'Nutella com Morangos Frescos',
    description:
      'Creme de avelã Nutella genuíno, morangos orgânicos selecionados e lâminas de amêndoas tostadas.',
    imageUrl:
      'https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=800&q=80',
    isPizza: true,
    active: true,
    basePrice: 46.0,
    tag: 'Doce Irresistível',
    flavor: {
      id: 'flav-nutella-morangos',
      additionalPrice: 8.0,
      active: true,
    },
  },
  {
    id: 'prod-coca-cola',
    categoryId: 'cat-bebidas',
    name: 'Coca-Cola Original 2L',
    description: 'Refrigerante garrafa pet de 2 litros bem gelada.',
    imageUrl:
      'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=800&q=80',
    isPizza: false,
    active: true,
    basePrice: 14.0,
    flavor: null,
  },
  {
    id: 'prod-guarana',
    categoryId: 'cat-bebidas',
    name: 'Guaraná Antarctica 2L',
    description: 'Refrigerante tradicional garrafa pet de 2 litros gelada.',
    imageUrl:
      'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=800&q=80',
    isPizza: false,
    active: true,
    basePrice: 13.0,
    flavor: null,
  },
  {
    id: 'prod-cerveja-ipa',
    categoryId: 'cat-bebidas',
    name: 'Cerveja Artesanal IPA 500ml',
    description: 'Cerveja India Pale Ale artesanal de trigo e lúpulos cítricos selecionados.',
    imageUrl:
      'https://images.unsplash.com/photo-1608270191778-999335efd0fb?auto=format&fit=crop&w=800&q=80',
    isPizza: false,
    active: true,
    basePrice: 22.0,
    tag: 'Artesanal',
    flavor: null,
  },
  {
    id: 'prod-tiramisu',
    categoryId: 'cat-sobremesas',
    name: 'Tiramisù Tradicional Italiano',
    description:
      'Biscoito savoiardi embebido em café espresso illy, creme de mascarpone e cacau em pó 100%.',
    imageUrl:
      'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=800&q=80',
    isPizza: false,
    active: true,
    basePrice: 24.0,
    tag: 'Sobremesa do Chef',
    flavor: null,
  },
  {
    id: 'prod-cannoli',
    categoryId: 'cat-sobremesas',
    name: 'Cannoli Siciliani (Par)',
    description:
      'Massa frita crocante com recheio tradicional de ricota doce de ovelha, gotas de chocolate e pistache.',
    imageUrl:
      'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=800&q=80',
    isPizza: false,
    active: true,
    basePrice: 22.0,
    flavor: null,
  },
];

export const FALLBACK_PIZZA_FLAVORS: PizzaFlavor[] = FALLBACK_PRODUCTS.filter(
  (p) => p.isPizza && p.flavor,
).map((p) => ({
  id: p.flavor!.id,
  productId: p.id,
  name: p.name,
  description: p.description ?? undefined,
  imageUrl: p.imageUrl ?? undefined,
  additionalPrice: p.flavor!.additionalPrice,
  active: p.active,
}));

interface DaySchedule {
  isOpen?: boolean;
  open?: string;
  close?: string;
}

interface OpenHoursRecord {
  timezone?: string;
  monday?: DaySchedule;
  tuesday?: DaySchedule;
  wednesday?: DaySchedule;
  thursday?: DaySchedule;
  friday?: DaySchedule;
  saturday?: DaySchedule;
  sunday?: DaySchedule;
  pizza_pricing_model?: 'highest' | 'weighted_average';
}

/**
 * Calculates store open/closed status and formatted schedules
 */
export function calculateOperatingStatus(
  openHoursJson?: unknown,
  forceActive = true,
): TenantOperatingStatus {
  if (!forceActive) {
    return {
      isOpen: false,
      statusText: 'Fechado temporariamente',
      todaySchedule: 'Loja desativada temporariamente',
    };
  }

  const rawHours = (openHoursJson as OpenHoursRecord) || {
    monday: { open: '18:00', close: '23:30', isOpen: true },
    tuesday: { open: '18:00', close: '23:30', isOpen: true },
    wednesday: { open: '18:00', close: '23:30', isOpen: true },
    thursday: { open: '18:00', close: '23:30', isOpen: true },
    friday: { open: '18:00', close: '00:30', isOpen: true },
    saturday: { open: '18:00', close: '01:00', isOpen: true },
    sunday: { open: '18:00', close: '23:30', isOpen: true },
  };

  const dayKeys: Array<keyof OpenHoursRecord> = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ];

  // Current time in America/Sao_Paulo (UTC-3)
  const now = new Date();
  const spTimeStr = now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
  const spDate = new Date(spTimeStr);
  const dayOfWeekIndex = spDate.getDay();
  // eslint-disable-next-line security/detect-object-injection
  const todayKey = dayKeys[dayOfWeekIndex] ?? 'monday';
  // eslint-disable-next-line security/detect-object-injection
  const todayConfig = (rawHours[todayKey] as DaySchedule) || {
    open: '18:00',
    close: '23:30',
    isOpen: true,
  };

  const currentMinutes = spDate.getHours() * 60 + spDate.getMinutes();

  if (!todayConfig.isOpen || !todayConfig.open || !todayConfig.close) {
    return {
      isOpen: false,
      statusText: 'Fechado hoje',
      todaySchedule: 'Fechado hoje para atendimento',
      nextOpening: 'Abre amanhã às 18:00',
    };
  }

  const [openH, openM] = todayConfig.open.split(':').map(Number);
  const [closeH, closeM] = todayConfig.close.split(':').map(Number);

  const openMinutes = (openH ?? 18) * 60 + (openM ?? 0);
  let closeMinutes = (closeH ?? 23) * 60 + (closeM ?? 30);

  // If closing after midnight (e.g. 00:30 is next day)
  if (closeMinutes < openMinutes) {
    closeMinutes += 24 * 60;
  }

  let effectiveCurrentMinutes = currentMinutes;
  // If current time is early morning (e.g. 00:15) and closing is after midnight
  if (currentMinutes < openMinutes && closeMinutes >= 24 * 60) {
    effectiveCurrentMinutes += 24 * 60;
  }

  const isStoreOpen =
    effectiveCurrentMinutes >= openMinutes && effectiveCurrentMinutes <= closeMinutes;

  const todaySchedule = `Hoje das ${todayConfig.open} às ${todayConfig.close}`;

  if (isStoreOpen) {
    return {
      isOpen: true,
      statusText: `Aberto agora • Fecha às ${todayConfig.close}`,
      todaySchedule,
    };
  }

  return {
    isOpen: false,
    statusText: `Fechado no momento • Abre às ${todayConfig.open}`,
    todaySchedule,
    nextOpening: `Abre hoje às ${todayConfig.open}`,
  };
}

/**
 * Loads the complete Tenant and Catalog data server-side (RSC).
 * Gracefully integrates with Supabase or falls back to seed-aligned default data.
 */
export async function getTenantCatalog(slug = 'forneria-napoletana'): Promise<CatalogData> {
  const cleanSlug = normalizeTenantSlug(slug);

  try {
    const supabase = await createClient();

    // 1. Fetch Tenant from DB
    const { data: tenantRow, error: tenantErr } = await supabase
      .from('tenants')
      .select('id, slug, business_name, active')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (tenantErr) {
      console.warn(`[Catalog] Erro ao buscar tenant "${cleanSlug}" no Supabase:`, tenantErr);
    } else if (!tenantRow) {
      console.warn(`[Catalog] Tenant "${cleanSlug}" não encontrado no Supabase.`);
    }

    if (!tenantErr && tenantRow) {
      const tenantId = tenantRow.id;

      // 2. Fetch Tenant Settings
      const { data: settingsRow } = await supabase
        .from('tenant_settings')
        .select(
          'primary_color, secondary_color, logo_url, delivery_fee_base, open_hours_json, gateway_settings_json',
        )
        .eq('tenant_id', tenantId)
        .maybeSingle();

      // 2.1 Fetch Tenant Channels Settings
      const { data: channelSettings } = await supabase
        .from('tenant_channel_settings')
        .select('*')
        .eq('tenant_id', tenantId)
        .maybeSingle();

      const channelsInfo = channelSettings
        ? {
            whatsappEnabled: Boolean(channelSettings.whatsapp_enabled),
            whatsappPhoneNumber: channelSettings.whatsapp_phone_number,
            whatsappPhoneNumberClean: channelSettings.whatsapp_phone_number_clean,
            telegramEnabled: Boolean(channelSettings.telegram_enabled),
            telegramBotUsername: channelSettings.telegram_bot_username,
            agentName: channelSettings.agent_name || 'Luigi',
            agentWelcomeMessage: channelSettings.agent_welcome_message,
            allowAiOrders: Boolean(channelSettings.allow_ai_orders),
          }
        : {
            whatsappEnabled: true,
            whatsappPhoneNumber: '+55 (11) 99999-8888',
            whatsappPhoneNumberClean: '5511999998888',
            telegramEnabled: true,
            telegramBotUsername: 'PizzariaLuigiBot',
            agentName: 'Luigi',
            agentWelcomeMessage:
              'Olá! Sou o Luigi, assistente virtual da pizzaria. Como posso ajudar com seu pedido hoje?',
            allowAiOrders: true,
          };

      const gwJson = settingsRow?.gateway_settings_json as
        { saas_contract?: { suspension_reason?: string | null } } | null | undefined;
      const suspensionReason = gwJson?.saas_contract?.suspension_reason ?? null;

      const openHours = (settingsRow?.open_hours_json as OpenHoursRecord) ?? {};
      const pricingModel =
        openHours.pizza_pricing_model === 'weighted_average' ? 'weighted_average' : 'highest';

      const operatingStatus = calculateOperatingStatus(openHours, tenantRow.active);

      // 3. Fetch Categories
      const { data: categoriesData } = await supabase
        .from('categories')
        .select('id, name, sort_order')
        .eq('tenant_id', tenantId)
        .eq('active', true)
        .order('sort_order', { ascending: true });

      // 4. Fetch Products
      const { data: productsData } = await supabase
        .from('products')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('active', true);

      // 5. Fetch Pizza Sizes
      const { data: sizesData } = await supabase
        .from('pizza_sizes')
        .select('id, name, slices, max_flavors, base_price, active')
        .eq('tenant_id', tenantId)
        .eq('active', true)
        .order('base_price', { ascending: true });

      // 6. Fetch Pizza Flavors
      const { data: flavorsData } = await supabase
        .from('pizza_flavors')
        .select('id, product_id, additional_price, active')
        .eq('tenant_id', tenantId)
        .eq('active', true);

      // 7. Fetch Pizza Crusts
      const { data: crustsData } = await supabase
        .from('pizza_crusts')
        .select('id, slug, name, additional_price, is_default, sort_order, active')
        .eq('tenant_id', tenantId)
        .eq('active', true)
        .order('sort_order', { ascending: true });

      const hasDbCatalog =
        Boolean(categoriesData && categoriesData.length > 0) &&
        Boolean(productsData && productsData.length > 0);

      const flavorByProduct = new Map<
        string,
        { id: string; additionalPrice: number; active: boolean }
      >();
      for (const fl of flavorsData ?? []) {
        flavorByProduct.set(fl.product_id, {
          id: fl.id,
          additionalPrice: Number(fl.additional_price),
          active: fl.active,
        });
      }

      const mappedSizes: PizzaSize[] =
        sizesData && sizesData.length > 0
          ? sizesData.map((s) => ({
              id: s.id,
              name: s.name,
              slices: s.slices,
              maxFlavors: s.max_flavors,
              basePrice: Number(s.base_price),
              active: s.active,
            }))
          : FALLBACK_PIZZA_SIZES;

      const minPizzaBasePrice =
        mappedSizes.length > 0 ? Math.min(...mappedSizes.map((s) => s.basePrice)) : 38;

      const mappedProducts: Product[] = hasDbCatalog
        ? (productsData ?? []).map((p) => {
            const fl = flavorByProduct.get(p.id) ?? null;
            let calculatedPrice = 0;

            if (p.is_pizza) {
              const rawDbPrice = Number(p.base_price);
              const flavorAdditional = fl?.additionalPrice ?? 0;
              if (flavorAdditional > 0) {
                calculatedPrice = minPizzaBasePrice + flavorAdditional;
              } else if (rawDbPrice >= minPizzaBasePrice) {
                calculatedPrice = rawDbPrice;
              } else {
                calculatedPrice = minPizzaBasePrice;
              }
            } else {
              const rawDbPrice = Number(p.base_price);
              if (rawDbPrice > 0) {
                calculatedPrice = rawDbPrice;
              } else {
                const fallback = FALLBACK_PRODUCTS.find(
                  (fp) => fp.id === p.id || fp.name === p.name,
                );
                calculatedPrice = fallback?.basePrice ?? 14.0;
              }
            }

            return {
              id: p.id,
              categoryId: p.category_id,
              name: p.name,
              description: p.description,
              imageUrl: p.image_url,
              isPizza: p.is_pizza,
              active: p.active,
              basePrice: calculatedPrice,
              minCostPrice: p.min_cost_price ? Number(p.min_cost_price) : undefined,
              flavor: fl,
            };
          })
        : FALLBACK_PRODUCTS;

      const mappedCategories: Category[] = hasDbCatalog
        ? (categoriesData ?? []).map((c) => ({
            id: c.id,
            name: c.name,
            sortOrder: c.sort_order,
          }))
        : FALLBACK_CATEGORIES;

      const mappedFlavors: PizzaFlavor[] = hasDbCatalog
        ? mappedProducts
            .filter((p) => p.isPizza)
            .map((prod) => {
              const fl = flavorByProduct.get(prod.id);
              const additionalPrice =
                fl?.additionalPrice !== undefined && fl.additionalPrice > 0
                  ? fl.additionalPrice
                  : Math.max(0, prod.basePrice - minPizzaBasePrice);

              return {
                id: fl?.id ?? `flavor-${prod.id}`,
                productId: prod.id,
                name: prod.name,
                description: prod.description ?? undefined,
                imageUrl: prod.imageUrl ?? undefined,
                additionalPrice,
                active: fl?.active ?? prod.active,
                minCostPrice: prod.minCostPrice,
              };
            })
        : FALLBACK_PIZZA_FLAVORS;

      const tenantInfo: TenantInfo = {
        id: tenantRow.id,
        slug: tenantRow.slug,
        businessName: tenantRow.business_name,
        primaryColor: settingsRow?.primary_color || '#FA6F29',
        secondaryColor: settingsRow?.secondary_color || '#23160F',
        logoUrl: settingsRow?.logo_url || null,
        bannerUrl:
          'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1600&q=80',
        deliveryFeeBase: Number(settingsRow?.delivery_fee_base ?? 7.5),
        deliveryEstimatedTime: '35 - 50 min',
        pricingModel,
        isOpen: operatingStatus.isOpen,
        isSuspended: !tenantRow.active,
        suspensionReason,
        operatingStatus,
        channels: channelsInfo,
      };

      const mappedCrusts: CrustOption[] =
        crustsData && crustsData.length > 0
          ? crustsData.map((c) => ({
              type: c.slug || c.id,
              name: c.name,
              additionalPrice: Number(c.additional_price),
            }))
          : DEFAULT_CRUST_OPTIONS;

      // 8. Fetch Active Dynamic Pricing Event (Flash Sale or Peak Modulation)
      const { data: activeEventRow } = await supabase
        .from('dynamic_pricing_events')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('status', 'ACTIVE')
        .order('activated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const dynamicResult = applyDynamicPricingToCatalog(
        mappedProducts,
        mappedFlavors,
        tenantInfo,
        activeEventRow,
      );

      return {
        tenant: dynamicResult.tenant,
        categories: mappedCategories,
        products: dynamicResult.products,
        pizzaSizes: mappedSizes.length > 0 ? mappedSizes : FALLBACK_PIZZA_SIZES,
        pizzaFlavors:
          dynamicResult.flavors.length > 0 ? dynamicResult.flavors : FALLBACK_PIZZA_FLAVORS,
        crusts: mappedCrusts,
        pricingModel,
        activeDynamicPricing: dynamicResult.activeDynamicPricing,
      };
    }
  } catch (catalogErr) {
    // Graceful fallback to default seed data if database is offline or not reachable
    console.error(
      `[Catalog] Exceção ao consultar catálogo para o tenant "${cleanSlug}":`,
      catalogErr,
    );
  }

  // Default fallback data for white-label showcase
  const defaultStatus = calculateOperatingStatus();

  const isNapoletana = cleanSlug.includes('napoletana');
  const isCorleone = cleanSlug.includes('corleone');
  const isTeste = cleanSlug.includes('teste');

  const tenantName = isNapoletana
    ? 'Forneria Napoletana Artesanal LTDA'
    : isCorleone
      ? 'Don Corleone Pizzaria Gourmet ME'
      : isTeste
        ? 'Pizzaria Teste'
        : 'Forneria Napoletana Artesanal LTDA';

  const tenantColor = isNapoletana ? '#C1121F' : isCorleone ? '#1B4332' : '#FA6F29';
  const tenantSecColor = isNapoletana ? '#780000' : isCorleone ? '#2D6A4F' : '#23160F';

  const defaultTenant: TenantInfo = {
    id: isTeste
      ? '33333333-3333-3333-3333-333333333333'
      : isCorleone
        ? '22222222-2222-2222-2222-222222222222'
        : '11111111-1111-1111-1111-111111111111',
    slug: cleanSlug,
    businessName: tenantName,
    primaryColor: tenantColor,
    secondaryColor: tenantSecColor,
    logoUrl:
      'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=400&q=80',
    bannerUrl:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1600&q=80',
    deliveryFeeBase: 7.5,
    deliveryEstimatedTime: '30 - 45 min',
    pricingModel: 'highest',
    isOpen: defaultStatus.isOpen,
    operatingStatus: defaultStatus,
    channels: {
      whatsappEnabled: true,
      whatsappPhoneNumber: '+55 (11) 99999-8888',
      whatsappPhoneNumberClean: '5511999998888',
      telegramEnabled: true,
      telegramBotUsername: 'PizzariaLuigiBot',
      agentName: 'Luigi',
      agentWelcomeMessage:
        'Olá! Sou o Luigi, atendente virtual da pizzaria. Como posso te ajudar hoje?',
      allowAiOrders: true,
    },
  };

  return {
    tenant: defaultTenant,
    categories: FALLBACK_CATEGORIES,
    products: FALLBACK_PRODUCTS,
    pizzaSizes: FALLBACK_PIZZA_SIZES,
    pizzaFlavors: FALLBACK_PIZZA_FLAVORS,
    crusts: DEFAULT_CRUST_OPTIONS,
    pricingModel: 'highest',
  };
}
