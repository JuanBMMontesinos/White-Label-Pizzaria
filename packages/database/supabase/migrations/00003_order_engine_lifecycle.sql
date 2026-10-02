-- Migration: 00003_order_engine_lifecycle.sql
-- Description: Evolves order status enum, adds reason to order_status_history, allows guest checkout and delivery settings

-- 1. Add new lifecycle states to order_status ENUM
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'pending_payment';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'confirmed';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'ready_for_pickup';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'delivered';

-- 2. Update orders table to support guest checkouts and customer details
ALTER TABLE public.orders ALTER COLUMN customer_profile_id DROP NOT NULL;

ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS customer_name TEXT,
ADD COLUMN IF NOT EXISTS customer_phone TEXT,
ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
ADD COLUMN IF NOT EXISTS customer_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_idempotency ON public.orders(tenant_id, idempotency_key);
CREATE INDEX IF NOT EXISTS idx_orders_kitchen_queue ON public.orders(tenant_id, status, created_at ASC);

-- 3. Add cancellation reason to order_status_history
ALTER TABLE public.order_status_history
ADD COLUMN IF NOT EXISTS reason TEXT;

-- 4. Add delivery settings to tenant_settings
ALTER TABLE public.tenant_settings
ADD COLUMN IF NOT EXISTS delivery_radius_km NUMERIC(5, 2) NOT NULL DEFAULT 10.00 CHECK (delivery_radius_km > 0),
ADD COLUMN IF NOT EXISTS delivery_rules_json JSONB NOT NULL DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS store_lat NUMERIC(9, 6) DEFAULT -23.550520,
ADD COLUMN IF NOT EXISTS store_lng NUMERIC(9, 6) DEFAULT -46.633308;

-- 5. Update trigger function to record reason if available in transaction setting
CREATE OR REPLACE FUNCTION public.handle_order_status_change()
RETURNS TRIGGER AS $$
DECLARE
  v_reason TEXT;
BEGIN
  BEGIN
    v_reason := NULLIF(current_setting('app.order_status_change_reason', true), '');
  EXCEPTION
    WHEN OTHERS THEN v_reason := NULL;
  END;

  IF (TG_OP = 'INSERT') THEN
    INSERT INTO public.order_status_history (
      order_id,
      tenant_id,
      from_status,
      to_status,
      changed_by,
      reason,
      created_at
    ) VALUES (
      NEW.id,
      NEW.tenant_id,
      NULL,
      NEW.status,
      auth.uid(),
      v_reason,
      timezone('utc'::text, now())
    );
  ELSIF (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.order_status_history (
      order_id,
      tenant_id,
      from_status,
      to_status,
      changed_by,
      reason,
      created_at
    ) VALUES (
      NEW.id,
      NEW.tenant_id,
      OLD.status,
      NEW.status,
      auth.uid(),
      v_reason,
      timezone('utc'::text, now())
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
