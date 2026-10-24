-- ==============================================================================
-- Migration: 00011_pizza_crusts_and_pricing_sync.sql
-- Description:
--   1. Creates `public.pizza_crusts` table for multi-tenant management of pizza
--      stuffed crusts and dough options (replacing hardcoded DEFAULT_CRUST_OPTIONS).
--   2. Configures Row Level Security (RLS) policies on `public.pizza_crusts` for
--      public storefront reading and tenant admin/staff management.
--   3. Seeds default crust options for all existing tenants.
--   4. Synchronizes `public.products.base_price` and `public.pizza_flavors.additional_price`
--      with `public.pizza_sizes.base_price` and installs triggers to keep them in sync.
-- ==============================================================================

SET search_path TO public, extensions;

-- ------------------------------------------------------------------------------
-- 1. CREATE TABLE public.pizza_crusts
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pizza_crusts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  additional_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (additional_price >= 0),
  is_default BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_pizza_crusts_tenant_name UNIQUE (tenant_id, name)
);

CREATE INDEX IF NOT EXISTS idx_pizza_crusts_tenant_active
  ON public.pizza_crusts(tenant_id, active, sort_order);

DROP TRIGGER IF EXISTS trg_pizza_crusts_updated_at ON public.pizza_crusts;
CREATE TRIGGER trg_pizza_crusts_updated_at
  BEFORE UPDATE ON public.pizza_crusts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 2. ROW LEVEL SECURITY (RLS) FOR public.pizza_crusts
-- ------------------------------------------------------------------------------
ALTER TABLE public.pizza_crusts ENABLE ROW LEVEL SECURITY;

-- Public/Customers read active crusts of active tenants; tenant staff reads own; superadmin reads all
DROP POLICY IF EXISTS "pizza_crusts_select_policy" ON public.pizza_crusts;
CREATE POLICY "pizza_crusts_select_policy"
  ON public.pizza_crusts FOR SELECT
  USING (
    (active = true AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = pizza_crusts.tenant_id AND t.active = true))
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

-- Tenant admin and superadmin full CRUD on own tenant crusts
DROP POLICY IF EXISTS "pizza_crusts_admin_manage" ON public.pizza_crusts;
CREATE POLICY "pizza_crusts_admin_manage"
  ON public.pizza_crusts FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- Operational staff (tenant_admin, attendant, kitchen) can update crust availability/price on own tenant
DROP POLICY IF EXISTS "pizza_crusts_staff_update" ON public.pizza_crusts;
CREATE POLICY "pizza_crusts_staff_update"
  ON public.pizza_crusts FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen')
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen')
  );

-- ------------------------------------------------------------------------------
-- 3. SEED DEFAULT CRUST OPTIONS FOR ALL EXISTING TENANTS
-- ------------------------------------------------------------------------------
INSERT INTO public.pizza_crusts (tenant_id, slug, name, additional_price, is_default, sort_order, active)
SELECT
  t.id,
  c.slug,
  c.name,
  c.additional_price,
  c.is_default,
  c.sort_order,
  true
FROM public.tenants t
CROSS JOIN (
  VALUES
    ('traditional', 'Massa Tradicional (Sem borda recheada)', 0.00::numeric(10,2), true, 1),
    ('stuffed_catupiry', 'Borda Recheada de Catupiry Original', 10.00::numeric(10,2), false, 2),
    ('stuffed_cheddar', 'Borda Recheada de Cheddar Cremoso', 10.00::numeric(10,2), false, 3),
    ('stuffed_chocolate', 'Borda Recheada de Chocolate ao Leite', 12.00::numeric(10,2), false, 4)
) AS c(slug, name, additional_price, is_default, sort_order)
ON CONFLICT (tenant_id, name) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 4. SYNCHRONIZE EXISTING PIZZA PRICES (products <-> pizza_flavors <-> pizza_sizes)
-- ------------------------------------------------------------------------------

-- 4.1 Ensure every pizza product has a linked row in public.pizza_flavors
INSERT INTO public.pizza_flavors (tenant_id, product_id, additional_price, active)
SELECT
  p.tenant_id,
  p.id,
  GREATEST(
    0.00,
    COALESCE(p.base_price, 0.00) - COALESCE(
      (
        SELECT MIN(ps.base_price)
        FROM public.pizza_sizes ps
        WHERE ps.tenant_id = p.tenant_id AND ps.active = true
      ),
      38.00
    )
  ),
  p.active
FROM public.products p
WHERE p.is_pizza = true
ON CONFLICT (tenant_id, product_id) DO NOTHING;

-- 4.2 Update products.base_price for all pizzas so Admin and Storefront match 100%
UPDATE public.products p
SET
  base_price = COALESCE(
    (
      SELECT MIN(ps.base_price)
      FROM public.pizza_sizes ps
      WHERE ps.tenant_id = p.tenant_id AND ps.active = true
    ),
    38.00
  ) + COALESCE(pf.additional_price, 0.00),
  updated_at = timezone('utc'::text, now())
FROM public.pizza_flavors pf
WHERE p.id = pf.product_id
  AND p.tenant_id = pf.tenant_id
  AND p.is_pizza = true;

-- ------------------------------------------------------------------------------
-- 5. AUTOMATIC SYNCHRONIZATION TRIGGERS FOR PIZZA PRICING
-- ------------------------------------------------------------------------------

-- 5.1 When a pizza product is inserted or updated in `public.products`,
--     sync `public.pizza_flavors.additional_price` and normalize `base_price`.
CREATE OR REPLACE FUNCTION public.sync_pizza_flavor_from_product()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_min_size_price NUMERIC(10, 2);
  v_additional_price NUMERIC(10, 2);
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF NEW.is_pizza = true THEN
    SELECT COALESCE(MIN(ps.base_price), 38.00)
      INTO v_min_size_price
      FROM public.pizza_sizes ps
     WHERE ps.tenant_id = NEW.tenant_id
       AND ps.active = true;

    IF NEW.base_price IS NOT NULL AND NEW.base_price >= v_min_size_price THEN
      v_additional_price := ROUND(NEW.base_price - v_min_size_price, 2);
    ELSE
      SELECT COALESCE(pf.additional_price, 0.00)
        INTO v_additional_price
        FROM public.pizza_flavors pf
       WHERE pf.tenant_id = NEW.tenant_id
         AND pf.product_id = NEW.id;

      v_additional_price := COALESCE(v_additional_price, 0.00);
    END IF;

    INSERT INTO public.pizza_flavors (tenant_id, product_id, additional_price, active)
    VALUES (NEW.tenant_id, NEW.id, v_additional_price, NEW.active)
    ON CONFLICT (tenant_id, product_id) DO UPDATE SET
      additional_price = EXCLUDED.additional_price,
      active = EXCLUDED.active,
      updated_at = timezone('utc'::text, now());

    -- Ensure products.base_price reflects the true starting price (min_size + additional)
    IF NEW.base_price IS DISTINCT FROM (v_min_size_price + v_additional_price) THEN
      UPDATE public.products
         SET base_price = v_min_size_price + v_additional_price
       WHERE id = NEW.id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_pizza_flavor_from_product ON public.products;
CREATE TRIGGER trg_sync_pizza_flavor_from_product
  AFTER INSERT OR UPDATE OF base_price, is_pizza, active ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_pizza_flavor_from_product();

-- 5.2 When `public.pizza_flavors` or `public.pizza_sizes` changes,
--     recalculate `public.products.base_price` for the affected pizza(s).
CREATE OR REPLACE FUNCTION public.sync_product_price_from_flavor()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_min_size_price NUMERIC(10, 2);
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(MIN(ps.base_price), 38.00)
    INTO v_min_size_price
    FROM public.pizza_sizes ps
   WHERE ps.tenant_id = NEW.tenant_id
     AND ps.active = true;

  UPDATE public.products
     SET base_price = v_min_size_price + NEW.additional_price,
         updated_at = timezone('utc'::text, now())
   WHERE id = NEW.product_id
     AND tenant_id = NEW.tenant_id
     AND is_pizza = true;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_product_price_from_flavor ON public.pizza_flavors;
CREATE TRIGGER trg_sync_product_price_from_flavor
  AFTER INSERT OR UPDATE OF additional_price, active ON public.pizza_flavors
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_product_price_from_flavor();

CREATE OR REPLACE FUNCTION public.sync_product_prices_from_size()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id UUID;
  v_min_size_price NUMERIC(10, 2);
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_tenant_id := COALESCE(NEW.tenant_id, OLD.tenant_id);

  SELECT COALESCE(MIN(ps.base_price), 38.00)
    INTO v_min_size_price
    FROM public.pizza_sizes ps
   WHERE ps.tenant_id = v_tenant_id
     AND ps.active = true;

  UPDATE public.products p
     SET base_price = v_min_size_price + COALESCE(pf.additional_price, 0.00),
         updated_at = timezone('utc'::text, now())
    FROM public.pizza_flavors pf
   WHERE p.id = pf.product_id
     AND p.tenant_id = v_tenant_id
     AND p.is_pizza = true;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_product_prices_from_size ON public.pizza_sizes;
CREATE TRIGGER trg_sync_product_prices_from_size
  AFTER INSERT OR UPDATE OF base_price, active OR DELETE ON public.pizza_sizes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_product_prices_from_size();
