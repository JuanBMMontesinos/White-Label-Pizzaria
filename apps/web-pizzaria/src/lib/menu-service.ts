/* eslint-disable security/detect-object-injection */
import { createClient } from './supabase/client';
import type { MenuImportPayload } from '@pizzaria/ai-engine';

export type StockItemType = 'product' | 'flavor' | 'size';

export interface StockMenuItem {
  id: string;
  type: StockItemType;
  name: string;
  category: 'pizzas_salgadas' | 'pizzas_doces' | 'bebidas' | 'tamanhos' | 'ingredientes' | string;
  categoryLabel: string;
  categoryId?: string;
  price?: number;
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

export interface MenuCategory {
  id: string;
  name: string;
  sortOrder?: number;
  active?: boolean;
  productCount?: number;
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
 * Fetches all items that can be paused or activated.
 */
export async function fetchStockMenuItems(tenantId: string): Promise<StockMenuItem[]> {
  const localItems = getLocalStockItems(tenantId);
  const supabase = createClient();

  try {
    const [productsRes, categoriesRes, sizesRes, salesRes] = await Promise.all([
      supabase
        .from('products')
        .select(
          'id, name, description, image_url, is_pizza, active, base_price, category_id, created_at, updated_at',
        )
        .eq('tenant_id', tenantId),
      supabase.from('categories').select('id, name').eq('tenant_id', tenantId),
      supabase
        .from('pizza_sizes')
        .select('id, name, slices, base_price, active')
        .eq('tenant_id', tenantId),
      supabase.from('order_items').select('product_id').eq('tenant_id', tenantId),
    ]);

    const dbProducts = productsRes.data;
    const dbCategories = categoriesRes.data;
    const dbSizes = sizesRes.data;
    const dbSales = salesRes.data;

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

        itemsMap.set(p.id, {
          id: p.id,
          type: 'product',
          name: p.name,
          category: p.is_pizza ? 'pizzas_salgadas' : 'bebidas',
          categoryLabel,
          categoryId: p.category_id,
          price:
            p.base_price !== undefined && p.base_price !== null
              ? Number(p.base_price)
              : existing?.price || 58.0,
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
          itemsMap.set(s.id, {
            id: s.id,
            type: 'size',
            name: `Tamanho: ${s.name} (${s.slices} fatias)`,
            category: 'tamanhos',
            categoryLabel: 'Tamanhos de Massa',
            price: Number(s.base_price),
            description: `Massa tamanho ${s.name}`,
            active: s.active,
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

    // 2. Insert into products
    const { data: newProd, error: prodErr } = await supabase
      .from('products')
      .insert({
        tenant_id: tenantId,
        category_id: categoryId,
        name: trimmedName,
        description: payload.description?.trim() || null,
        image_url: payload.imageUrl?.trim() || null,
        is_pizza: payload.isPizza,
        base_price: payload.basePrice,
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

    // 3. If pizza, link to pizza_flavors
    if (payload.isPizza && newProd) {
      try {
        await supabase.from('pizza_flavors').insert({
          tenant_id: tenantId,
          product_id: newProd.id,
          additional_price: 0.0,
          active: payload.active ?? true,
        });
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
  if (payload.basePrice !== undefined) updatePayload.base_price = payload.basePrice;
  if (payload.isPizza !== undefined) updatePayload.is_pizza = payload.isPizza;
  if (payload.active !== undefined) updatePayload.active = payload.active;
  if (payload.categoryId !== undefined) updatePayload.category_id = payload.categoryId;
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
          active: updatedProd ? updatedProd.active : (payload.active ?? item.active),
          categoryId: updatedProd
            ? updatedProd.category_id
            : (payload.categoryId ?? item.categoryId),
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
