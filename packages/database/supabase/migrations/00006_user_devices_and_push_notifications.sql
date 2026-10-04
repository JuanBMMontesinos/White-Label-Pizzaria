-- ==============================================================================
-- Migration: 00006_user_devices_and_push_notifications.sql
-- Description: Device token management (FCM & APNs) for native mobile push
--              notifications and audit logging for order status updates.
-- System: Pizzaria Platform
-- ==============================================================================

-- 1. Table: user_devices (Stores FCM and APNs tokens per user and tenant)
CREATE TABLE IF NOT EXISTS public.user_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  fcm_token TEXT,
  apns_token TEXT,
  device_name TEXT,
  device_model TEXT,
  os_version TEXT,
  app_version TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT chk_device_token_presence CHECK (fcm_token IS NOT NULL OR apns_token IS NOT NULL)
);

-- Indexes for lightning-fast token lookup and unique device indexing
CREATE INDEX IF NOT EXISTS idx_user_devices_user_tenant ON public.user_devices(tenant_id, user_id, is_active);
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_devices_fcm_token ON public.user_devices (tenant_id, user_id, fcm_token) WHERE fcm_token IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_devices_apns_token ON public.user_devices (tenant_id, user_id, apns_token) WHERE apns_token IS NOT NULL;

-- 2. Table: notification_logs (Audit log for push dispatch tracking)
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  channel_id TEXT NOT NULL DEFAULT 'pizzaria_order_status',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed', 'delivered')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_tenant_order ON public.notification_logs(tenant_id, order_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_user ON public.notification_logs(user_id, created_at DESC);

-- 3. Row Level Security (RLS)
ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- 3.1 user_devices RLS Policies
DROP POLICY IF EXISTS "user_devices_select_own" ON public.user_devices;
CREATE POLICY "user_devices_select_own"
  ON public.user_devices FOR SELECT
  USING (
    auth.uid() = user_id
    OR (
      tenant_id = public.current_user_tenant_id()
      AND public.current_user_role() IN ('tenant_admin', 'superadmin')
    )
  );

DROP POLICY IF EXISTS "user_devices_insert_own" ON public.user_devices;
CREATE POLICY "user_devices_insert_own"
  ON public.user_devices FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
  );

DROP POLICY IF EXISTS "user_devices_update_own" ON public.user_devices;
CREATE POLICY "user_devices_update_own"
  ON public.user_devices FOR UPDATE
  USING (
    auth.uid() = user_id
    OR (
      tenant_id = public.current_user_tenant_id()
      AND public.current_user_role() IN ('tenant_admin', 'superadmin')
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    OR (
      tenant_id = public.current_user_tenant_id()
      AND public.current_user_role() IN ('tenant_admin', 'superadmin')
    )
  );

DROP POLICY IF EXISTS "user_devices_delete_own" ON public.user_devices;
CREATE POLICY "user_devices_delete_own"
  ON public.user_devices FOR DELETE
  USING (
    auth.uid() = user_id
    OR (
      tenant_id = public.current_user_tenant_id()
      AND public.current_user_role() IN ('tenant_admin', 'superadmin')
    )
  );

-- 3.2 notification_logs RLS Policies
DROP POLICY IF EXISTS "notification_logs_select" ON public.notification_logs;
CREATE POLICY "notification_logs_select"
  ON public.notification_logs FOR SELECT
  USING (
    auth.uid() = user_id
    OR (
      tenant_id = public.current_user_tenant_id()
      AND public.current_user_role() IN ('tenant_admin', 'attendant', 'superadmin')
    )
  );
