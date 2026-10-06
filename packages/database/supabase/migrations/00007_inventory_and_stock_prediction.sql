-- ==============================================================================
-- Migration: 00007_inventory_and_stock_prediction.sql
-- Description: Inventory items and predictive stock weekly reports for white-label
--              pizzeria restaurants.
-- System: Pizzaria Platform
-- ==============================================================================

-- 1. Table: inventory_items (Stores registered raw material stock per tenant)
CREATE TABLE IF NOT EXISTS public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'litros', 'unidades')),
  current_stock NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  minimum_stock NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  cost_per_unit NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT unq_inventory_tenant_key UNIQUE (tenant_id, key)
);

CREATE INDEX IF NOT EXISTS idx_inventory_items_tenant ON public.inventory_items(tenant_id);

-- 2. Table: stock_prediction_reports (Stores executive reports and forecast records)
CREATE TABLE IF NOT EXISTS public.stock_prediction_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  projected_pizzas INTEGER NOT NULL,
  forecast_details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  comparison_items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  executive_summary TEXT NOT NULL,
  whatsapp_status TEXT NOT NULL DEFAULT 'pending' CHECK (whatsapp_status IN ('pending', 'sent', 'failed', 'not_configured')),
  whatsapp_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_stock_reports_tenant_created ON public.stock_prediction_reports(tenant_id, created_at DESC);

-- 3. Row Level Security (RLS)
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_prediction_reports ENABLE ROW LEVEL SECURITY;

-- 3.1 inventory_items RLS Policies
DROP POLICY IF EXISTS "inventory_items_tenant_isolation" ON public.inventory_items;
CREATE POLICY "inventory_items_tenant_isolation"
  ON public.inventory_items FOR ALL
  USING (
    tenant_id = (SELECT current_user_tenant_id()) OR is_superadmin()
  )
  WITH CHECK (
    tenant_id = (SELECT current_user_tenant_id()) OR is_superadmin()
  );

DROP POLICY IF EXISTS "inventory_items_service_role" ON public.inventory_items;
CREATE POLICY "inventory_items_service_role"
  ON public.inventory_items FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 3.2 stock_prediction_reports RLS Policies
DROP POLICY IF EXISTS "stock_reports_tenant_isolation" ON public.stock_prediction_reports;
CREATE POLICY "stock_reports_tenant_isolation"
  ON public.stock_prediction_reports FOR ALL
  USING (
    tenant_id = (SELECT current_user_tenant_id()) OR is_superadmin()
  )
  WITH CHECK (
    tenant_id = (SELECT current_user_tenant_id()) OR is_superadmin()
  );

DROP POLICY IF EXISTS "stock_reports_service_role" ON public.stock_prediction_reports;
CREATE POLICY "stock_reports_service_role"
  ON public.stock_prediction_reports FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 4. Initial Seed for Known Tenants (Tenant 1 & Tenant 2)
INSERT INTO public.inventory_items (tenant_id, key, name, unit, current_stock, minimum_stock, cost_per_unit)
VALUES
  -- Tenant 1: Forneria Napoletana
  ('11111111-1111-1111-1111-111111111111', 'cheese', 'Queijo Muçarela', 'kg', 25.00, 40.00, 38.50),
  ('11111111-1111-1111-1111-111111111111', 'flour', 'Farinha de Trigo Especial', 'kg', 30.00, 40.00, 5.20),
  ('11111111-1111-1111-1111-111111111111', 'sauce', 'Molho de Tomate San Marzano', 'litros', 12.00, 20.00, 8.50),
  ('11111111-1111-1111-1111-111111111111', 'boxes_total', 'Caixas de Papelão (Geral)', 'unidades', 95.00, 150.00, 2.80),
  ('11111111-1111-1111-1111-111111111111', 'calabresa', 'Calabresa Artesanal', 'kg', 6.50, 12.00, 29.90),
  ('11111111-1111-1111-1111-111111111111', 'bacon', 'Bacon em Cubos', 'kg', 3.00, 5.00, 34.00),

  -- Tenant 2: Don Corleone
  ('22222222-2222-2222-2222-222222222222', 'cheese', 'Queijo Muçarela', 'kg', 30.00, 40.00, 38.50),
  ('22222222-2222-2222-2222-222222222222', 'flour', 'Farinha de Trigo Especial', 'kg', 35.00, 40.00, 5.20),
  ('22222222-2222-2222-2222-222222222222', 'sauce', 'Molho de Tomate Temperado', 'litros', 15.00, 20.00, 8.50),
  ('22222222-2222-2222-2222-222222222222', 'boxes_total', 'Caixas de Papelão (Geral)', 'unidades', 110.00, 150.00, 2.80),
  ('22222222-2222-2222-2222-222222222222', 'calabresa', 'Calabresa Defumada', 'kg', 8.00, 12.00, 29.90)
ON CONFLICT (tenant_id, key) DO UPDATE SET
  name = EXCLUDED.name,
  unit = EXCLUDED.unit,
  current_stock = EXCLUDED.current_stock,
  minimum_stock = EXCLUDED.minimum_stock,
  cost_per_unit = EXCLUDED.cost_per_unit;
