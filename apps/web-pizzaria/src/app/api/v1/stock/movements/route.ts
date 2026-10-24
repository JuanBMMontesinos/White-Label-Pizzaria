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

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tenantId = searchParams.get('tenantId') || '33333333-3333-3333-3333-333333333333';
    const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') || 20)));

    const supabase = getServerSupabase();
    const { data, error } = await supabase
      .from('inventory_movements')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.warn('[Stock Movements API] Erro ao buscar inventory_movements:', error);
      return NextResponse.json({
        success: true,
        tenantId,
        movements: [],
      });
    }

    return NextResponse.json({
      success: true,
      tenantId,
      movements: data || [],
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      tenantId = '33333333-3333-3333-3333-333333333333',
      itemKey,
      movementType = 'PURCHASE_IN',
      quantity,
      costPerUnit,
      notes,
      createdBy = 'Gerência',
    } = body;

    if (!itemKey || typeof quantity !== 'number' || isNaN(quantity)) {
      return NextResponse.json(
        { success: false, error: 'Campos itemKey e quantity numérica são obrigatórios.' },
        { status: 400 },
      );
    }

    const supabase = getServerSupabase();

    // 1. Busca estoque atual do insumo
    const { data: currentItem, error: fetchErr } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('key', itemKey)
      .maybeSingle();

    if (fetchErr) {
      console.warn('[Stock Movements API] Erro ao buscar item existente:', fetchErr);
    }

    // Fallback de saldo caso não exista no DB
    let previousStock = 0;
    let itemName = itemKey;
    let itemUnit: 'kg' | 'litros' | 'unidades' = 'kg';

    if (currentItem) {
      previousStock = Number(currentItem.current_stock);
      itemName = currentItem.name;
      itemUnit = currentItem.unit;
    } else {
      const fallback = DEFAULT_SAMPLE_INVENTORY.find(
        (i) => i.key.toLowerCase() === itemKey.toLowerCase(),
      );
      if (fallback) {
        previousStock = fallback.currentStock;
        itemName = fallback.name;
        itemUnit = fallback.unit;
      }
    }

    // 2. Calcula novo saldo baseado no tipo de movimentação
    let newStock = previousStock;
    const absQty = Math.abs(quantity);

    switch (movementType) {
      case 'INVENTORY_COUNT':
        newStock = Math.max(0, quantity);
        break;
      case 'LOSS':
      case 'SALE_DEDUCTION':
        newStock = Math.max(0, previousStock - absQty);
        break;
      case 'PURCHASE_IN':
      case 'MANUAL_ENTRY':
      default:
        newStock = previousStock + absQty;
        break;
    }

    // Arredondamento para 2 casas decimais
    newStock = Math.round(newStock * 100) / 100;

    // 3. Atualiza ou insere o saldo em inventory_items
    const upsertItemPayload: Database['public']['Tables']['inventory_items']['Insert'] = {
      tenant_id: tenantId,
      key: itemKey,
      name: itemName,
      unit: itemUnit,
      current_stock: newStock,
      updated_at: new Date().toISOString(),
      ...(typeof costPerUnit === 'number' && costPerUnit > 0 ? { cost_per_unit: costPerUnit } : {}),
    };

    const { error: updateErr } = await supabase
      .from('inventory_items')
      .upsert(upsertItemPayload, { onConflict: 'tenant_id,key' });

    if (updateErr) {
      console.warn('[Stock Movements API] Erro ao atualizar inventory_items:', updateErr);
      return NextResponse.json({ success: false, error: updateErr.message }, { status: 500 });
    }

    // 4. Grava o evento na tabela de histórico de movimentações (Ledger)
    const movementInsertPayload: Database['public']['Tables']['inventory_movements']['Insert'] = {
      tenant_id: tenantId,
      item_key: itemKey,
      movement_type: movementType,
      quantity: movementType === 'LOSS' || movementType === 'SALE_DEDUCTION' ? -absQty : absQty,
      previous_stock: previousStock,
      new_stock: newStock,
      cost_per_unit: typeof costPerUnit === 'number' ? costPerUnit : 0,
      notes: notes || null,
      created_by: createdBy,
    };

    const { data: movementRecord, error: movementErr } = await supabase
      .from('inventory_movements')
      .insert(movementInsertPayload)
      .select()
      .maybeSingle();

    if (movementErr) {
      console.warn('[Stock Movements API] Aviso ao inserir inventory_movements:', movementErr);
    }

    return NextResponse.json({
      success: true,
      tenantId,
      itemKey,
      previousStock,
      newStock,
      movement: movementRecord || movementInsertPayload,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
