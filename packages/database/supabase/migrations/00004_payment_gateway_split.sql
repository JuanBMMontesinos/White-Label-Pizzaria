-- Migration: 00004_payment_gateway_split.sql
-- Description: Adds payments table, processed_events table for webhook idempotency, and gateway/split settings to tenant_settings

-- 1. Create processed_events table for Webhook Replay Protection & Idempotency
CREATE TABLE IF NOT EXISTS public.processed_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  gateway TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_processed_events_gateway_event UNIQUE (gateway, event_id)
);

CREATE INDEX IF NOT EXISTS idx_processed_events_lookup ON public.processed_events(gateway, event_id);

-- 2. Create payments table (PCI-DSS compliant, stores split calculations and transaction status)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  gateway TEXT NOT NULL, -- 'mercadopago', 'stripe', 'offline'
  external_reference TEXT, -- ID no gateway (ex: payment_id do MP, pi_... do Stripe)
  payment_method public.payment_method NOT NULL, -- 'pix', 'credit_card', 'debit_card', 'cash'
  payment_method_detail TEXT, -- 'pix', 'visa', 'mastercard', 'cash_change', 'pos_machine'
  status public.payment_status NOT NULL DEFAULT 'pending', -- 'pending', 'authorized', 'paid', 'failed', 'refunded'
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  saas_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (saas_fee_amount >= 0),
  net_merchant_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (net_merchant_amount >= 0),
  split_type TEXT NOT NULL DEFAULT 'none', -- 'fixed', 'percentage', 'hybrid', 'deferred_invoice', 'none'
  split_rate NUMERIC(5, 4) DEFAULT 0.0000,
  split_fixed_fee NUMERIC(10, 2) DEFAULT 0.00,
  qr_code TEXT, -- Pix copia e cola
  qr_code_base64 TEXT, -- Pix imagem QR Code em Base64
  ticket_url TEXT,
  expires_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  change_for NUMERIC(10, 2), -- Troco para dinheiro
  card_last4 VARCHAR(4), -- Apenas os últimos 4 dígitos (PCI-DSS)
  card_brand TEXT, -- Visa, Mastercard, Elo, etc.
  gateway_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_payments_tenant_order ON public.payments(tenant_id, order_id);
CREATE INDEX IF NOT EXISTS idx_payments_gateway_external ON public.payments(gateway, external_reference);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(tenant_id, status);

-- Trigger para updated_at automático em payments
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Add SaaS fee plan & gateway configurations to tenant_settings
ALTER TABLE public.tenant_settings
ADD COLUMN IF NOT EXISTS saas_fee_type TEXT NOT NULL DEFAULT 'fixed' CHECK (saas_fee_type IN ('fixed', 'percentage', 'hybrid')),
ADD COLUMN IF NOT EXISTS saas_fee_fixed NUMERIC(10, 2) NOT NULL DEFAULT 0.75 CHECK (saas_fee_fixed >= 0),
ADD COLUMN IF NOT EXISTS saas_fee_percent NUMERIC(5, 4) NOT NULL DEFAULT 0.0200 CHECK (saas_fee_percent >= 0),
ADD COLUMN IF NOT EXISTS mp_access_token_encrypted TEXT,
ADD COLUMN IF NOT EXISTS mp_public_key TEXT,
ADD COLUMN IF NOT EXISTS stripe_account_id TEXT,
ADD COLUMN IF NOT EXISTS payment_gateway_preferred TEXT NOT NULL DEFAULT 'mercadopago',
ADD COLUMN IF NOT EXISTS gateway_settings_json JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Row Level Security (RLS)
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processed_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payments_tenant_admin_select"
  ON public.payments FOR SELECT
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

CREATE POLICY "payments_customer_select"
  ON public.payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = payments.order_id AND o.customer_profile_id = auth.uid()
    )
  );

CREATE POLICY "payments_staff_insert"
  ON public.payments FOR INSERT
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  );

CREATE POLICY "payments_staff_update"
  ON public.payments FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  );

CREATE POLICY "processed_events_superadmin_all"
  ON public.processed_events FOR ALL
  USING (public.is_superadmin() OR auth.role() = 'service_role');
