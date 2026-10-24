/* eslint-disable security/detect-object-injection */
import { createClient } from './supabase/client';
import type { MenuImportPayload } from '@pizzaria/ai-engine';

export type StockItemType = 'product' | 'flavor' | 'size' | 'crust';

export interface StockMenuItem {
  id: string;
  type: StockItemType;
  name: string;
  category: 'pizzas_salgadas' | 'pizzas_doces' | 'bebidas' | 'tamanhos' | 'ingredientes' | string;
  categoryLabel: string;
  categoryId?: string;
  price?: number;
  additionalPrice?: number;
  description?: string;
  imageUrl?: string;
  active: boolean;
  pausedReason?: string;
  updatedAt?: string;
  createdAt?: string;
  isPizza?: boolean;
  salesCount?: number;
  canDelete?: boolean;
}

export interface PizzaSizeItem {
  id: string;
  name: string;
  slices: number;
  maxFlavors: number;
  basePrice: number;
  active: boolean;
}

export interface PizzaCrustItem {
  id: string;
  slug: string;
  name: string;
  additionalPrice: number;
  isDefault: boolean;
  sortOrder: number;
  active: boolean;
}

export interface CreatePizzaCrustPayload {
  name: string;
  slug?: string;
  additionalPrice: number;
  isDefault?: boolean;
  sortOrder?: number;
  active?: boolean;
}

export interface UpdatePizzaCrustPayload {
  name?: string;
  slug?: string;
  additionalPrice?: number;
  isDefault?: boolean;
  sortOrder?: number;
  active?: boolean;
}

export interface MenuCategory {
  id: string;
  name: string;
  sortOrder?: number;
  active?: boolean;
  productCount?: number;
}

export interface CreateCategoryPayload {
  name: string;
  sortOrder?: number;
  active?: boolean;
}

export interface UpdateCategoryPayload {
  name?: string;
  sortOrder?: number;
  active?: boolean;
}

export interface CreateProductPayload {
  name: string;
  categoryId?: string;
  categoryName?: string;
  description?: string;
  imageUrl?: string;
  basePrice: number;
  isPizza: boolean;
  active?: boolean;
}

export interface UpdateProductPayload {
  name?: string;
  categoryId?: string;
  categoryName?: string;
  description?: string;
  imageUrl?: string;
  basePrice?: number;
  isPizza?: boolean;
  active?: boolean;
}

export interface CreatePizzaSizePayload {
  name: string;
  slices: number;
  maxFlavors: number;
  basePrice: number;
  active?: boolean;
}

export interface UpdatePizzaSizePayload {
  name?: string;
  slices?: number;
  maxFlavors?: number;
  basePrice?: number;
  active?: boolean;
}

export const INITIAL_STOCK_ITEMS: Record<string, StockMenuItem[]> = {
  '11111111-1111-1111-1111-111111111111': [
    {
      id: '11111111-b001-0000-0000-000000000001',
      type: 'product',
      name: 'Margherita Verace D.O.C.',
      category: 'pizzas_salgadas',
      categoryLabel: 'Pizzas Salgadas',
      price: 58.0,
      description: 'Molho San Marzano, mozzarella di bufala, manjericão e azeite.',
      imageUrl:
        'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=400&q=80',
      active: true,
    },
    {
      id: '11111111-b001-0000-0000-000000000002',
      type: 'product',
      name: 'Diavola Calabrese Piccante',
      category: 'pizzas_salgadas',
      categoryLabel: 'Pizzas Salgadas',
      price: 62.0,
      description: 'Molho San Marzano, mozzarella, salame calabrese artesanal piccante e mel.',
      imageUrl:
        'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=400&q=80',
      active: true,
    },
    {
      id: '11111111-b001-0000-0000-000000000003',
      type: 'product',
      name: 'Quattro Formaggi Cremosi (Gorgonzola)',
      category: 'pizzas_salgadas',
      categoryLabel: 'Pizzas Salgadas',
      price: 66.0,
      description: 'Fior di latte, queijo gorgonzola dolce DOP, fontina e parmigiano reggiano.',
      imageUrl:
        'https://images.unsplash.com/photo-1573821663912-569905455b1a?auto=format&fit=crop&w=400&q=80',
      active: false, // Currently paused: Gorgonzola out of stock!
      pausedReason: 'Falta de Queijo Gorgonzola DOP no estoque',
      updatedAt: 'Hoje às 19:42 por Santino (Pizzaiolo)',
    },
    {
      id: '11111111-b001-0000-0000-000000000004',
      type: 'product',
      name: 'Nutella com Morangos Frescos',
      category: 'pizzas_doces',
      categoryLabel: 'Pizzas Doces',
      price: 56.0,
      description: 'Nutella genuína, morangos frescos laminados e amêndoas tostadas.',
      imageUrl:
        'https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=400&q=80',
      active: true,
    },
    {
      id: '11111111-b001-0000-0000-000000000005',
      type: 'product',
      name: 'Coca-Cola Original 2L',
      category: 'bebidas',
      categoryLabel: 'Bebidas & Outros',
      price: 16.0,
      description: 'Garrafa PET 2 Litros gelada.',
      imageUrl:
        'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=400&q=80',
      active: true,
    },
    {
      id: 'item-coca-zero',
      type: 'product',
      name: 'Coca-Cola Sem Açúcar Lata 350ml',
      category: 'bebidas',
      categoryLabel: 'Bebidas & Outros',
      price: 7.5,
      description: 'Refrigerante lata 350ml gelada.',
      imageUrl:
        'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&w=400&q=80',
      active: false, // Currently paused: Ran out of Coke Zero cans!
      pausedReason: 'Acabou o fardo de latas na geladeira',
      updatedAt: 'Hoje às 20:05 por Connie (Atendente)',
    },
    {
      id: 'item-cerveja-ipa',
      type: 'product',
      name: 'Cerveja Artesanal IPA 500ml',
      category: 'bebidas',
      categoryLabel: 'Bebidas & Outros',
      price: 22.0,
      description: 'Cerveja especial artesanal puro malte.',
      imageUrl:
        'https://images.unsplash.com/photo-1608270191778-999335efd0fb?auto=format&fit=crop&w=400&q=80',
      active: true,
    },
    {
      id: '11111111-512e-0000-0000-000000000001',
      type: 'size',
      name: 'Massa Broto (Individual - 4 Fatias)',
      category: 'tamanhos',
      categoryLabel: 'Tamanhos de Massa',
      price: 38.0,
      description: 'Disco individual de massa de fermentação lenta 24h.',
      active: true,
    },
    {
      id: '11111111-512e-0000-0000-000000000003',
      type: 'size',
      name: 'Massa Grande (8 Fatias)',
      category: 'tamanhos',
      categoryLabel: 'Tamanhos de Massa',
      price: 68.0,
      description: 'Disco tradicional 35cm para 2 a 3 pessoas.',
      active: true,
    },
    {
      id: '11111111-512e-0000-0000-000000000004',
      type: 'size',
      name: 'Massa Gigante (12 Fatias)',
      category: 'tamanhos',
      categoryLabel: 'Tamanhos de Massa',
      price: 88.0,
      description: 'Disco gigante 40cm para até 4 pessoas.',
      active: true,
    },
    {
      id: '11111111-f1a0-0000-0000-000000000003',
      type: 'flavor',
      name: 'Recheio / Sabor: Gorgonzola Dolce D.O.P.',
      category: 'ingredientes',
      categoryLabel: 'Sabores & Ingredientes',
      price: 5.0,
      description: 'Ingrediente nobre utilizado em pizzas especiais e bordas.',
      active: false,
      pausedReason: 'Falta de estoque no refrigerador',
      updatedAt: 'Hoje às 19:42',
    },
    {
      id: 'flavor-parma',
      type: 'flavor',
      name: 'Recheio / Sabor: Presunto Parma Crudo',
      category: 'ingredientes',
      categoryLabel: 'Sabores & Ingredientes',
      price: 12.0,
      description: 'Presunto cru maturado italiano.',
      active: true,
    },
    {
      id: 'flavor-catupiry',
      type: 'flavor',
      name: 'Borda Recheada: Requeijão Catupiry Legítimo',
      category: 'ingredientes',
      categoryLabel: 'Sabores & Ingredientes',
      price: 8.0,
      description: 'Bisnaga Catupiry original para bordas.',
      active: true,
    },
  ],
};

function getLocalStockItems(tenantId: string): StockMenuItem[] {
  if (typeof window === 'undefined') return INITIAL_STOCK_ITEMS[tenantId] || [];
  try {
    const key = `pizzaria_stock_menu_${tenantId}`;
    const stored = localStorage.getItem(key);
    if (stored) return JSON.parse(stored);
  } catch {
    // Ignore
  }
  return INITIAL_STOCK_ITEMS[tenantId] || [];
}

function saveLocalStockItems(tenantId: string, items: StockMenuItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `pizzaria_stock_menu_${tenantId}`;
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

/**
 * Fetches configured pizza crusts (bordas recheadas) for a tenant.
 */
export async function fetchPizzaCrusts(tenantId: string): Promise<PizzaCrustItem[]> {
  const supabase = createClient();
  try {
    const { data, error } = await supabase
      .from('pizza_crusts')
      .select('id, slug, name, additional_price, is_default, sort_order, active')
      .eq('tenant_id', tenantId)
      .order('sort_order', { ascending: true });

    if (!error && data && data.length > 0) {
      return data.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        additionalPrice: Number(c.additional_price),
        isDefault: c.is_default,
        sortOrder: c.sort_order,
        active: c.active,
      }));
    }
  } catch (err) {
    console.warn('[Menu Service] Fetch pizza crusts notice:', err);
  }

  return [
    {
      id: 'crust-traditional',
      slug: 'traditional',
      name: 'Massa Tradicional (Sem borda recheada)',
      additionalPrice: 0.0,
      isDefault: true,
      sortOrder: 1,
      active: true,
    },
    {
      id: 'crust-catupiry',
      slug: 'stuffed_catupiry',
      name: 'Borda Recheada de Catupiry Original',
      additionalPrice: 10.0,
      isDefault: false,
      sortOrder: 2,
      active: true,
    },
    {
      id: 'crust-cheddar',
      slug: 'stuffed_cheddar',
      name: 'Borda Recheada de Cheddar Cremoso',
      additionalPrice: 10.0,
      isDefault: false,
      sortOrder: 3,
      active: true,
    },
    {
      id: 'crust-chocolate',
      slug: 'stuffed_chocolate',
      name: 'Borda Recheada de Chocolate ao Leite',
      additionalPrice: 12.0,
      isDefault: false,
      sortOrder: 4,
      active: true,
    },
  ];
}

/**
 * Creates a new pizza crust option in Supabase.
 */
export async function createPizzaCrust(
  tenantId: string,
  payload: CreatePizzaCrustPayload,
): Promise<{ success: boolean; crust?: PizzaCrustItem; error?: string }> {
  if (!tenantId) {
    return { success: false, error: 'Tenant ID é obrigatório.' };
  }
  const cleanName = payload.name.trim();
  if (!cleanName) {
    return { success: false, error: 'O nome da borda é obrigatório.' };
  }
  if (payload.additionalPrice < 0) {
    return { success: false, error: 'O valor adicional não pode ser negativo.' };
  }

  const slug =
    payload.slug?.trim() ||
    cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

  const supabase = createClient();
  try {
    const { data: newCrust, error } = await supabase
      .from('pizza_crusts')
      .insert({
        tenant_id: tenantId,
        slug,
        name: cleanName,
        additional_price: payload.additionalPrice,
        is_default: payload.isDefault ?? false,
        sort_order: payload.sortOrder ?? 10,
        active: payload.active ?? true,
      })
      .select('id, slug, name, additional_price, is_default, sort_order, active')
      .single();

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          error: `Já existe uma opção de borda com o nome "${cleanName}" nesta pizzaria.`,
        };
      }
      throw error;
    }

    const crustItem: PizzaCrustItem = {
      id: newCrust.id,
      slug: newCrust.slug,
      name: newCrust.name,
      additionalPrice: Number(newCrust.additional_price),
      isDefault: newCrust.is_default,
      sortOrder: newCrust.sort_order,
      active: newCrust.active,
    };

    return { success: true, crust: crustItem };
  } catch (err: unknown) {
    console.error('[Menu Service] Falha ao criar borda:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao criar borda recheada' };
  }
}

/**
 * Updates an existing pizza crust option.
 */
export async function updatePizzaCrust(
  tenantId: string,
  crustId: string,
  payload: UpdatePizzaCrustPayload,
): Promise<{ success: boolean; crust?: PizzaCrustItem; error?: string }> {
  if (!tenantId || !crustId) {
    return { success: false, error: 'Tenant ID e Crust ID são obrigatórios.' };
  }

  const supabase = createClient();
  const updatePayload: {
    name?: string;
    slug?: string;
    additional_price?: number;
    is_default?: boolean;
    sort_order?: number;
    active?: boolean;
    updated_at?: string;
  } = {
    updated_at: new Date().toISOString(),
  };

  if (payload.name !== undefined) updatePayload.name = payload.name.trim();
  if (payload.slug !== undefined) updatePayload.slug = payload.slug.trim();
  if (payload.additionalPrice !== undefined)
    updatePayload.additional_price = payload.additionalPrice;
  if (payload.isDefault !== undefined) updatePayload.is_default = payload.isDefault;
  if (payload.sortOrder !== undefined) updatePayload.sort_order = payload.sortOrder;
  if (payload.active !== undefined) updatePayload.active = payload.active;

  try {
    const { data: updatedCrust, error } = await supabase
      .from('pizza_crusts')
      .update(updatePayload)
      .eq('tenant_id', tenantId)
      .eq('id', crustId)
      .select('id, slug, name, additional_price, is_default, sort_order, active')
      .single();

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          error: `Já existe outra borda com o nome "${payload.name}" nesta pizzaria.`,
        };
      }
      throw error;
    }

    const crustItem: PizzaCrustItem = {
      id: updatedCrust.id,
      slug: updatedCrust.slug,
      name: updatedCrust.name,
      additionalPrice: Number(updatedCrust.additional_price),
      isDefault: updatedCrust.is_default,
      sortOrder: updatedCrust.sort_order,
      active: updatedCrust.active,
    };

    return { success: true, crust: crustItem };
  } catch (err: unknown) {
    console.error('[Menu Service] Falha ao atualizar borda:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao atualizar borda recheada' };
  }
}

/**
 * Deletes a pizza crust option.
 */
export async function deletePizzaCrust(
  tenantId: string,
  crustId: string,
): Promise<{ success: boolean; error?: string }> {
  if (!tenantId || !crustId) {
    return { success: false, error: 'Tenant ID e Crust ID são obrigatórios.' };
  }

  const supabase = createClient();
  try {
    const { error: delErr } = await supabase
      .from('pizza_crusts')
      .delete()
      .eq('tenant_id', tenantId)
      .eq('id', crustId);

    if (delErr) throw delErr;

    return { success: true };
  } catch (err: unknown) {
    console.error('[Menu Service] Falha ao excluir borda:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao excluir borda recheada' };
  }
}

/**
 * Fetches configured pizza sizes for a tenant.
 */
export async function fetchPizzaSizes(tenantId: string): Promise<PizzaSizeItem[]> {
  const supabase = createClient();
  try {
    const { data, error } = await supabase
      .from('pizza_sizes')
      .select('id, name, slices, max_flavors, base_price, active')
      .eq('tenant_id', tenantId)
      .order('base_price', { ascending: true });

    if (!error && data && data.length > 0) {
      return data.map((s) => ({
        id: s.id,
        name: s.name,
        slices: s.slices,
        maxFlavors: s.max_flavors,
        basePrice: Number(s.base_price),
        active: s.active,
      }));
    }
  } catch (err) {
    console.warn('[Menu Service] Fetch pizza sizes notice:', err);
  }

  return [
    { id: 'size-broto', name: 'Broto', slices: 4, maxFlavors: 1, basePrice: 42.0, active: true },
    { id: 'size-media', name: 'Média', slices: 6, maxFlavors: 2, basePrice: 54.0, active: true },
    { id: 'size-grande', name: 'Grande', slices: 8, maxFlavors: 2, basePrice: 68.0, active: true },
    {
      id: 'size-gigante',
      name: 'Gigante',
      slices: 12,
      maxFlavors: 4,
      basePrice: 79.0,
      active: true,
    },
    {
      id: 'size-familia',
      name: 'Família',
      slices: 12,
      maxFlavors: 3,
      basePrice: 82.0,
      active: true,
    },
  ];
}

/**
 * Fetches all items that can be paused or activated.
 */
export async function fetchStockMenuItems(tenantId: string): Promise<StockMenuItem[]> {
  const localItems = getLocalStockItems(tenantId);
  const supabase = createClient();

  try {
    const [productsRes, categoriesRes, sizesRes, salesRes, flavorsRes, crustsRes] =
      await Promise.all([
        supabase
          .from('products')
          .select(
            'id, name, description, image_url, is_pizza, active, base_price, category_id, created_at, updated_at',
          )
          .eq('tenant_id', tenantId),
        supabase.from('categories').select('id, name').eq('tenant_id', tenantId),
        supabase
          .from('pizza_sizes')
          .select('id, name, slices, max_flavors, base_price, active')
          .eq('tenant_id', tenantId)
          .order('base_price', { ascending: true }),
        supabase.from('order_items').select('product_id').eq('tenant_id', tenantId),
        supabase
          .from('pizza_flavors')
          .select('id, product_id, additional_price, active')
          .eq('tenant_id', tenantId),
        supabase
          .from('pizza_crusts')
          .select('id, slug, name, additional_price, is_default, sort_order, active')
          .eq('tenant_id', tenantId)
          .order('sort_order', { ascending: true }),
      ]);

    const dbProducts = productsRes.data;
    const dbCategories = categoriesRes.data;
    const dbSizes = sizesRes.data;
    const dbSales = salesRes.data;
    const dbFlavors = flavorsRes.data;
    const dbCrusts = crustsRes.data;

    // Map categories by ID
    const catMap = new Map<string, string>();
    if (dbCategories) {
      dbCategories.forEach((c) => catMap.set(c.id, c.name));
    }

    // Map sales count per product_id
    const salesCountMap = new Map<string, number>();
    if (dbSales) {
      dbSales.forEach((s) => {
        if (s.product_id) {
          salesCountMap.set(s.product_id, (salesCountMap.get(s.product_id) || 0) + 1);
        }
      });
    }

    // Map flavors by product_id
    const flavorMap = new Map<string, { id: string; additionalPrice: number; active: boolean }>();
    if (dbFlavors) {
      dbFlavors.forEach((fl) => {
        flavorMap.set(fl.product_id, {
          id: fl.id,
          additionalPrice: Number(fl.additional_price),
          active: fl.active,
        });
      });
    }

    // Compute min pizza size base price
    const activeSizes = (dbSizes || []).filter((s) => s.active);
    const minPizzaBasePrice =
      activeSizes.length > 0
        ? Math.min(...activeSizes.map((s) => Number(s.base_price)))
        : dbSizes && dbSizes.length > 0
          ? Math.min(...dbSizes.map((s) => Number(s.base_price)))
          : 42.0;

    if (dbProducts && dbProducts.length > 0) {
      // Merge live database active flags with local metadata strictly for this tenant
      const existingMap = new Map<string, StockMenuItem>();
      localItems.forEach((it) => existingMap.set(it.id, it));

      const itemsMap = new Map<string, StockMenuItem>();

      dbProducts.forEach((p) => {
        const existing = existingMap.get(p.id);
        const dynamicCatName = p.category_id ? catMap.get(p.category_id) : undefined;
        const fallbackLabel = p.is_pizza ? 'Pizzas Salgadas' : 'Bebidas & Outros';
        const categoryLabel = dynamicCatName || existing?.categoryLabel || fallbackLabel;
        const salesCount = salesCountMap.get(p.id) || 0;
        const fl = flavorMap.get(p.id);
        const flavorAdditional = fl ? fl.additionalPrice : 0;

        let calculatedPrice = 0;
        if (p.is_pizza) {
          const rawDbPrice = Number(p.base_price);
          // If product base_price is already set and >= min size, use it; otherwise compute
          if (rawDbPrice >= minPizzaBasePrice) {
            calculatedPrice = rawDbPrice;
          } else {
            calculatedPrice = minPizzaBasePrice + flavorAdditional;
          }
        } else {
          const rawDbPrice = Number(p.base_price);
          calculatedPrice = rawDbPrice > 0 ? rawDbPrice : existing?.price || 15.0;
        }

        itemsMap.set(p.id, {
          id: p.id,
          type: 'product',
          name: p.name,
          category: p.is_pizza ? 'pizzas_salgadas' : 'bebidas',
          categoryLabel,
          categoryId: p.category_id,
          price: calculatedPrice,
          additionalPrice: flavorAdditional,
          description: p.description || existing?.description || '',
          imageUrl: p.image_url || existing?.imageUrl || undefined,
          active: p.active,
          pausedReason: existing?.pausedReason,
          updatedAt: p.updated_at || existing?.updatedAt,
          createdAt: p.created_at,
          isPizza: p.is_pizza,
          salesCount,
          canDelete: salesCount === 0,
        });
      });

      if (dbSizes) {
        dbSizes.forEach((s) => {
          const existing = existingMap.get(s.id);
          const sizeLower = s.name.toLowerCase();
          let defaultSizeImg =
            'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80';
          if (sizeLower.includes('broto')) {
            defaultSizeImg =
              'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=600&q=80';
          } else if (sizeLower.includes('méd') || sizeLower.includes('med')) {
            defaultSizeImg =
              'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=600&q=80';
          } else if (sizeLower.includes('grande')) {
            defaultSizeImg =
              'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80';
          } else if (sizeLower.includes('gigante') || sizeLower.includes('fam')) {
            defaultSizeImg =
              'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=600&q=80';
          }

          itemsMap.set(s.id, {
            id: s.id,
            type: 'size',
            name: `Tamanho: ${s.name} (${s.slices} fatias)`,
            category: 'tamanhos',
            categoryLabel: 'Tamanhos de Massa',
            price: Number(s.base_price),
            description: `Massa tamanho ${s.name} (${s.slices} fatias, até ${s.max_flavors} sabores)`,
            imageUrl: existing?.imageUrl || defaultSizeImg,
            active: s.active,
            pausedReason: existing?.pausedReason,
            updatedAt: existing?.updatedAt,
            salesCount: 0,
            canDelete: true,
          });
        });
      }

      if (dbCrusts) {
        dbCrusts.forEach((c) => {
          const existing = existingMap.get(c.id);
          const slugOrName = `${c.slug} ${c.name}`.toLowerCase();
          let defaultCrustImg =
            'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80';
          if (slugOrName.includes('catupiry')) {
            defaultCrustImg =
              'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=600&q=80';
          } else if (slugOrName.includes('cheddar')) {
            defaultCrustImg =
              'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80';
          } else if (slugOrName.includes('choco')) {
            defaultCrustImg =
              'https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=600&q=80';
          } else if (slugOrName.includes('trad')) {
            defaultCrustImg =
              'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=600&q=80';
          }

          itemsMap.set(c.id, {
            id: c.id,
            type: 'crust',
            name: `Borda: ${c.name}`,
            category: 'ingredientes',
            categoryLabel: 'Bordas Recheadas',
            price: Number(c.additional_price),
            description: c.is_default
              ? 'Massa/borda tradicional padrão da casa'
              : `Borda recheada artesanal (+ R$ ${Number(c.additional_price).toFixed(2).replace('.', ',')})`,
            imageUrl: existing?.imageUrl || defaultCrustImg,
            active: c.active,
            pausedReason: existing?.pausedReason,
            updatedAt: existing?.updatedAt,
            salesCount: 0,
            canDelete: true,
          });
        });
      }

      const merged = Array.from(itemsMap.values());
      saveLocalStockItems(tenantId, merged);
      return merged;
    }
  } catch (err) {
    console.warn('[Menu Service] Supabase query notice, using local stock items:', err);
  }

  // Ensure localItems have salesCount and canDelete populated
  return localItems.map((item) => ({
    ...item,
    salesCount: item.salesCount ?? 0,
    canDelete: item.canDelete ?? (item.salesCount ? item.salesCount === 0 : true),
  }));
}

/**
 * Toggles a single item active / paused status in 1 click.
 * Updates Supabase immediately and broadcasts to Realtime channel.
 */
export async function toggleItemAvailability(
  tenantId: string,
  itemId: string,
  itemType: StockItemType,
  newActive: boolean,
  reason?: string,
): Promise<{ success: boolean; active: boolean }> {
  const supabase = createClient();
  const nowStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const updatedReason = newActive ? undefined : reason || 'Pausado por falta de estoque';
  const updatedDate = `Hoje às ${nowStr}`;

  // 1. Update local cache
  const localItems = getLocalStockItems(tenantId);
  const updated = localItems.map((it) => {
    if (it.id === itemId) {
      return {
        ...it,
        active: newActive,
        pausedReason: updatedReason,
        updatedAt: updatedDate,
      };
    }
    return it;
  });
  saveLocalStockItems(tenantId, updated);

  // 2. Persist to Supabase
  try {
    if (itemType === 'product') {
      await supabase.from('products').update({ active: newActive }).eq('id', itemId);
    } else if (itemType === 'size') {
      await supabase.from('pizza_sizes').update({ active: newActive }).eq('id', itemId);
    } else if (itemType === 'flavor') {
      await supabase.from('pizza_flavors').update({ active: newActive }).eq('id', itemId);
    } else if (itemType === 'crust') {
      await supabase.from('pizza_crusts').update({ active: newActive }).eq('id', itemId);
    }
  } catch (err) {
    console.warn('[Menu Service] Supabase update notice:', err);
  }

  // 3. Realtime Broadcast to notify storefronts and other attendants
  try {
    const channel = supabase.channel(`catalog:${tenantId}:updates`);
    await channel.send({
      type: 'broadcast',
      event: 'ITEM_AVAILABILITY_CHANGED',
      payload: {
        itemId,
        itemType,
        active: newActive,
        reason: updatedReason,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.warn('[Menu Service] Broadcast notice:', err);
  }

  // 4. Trigger browser custom event
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('pizzaria:menu_item_toggled', {
        detail: { itemId, active: newActive, reason: updatedReason },
      }),
    );
  }

  return { success: true, active: newActive };
}

/**
 * Reactivates all items in 1 click (useful at shift opening).
 */
export async function reactivateAllStockItems(tenantId: string): Promise<boolean> {
  const localItems = getLocalStockItems(tenantId);
  const updated = localItems.map((it) => ({
    ...it,
    active: true,
    pausedReason: undefined,
    updatedAt: `Reativado hoje às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
  }));
  saveLocalStockItems(tenantId, updated);

  const supabase = createClient();
  try {
    await supabase.from('products').update({ active: true }).eq('tenant_id', tenantId);
    await supabase.from('pizza_sizes').update({ active: true }).eq('tenant_id', tenantId);
    await supabase.from('pizza_flavors').update({ active: true }).eq('tenant_id', tenantId);
  } catch (err) {
    console.warn('[Menu Service] Batch reactivation notice:', err);
  }

  return true;
}

/**
 * Checks if a product has ever been ordered / sold.
 * Deletion is ONLY allowed if salesCount === 0.
 */
export async function checkProductSales(
  tenantId: string,
  productId: string,
): Promise<{ canDelete: boolean; salesCount: number }> {
  const supabase = createClient();
  try {
    const { count, error } = await supabase
      .from('order_items')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('product_id', productId);

    if (error) {
      console.warn('[Menu Service] Check sales notice, evaluating local items:', error);
      const localItems = getLocalStockItems(tenantId);
      const item = localItems.find((i) => i.id === productId);
      const sales = item?.salesCount || 0;
      return { canDelete: sales === 0, salesCount: sales };
    }

    const salesCount = count ?? 0;
    return { canDelete: salesCount === 0, salesCount };
  } catch (err) {
    console.warn('[Menu Service] Check sales fallback:', err);
    return { canDelete: true, salesCount: 0 };
  }
}

/**
 * Fetches all active categories for the tenant.
 */
export async function fetchMenuCategories(tenantId: string): Promise<MenuCategory[]> {
  const supabase = createClient();
  try {
    const { data: dbCats } = await supabase
      .from('categories')
      .select('id, name, sort_order, active')
      .eq('tenant_id', tenantId)
      .order('sort_order', { ascending: true });

    if (dbCats && dbCats.length > 0) {
      return dbCats.map((c) => ({
        id: c.id,
        name: c.name,
        sortOrder: c.sort_order,
        active: c.active,
      }));
    }
  } catch (err) {
    console.warn('[Menu Service] Fetch categories notice:', err);
  }

  // Default fallback categories
  return [
    { id: 'cat-pizzas-tradicionais', name: 'Pizzas Tradicionais', sortOrder: 1, active: true },
    { id: 'cat-pizzas-especiais', name: 'Pizzas Especiais', sortOrder: 2, active: true },
    { id: 'cat-pizzas-doces', name: 'Pizzas Doces', sortOrder: 3, active: true },
    { id: 'cat-bebidas', name: 'Bebidas', sortOrder: 4, active: true },
    { id: 'cat-entradas-bordas', name: 'Entradas & Bordas', sortOrder: 5, active: true },
  ];
}

/**
 * Fetches all categories for the tenant with linked product counts.
 */
export async function fetchMenuCategoriesWithCount(tenantId: string): Promise<MenuCategory[]> {
  const supabase = createClient();
  try {
    const [catsRes, prodsRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, name, sort_order, active')
        .eq('tenant_id', tenantId)
        .order('sort_order', { ascending: true }),
      supabase.from('products').select('category_id').eq('tenant_id', tenantId),
    ]);

    const dbCats = catsRes.data;
    const dbProds = prodsRes.data;

    const countMap = new Map<string, number>();
    (dbProds || []).forEach((p) => {
      if (p.category_id) {
        countMap.set(p.category_id, (countMap.get(p.category_id) || 0) + 1);
      }
    });

    if (dbCats && dbCats.length > 0) {
      return dbCats.map((c) => ({
        id: c.id,
        name: c.name,
        sortOrder: c.sort_order,
        active: c.active,
        productCount: countMap.get(c.id) || 0,
      }));
    }
  } catch (err) {
    console.warn('[Menu Service] Fetch categories with count notice:', err);
  }

  return [
    {
      id: 'cat-pizzas-tradicionais',
      name: 'Pizzas Tradicionais',
      sortOrder: 1,
      active: true,
      productCount: 4,
    },
    {
      id: 'cat-pizzas-especiais',
      name: 'Pizzas Especiais',
      sortOrder: 2,
      active: true,
      productCount: 3,
    },
    { id: 'cat-pizzas-doces', name: 'Pizzas Doces', sortOrder: 3, active: true, productCount: 2 },
    { id: 'cat-bebidas', name: 'Bebidas', sortOrder: 4, active: true, productCount: 3 },
    {
      id: 'cat-entradas-bordas',
      name: 'Entradas & Bordas',
      sortOrder: 5,
      active: true,
      productCount: 0,
    },
  ];
}

/**
 * Creates a new category in Supabase.
 */
export async function createMenuCategory(
  tenantId: string,
  payload: CreateCategoryPayload,
): Promise<{ success: boolean; category?: MenuCategory; error?: string }> {
  if (!tenantId) {
    return { success: false, error: 'Tenant ID é obrigatório.' };
  }
  if (!payload.name || !payload.name.trim()) {
    return { success: false, error: 'Nome da categoria é obrigatório.' };
  }

  const supabase = createClient();
  const trimmedName = payload.name.trim();

  try {
    const { data: newCat, error } = await supabase
      .from('categories')
      .insert({
        tenant_id: tenantId,
        name: trimmedName,
        sort_order: payload.sortOrder ?? 0,
        active: payload.active ?? true,
      })
      .select('id, name, sort_order, active')
      .single();

    if (error) {
      if (error.code === '23505') {
        return { success: false, error: 'Já existe uma categoria com este nome.' };
      }
      throw error;
    }

    return {
      success: true,
      category: {
        id: newCat.id,
        name: newCat.name,
        sortOrder: newCat.sort_order,
        active: newCat.active,
        productCount: 0,
      },
    };
  } catch (err: unknown) {
    console.error('[Menu Service] Erro ao criar categoria:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao criar categoria' };
  }
}

/**
 * Updates an existing category in Supabase.
 */
export async function updateMenuCategory(
  tenantId: string,
  categoryId: string,
  payload: UpdateCategoryPayload,
): Promise<{ success: boolean; category?: MenuCategory; error?: string }> {
  if (!tenantId || !categoryId) {
    return { success: false, error: 'Tenant ID e Category ID são obrigatórios.' };
  }

  const supabase = createClient();
  const updates: { name?: string; sort_order?: number; active?: boolean } = {};
  if (payload.name !== undefined) updates.name = payload.name.trim();
  if (payload.sortOrder !== undefined) updates.sort_order = payload.sortOrder;
  if (payload.active !== undefined) updates.active = payload.active;

  try {
    const { data: updatedCat, error } = await supabase
      .from('categories')
      .update(updates)
      .eq('tenant_id', tenantId)
      .eq('id', categoryId)
      .select('id, name, sort_order, active')
      .single();

    if (error) {
      if (error.code === '23505') {
        return { success: false, error: 'Já existe uma categoria com este nome.' };
      }
      throw error;
    }

    return {
      success: true,
      category: {
        id: updatedCat.id,
        name: updatedCat.name,
        sortOrder: updatedCat.sort_order,
        active: updatedCat.active,
      },
    };
  } catch (err: unknown) {
    console.error('[Menu Service] Erro ao atualizar categoria:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao atualizar categoria' };
  }
}

/**
 * Deletes a category strictly IF it has NO linked products (productCount === 0).
 * If products exist, deletion is completely blocked to guarantee referential integrity.
 */
export async function deleteMenuCategory(
  tenantId: string,
  categoryId: string,
): Promise<{ success: boolean; error?: string }> {
  if (!tenantId || !categoryId) {
    return { success: false, error: 'Tenant ID e Category ID são obrigatórios.' };
  }

  const supabase = createClient();
  try {
    // 1. Verify if category has linked products
    const { count, error: countErr } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('category_id', categoryId);

    if (countErr) {
      console.warn('[Menu Service] Count check notice:', countErr);
    }

    if (count && count > 0) {
      return {
        success: false,
        error: `Esta categoria não pode ser excluída pois possui ${count} produto(s) vinculado(s). Reatribua os produtos para outra categoria antes de excluir.`,
      };
    }

    // 2. Perform deletion
    const { error: delError } = await supabase
      .from('categories')
      .delete()
      .eq('tenant_id', tenantId)
      .eq('id', categoryId);

    if (delError) {
      if (delError.code === '23503') {
        return {
          success: false,
          error: 'Esta categoria possui produtos vinculados no histórico e não pode ser excluída.',
        };
      }
      throw delError;
    }

    return { success: true };
  } catch (err: unknown) {
    console.error('[Menu Service] Erro ao excluir categoria:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao excluir categoria' };
  }
}

/**
 * Creates a new product in the database, with automatic pizza_flavor linking if isPizza is true.
 */
export async function createProduct(
  tenantId: string,
  payload: CreateProductPayload,
): Promise<{ success: boolean; product?: StockMenuItem; error?: string }> {
  if (!tenantId) {
    return { success: false, error: 'Tenant ID é obrigatório' };
  }
  if (!payload.name || !payload.name.trim()) {
    return { success: false, error: 'O nome do produto é obrigatório' };
  }

  const supabase = createClient();
  const trimmedName = payload.name.trim();

  try {
    // 1. Resolve or create category ID
    let categoryId = payload.categoryId;
    if (!categoryId && payload.categoryName) {
      const { data: existingCat } = await supabase
        .from('categories')
        .select('id')
        .eq('tenant_id', tenantId)
        .ilike('name', payload.categoryName.trim())
        .maybeSingle();

      if (existingCat) {
        categoryId = existingCat.id;
      } else {
        const { data: newCat } = await supabase
          .from('categories')
          .insert({
            tenant_id: tenantId,
            name: payload.categoryName.trim(),
            sort_order: 10,
            active: true,
          })
          .select('id')
          .single();

        if (newCat) categoryId = newCat.id;
      }
    }

    // Fallback category if none found
    if (!categoryId) {
      const { data: firstCat } = await supabase
        .from('categories')
        .select('id')
        .eq('tenant_id', tenantId)
        .limit(1)
        .maybeSingle();
      categoryId = firstCat?.id || '33333333-ca01-0000-0000-000000000001';
    }

    // 2. Determine min pizza size base price if pizza
    let minSizePrice = 42.0;
    if (payload.isPizza) {
      try {
        const { data: sizes } = await supabase
          .from('pizza_sizes')
          .select('base_price')
          .eq('tenant_id', tenantId)
          .eq('active', true)
          .order('base_price', { ascending: true });

        const firstSize = sizes?.[0];
        if (firstSize) {
          minSizePrice = Number(firstSize.base_price);
        }
      } catch (sizeErr) {
        console.warn('[Menu Service] Fetch size for create product notice:', sizeErr);
      }
    }

    const effectiveBasePrice = payload.isPizza
      ? Math.max(minSizePrice, payload.basePrice)
      : payload.basePrice;

    // 3. Insert into products
    const { data: newProd, error: prodErr } = await supabase
      .from('products')
      .insert({
        tenant_id: tenantId,
        category_id: categoryId,
        name: trimmedName,
        description: payload.description?.trim() || null,
        image_url: payload.imageUrl?.trim() || null,
        is_pizza: payload.isPizza,
        base_price: effectiveBasePrice,
        active: payload.active ?? true,
      })
      .select(
        'id, name, description, image_url, is_pizza, active, base_price, category_id, created_at, updated_at',
      )
      .single();

    if (prodErr) {
      if (prodErr.code === '23505') {
        return {
          success: false,
          error: `Já existe um produto com o nome "${trimmedName}" cadastrado nesta pizzaria.`,
        };
      }
      throw prodErr;
    }

    // 4. If pizza, link/upsert to pizza_flavors with calculated additional_price
    let computedFlavorAdditional = 0;
    if (payload.isPizza && newProd) {
      computedFlavorAdditional = Math.max(
        0,
        Math.round((effectiveBasePrice - minSizePrice) * 100) / 100,
      );
      try {
        await supabase.from('pizza_flavors').upsert(
          {
            tenant_id: tenantId,
            product_id: newProd.id,
            additional_price: computedFlavorAdditional,
            active: payload.active ?? true,
          },
          { onConflict: 'tenant_id, product_id' },
        );
      } catch (flErr) {
        console.warn('[Menu Service] Pizza flavor link notice:', flErr);
      }
    }

    const createdMenuItem: StockMenuItem = {
      id: newProd.id,
      type: 'product',
      name: newProd.name,
      category: newProd.is_pizza ? 'pizzas_salgadas' : 'bebidas',
      categoryLabel:
        payload.categoryName || (newProd.is_pizza ? 'Pizzas Salgadas' : 'Bebidas & Outros'),
      categoryId: newProd.category_id,
      price: Number(newProd.base_price),
      additionalPrice: payload.isPizza ? computedFlavorAdditional : undefined,
      description: newProd.description || '',
      imageUrl: newProd.image_url || undefined,
      active: newProd.active,
      isPizza: newProd.is_pizza,
      createdAt: newProd.created_at,
      updatedAt: newProd.updated_at,
      salesCount: 0,
      canDelete: true,
    };

    // Update local cache
    const currentLocal = getLocalStockItems(tenantId);
    saveLocalStockItems(tenantId, [createdMenuItem, ...currentLocal]);

    // Broadcast Realtime
    try {
      const channel = supabase.channel(`catalog:${tenantId}:updates`);
      await channel.send({
        type: 'broadcast',
        event: 'ITEM_CREATED',
        payload: { item: createdMenuItem, timestamp: new Date().toISOString() },
      });
    } catch {
      // Ignore broadcast errors
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('pizzaria:menu_item_created', { detail: createdMenuItem }),
      );
    }

    return { success: true, product: createdMenuItem };
  } catch (err: unknown) {
    const errorMsg = (err as Error)?.message || 'Erro ao criar produto';
    console.error('[Menu Service] Falha ao criar produto:', err);

    // Fallback: create in local cache if Supabase query failed
    const fallbackId = `prod-${Date.now()}`;
    const fallbackItem: StockMenuItem = {
      id: fallbackId,
      type: 'product',
      name: trimmedName,
      category: payload.isPizza ? 'pizzas_salgadas' : 'bebidas',
      categoryLabel:
        payload.categoryName || (payload.isPizza ? 'Pizzas Salgadas' : 'Bebidas & Outros'),
      categoryId: payload.categoryId,
      price: payload.basePrice,
      description: payload.description || '',
      imageUrl: payload.imageUrl,
      active: payload.active ?? true,
      isPizza: payload.isPizza,
      salesCount: 0,
      canDelete: true,
      createdAt: new Date().toISOString(),
    };

    const currentLocal = getLocalStockItems(tenantId);
    saveLocalStockItems(tenantId, [fallbackItem, ...currentLocal]);

    return { success: true, product: fallbackItem, error: errorMsg };
  }
}

/**
 * Updates an existing product.
 */
export async function updateProduct(
  tenantId: string,
  productId: string,
  payload: UpdateProductPayload,
): Promise<{ success: boolean; product?: StockMenuItem; error?: string }> {
  if (!tenantId || !productId) {
    return { success: false, error: 'Tenant ID e Product ID são obrigatórios' };
  }

  const supabase = createClient();

  // 1. Resolve Category if 'new'
  let resolvedCategoryId = payload.categoryId;
  if (resolvedCategoryId === 'new' && payload.categoryName?.trim()) {
    try {
      const { data: existingCat } = await supabase
        .from('categories')
        .select('id')
        .eq('tenant_id', tenantId)
        .ilike('name', payload.categoryName.trim())
        .maybeSingle();

      if (existingCat) {
        resolvedCategoryId = existingCat.id;
      } else {
        const { data: newCat } = await supabase
          .from('categories')
          .insert({
            tenant_id: tenantId,
            name: payload.categoryName.trim(),
            sort_order: 10,
            active: true,
          })
          .select('id')
          .single();

        if (newCat) resolvedCategoryId = newCat.id;
      }
    } catch (catErr) {
      console.warn('[Menu Service] Resolve category on update notice:', catErr);
    }
  }

  // 2. Determine min pizza size base price if pizza
  let minSizePrice = 42.0;
  if (payload.isPizza ?? true) {
    try {
      const { data: sizes } = await supabase
        .from('pizza_sizes')
        .select('base_price')
        .eq('tenant_id', tenantId)
        .eq('active', true)
        .order('base_price', { ascending: true });

      const firstSize = sizes?.[0];
      if (firstSize) {
        minSizePrice = Number(firstSize.base_price);
      }
    } catch (sizeErr) {
      console.warn('[Menu Service] Fetch size for update notice:', sizeErr);
    }
  }

  const updatePayload: {
    name?: string;
    description?: string | null;
    image_url?: string | null;
    base_price?: number;
    is_pizza?: boolean;
    active?: boolean;
    category_id?: string;
    updated_at?: string;
  } = {};

  if (payload.name !== undefined) updatePayload.name = payload.name.trim();
  if (payload.description !== undefined)
    updatePayload.description = payload.description.trim() || null;
  if (payload.imageUrl !== undefined) updatePayload.image_url = payload.imageUrl.trim() || null;
  if (payload.basePrice !== undefined) {
    if (payload.isPizza && payload.basePrice > 0 && payload.basePrice < minSizePrice) {
      updatePayload.base_price = minSizePrice;
    } else {
      updatePayload.base_price = payload.basePrice;
    }
  }
  if (payload.isPizza !== undefined) updatePayload.is_pizza = payload.isPizza;
  if (payload.active !== undefined) updatePayload.active = payload.active;
  if (resolvedCategoryId !== undefined && resolvedCategoryId !== 'new') {
    updatePayload.category_id = resolvedCategoryId;
  }
  updatePayload.updated_at = new Date().toISOString();

  try {
    const { data: updatedProd, error: updateErr } = await supabase
      .from('products')
      .update(updatePayload)
      .eq('tenant_id', tenantId)
      .eq('id', productId)
      .select(
        'id, name, description, image_url, is_pizza, active, base_price, category_id, created_at, updated_at',
      )
      .single();

    if (updateErr) {
      if (updateErr.code === '23505') {
        return {
          success: false,
          error: `Já existe outro produto com o nome "${payload.name}" nesta pizzaria.`,
        };
      }
      throw updateErr;
    }

    // 3. If pizza, synchronize additional_price in pizza_flavors
    const isPizzaProduct = updatedProd ? updatedProd.is_pizza : payload.isPizza;
    let computedAdditionalPrice = 0;
    if (isPizzaProduct && productId) {
      const finalPrice = updatedProd
        ? Number(updatedProd.base_price)
        : (updatePayload.base_price ?? minSizePrice);
      computedAdditionalPrice = Math.max(0, Math.round((finalPrice - minSizePrice) * 100) / 100);

      try {
        await supabase.from('pizza_flavors').upsert(
          {
            tenant_id: tenantId,
            product_id: productId,
            additional_price: computedAdditionalPrice,
            active: updatedProd ? updatedProd.active : (payload.active ?? true),
          },
          { onConflict: 'tenant_id, product_id' },
        );
      } catch (flErr) {
        console.warn('[Menu Service] Update pizza flavor notice:', flErr);
      }
    }

    // Update local cache
    const currentLocal = getLocalStockItems(tenantId);
    let updatedItem: StockMenuItem | undefined;
    const updatedList = currentLocal.map((item) => {
      if (item.id === productId) {
        updatedItem = {
          ...item,
          name: updatedProd ? updatedProd.name : (payload.name ?? item.name),
          description: updatedProd
            ? updatedProd.description || ''
            : (payload.description ?? item.description),
          imageUrl: updatedProd
            ? updatedProd.image_url || undefined
            : (payload.imageUrl ?? item.imageUrl),
          price: updatedProd ? Number(updatedProd.base_price) : (payload.basePrice ?? item.price),
          additionalPrice: isPizzaProduct ? computedAdditionalPrice : undefined,
          active: updatedProd ? updatedProd.active : (payload.active ?? item.active),
          categoryId: updatedProd
            ? updatedProd.category_id
            : (resolvedCategoryId ?? item.categoryId),
          categoryLabel: payload.categoryName || item.categoryLabel,
          isPizza: updatedProd ? updatedProd.is_pizza : (payload.isPizza ?? item.isPizza),
          updatedAt:
            updatedProd?.updated_at ||
            `Atualizado hoje às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
        };
        return updatedItem;
      }
      return item;
    });

    saveLocalStockItems(tenantId, updatedList);

    // Broadcast Realtime
    try {
      const channel = supabase.channel(`catalog:${tenantId}:updates`);
      await channel.send({
        type: 'broadcast',
        event: 'ITEM_UPDATED',
        payload: { item: updatedItem, timestamp: new Date().toISOString() },
      });
    } catch {
      // Ignore broadcast errors
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pizzaria:menu_item_updated', { detail: updatedItem }));
    }

    return { success: true, product: updatedItem };
  } catch (err: unknown) {
    console.error('[Menu Service] Falha ao atualizar produto:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao atualizar produto' };
  }
}

/**
 * Deletes a product strictly IF it has never been sold (order_items count === 0).
 * If salesCount > 0, returns an informative error and blocks deletion.
 */
export async function deleteProduct(
  tenantId: string,
  productId: string,
): Promise<{ success: boolean; error?: string }> {
  if (!tenantId || !productId) {
    return { success: false, error: 'Tenant ID e Product ID são obrigatórios' };
  }

  // 1. Strict Business Rule Validation: Check if item was ever sold
  const { canDelete, salesCount } = await checkProductSales(tenantId, productId);
  if (!canDelete) {
    return {
      success: false,
      error: `Este produto não pode ser excluído permanentemente pois possui ${salesCount} venda(s) registrada(s) no histórico. Para retirá-lo do cardápio, utilize a opção "Pausar/Desativar".`,
    };
  }

  const supabase = createClient();
  try {
    // Cascade delete flavor entry if it was a pizza flavor
    await supabase
      .from('pizza_flavors')
      .delete()
      .eq('tenant_id', tenantId)
      .eq('product_id', productId);

    // Delete product
    const { error: delError } = await supabase
      .from('products')
      .delete()
      .eq('tenant_id', tenantId)
      .eq('id', productId);

    if (delError) {
      if (delError.code === '23503') {
        return {
          success: false,
          error:
            'Este item possui vendas ou registros vinculados no banco de dados e não pode ser excluído. Pause o item no estoque.',
        };
      }
      throw delError;
    }
  } catch (err: unknown) {
    console.error('[Menu Service] Falha na exclusão do produto:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao excluir produto' };
  }

  // Update local cache
  const currentLocal = getLocalStockItems(tenantId);
  const updatedList = currentLocal.filter((item) => item.id !== productId);
  saveLocalStockItems(tenantId, updatedList);

  // Broadcast Realtime
  try {
    const channel = supabase.channel(`catalog:${tenantId}:updates`);
    await channel.send({
      type: 'broadcast',
      event: 'ITEM_DELETED',
      payload: { itemId: productId, timestamp: new Date().toISOString() },
    });
  } catch {
    // Ignore broadcast errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('pizzaria:menu_item_deleted', { detail: { id: productId } }),
    );
  }

  return { success: true };
}

/**
 * Creates a new pizza size in Supabase.
 */
export async function createPizzaSize(
  tenantId: string,
  payload: CreatePizzaSizePayload,
): Promise<{ success: boolean; size?: PizzaSizeItem; error?: string }> {
  if (!tenantId) {
    return { success: false, error: 'Tenant ID é obrigatório.' };
  }
  const cleanName = payload.name.trim();
  if (!cleanName) {
    return { success: false, error: 'O nome do tamanho é obrigatório.' };
  }
  if (payload.basePrice <= 0) {
    return { success: false, error: 'O preço base deve ser maior que zero.' };
  }

  const supabase = createClient();
  try {
    const { data: newSize, error } = await supabase
      .from('pizza_sizes')
      .insert({
        tenant_id: tenantId,
        name: cleanName,
        slices: payload.slices,
        max_flavors: payload.maxFlavors,
        base_price: payload.basePrice,
        active: payload.active ?? true,
      })
      .select('id, name, slices, max_flavors, base_price, active')
      .single();

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          error: `Já existe um tamanho com o nome "${cleanName}" nesta pizzaria.`,
        };
      }
      throw error;
    }

    const sizeItem: PizzaSizeItem = {
      id: newSize.id,
      name: newSize.name,
      slices: newSize.slices,
      maxFlavors: newSize.max_flavors,
      basePrice: Number(newSize.base_price),
      active: newSize.active,
    };

    return { success: true, size: sizeItem };
  } catch (err: unknown) {
    console.error('[Menu Service] Falha ao criar tamanho:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao criar tamanho de pizza' };
  }
}

/**
 * Updates an existing pizza size.
 */
export async function updatePizzaSize(
  tenantId: string,
  sizeId: string,
  payload: UpdatePizzaSizePayload,
): Promise<{ success: boolean; size?: PizzaSizeItem; error?: string }> {
  if (!tenantId || !sizeId) {
    return { success: false, error: 'Tenant ID e Size ID são obrigatórios.' };
  }

  const supabase = createClient();
  const updatePayload: {
    name?: string;
    slices?: number;
    max_flavors?: number;
    base_price?: number;
    active?: boolean;
    updated_at?: string;
  } = {
    updated_at: new Date().toISOString(),
  };

  if (payload.name !== undefined) updatePayload.name = payload.name.trim();
  if (payload.slices !== undefined) updatePayload.slices = payload.slices;
  if (payload.maxFlavors !== undefined) updatePayload.max_flavors = payload.maxFlavors;
  if (payload.basePrice !== undefined) updatePayload.base_price = payload.basePrice;
  if (payload.active !== undefined) updatePayload.active = payload.active;

  try {
    const { data: updatedSize, error } = await supabase
      .from('pizza_sizes')
      .update(updatePayload)
      .eq('tenant_id', tenantId)
      .eq('id', sizeId)
      .select('id, name, slices, max_flavors, base_price, active')
      .single();

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          error: `Já existe outro tamanho com o nome "${payload.name}" nesta pizzaria.`,
        };
      }
      throw error;
    }

    const sizeItem: PizzaSizeItem = {
      id: updatedSize.id,
      name: updatedSize.name,
      slices: updatedSize.slices,
      maxFlavors: updatedSize.max_flavors,
      basePrice: Number(updatedSize.base_price),
      active: updatedSize.active,
    };

    return { success: true, size: sizeItem };
  } catch (err: unknown) {
    console.error('[Menu Service] Falha ao atualizar tamanho:', err);
    return {
      success: false,
      error: (err as Error)?.message || 'Erro ao atualizar tamanho de pizza',
    };
  }
}

/**
 * Deletes a pizza size IF it has never been used in order_items.
 */
export async function deletePizzaSize(
  tenantId: string,
  sizeId: string,
): Promise<{ success: boolean; error?: string }> {
  if (!tenantId || !sizeId) {
    return { success: false, error: 'Tenant ID e Size ID são obrigatórios.' };
  }

  const supabase = createClient();
  try {
    // Check if any order items used this size
    const { data: ordersWithSize } = await supabase
      .from('order_items')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('size_id', sizeId)
      .limit(1);

    if (ordersWithSize && ordersWithSize.length > 0) {
      return {
        success: false,
        error:
          'Este tamanho não pode ser excluído pois já foi utilizado em pedidos do histórico. Use a opção "Pausar/Desativar" para retirá-lo da vitrine.',
      };
    }

    const { error: delErr } = await supabase
      .from('pizza_sizes')
      .delete()
      .eq('tenant_id', tenantId)
      .eq('id', sizeId);

    if (delErr) throw delErr;

    return { success: true };
  } catch (err: unknown) {
    console.error('[Menu Service] Falha ao excluir tamanho:', err);
    return { success: false, error: (err as Error)?.message || 'Erro ao excluir tamanho de pizza' };
  }
}

export interface PublishMenuResult {
  success: boolean;
  categoriesCount: number;
  productsCount: number;
  sizesCount: number;
  flavorsCount: number;
  error?: string;
}

/**
 * Publica em lote todos os itens do cardápio importado via OCR na base de dados Supabase
 * garantindo integridade referencial com tenant_id nas tabelas:
 * - categories
 * - pizza_sizes
 * - products
 * - pizza_flavors
 */
export async function publishImportedMenuToSupabase(
  tenantId: string,
  payload: MenuImportPayload,
): Promise<PublishMenuResult> {
  if (!tenantId) {
    throw new Error('ID do estabelecimento (tenant_id) é obrigatório para publicar o cardápio.');
  }

  const supabase = createClient();
  let categoriesCount = 0;
  let productsCount = 0;
  let sizesCount = 0;
  let flavorsCount = 0;

  const categoryMap = new Map<string, string>();
  const newlyCreatedItems: StockMenuItem[] = [];

  try {
    // 1. Inserir ou atualizar Categorias
    for (const cat of payload.categories) {
      let categoryId: string | null = null;

      try {
        const { data: upsertedCat, error: catError } = await supabase
          .from('categories')
          .upsert(
            {
              tenant_id: tenantId,
              name: cat.name.trim(),
              sort_order: cat.sort_order,
              active: true,
            },
            { onConflict: 'tenant_id, name' },
          )
          .select('id, name')
          .single();

        if (!catError && upsertedCat) {
          categoryId = upsertedCat.id;
        }
      } catch (catErr) {
        console.warn('[Menu Service] Upsert categoria notice:', catErr);
      }

      if (!categoryId) {
        // Fallback para geração de ID estável local
        categoryId =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `cat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      }

      categoryMap.set(cat.name.trim().toLowerCase(), categoryId);
      categoriesCount++;
    }

    // 2. Inserir ou atualizar Tamanhos de Pizza (pizza_sizes)
    if (payload.sizes && payload.sizes.length > 0) {
      for (const size of payload.sizes) {
        try {
          await supabase.from('pizza_sizes').upsert(
            {
              tenant_id: tenantId,
              name: size.name.trim(),
              slices: size.slices,
              max_flavors: size.max_flavors,
              base_price: size.base_price,
              active: true,
            },
            { onConflict: 'tenant_id, name' },
          );
          sizesCount++;
        } catch (sizeErr) {
          console.warn('[Menu Service] Upsert pizza_size notice:', sizeErr);
        }

        newlyCreatedItems.push({
          id: `size-${size.name.toLowerCase().replace(/\s+/g, '-')}`,
          type: 'size',
          name: `Tamanho: ${size.name} (${size.slices} fatias)`,
          category: 'tamanhos',
          categoryLabel: 'Tamanhos de Massa',
          price: size.base_price,
          description: `Disco para até ${size.max_flavors} sabor(es)`,
          active: true,
        });
      }
    }

    // 3. Inserir ou atualizar Produtos e Sabores de Pizza
    for (const cat of payload.categories) {
      const categoryId =
        categoryMap.get(cat.name.trim().toLowerCase()) ||
        Array.from(categoryMap.values())[0] ||
        tenantId;

      for (const item of cat.items) {
        let productId: string | null = null;
        const calculatedBasePrice = item.is_pizza
          ? (item.size_prices?.[0]?.price ?? 50.0)
          : (item.price ?? 15.0);

        try {
          const { data: upsertedProd, error: prodErr } = await supabase
            .from('products')
            .upsert(
              {
                tenant_id: tenantId,
                category_id: categoryId,
                name: item.name.trim(),
                description: item.description ?? null,
                is_pizza: item.is_pizza,
                base_price: calculatedBasePrice,
                active: true,
              },
              { onConflict: 'tenant_id, name' },
            )
            .select('id, name')
            .single();

          if (!prodErr && upsertedProd) {
            productId = upsertedProd.id;
          }
        } catch (pErr) {
          console.warn('[Menu Service] Upsert produto notice:', pErr);
        }

        if (!productId) {
          productId =
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        }

        productsCount++;

        // 4. Se for sabor de pizza, criar/atualizar registro em pizza_flavors
        if (item.is_pizza) {
          try {
            await supabase.from('pizza_flavors').upsert(
              {
                tenant_id: tenantId,
                product_id: productId,
                additional_price: item.additional_price ?? 0,
                active: true,
              },
              { onConflict: 'tenant_id, product_id' },
            );
            flavorsCount++;
          } catch (flavorErr) {
            console.warn('[Menu Service] Upsert pizza_flavor notice:', flavorErr);
          }
        }

        // Armazena no cache local de produtos
        newlyCreatedItems.push({
          id: productId,
          type: item.is_pizza ? 'product' : 'product',
          name: item.name,
          category: item.is_pizza ? 'pizzas_salgadas' : 'bebidas',
          categoryLabel: cat.name,
          price: calculatedBasePrice,
          description: item.description || '',
          active: true,
          updatedAt: 'Importado com IA agora',
        });
      }
    }

    // 5. Inserir Bordas e Adicionais no catálogo local
    if (payload.borders_and_extras && payload.borders_and_extras.length > 0) {
      payload.borders_and_extras.forEach((b) => {
        newlyCreatedItems.push({
          id: `border-${b.name.toLowerCase().replace(/\s+/g, '-')}`,
          type: 'flavor',
          name: b.name,
          category: 'ingredientes',
          categoryLabel: 'Bordas & Opcionais',
          price: b.price,
          description: 'Opcional extra identificado no cardápio',
          active: true,
        });
      });
    }

    // 6. Atualizar cache local mesclando com os existentes
    const currentLocal = getLocalStockItems(tenantId);
    const existingIds = new Set(currentLocal.map((i) => i.name.toLowerCase().trim()));
    const filteredNew = newlyCreatedItems.filter(
      (n) => !existingIds.has(n.name.toLowerCase().trim()),
    );
    const combined = [...currentLocal, ...filteredNew];
    saveLocalStockItems(tenantId, combined);

    // 7. Notificar via evento Realtime e evento de browser
    try {
      const channel = supabase.channel(`catalog:${tenantId}:updates`);
      await channel.send({
        type: 'broadcast',
        event: 'MENU_IMPORTED_VIA_AI',
        payload: {
          tenantId,
          categoriesCount,
          productsCount,
          sizesCount,
          timestamp: new Date().toISOString(),
        },
      });
    } catch {
      // Ignore broadcast errors
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('pizzaria:menu_published', {
          detail: { tenantId, categoriesCount, productsCount, sizesCount },
        }),
      );
    }

    return {
      success: true,
      categoriesCount,
      productsCount,
      sizesCount,
      flavorsCount,
    };
  } catch (err: unknown) {
    const errorMsg = (err as Error)?.message || 'Erro desconhecido ao salvar cardápio no banco';
    console.error('[Menu Service] Falha ao publicar cardápio:', err);
    return {
      success: false,
      categoriesCount,
      productsCount,
      sizesCount,
      flavorsCount,
      error: errorMsg,
    };
  }
}
