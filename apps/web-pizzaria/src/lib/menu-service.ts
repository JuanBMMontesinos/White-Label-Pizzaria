/* eslint-disable security/detect-object-injection */
import { createClient } from './supabase/client';

export type StockItemType = 'product' | 'flavor' | 'size';

export interface StockMenuItem {
  id: string;
  type: StockItemType;
  name: string;
  category: 'pizzas_salgadas' | 'pizzas_doces' | 'bebidas' | 'tamanhos' | 'ingredientes';
  categoryLabel: string;
  price?: number;
  description?: string;
  imageUrl?: string;
  active: boolean;
  pausedReason?: string;
  updatedAt?: string;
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
  return (
    INITIAL_STOCK_ITEMS[tenantId] ||
    INITIAL_STOCK_ITEMS['11111111-1111-1111-1111-111111111111'] ||
    []
  );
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
    const { data: dbProducts } = await supabase
      .from('products')
      .select('id, name, description, image_url, is_pizza, active, base_price')
      .eq('tenant_id', tenantId);

    const { data: dbSizes } = await supabase
      .from('pizza_sizes')
      .select('id, name, slices, base_price, active')
      .eq('tenant_id', tenantId);

    if (dbProducts && dbProducts.length > 0) {
      // Merge live database active flags with local metadata
      const itemsMap = new Map<string, StockMenuItem>();
      localItems.forEach((it) => itemsMap.set(it.id, it));

      dbProducts.forEach((p) => {
        const existing = itemsMap.get(p.id);
        itemsMap.set(p.id, {
          id: p.id,
          type: 'product',
          name: p.name,
          category: p.is_pizza ? 'pizzas_salgadas' : 'bebidas',
          categoryLabel: p.is_pizza ? 'Pizzas Salgadas' : 'Bebidas & Outros',
          price: p.base_price ? Number(p.base_price) : existing?.price || 58.0,
          description: p.description || existing?.description || '',
          imageUrl: p.image_url || existing?.imageUrl || undefined,
          active: p.active,
          pausedReason: existing?.pausedReason,
          updatedAt: existing?.updatedAt,
        });
      });

      if (dbSizes) {
        dbSizes.forEach((s) => {
          const existing = itemsMap.get(s.id);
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

  return localItems;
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
