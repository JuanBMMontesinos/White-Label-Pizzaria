import { NextResponse, type NextRequest } from 'next/server';
import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js';
import type { Database } from '@pizzaria/database';
import { DEFAULT_SAMPLE_INVENTORY } from '@pizzaria/ai-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getServerSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy';

  return createSupabaseAdminClient<Database>(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

interface BatchItemInput {
  itemKey: string;
  quantity: number;
  costPerUnit?: number;
  notes?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      tenantId = '33333333-3333-3333-3333-333333333333',
      items = [],
      movementType = 'PURCHASE_IN',
      batchNotes = 'Recebimento de Compras Previstas (Lista IA WMA)',
      createdBy = 'Gerência Web',
    } = body as {
      tenantId?: string;
      items?: BatchItemInput[];
      movementType?: 'PURCHASE_IN' | 'MANUAL_ENTRY';
      batchNotes?: string;
      createdBy?: string;
    };

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Lista de itens vazia ou inválida.' },
        { status: 400 },
      );
    }

    const supabase = getServerSupabase();

    // 1. Busca todos os itens de estoque atuais do tenant
    const { data: dbItems, error: fetchErr } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('tenant_id', tenantId);

    if (fetchErr) {
      console.warn('[Stock Batch Movements] Erro ao consultar itens existentes:', fetchErr);
    }

    const currentMap = new Map<string, Database['public']['Tables']['inventory_items']['Row']>();
    if (dbItems) {
      for (const it of dbItems) {
        currentMap.set(it.key.toLowerCase(), it);
      }
    }

    const updatedItemsList: Array<{ key: string; newStock: number }> = [];
    const movementsToInsert: Array<Database['public']['Tables']['inventory_movements']['Insert']> =
      [];

    // 2. Itera sobre cada item do lote
    for (const itemInput of items) {
      const key = itemInput.itemKey;
      const qtyToAdd = Math.abs(itemInput.quantity);
      if (qtyToAdd <= 0) continue;

      const existing = currentMap.get(key.toLowerCase());
      let previousStock = 0;
      let itemName = key;
      let itemUnit: 'kg' | 'litros' | 'unidades' = 'kg';

      if (existing) {
        previousStock = Number(existing.current_stock);
        itemName = existing.name;
        itemUnit = existing.unit;
      } else {
        const fallback = DEFAULT_SAMPLE_INVENTORY.find(
          (f) => f.key.toLowerCase() === key.toLowerCase(),
        );
        if (fallback) {
          previousStock = fallback.currentStock;
          itemName = fallback.name;
          itemUnit = fallback.unit;
        }
      }

      const newStock = Math.round((previousStock + qtyToAdd) * 100) / 100;

      // Upsert no inventory_items
      const upsertPayload: Database['public']['Tables']['inventory_items']['Insert'] = {
        tenant_id: tenantId,
        key: key,
        name: itemName,
        unit: itemUnit,
        current_stock: newStock,
        updated_at: new Date().toISOString(),
        ...(typeof itemInput.costPerUnit === 'number' && itemInput.costPerUnit > 0
          ? { cost_per_unit: itemInput.costPerUnit }
          : {}),
      };

      const { error: upsertErr } = await supabase
        .from('inventory_items')
        .upsert(upsertPayload, { onConflict: 'tenant_id,key' });

      if (upsertErr) {
        console.warn(`[Stock Batch Movements] Falha ao atualizar item ${key}:`, upsertErr);
      } else {
        updatedItemsList.push({ key, newStock });
      }

      // Prepara registro para o livro-razão (inventory_movements)
      movementsToInsert.push({
        tenant_id: tenantId,
        item_key: key,
        movement_type: movementType,
        quantity: qtyToAdd,
        previous_stock: previousStock,
        new_stock: newStock,
        cost_per_unit: typeof itemInput.costPerUnit === 'number' ? itemInput.costPerUnit : 0,
        notes: itemInput.notes || batchNotes,
        created_by: createdBy,
      });
    }

    // 3. Insere todos os movimentos no histórico em lote
    if (movementsToInsert.length > 0) {
      const { error: insertMovementsErr } = await supabase
        .from('inventory_movements')
        .insert(movementsToInsert);

      if (insertMovementsErr) {
        console.warn(
          '[Stock Batch Movements] Aviso ao gravar movimentos em lote:',
          insertMovementsErr,
        );
      }
    }

    return NextResponse.json({
      success: true,
      tenantId,
      updatedCount: updatedItemsList.length,
      updatedItems: updatedItemsList,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
