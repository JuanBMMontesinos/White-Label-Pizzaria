-- ==============================================================================
-- Migration: 00019_enforce_tenant_customers_user_id_not_null.sql
-- Description:
--   Enforces that public.tenant_customers.user_id is NEVER NULL.
--   Every customer record (whether created via Web, Admin, KDS, WhatsApp or Telegram)
--   must have a corresponding user account provisioned in auth.users and profiles.
-- System: Pizzaria Platform SaaS Multi-Tenant
-- ==============================================================================

SET search_path TO public, extensions;

-- 1. Re-enforce NOT NULL on user_id
ALTER TABLE public.tenant_customers
  ALTER COLUMN user_id SET NOT NULL;

-- 2. Ensure foreign key constraint is active
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tenant_customers_user_id_fkey'
      AND conrelid = 'public.tenant_customers'::regclass
  ) THEN
    ALTER TABLE public.tenant_customers
      ADD CONSTRAINT tenant_customers_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 3. Re-enforce strict RLS policy requiring authenticated user_id
DROP POLICY IF EXISTS "tenant_customers_insert_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_insert_policy"
  ON public.tenant_customers FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant'))
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  );
