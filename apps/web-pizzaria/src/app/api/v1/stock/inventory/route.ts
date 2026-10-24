import { NextResponse, type NextRequest } from 'next/server';
import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js';
import type { Database } from '@pizzaria/database';
import { DEFAULT_SAMPLE_INVENTORY, type CurrentStockItem } from '@pizzaria/ai-engine';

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

    const supabase = getServerSupabase();
    const { data, error } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('tenant_id', tenantId);

    if (error) {
      console.warn('[Stock API] Erro ao buscar inventory_items no banco:', error);
      return NextResponse.json({
        success: true,
        tenantId,
        items: DEFAULT_SAMPLE_INVENTORY,
        isFallback: true,
      });
    }

    if (!data || data.length === 0) {
      return NextResponse.json({
        success: true,
        tenantId,
        items: DEFAULT_SAMPLE_INVENTORY,
        isFallback: true,
      });
    }

    const dbMap = new Map<string, (typeof data)[number]>();
    for (const item of data) {
      dbMap.set(item.key.toLowerCase(), item);
    }

    // Garante que todos os insumos canônicos estejam presentes, mesclando DB e defaults
    const combinedItems: CurrentStockItem[] = DEFAULT_SAMPLE_INVENTORY.map((fallback) => {
      const dbItem = dbMap.get(fallback.key.toLowerCase());
      if (dbItem) {
        return {
          key: dbItem.key,
          name: dbItem.name,
          unit: dbItem.unit as 'kg' | 'litros' | 'unidades',
          currentStock: Number(dbItem.current_stock),
          minimumStock: Number(dbItem.minimum_stock),
          costPerUnit: Number(dbItem.cost_per_unit),
        };
      }
      return fallback;
    });

    return NextResponse.json({
      success: true,
      tenantId,
      items: combinedItems,
      isFallback: false,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: (err as Error).message, items: DEFAULT_SAMPLE_INVENTORY },
      { status: 500 },
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      tenantId = '33333333-3333-3333-3333-333333333333',
      key,
      currentStock,
      costPerUnit,
    } = body;

    if (!key || typeof currentStock !== 'number') {
      return NextResponse.json(
        { success: false, error: 'Campos key e currentStock são obrigatórios.' },
        { status: 400 },
      );
    }

    const supabase = getServerSupabase();
    const updatePayload: Database['public']['Tables']['inventory_items']['Update'] = {
      current_stock: currentStock,
      updated_at: new Date().toISOString(),
      ...(typeof costPerUnit === 'number' ? { cost_per_unit: costPerUnit } : {}),
    };

    const { error } = await supabase
      .from('inventory_items')
      .update(updatePayload)
      .eq('tenant_id', tenantId)
      .eq('key', key);

    if (error) {
      console.warn('[Stock API] Erro ao atualizar inventory_items:', error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      tenantId,
      key,
      currentStock,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
