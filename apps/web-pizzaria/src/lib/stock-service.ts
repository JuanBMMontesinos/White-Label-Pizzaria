import { DEFAULT_SAMPLE_INVENTORY, type CurrentStockItem } from '@pizzaria/ai-engine';
import type { ParsedNfeData } from './nfe-parser';

export type MovementType =
  'PURCHASE_IN' | 'MANUAL_ENTRY' | 'LOSS' | 'INVENTORY_COUNT' | 'SALE_DEDUCTION';

export interface StockMovementRecord {
  id?: string;
  tenant_id: string;
  item_key: string;
  movement_type: MovementType;
  quantity: number;
  previous_stock: number;
  new_stock: number;
  cost_per_unit?: number;
  notes?: string | null;
  created_by?: string;
  created_at?: string;
}

export interface RecordMovementPayload {
  tenantId: string;
  itemKey: string;
  movementType: MovementType;
  quantity: number;
  costPerUnit?: number;
  notes?: string;
  createdBy?: string;
}

export async function fetchTenantInventory(tenantId: string): Promise<CurrentStockItem[]> {
  try {
    const res = await fetch(`/api/v1/stock/inventory?tenantId=${encodeURIComponent(tenantId)}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    });

    if (!res.ok) {
      console.warn('[StockService] Erro na resposta de inventory:', res.status);
      return DEFAULT_SAMPLE_INVENTORY;
    }

    const data = await res.json();
    if (data.success && Array.isArray(data.items)) {
      return data.items;
    }
  } catch (err) {
    console.warn('[StockService] Falha de rede ao buscar estoque:', err);
  }

  return DEFAULT_SAMPLE_INVENTORY;
}

export async function recordStockMovement(
  payload: RecordMovementPayload,
): Promise<{ success: boolean; newStock?: number; error?: string }> {
  try {
    const res = await fetch('/api/v1/stock/movements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (res.ok && data.success) {
      return { success: true, newStock: data.newStock };
    }

    return { success: false, error: data.error || 'Erro ao registrar movimentação.' };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export interface BatchMovementItem {
  itemKey: string;
  quantity: number;
  costPerUnit?: number;
  notes?: string;
}

export interface RecordBatchMovementsPayload {
  tenantId: string;
  items: BatchMovementItem[];
  movementType?: MovementType;
  batchNotes?: string;
  createdBy?: string;
}

export async function recordBatchStockMovements(payload: RecordBatchMovementsPayload): Promise<{
  success: boolean;
  updatedItems?: Array<{ key: string; newStock: number }>;
  updatedCount?: number;
  error?: string;
}> {
  try {
    const res = await fetch('/api/v1/stock/movements/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (res.ok && data.success) {
      return {
        success: true,
        updatedItems: data.updatedItems,
        updatedCount: data.updatedCount,
      };
    }

    return {
      success: false,
      error: data.error || 'Erro ao registrar movimentações em lote.',
    };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function fetchStockMovements(
  tenantId: string,
  limit: number = 20,
): Promise<StockMovementRecord[]> {
  try {
    const res = await fetch(
      `/api/v1/stock/movements?tenantId=${encodeURIComponent(tenantId)}&limit=${limit}`,
      {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      },
    );

    if (!res.ok) return [];

    const data = await res.json();
    if (data.success && Array.isArray(data.movements)) {
      return data.movements;
    }
  } catch (err) {
    console.warn('[StockService] Falha ao buscar histórico de movimentações:', err);
  }

  return [];
}

export interface ConfirmNfePayload {
  tenantId: string;
  nfeKey: string;
  invoiceNumber: string;
  supplierName: string;
  supplierCnpj?: string;
  issuedAt?: string;
  totalAmount: number;
  items: Array<{
    itemKey: string;
    quantity: number;
    costPerUnit?: number;
    description: string;
  }>;
  createdBy?: string;
}

export async function parseNfeXmlRemote(
  xml: string,
  tenantId: string,
): Promise<{
  success: boolean;
  data?: ParsedNfeData;
  alreadyImported?: boolean;
  previousImport?: {
    importedAt: string;
    importedBy: string;
    invoiceNumber: string;
    supplierName: string;
  } | null;
  error?: string;
}> {
  try {
    const res = await fetch('/api/v1/stock/nfe/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ xml, tenantId }),
    });

    const json = await res.json();
    if (res.ok && json.success) {
      return json;
    }

    return {
      success: false,
      error: json.error || 'Erro ao processar arquivo XML da NF-e.',
    };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function confirmNfeImport(payload: ConfirmNfePayload): Promise<{
  success: boolean;
  updatedItems?: Array<{ key: string; newStock: number }>;
  updatedCount?: number;
  error?: string;
}> {
  try {
    const res = await fetch('/api/v1/stock/nfe/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const json = await res.json();
    if (res.ok && json.success) {
      return json;
    }

    return {
      success: false,
      error: json.error || 'Erro ao confirmar importação da NF-e.',
    };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
