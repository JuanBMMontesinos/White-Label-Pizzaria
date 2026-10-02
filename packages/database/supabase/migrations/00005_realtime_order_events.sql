-- Migration: 00005_realtime_order_events.sql
-- Description: Enables Supabase Realtime publication on orders and order_status_history,
-- configures REPLICA IDENTITY FULL, operational fields for KDS and tracking, and secures RLS.

-- 1. Enable publication for Supabase Realtime
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' AND tablename = 'order_status_history'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;
    END IF;
  ELSE
    CREATE PUBLICATION supabase_realtime FOR TABLE public.orders, public.order_status_history;
  END IF;
END $$;

-- 2. REPLICA IDENTITY FULL ensures changes include all columns and previous state
ALTER TABLE public.orders REPLICA IDENTITY FULL;
ALTER TABLE public.order_status_history REPLICA IDENTITY FULL;

-- 3. Operational columns for KDS priority, estimated delivery and courier assignment
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS order_number TEXT,
ADD COLUMN IF NOT EXISTS priority BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS priority_reason TEXT,
ADD COLUMN IF NOT EXISTS estimated_delivery_minutes INT DEFAULT 35,
ADD COLUMN IF NOT EXISTS estimated_delivery_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS courier_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS courier_name TEXT,
ADD COLUMN IF NOT EXISTS courier_phone TEXT,
ADD COLUMN IF NOT EXISTS courier_vehicle TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_kds_priority ON public.orders(tenant_id, priority, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_orders_courier ON public.orders(tenant_id, courier_id);

-- 4. KDS & Store Roles: update policy to allow kitchen to receive confirmed and canceled orders
DROP POLICY IF EXISTS "orders_kitchen_select" ON public.orders;
CREATE POLICY "orders_kitchen_select"
  ON public.orders FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'kitchen'
    AND status IN ('received', 'confirmed', 'preparing', 'ready_for_pickup', 'canceled')
  );

-- 5. Customer Tracking Policy: Allow customer to track own order (or guest tracking via order ID)
DROP POLICY IF EXISTS "orders_customer_select" ON public.orders;
CREATE POLICY "orders_customer_select"
  ON public.orders FOR SELECT
  USING (
    customer_profile_id = auth.uid()
    OR auth.role() = 'anon'
    OR public.is_superadmin()
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen', 'courier'))
  );

-- 6. Helper function to generate human-readable order number if missing
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := '#' || upper(substring(replace(NEW.id::text, '-', '') from 1 for 6));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_orders_order_number ON public.orders;
CREATE TRIGGER trg_orders_order_number
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_order_number();
