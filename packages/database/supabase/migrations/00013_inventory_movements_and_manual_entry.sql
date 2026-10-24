-- ==============================================================================
-- Migration: 00013_inventory_movements_and_manual_entry.sql
-- Description: Inventory movements ledger (entries, purchases, losses and counts)
--              and complete seed for all BOM raw materials.
-- System: Pizzaria Platform
-- ==============================================================================

-- 1. Table: inventory_movements (Audit ledger of every stock change)
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  movement_type TEXT NOT NULL CHECK (
    movement_type IN ('PURCHASE_IN', 'MANUAL_ENTRY', 'LOSS', 'INVENTORY_COUNT', 'SALE_DEDUCTION')
  ),
  quantity NUMERIC(10, 2) NOT NULL,
  previous_stock NUMERIC(10, 2) NOT NULL,
  new_stock NUMERIC(10, 2) NOT NULL,
  cost_per_unit NUMERIC(10, 2) DEFAULT 0.00,
  notes TEXT,
  created_by TEXT DEFAULT 'Gerência',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Indexes for performance and reporting
CREATE INDEX IF NOT EXISTS idx_inventory_movements_tenant_date 
  ON public.inventory_movements(tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_tenant_item 
  ON public.inventory_movements(tenant_id, item_key);

-- 3. Row Level Security (RLS)
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "inventory_movements_tenant_isolation" ON public.inventory_movements;
CREATE POLICY "inventory_movements_tenant_isolation"
  ON public.inventory_movements FOR ALL
  USING (
    tenant_id = (SELECT current_user_tenant_id()) OR is_superadmin()
  )
  WITH CHECK (
    tenant_id = (SELECT current_user_tenant_id()) OR is_superadmin()
  );

DROP POLICY IF EXISTS "inventory_movements_service_role" ON public.inventory_movements;
CREATE POLICY "inventory_movements_service_role"
  ON public.inventory_movements FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 4. Complete Seed: Ensure all canonical BOM items exist for known tenants
-- Tenant 1: Forneria Napoletana (11111111-1111-1111-1111-111111111111)
-- Tenant 2: Don Corleone (22222222-2222-2222-2222-222222222222)
-- Tenant 3: Pizzaria Teste (33333333-3333-3333-3333-333333333333)

INSERT INTO public.inventory_items (tenant_id, key, name, unit, current_stock, minimum_stock, cost_per_unit)
VALUES
  -- Tenant 1 additional items
  ('11111111-1111-1111-1111-111111111111', 'catupiry', 'Requeijão Catupiry', 'kg', 4.00, 8.00, 32.50),
  ('11111111-1111-1111-1111-111111111111', 'frango', 'Frango Desfiado', 'kg', 5.00, 10.00, 22.00),

  -- Tenant 2 additional items
  ('22222222-2222-2222-2222-222222222222', 'bacon', 'Bacon em Cubos', 'kg', 4.00, 6.00, 34.00),
  ('22222222-2222-2222-2222-222222222222', 'catupiry', 'Requeijão Catupiry', 'kg', 5.00, 8.00, 32.50),
  ('22222222-2222-2222-2222-222222222222', 'frango', 'Frango Desfiado', 'kg', 6.00, 10.00, 22.00),

  -- Tenant 3 (Pizzaria Teste) complete canonical items
  ('33333333-3333-3333-3333-333333333333', 'cheese', 'Queijo Muçarela', 'kg', 25.00, 40.00, 38.50),
  ('33333333-3333-3333-3333-333333333333', 'flour', 'Farinha de Trigo Especial', 'kg', 30.00, 40.00, 5.20),
  ('33333333-3333-3333-3333-333333333333', 'sauce', 'Molho de Tomate Artesanal', 'litros', 12.00, 20.00, 8.50),
  ('33333333-3333-3333-3333-333333333333', 'boxes_total', 'Caixas de Papelão (Geral)', 'unidades', 95.00, 150.00, 2.80),
  ('33333333-3333-3333-3333-333333333333', 'calabresa', 'Calabresa Fatiada', 'kg', 6.50, 12.00, 29.90),
  ('33333333-3333-3333-3333-333333333333', 'bacon', 'Bacon em Cubos', 'kg', 3.00, 5.00, 34.00),
  ('33333333-3333-3333-3333-333333333333', 'catupiry', 'Requeijão Catupiry', 'kg', 4.00, 8.00, 32.50),
  ('33333333-3333-3333-3333-333333333333', 'frango', 'Frango Desfiado', 'kg', 5.00, 10.00, 22.00)
ON CONFLICT (tenant_id, key) DO UPDATE SET
  name = EXCLUDED.name,
  unit = EXCLUDED.unit,
  minimum_stock = EXCLUDED.minimum_stock,
  cost_per_unit = EXCLUDED.cost_per_unit;
