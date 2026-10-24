-- ==============================================================================
-- Migration: 00012_dynamic_pricing_storefront_integration.sql
-- Description:
--   1. Updates Row Level Security (RLS) on `public.dynamic_pricing_configs` and
--      `public.dynamic_pricing_events` to allow public/storefront customers (anon
--      and authenticated) to query active dynamic pricing promotions and peak
--      modulations for active tenants.
--   2. Grants full CRUD on dynamic pricing tables to tenant administrators and
--      operational staff (kitchen/attendant).
--   3. Seeds realistic minimum cost floor prices (`min_cost_price`) on products for
--      Tenants 1, 2, and 3 to ensure Floor Price Guardrails operate accurately.
--   4. Adds `dynamic_pricing_events` and `dynamic_pricing_configs` to the
--      `supabase_realtime` publication for instant cross-tab and client synchronization.
-- ==============================================================================

SET search_path TO public, extensions;

-- ------------------------------------------------------------------------------
-- 1. ROW LEVEL SECURITY (RLS) POLICIES FOR STOREFRONT AND ADMIN
-- ------------------------------------------------------------------------------

-- 1.1 `public.dynamic_pricing_configs`
ALTER TABLE public.dynamic_pricing_configs ENABLE ROW LEVEL SECURITY;

-- Allow public / storefront readers to view configuration of active tenants;
-- allow tenant staff to view own config; superadmin views all.
DROP POLICY IF EXISTS "dynamic_pricing_configs_select" ON public.dynamic_pricing_configs;
DROP POLICY IF EXISTS "dynamic_pricing_configs_select_policy" ON public.dynamic_pricing_configs;
CREATE POLICY "dynamic_pricing_configs_select_policy"
  ON public.dynamic_pricing_configs FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = dynamic_pricing_configs.tenant_id AND t.active = true)
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

-- Tenant admins and superadmins can manage (insert/update/delete) configs
DROP POLICY IF EXISTS "dynamic_pricing_configs_admin" ON public.dynamic_pricing_configs;
DROP POLICY IF EXISTS "dynamic_pricing_configs_admin_manage" ON public.dynamic_pricing_configs;
CREATE POLICY "dynamic_pricing_configs_admin_manage"
  ON public.dynamic_pricing_configs FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'superadmin'))
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'superadmin'))
    OR public.is_superadmin()
  );

-- 1.2 `public.dynamic_pricing_events`
ALTER TABLE public.dynamic_pricing_events ENABLE ROW LEVEL SECURITY;

-- Public / storefront customers can select ACTIVE events for active tenants;
-- Tenant staff can select all events for their tenant; superadmin can select all.
DROP POLICY IF EXISTS "dynamic_pricing_events_select" ON public.dynamic_pricing_events;
DROP POLICY IF EXISTS "dynamic_pricing_events_select_policy" ON public.dynamic_pricing_events;
CREATE POLICY "dynamic_pricing_events_select_policy"
  ON public.dynamic_pricing_events FOR SELECT
  USING (
    (status = 'ACTIVE' AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = dynamic_pricing_events.tenant_id AND t.active = true))
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

-- Tenant admins, attendants, and kitchen staff can manage events (publish, approve, resolve, expire)
DROP POLICY IF EXISTS "dynamic_pricing_events_admin" ON public.dynamic_pricing_events;
DROP POLICY IF EXISTS "dynamic_pricing_events_staff_manage" ON public.dynamic_pricing_events;
CREATE POLICY "dynamic_pricing_events_staff_manage"
  ON public.dynamic_pricing_events FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen', 'superadmin'))
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen', 'superadmin'))
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 2. SEED REALISTIC MINIMUM COST PRICES (min_cost_price) ON PRODUCTS
-- ------------------------------------------------------------------------------

-- Tenant 1 (Forneria Napoletana)
UPDATE public.products
SET min_cost_price = CASE
  WHEN id = '11111111-b001-0000-0000-000000000001' THEN 32.00 -- Margherita Verace D.O.C.
  WHEN id = '11111111-b001-0000-0000-000000000002' THEN 38.00 -- Diavola Calabrese
  WHEN id = '11111111-b001-0000-0000-000000000003' THEN 46.00 -- Quattro Formaggi Cremosi
  WHEN id = '11111111-b001-0000-0000-000000000004' THEN 36.00 -- Nutella com Morangos Frescos
  WHEN id = '11111111-b001-0000-0000-000000000005' THEN 9.00  -- Coca-Cola Original 2L
  ELSE min_cost_price
END,
updated_at = timezone('utc'::text, now())
WHERE tenant_id = '11111111-1111-1111-1111-111111111111';

-- Tenant 2 (Don Corleone)
UPDATE public.products
SET min_cost_price = CASE
  WHEN id = '22222222-b001-0000-0000-000000000001' THEN 36.00 -- Calabresa Imperial com Cebola Roxa
  WHEN id = '22222222-b001-0000-0000-000000000002' THEN 38.00 -- Frango Desfiado com Catupiry Original
  WHEN id = '22222222-b001-0000-0000-000000000003' THEN 44.00 -- Parma Crudo com Rúcula Selvagem
  WHEN id = '22222222-b001-0000-0000-000000000004' THEN 28.00 -- Calzone Siciliano Supremo
  WHEN id = '22222222-b001-0000-0000-000000000005' THEN 8.50  -- Guaraná Antarctica 2L
  ELSE min_cost_price
END,
updated_at = timezone('utc'::text, now())
WHERE tenant_id = '22222222-2222-2222-2222-222222222222';

-- Tenant 3 (Pizzaria Teste)
UPDATE public.products
SET min_cost_price = CASE
  WHEN id = '33333333-b001-0000-0000-000000000001' THEN 40.00 -- Calabresa Artesanal Acebolada (piso elevado p/ testar guardrail)
  WHEN id = '33333333-b001-0000-0000-000000000002' THEN 32.00 -- Marguerita Clássica
  WHEN id = '33333333-b001-0000-0000-000000000003' THEN 42.00 -- Portuguesa Completa
  WHEN id = '33333333-b001-0000-0000-000000000004' THEN 7.50  -- Guaraná Antarctica 2L
  ELSE min_cost_price
END,
updated_at = timezone('utc'::text, now())
WHERE tenant_id = '33333333-3333-3333-3333-333333333333';

-- Generic safety fallback: ensure any pizza or item with min_cost_price <= 0 gets a reasonable non-zero floor
UPDATE public.products
SET min_cost_price = CASE
  WHEN is_pizza = true THEN GREATEST(30.00, ROUND(COALESCE(base_price, 50.00) * 0.65, 2))
  ELSE GREATEST(6.00, ROUND(COALESCE(base_price, 12.00) * 0.60, 2))
END,
updated_at = timezone('utc'::text, now())
WHERE min_cost_price <= 0;

-- ------------------------------------------------------------------------------
-- 3. ENSURE SEEDED DYNAMIC PRICING CONFIGS EXIST FOR DEMO TENANTS
-- ------------------------------------------------------------------------------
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
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    40,
    0.20,
    15.00,
    45,
    '["Calabresa", "Marguerita", "Diavola"]'::jsonb,
    3.00,
    15,
    50,
    2.00,
    25,
    'AUTOMATIC'
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    40,
    0.20,
    15.00,
    45,
    '["Calabresa", "Frango", "Margherita"]'::jsonb,
    3.00,
    15,
    50,
    2.00,
    25,
    'AUTOMATIC'
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    40,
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
  )
ON CONFLICT (tenant_id) DO UPDATE SET
  nominal_capacity_per_hour = EXCLUDED.nominal_capacity_per_hour,
  idle_capacity_threshold = EXCLUDED.idle_capacity_threshold,
  idle_discount_percent = EXCLUDED.idle_discount_percent,
  idle_duration_minutes = EXCLUDED.idle_duration_minutes,
  idle_target_flavors = EXCLUDED.idle_target_flavors,
  idle_push_radius_km = EXCLUDED.idle_push_radius_km,
  peak_oven_threshold = EXCLUDED.peak_oven_threshold,
  peak_wait_minutes_threshold = EXCLUDED.peak_wait_minutes_threshold,
  peak_delivery_surcharge = EXCLUDED.peak_delivery_surcharge,
  peak_recovery_wait_threshold = EXCLUDED.peak_recovery_wait_threshold,
  promotion_mode = EXCLUDED.promotion_mode,
  updated_at = timezone('utc'::text, now());

-- ------------------------------------------------------------------------------
-- 4. REALTIME PUBLICATION SETUP
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = 'dynamic_pricing_events'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.dynamic_pricing_events;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = 'dynamic_pricing_configs'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.dynamic_pricing_configs;
    END IF;
  END IF;
END;
$$;
