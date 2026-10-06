-- ==============================================================================
-- Migration: 00008_dynamic_pricing_and_peak_management.sql
-- Description: Dynamic pricing configs, flash sales, peak modulation and
--              minimum cost floor price protection for pizzeria tenants.
-- System: Pizzaria Platform
-- ==============================================================================

-- 1. Extend products table with min_cost_price for floor price guardrail
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS min_cost_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

-- 2. Table: dynamic_pricing_configs (Per-tenant dynamic pricing and peak parameters)
CREATE TABLE IF NOT EXISTS public.dynamic_pricing_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  nominal_capacity_per_hour INTEGER NOT NULL DEFAULT 40 CHECK (nominal_capacity_per_hour > 0),
  idle_capacity_threshold NUMERIC(4, 2) NOT NULL DEFAULT 0.20 CHECK (idle_capacity_threshold > 0 AND idle_capacity_threshold <= 1.0),
  idle_discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 15.00 CHECK (idle_discount_percent >= 0 AND idle_discount_percent <= 90),
  idle_duration_minutes INTEGER NOT NULL DEFAULT 45 CHECK (idle_duration_minutes > 0),
  idle_target_flavors JSONB NOT NULL DEFAULT '["Calabresa", "Marguerita"]'::jsonb,
  idle_push_radius_km NUMERIC(5, 2) NOT NULL DEFAULT 3.00 CHECK (idle_push_radius_km > 0),
  peak_oven_threshold INTEGER NOT NULL DEFAULT 15 CHECK (peak_oven_threshold > 0),
  peak_wait_minutes_threshold INTEGER NOT NULL DEFAULT 50 CHECK (peak_wait_minutes_threshold > 0),
  peak_delivery_surcharge NUMERIC(10, 2) NOT NULL DEFAULT 2.00 CHECK (peak_delivery_surcharge >= 0),
  peak_recovery_wait_threshold INTEGER NOT NULL DEFAULT 25 CHECK (peak_recovery_wait_threshold > 0),
  promotion_mode TEXT NOT NULL DEFAULT 'AUTOMATIC' CHECK (promotion_mode IN ('AUTOMATIC', 'MANAGER_APPROVAL')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT unq_dynamic_pricing_tenant UNIQUE (tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_dynamic_pricing_configs_tenant ON public.dynamic_pricing_configs(tenant_id);

-- 3. Table: dynamic_pricing_events (Audit log and active state for flash sales and peak events)
CREATE TABLE IF NOT EXISTS public.dynamic_pricing_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('FLASH_SALE_IDLE', 'PEAK_MODULATION', 'PEAK_RECOVERY', 'FLASH_SALE_EXPIRED')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PENDING_APPROVAL', 'ACTIVE', 'EXPIRED', 'RESOLVED', 'REJECTED')),
  metrics_snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  discount_percent NUMERIC(5, 2) DEFAULT NULL,
  delivery_surcharge NUMERIC(10, 2) DEFAULT NULL,
  added_wait_minutes INTEGER DEFAULT NULL,
  activated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  expires_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_dynamic_pricing_events_tenant_active ON public.dynamic_pricing_events(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_dynamic_pricing_events_expires ON public.dynamic_pricing_events(expires_at) WHERE status = 'ACTIVE';

-- 4. Row Level Security (RLS)
ALTER TABLE public.dynamic_pricing_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_pricing_events ENABLE ROW LEVEL SECURITY;

-- 4.1 dynamic_pricing_configs RLS
DROP POLICY IF EXISTS "dynamic_pricing_configs_select" ON public.dynamic_pricing_configs;
CREATE POLICY "dynamic_pricing_configs_select"
  ON public.dynamic_pricing_configs FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    OR public.current_user_role() = 'superadmin'
  );

DROP POLICY IF EXISTS "dynamic_pricing_configs_admin" ON public.dynamic_pricing_configs;
CREATE POLICY "dynamic_pricing_configs_admin"
  ON public.dynamic_pricing_configs FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'superadmin'))
    OR public.current_user_role() = 'superadmin'
  );

-- 4.2 dynamic_pricing_events RLS
DROP POLICY IF EXISTS "dynamic_pricing_events_select" ON public.dynamic_pricing_events;
CREATE POLICY "dynamic_pricing_events_select"
  ON public.dynamic_pricing_events FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    OR public.current_user_role() = 'superadmin'
  );

DROP POLICY IF EXISTS "dynamic_pricing_events_admin" ON public.dynamic_pricing_events;
CREATE POLICY "dynamic_pricing_events_admin"
  ON public.dynamic_pricing_events FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen', 'superadmin'))
    OR public.current_user_role() = 'superadmin'
  );

-- 5. Seed default configs for existing demo tenants if they exist
INSERT INTO public.dynamic_pricing_configs (
  tenant_id,
  nominal_capacity_per_hour,
  idle_capacity_threshold,
  idle_discount_percent,
  idle_duration_minutes,
  idle_target_flavors,
  idle_push_radius_km,
  peak_oven_threshold,
  peak_wait_minutes_threshold,
  peak_delivery_surcharge,
  peak_recovery_wait_threshold,
  promotion_mode
)
SELECT
  id,
  45,
  0.20,
  15.00,
  45,
  '["Calabresa", "Marguerita"]'::jsonb,
  3.00,
  15,
  50,
  2.00,
  25,
  'AUTOMATIC'
FROM public.tenants
ON CONFLICT (tenant_id) DO NOTHING;
