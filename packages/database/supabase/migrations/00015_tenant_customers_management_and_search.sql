-- ==============================================================================
-- Migration: 00015_tenant_customers_management_and_search.sql
-- Description: Optimizes customer search and lookup across tenants with
--              composite indexes (phone, full_name, email, neighborhood)
--              and updates Row Level Security (RLS) policies on public.tenant_customers
--              to allow tenant administrative roles ('tenant_admin', 'attendant')
--              to manage (insert, update) customer records for their store.
-- System: Pizzaria Platform
-- ==============================================================================

SET search_path TO public, extensions;

-- ------------------------------------------------------------------------------
-- 1. OPTIMIZED SEARCH INDEXES FOR TENANT CUSTOMERS
-- ------------------------------------------------------------------------------
-- Composite indexes with tenant_id prefix to accelerate multi-tenant filtering
-- and fast administrative lookup by phone, name, email, or delivery neighborhood.

-- Search by Phone (e.g., attendant searching incoming phone order)
CREATE INDEX IF NOT EXISTS idx_tenant_customers_tenant_phone
  ON public.tenant_customers(tenant_id, phone);

-- Search by Full Name (e.g., attendant searching customer by full or partial name)
CREATE INDEX IF NOT EXISTS idx_tenant_customers_tenant_full_name
  ON public.tenant_customers(tenant_id, full_name);

-- Search by Email (e.g., customer support or digital receipt lookup)
CREATE INDEX IF NOT EXISTS idx_tenant_customers_tenant_email
  ON public.tenant_customers(tenant_id, email);

-- Search by Neighborhood (e.g., delivery logistics, batching or local delivery fee check)
CREATE INDEX IF NOT EXISTS idx_tenant_customers_tenant_neighborhood
  ON public.tenant_customers(tenant_id, neighborhood);

-- ------------------------------------------------------------------------------
-- 2. ROW LEVEL SECURITY (RLS) POLICIES FOR public.tenant_customers
-- ------------------------------------------------------------------------------
-- Ensure RLS is active on public.tenant_customers
ALTER TABLE public.tenant_customers ENABLE ROW LEVEL SECURITY;

-- 2.1 SELECT Policy:
-- - Customers can view their own record (auth.uid() = user_id)
-- - Operational staff (tenant_admin, attendant) can view all customers in their tenant
-- - Superadmin can view all customer records globally
DROP POLICY IF EXISTS "tenant_customers_select_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_select_policy"
  ON public.tenant_customers FOR SELECT
  USING (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant'))
    OR public.is_superadmin()
  );

-- 2.2 INSERT Policy:
-- - Customers can insert their own record (auth.uid() = user_id)
-- - Operational staff (tenant_admin, attendant) can register customers in their own tenant
-- - Superadmin has full access to insert records
DROP POLICY IF EXISTS "tenant_customers_insert_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_insert_policy"
  ON public.tenant_customers FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant'))
    OR public.is_superadmin()
  );

-- 2.3 UPDATE Policy:
-- - Customers can update their own record (auth.uid() = user_id)
-- - Operational staff (tenant_admin, attendant) can update customers in their own tenant
-- - Superadmin has full access to update records
DROP POLICY IF EXISTS "tenant_customers_update_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_update_policy"
  ON public.tenant_customers FOR UPDATE
  USING (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant'))
    OR public.is_superadmin()
  )
  WITH CHECK (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant'))
    OR public.is_superadmin()
  );

-- 2.4 DELETE Policy:
-- - Superadmin maintains full access to delete customer records
DROP POLICY IF EXISTS "tenant_customers_delete_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_delete_policy"
  ON public.tenant_customers FOR DELETE
  USING (
    public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 3. ENSURE UPDATED_AT TRIGGER ON public.tenant_customers
-- ------------------------------------------------------------------------------
-- Guarantees that updated_at timestamp is automatically refreshed whenever
-- a tenant customer record is updated (by customer, attendant, admin or superadmin).
DROP TRIGGER IF EXISTS trg_tenant_customers_updated_at ON public.tenant_customers;
CREATE TRIGGER trg_tenant_customers_updated_at
  BEFORE UPDATE ON public.tenant_customers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 4. TABLE PERMISSIONS
-- ------------------------------------------------------------------------------
GRANT ALL ON public.tenant_customers TO postgres, anon, authenticated, service_role;
