-- ==============================================================================
-- Migration: 00014_nfe_import_and_movement_keys.sql
-- Description: NF-e (Nota Fiscal Eletrônica) ledger, duplicate prevention
--              and audit tracking for automatic stock entries.
-- System: Pizzaria Platform
-- ==============================================================================

-- 1. Extend inventory_movements with fiscal reference columns
ALTER TABLE public.inventory_movements
  ADD COLUMN IF NOT EXISTS nfe_key VARCHAR(44),
  ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(20);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_nfe
  ON public.inventory_movements(tenant_id, nfe_key);

-- 2. Table: nfe_imports (Tracks imported invoices to prevent duplicate entries)
CREATE TABLE IF NOT EXISTS public.nfe_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  nfe_key VARCHAR(44) NOT NULL,
  invoice_number VARCHAR(20) NOT NULL,
  supplier_name TEXT NOT NULL,
  supplier_cnpj VARCHAR(20),
  issued_at TIMESTAMPTZ,
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  items_count INTEGER NOT NULL DEFAULT 0,
  xml_raw TEXT,
  imported_by TEXT DEFAULT 'Gerência',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT unq_nfe_tenant_key UNIQUE (tenant_id, nfe_key)
);

CREATE INDEX IF NOT EXISTS idx_nfe_imports_tenant_date
  ON public.nfe_imports(tenant_id, created_at DESC);

-- 3. Row Level Security (RLS)
ALTER TABLE public.nfe_imports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "nfe_imports_tenant_isolation" ON public.nfe_imports;
CREATE POLICY "nfe_imports_tenant_isolation"
  ON public.nfe_imports FOR ALL
  USING (
    tenant_id = (SELECT current_user_tenant_id()) OR is_superadmin()
  )
  WITH CHECK (
    tenant_id = (SELECT current_user_tenant_id()) OR is_superadmin()
  );

DROP POLICY IF EXISTS "nfe_imports_service_role" ON public.nfe_imports;
CREATE POLICY "nfe_imports_service_role"
  ON public.nfe_imports FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
