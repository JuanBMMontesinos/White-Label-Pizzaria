-- ==============================================================================
-- Migration: 00009_tenant_customers_and_oauth_fix.sql
-- Description:
--   1. Relaxes chk_profile_tenant on public.profiles so Google OAuth customers
--      (who do not have a single global tenant_id in raw_user_meta_data) can
--      sign in and register without constraint violation.
--   2. Hardens public.handle_new_user() trigger for Google OAuth metadata
--      (supporting full_name / name and safe UUID casting).
--   3. Creates public.tenant_customers for strict multi-tenant isolation of
--      customer personal data (full_name, email, phone) and delivery address
--      (cep, street, number, complement, neighborhood, city, state, reference_point)
--      per pizzeria (UNIQUE (tenant_id, user_id)).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. FIX public.profiles CONSTRAINT FOR MULTI-TENANT GOOGLE OAUTH CUSTOMERS
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS chk_profile_tenant;

ALTER TABLE public.profiles
  ADD CONSTRAINT chk_profile_tenant
  CHECK (role IN ('superadmin', 'customer') OR tenant_id IS NOT NULL);

-- ------------------------------------------------------------------------------
-- 2. HARDEN public.handle_new_user() FOR GOOGLE OAUTH SIGN-IN
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role user_role;
  v_tenant_id UUID;
  v_raw_role TEXT;
  v_phone TEXT;
  v_phone_hash TEXT;
  v_full_name TEXT;
BEGIN
  v_raw_role := LOWER(COALESCE(NEW.raw_user_meta_data->>'role', 'customer'));

  IF v_raw_role = 'superadmin' THEN
    v_role := 'superadmin'::user_role;
  ELSIF v_raw_role = 'tenant_admin' THEN
    v_role := 'tenant_admin'::user_role;
  ELSIF v_raw_role = 'kitchen' THEN
    v_role := 'kitchen'::user_role;
  ELSIF v_raw_role = 'attendant' THEN
    v_role := 'attendant'::user_role;
  ELSIF v_raw_role = 'courier' THEN
    v_role := 'courier'::user_role;
  ELSE
    v_role := 'customer'::user_role;
  END IF;

  v_tenant_id := NULL;
  IF NEW.raw_user_meta_data->>'tenant_id' IS NOT NULL THEN
    BEGIN
      SELECT id INTO v_tenant_id
      FROM public.tenants
      WHERE id = (NEW.raw_user_meta_data->>'tenant_id')::UUID;
    EXCEPTION
      WHEN OTHERS THEN
        v_tenant_id := NULL;
    END;
  END IF;

  v_phone := COALESCE(NEW.raw_user_meta_data->>'phone', NEW.phone);
  IF v_phone IS NOT NULL AND LENGTH(TRIM(v_phone)) > 0 THEN
    BEGIN
      v_phone_hash := encode(extensions.digest(convert_to(TRIM(v_phone), 'UTF8'), 'sha256'), 'hex');
    EXCEPTION
      WHEN undefined_function OR invalid_schema_name THEN
        BEGIN
          v_phone_hash := encode(public.digest(convert_to(TRIM(v_phone), 'UTF8'), 'sha256'), 'hex');
        EXCEPTION
          WHEN undefined_function THEN
            v_phone_hash := NULL;
        END;
    END;
  ELSE
    v_phone_hash := NULL;
  END IF;

  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Cliente'
  );

  INSERT INTO public.profiles (
    id,
    tenant_id,
    full_name,
    phone_hash,
    role,
    created_at,
    updated_at
  ) VALUES (
    NEW.id,
    v_tenant_id,
    v_full_name,
    v_phone_hash,
    v_role,
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  )
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = COALESCE(EXCLUDED.tenant_id, public.profiles.tenant_id),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, 'Cliente'), public.profiles.full_name),
    phone_hash = COALESCE(EXCLUDED.phone_hash, public.profiles.phone_hash),
    updated_at = timezone('utc'::text, now());

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- ------------------------------------------------------------------------------
-- 3. CREATE public.tenant_customers (ISOLATED CUSTOMER DATA PER PIZZERIA)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  cep TEXT,
  street TEXT,
  number TEXT,
  complement TEXT,
  neighborhood TEXT,
  city TEXT NOT NULL DEFAULT 'São Paulo',
  state TEXT NOT NULL DEFAULT 'SP',
  reference_point TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_tenant_customers_tenant_user UNIQUE (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_tenant_customers_tenant_user
  ON public.tenant_customers(tenant_id, user_id);

CREATE INDEX IF NOT EXISTS idx_tenant_customers_user
  ON public.tenant_customers(user_id);

CREATE INDEX IF NOT EXISTS idx_tenant_customers_tenant_phone
  ON public.tenant_customers(tenant_id, phone);

DROP TRIGGER IF EXISTS trg_tenant_customers_updated_at ON public.tenant_customers;
CREATE TRIGGER trg_tenant_customers_updated_at
  BEFORE UPDATE ON public.tenant_customers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) FOR public.tenant_customers
-- ------------------------------------------------------------------------------
ALTER TABLE public.tenant_customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_customers_select_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_select_policy"
  ON public.tenant_customers FOR SELECT
  USING (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant'))
    OR public.is_superadmin()
  );

DROP POLICY IF EXISTS "tenant_customers_insert_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_insert_policy"
  ON public.tenant_customers FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_superadmin()
  );

DROP POLICY IF EXISTS "tenant_customers_update_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_update_policy"
  ON public.tenant_customers FOR UPDATE
  USING (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  )
  WITH CHECK (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

GRANT ALL ON public.tenant_customers TO postgres, anon, authenticated, service_role;
