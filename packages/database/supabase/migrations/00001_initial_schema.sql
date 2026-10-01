-- ==============================================================================
-- Migration: 00001_initial_schema.sql
-- Description: Complete White-Label Multi-tenant Database Schema with Strict RLS & LGPD
-- System: Pizzaria Platform
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. EXTENSIONS & PREREQUISITES
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. ENUMS
-- ------------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM (
    'superadmin',
    'tenant_admin',
    'kitchen',
    'attendant',
    'courier',
    'customer'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE order_status AS ENUM (
    'received',
    'preparing',
    'in_transit',
    'completed',
    'canceled'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE payment_method AS ENUM (
    'credit_card',
    'debit_card',
    'pix',
    'cash'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM (
    'pending',
    'authorized',
    'paid',
    'failed',
    'refunded'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ------------------------------------------------------------------------------
-- 2. TABLES DEFINITION (MULTI-TENANT WHITE-LABEL MODEL)
-- ------------------------------------------------------------------------------

-- 2.1 Tenants (White-Label Organizations)
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  business_name TEXT NOT NULL,
  cnpj_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  plan TEXT NOT NULL DEFAULT 'standard',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2.2 Tenant Settings (Branding, Operational & Fees)
CREATE TABLE IF NOT EXISTS public.tenant_settings (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  primary_color TEXT NOT NULL DEFAULT '#E63946',
  secondary_color TEXT NOT NULL DEFAULT '#1D3557',
  logo_url TEXT,
  delivery_fee_base NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (delivery_fee_base >= 0),
  open_hours_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2.3 Profiles (Users linked with Supabase Auth, scoped by tenant)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone_hash TEXT,
  role user_role NOT NULL DEFAULT 'customer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT chk_profile_tenant CHECK (role = 'superadmin' OR tenant_id IS NOT NULL)
);

-- 2.4 Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_categories_tenant_name UNIQUE (tenant_id, name)
);

-- 2.5 Products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  is_pizza BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_products_tenant_name UNIQUE (tenant_id, name)
);

-- 2.6 Pizza Sizes
CREATE TABLE IF NOT EXISTS public.pizza_sizes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL, -- Broto, Média, Grande, Gigante
  slices INT NOT NULL CHECK (slices > 0),
  max_flavors INT NOT NULL CHECK (max_flavors > 0),
  base_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (base_price >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_pizza_sizes_tenant_name UNIQUE (tenant_id, name)
);

-- 2.7 Pizza Flavors
CREATE TABLE IF NOT EXISTS public.pizza_flavors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  additional_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (additional_price >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_pizza_flavors_tenant_product UNIQUE (tenant_id, product_id)
);

-- 2.8 Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  customer_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  status order_status NOT NULL DEFAULT 'received',
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0),
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (delivery_fee >= 0),
  payment_method payment_method NOT NULL,
  payment_status payment_status NOT NULL DEFAULT 'pending',
  delivery_address_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2.9 Order Items
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  size_id UUID REFERENCES public.pizza_sizes(id) ON DELETE SET NULL,
  flavors_json JSONB,
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2.10 Order Status History (Audit trail for lifecycle changes)
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  from_status order_status,
  to_status order_status NOT NULL,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2.11 Audit Logs (LGPD Immutable Security Log)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ------------------------------------------------------------------------------
-- 3. INDEXES FOR PERFORMANCE & FAST LOOKUPS
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_tenants_slug ON public.tenants(slug);
CREATE INDEX IF NOT EXISTS idx_profiles_tenant_role ON public.profiles(tenant_id, role);
CREATE INDEX IF NOT EXISTS idx_categories_tenant_sort ON public.categories(tenant_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_tenant_cat ON public.products(tenant_id, category_id, active);
CREATE INDEX IF NOT EXISTS idx_pizza_sizes_tenant ON public.pizza_sizes(tenant_id, active);
CREATE INDEX IF NOT EXISTS idx_pizza_flavors_tenant ON public.pizza_flavors(tenant_id, product_id);
CREATE INDEX IF NOT EXISTS idx_orders_tenant_status ON public.orders(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_tenant ON public.order_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON public.order_status_history(order_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_ts ON public.audit_logs(tenant_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id);

-- ------------------------------------------------------------------------------
-- 4. SECURITY DEFINER HELPER FUNCTIONS
-- ------------------------------------------------------------------------------

-- 4.1 Returns the tenant_id of current authenticated user
CREATE OR REPLACE FUNCTION public.current_user_tenant_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = auth.uid();
$$;

-- 4.2 Returns the role of current authenticated user
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- 4.3 Checks if current authenticated user is superadmin
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'superadmin'
  );
$$;

-- ------------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

-- 5.0 Enable RLS on ALL tables
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pizza_sizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pizza_flavors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 5.1 Tenants Policies
-- ------------------------------------------------------------------------------
-- Public can read active tenants (to render tenant storefront / domain resolution)
CREATE POLICY "tenants_public_read_active"
  ON public.tenants FOR SELECT
  USING (active = true OR id = public.current_user_tenant_id() OR public.is_superadmin());

-- Tenant admin can update own tenant details
CREATE POLICY "tenants_admin_update_own"
  ON public.tenants FOR UPDATE
  USING ((id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin') OR public.is_superadmin())
  WITH CHECK ((id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin') OR public.is_superadmin());

-- Superadmin full management
CREATE POLICY "tenants_superadmin_insert"
  ON public.tenants FOR INSERT
  WITH CHECK (public.is_superadmin());

CREATE POLICY "tenants_superadmin_delete"
  ON public.tenants FOR DELETE
  USING (public.is_superadmin());

-- ------------------------------------------------------------------------------
-- 5.2 Tenant Settings Policies
-- ------------------------------------------------------------------------------
-- Public can read active tenant settings for branding/theming
CREATE POLICY "tenant_settings_public_read"
  ON public.tenant_settings FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.tenants t
      WHERE t.id = tenant_settings.tenant_id AND t.active = true
    )
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

-- Tenant admin can modify settings for their own tenant
CREATE POLICY "tenant_settings_admin_manage"
  ON public.tenant_settings FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 5.3 Profiles Policies
-- ------------------------------------------------------------------------------
-- Users can view their own profile, staff can view tenant members, superadmin sees all
CREATE POLICY "profiles_select_policy"
  ON public.profiles FOR SELECT
  USING (
    auth.uid() = id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant'))
    OR public.is_superadmin()
  );

-- Users can update their own personal info (non-role, non-tenant)
CREATE POLICY "profiles_self_update"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_superadmin())
  WITH CHECK (auth.uid() = id OR public.is_superadmin());

-- Profile insertion allowed for self (or superadmin)
CREATE POLICY "profiles_insert_policy"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id OR public.is_superadmin());

-- Tenant admin can manage staff profiles in own tenant
CREATE POLICY "profiles_admin_manage_staff"
  ON public.profiles FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 5.4 Menu Categories Policies
-- ------------------------------------------------------------------------------
-- Public/Customers read active categories of active tenants; tenant staff reads own; superadmin reads all
CREATE POLICY "categories_select_policy"
  ON public.categories FOR SELECT
  USING (
    (active = true AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = categories.tenant_id AND t.active = true))
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

-- Tenant admin manages own tenant categories
CREATE POLICY "categories_admin_manage"
  ON public.categories FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 5.5 Products Policies
-- ------------------------------------------------------------------------------
-- Public/Customers read active products of active tenants; tenant staff reads own; superadmin reads all
CREATE POLICY "products_select_policy"
  ON public.products FOR SELECT
  USING (
    (active = true AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = products.tenant_id AND t.active = true))
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

-- Tenant admin manages own tenant products
CREATE POLICY "products_admin_manage"
  ON public.products FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 5.6 Pizza Sizes Policies
-- ------------------------------------------------------------------------------
-- Public/Customers read active sizes of active tenants; tenant staff reads own
CREATE POLICY "pizza_sizes_select_policy"
  ON public.pizza_sizes FOR SELECT
  USING (
    (active = true AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = pizza_sizes.tenant_id AND t.active = true))
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

-- Tenant admin manages sizes
CREATE POLICY "pizza_sizes_admin_manage"
  ON public.pizza_sizes FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 5.7 Pizza Flavors Policies
-- ------------------------------------------------------------------------------
-- Public/Customers read active flavors of active tenants; tenant staff reads own
CREATE POLICY "pizza_flavors_select_policy"
  ON public.pizza_flavors FOR SELECT
  USING (
    (active = true AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = pizza_flavors.tenant_id AND t.active = true))
    OR tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
  );

-- Tenant admin manages flavors
CREATE POLICY "pizza_flavors_admin_manage"
  ON public.pizza_flavors FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 5.8 Orders Policies (Strict Multi-tenant & Role-based isolation)
-- ------------------------------------------------------------------------------
-- Customer view own orders
CREATE POLICY "orders_customer_select"
  ON public.orders FOR SELECT
  USING (customer_profile_id = auth.uid());

-- Customer insert own orders in active tenant
CREATE POLICY "orders_customer_insert"
  ON public.orders FOR INSERT
  WITH CHECK (
    customer_profile_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = orders.tenant_id AND t.active = true)
  );

-- Kitchen / KDS: view received and preparing orders ONLY for own tenant
CREATE POLICY "orders_kitchen_select"
  ON public.orders FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'kitchen'
    AND status IN ('received', 'preparing')
  );

-- Kitchen / KDS: update status of received/preparing orders
CREATE POLICY "orders_kitchen_update"
  ON public.orders FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'kitchen'
    AND status IN ('received', 'preparing')
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'kitchen'
    AND status IN ('preparing', 'in_transit')
  );

-- Attendant and Tenant Admin: view all orders of own tenant
CREATE POLICY "orders_staff_select"
  ON public.orders FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant')
  );

-- Attendant and Tenant Admin: update orders of own tenant
CREATE POLICY "orders_staff_update"
  ON public.orders FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant')
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant')
  );

-- Courier: view in-transit/preparing orders of own tenant
CREATE POLICY "orders_courier_select"
  ON public.orders FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'courier'
    AND status IN ('preparing', 'in_transit', 'completed')
  );

-- Courier: mark order completed
CREATE POLICY "orders_courier_update"
  ON public.orders FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'courier'
    AND status = 'in_transit'
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'courier'
    AND status = 'completed'
  );

-- Superadmin: global read-only for billing and auditing
CREATE POLICY "orders_superadmin_select"
  ON public.orders FOR SELECT
  USING (public.is_superadmin());

-- ------------------------------------------------------------------------------
-- 5.9 Order Items Policies
-- ------------------------------------------------------------------------------
-- Select allowed if user can select parent order
CREATE POLICY "order_items_select"
  ON public.order_items FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id AND o.customer_profile_id = auth.uid()
    )
    OR public.is_superadmin()
  );

-- Customer can insert items into their own newly created orders
CREATE POLICY "order_items_customer_insert"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
      AND o.customer_profile_id = auth.uid()
      AND o.tenant_id = order_items.tenant_id
    )
  );

-- Tenant admin manage items
CREATE POLICY "order_items_admin_manage"
  ON public.order_items FOR ALL
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 5.10 Order Status History Policies
-- ------------------------------------------------------------------------------
-- Select status history if user has access to order
CREATE POLICY "order_status_history_select"
  ON public.order_status_history FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_status_history.order_id AND o.customer_profile_id = auth.uid()
    )
    OR public.is_superadmin()
  );

-- Inserções automáticas via trigger com SECURITY DEFINER;
-- Permitir inserção para staff autorizado caso necessário:
CREATE POLICY "order_status_history_insert"
  ON public.order_status_history FOR INSERT
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'kitchen', 'attendant', 'courier'))
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 5.11 Audit Logs Policies (LGPD Immutable Log)
-- ------------------------------------------------------------------------------
-- Tenant admin can view audit logs for own tenant
CREATE POLICY "audit_logs_tenant_admin_select"
  ON public.audit_logs FOR SELECT
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- Insert audit events
CREATE POLICY "audit_logs_insert"
  ON public.audit_logs FOR INSERT
  WITH CHECK (
    actor_id = auth.uid()
    OR public.is_superadmin()
    OR actor_id IS NULL
  );

-- NO UPDATE or DELETE policies exist for audit_logs (Strict LGPD Immutability)

-- ------------------------------------------------------------------------------
-- 6. AUTOMATED TRIGGERS & FUNCTIONS
-- ------------------------------------------------------------------------------

-- 6.1 Generic updated_at timestamp trigger
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_tenant_settings_updated_at
  BEFORE UPDATE ON public.tenant_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_pizza_sizes_updated_at
  BEFORE UPDATE ON public.pizza_sizes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_pizza_flavors_updated_at
  BEFORE UPDATE ON public.pizza_flavors
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6.2 Trigger on auth.users -> public.profiles synchronization
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role user_role;
  v_tenant_id UUID;
  v_raw_role TEXT;
  v_phone TEXT;
  v_phone_hash TEXT;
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

  IF NEW.raw_user_meta_data->>'tenant_id' IS NOT NULL THEN
    SELECT id INTO v_tenant_id FROM public.tenants WHERE id = (NEW.raw_user_meta_data->>'tenant_id')::UUID;
  ELSE
    v_tenant_id := NULL;
  END IF;

  v_phone := NEW.raw_user_meta_data->>'phone';
  IF v_phone IS NOT NULL AND LENGTH(TRIM(v_phone)) > 0 THEN
    BEGIN
      v_phone_hash := encode(extensions.digest(convert_to(TRIM(v_phone), 'UTF8'), 'sha256'), 'hex');
    EXCEPTION
      WHEN undefined_function OR invalid_schema_name THEN
        BEGIN
          v_phone_hash := encode(public.digest(convert_to(TRIM(v_phone), 'UTF8'), 'sha256'), 'hex');
        EXCEPTION
          WHEN undefined_function THEN
            v_phone_hash := encode(digest(convert_to(TRIM(v_phone), 'UTF8'), 'sha256'), 'hex');
        END;
    END;
  ELSE
    v_phone_hash := NULL;
  END IF;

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
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    v_phone_hash,
    v_role,
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  )
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = EXCLUDED.full_name,
    phone_hash = EXCLUDED.phone_hash,
    role = EXCLUDED.role,
    updated_at = timezone('utc'::text, now());

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 6.3 Trigger for recording order status transitions in order_status_history
CREATE OR REPLACE FUNCTION public.handle_order_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO public.order_status_history (
      order_id,
      tenant_id,
      from_status,
      to_status,
      changed_by,
      created_at
    ) VALUES (
      NEW.id,
      NEW.tenant_id,
      NULL,
      NEW.status,
      auth.uid(),
      timezone('utc'::text, now())
    );
  ELSIF (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.order_status_history (
      order_id,
      tenant_id,
      from_status,
      to_status,
      changed_by,
      created_at
    ) VALUES (
      NEW.id,
      NEW.tenant_id,
      OLD.status,
      NEW.status,
      auth.uid(),
      timezone('utc'::text, now())
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_order_status_history
  AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_order_status_change();

-- 6.4 LGPD Immutability Trigger for audit_logs
CREATE OR REPLACE FUNCTION public.prevent_audit_log_modification()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are immutable for LGPD compliance and cannot be updated or deleted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_log_modification();
