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

interface NfeConfirmItem {
  itemKey: string;
  quantity: number;
  costPerUnit?: number;
  description: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      tenantId = '33333333-3333-3333-3333-333333333333',
      nfeKey,
      invoiceNumber,
      supplierName,
      supplierCnpj,
      issuedAt,
      totalAmount = 0,
      items = [],
      createdBy = 'Gerência Web (NF-e XML)',
    } = body as {
      tenantId?: string;
      nfeKey?: string;
      invoiceNumber?: string;
      supplierName?: string;
      supplierCnpj?: string;
      issuedAt?: string;
      totalAmount?: number;
      items?: NfeConfirmItem[];
      createdBy?: string;
    };

    if (!nfeKey || !invoiceNumber || !supplierName) {
      return NextResponse.json(
        { success: false, error: 'Parâmetros obrigatórios da NF-e ausentes.' },
        { status: 400 },
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Nenhum insumo confirmado para importação.' },
        { status: 400 },
      );
    }

    const supabase = getServerSupabase();

    // 1. Trava anti-duplicidade: confere se a chave já foi importada
    const { data: existing } = await supabase
      .from('nfe_imports')
      .select('id, created_at, imported_by')
      .eq('tenant_id', tenantId)
      .eq('nfe_key', nfeKey)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: `Esta Nota Fiscal (${nfeKey}) já foi importada anteriormente no sistema.`,
          alreadyImported: true,
        },
        { status: 409 },
      );
    }

    // 2. Busca estoque atual de todos os insumos do tenant
    const { data: dbItems } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('tenant_id', tenantId);

    const currentMap = new Map<string, Database['public']['Tables']['inventory_items']['Row']>();
    if (dbItems) {
      for (const it of dbItems) {
        currentMap.set(it.key.toLowerCase(), it);
      }
    }

    const updatedItemsList: Array<{ key: string; newStock: number }> = [];
    const movementsToInsert: Array<Database['public']['Tables']['inventory_movements']['Insert']> =
      [];

    // 3. Atualiza cada insumo selecionado no estoque
    for (const item of items) {
      const key = item.itemKey;
      const qtyToAdd = Math.abs(item.quantity);
      if (qtyToAdd <= 0) continue;

      const existingItem = currentMap.get(key.toLowerCase());
      let previousStock = 0;
      let itemName = key;
      let itemUnit: 'kg' | 'litros' | 'unidades' = 'kg';

      if (existingItem) {
        previousStock = Number(existingItem.current_stock);
        itemName = existingItem.name;
        itemUnit = existingItem.unit;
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

      // Upsert no inventory_items atualizando quantidade e custo unitário
      const upsertPayload: Database['public']['Tables']['inventory_items']['Insert'] = {
        tenant_id: tenantId,
        key: key,
        name: itemName,
        unit: itemUnit,
        current_stock: newStock,
        updated_at: new Date().toISOString(),
        ...(typeof item.costPerUnit === 'number' && item.costPerUnit > 0
          ? { cost_per_unit: item.costPerUnit }
          : {}),
      };

      const { error: upsertErr } = await supabase
        .from('inventory_items')
        .upsert(upsertPayload, { onConflict: 'tenant_id,key' });

      if (upsertErr) {
        console.warn(`[Stock NFe Confirm] Erro ao atualizar item ${key}:`, upsertErr);
      } else {
        updatedItemsList.push({ key, newStock });
      }

      // Prepara o registro no livro-razão (inventory_movements)
      movementsToInsert.push({
        tenant_id: tenantId,
        item_key: key,
        movement_type: 'PURCHASE_IN',
        quantity: qtyToAdd,
        previous_stock: previousStock,
        new_stock: newStock,
        cost_per_unit: typeof item.costPerUnit === 'number' ? item.costPerUnit : 0,
        notes: `NF-e ${invoiceNumber} • ${supplierName}`,
        nfe_key: nfeKey,
        invoice_number: invoiceNumber,
        created_by: createdBy,
      });
    }

    // 4. Insere as movimentações no livro-razão
    if (movementsToInsert.length > 0) {
      await supabase.from('inventory_movements').insert(movementsToInsert);
    }

    // 5. Registra o histórico da NF-e em nfe_imports para auditoria e controle de duplicidade
    const nfeImportPayload: Database['public']['Tables']['nfe_imports']['Insert'] = {
      tenant_id: tenantId,
      nfe_key: nfeKey,
      invoice_number: invoiceNumber,
      supplier_name: supplierName,
      supplier_cnpj: supplierCnpj || null,
      issued_at: issuedAt || null,
      total_amount: totalAmount,
      items_count: updatedItemsList.length,
      imported_by: createdBy,
    };

    await supabase.from('nfe_imports').insert(nfeImportPayload);

    return NextResponse.json({
      success: true,
      tenantId,
      nfeKey,
      invoiceNumber,
      supplierName,
      updatedCount: updatedItemsList.length,
      updatedItems: updatedItemsList,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
