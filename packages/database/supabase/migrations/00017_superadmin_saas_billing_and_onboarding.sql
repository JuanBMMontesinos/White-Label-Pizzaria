-- ==============================================================================
-- Migration: 00017_superadmin_saas_billing_and_onboarding.sql
-- Description:
--   1. Evolves public.tenants with SaaS contract, owner contact, subscription
--      billing, and security suspension columns (`cnpj`, `phone`, `owner_name`,
--      `owner_email`, `subscription_status`, `plan_type`, `saas_monthly_fee`,
--      `renewal_date`, `suspension_reason`, `suspended_at`).
--   2. Synchronizes the 3 canonical white-label tenants (`forneria-napoletana`,
--      `don-corleone-pizzaria`, `pizzaria-teste-online`) and their SaaS fee
--      configurations in `public.tenant_settings`.
-- System: Pizzaria Platform
-- ==============================================================================

SET search_path TO public, extensions;

-- ------------------------------------------------------------------------------
-- 1. EVOLVE public.tenants WITH SAAS CONTRACT & BILLING COLUMNS
-- ------------------------------------------------------------------------------

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS cnpj TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS owner_name TEXT,
  ADD COLUMN IF NOT EXISTS owner_email TEXT,
  ADD COLUMN IF NOT EXISTS subscription_status TEXT NOT NULL DEFAULT 'active'
    CHECK (subscription_status IN ('active', 'past_due', 'suspended', 'trial')),
  ADD COLUMN IF NOT EXISTS plan_type TEXT NOT NULL DEFAULT 'hybrid'
    CHECK (plan_type IN ('fixed', 'order_fee', 'hybrid')),
  ADD COLUMN IF NOT EXISTS saas_monthly_fee NUMERIC(10, 2) NOT NULL DEFAULT 99.00
    CHECK (saas_monthly_fee >= 0),
  ADD COLUMN IF NOT EXISTS renewal_date DATE DEFAULT (CURRENT_DATE + INTERVAL '30 days')::DATE,
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_tenants_slug_active
  ON public.tenants(slug, active);

CREATE INDEX IF NOT EXISTS idx_tenants_subscription_status
  ON public.tenants(subscription_status);

-- ------------------------------------------------------------------------------
-- 2. ALIGN CANONICAL TENANTS (FORNERIA, DON CORLEONE, PIZZARIA TESTE)
-- ------------------------------------------------------------------------------

UPDATE public.tenants
SET
  slug = 'forneria-napoletana',
  business_name = 'Forneria Napoletana Artesanal LTDA',
  cnpj = '12.345.678/0001-90',
  phone = '(11) 98765-4321',
  owner_name = 'Giovanni Rossi',
  owner_email = 'admin@napoletana.com.br',
  active = true,
  plan = 'premium',
  subscription_status = 'active',
  plan_type = 'hybrid',
  saas_monthly_fee = 99.00,
  renewal_date = '2026-11-15',
  suspension_reason = NULL,
  suspended_at = NULL
WHERE id = '11111111-1111-1111-1111-111111111111';

UPDATE public.tenants
SET
  slug = 'don-corleone-pizzaria',
  business_name = 'Don Corleone Pizzaria Gourmet ME',
  cnpj = '98.765.432/0001-10',
  phone = '(21) 99988-7766',
  owner_name = 'Vito Corleone',
  owner_email = 'admin@doncorleone.com.br',
  active = true,
  plan = 'standard',
  subscription_status = 'active',
  plan_type = 'order_fee',
  saas_monthly_fee = 0.00,
  renewal_date = '2026-11-20',
  suspension_reason = NULL,
  suspended_at = NULL
WHERE id = '22222222-2222-2222-2222-222222222222';

UPDATE public.tenants
SET
  slug = 'pizzaria-teste-online',
  business_name = 'Pizzaria Teste',
  cnpj = '45.123.789/0001-55',
  phone = '(11) 96666-1111',
  owner_name = 'Carlos Mendes',
  owner_email = 'admin@pizzariateste.com.br',
  active = true,
  plan = 'standard',
  subscription_status = 'active',
  plan_type = 'fixed',
  saas_monthly_fee = 149.00,
  renewal_date = '2026-11-25',
  suspension_reason = NULL,
  suspended_at = NULL
WHERE id = '33333333-3333-3333-3333-333333333333';

-- ------------------------------------------------------------------------------
-- 3. SYNCHRONIZE SAAS FEE SPLIT CONFIGS IN public.tenant_settings
-- ------------------------------------------------------------------------------

UPDATE public.tenant_settings
SET
  saas_fee_type = 'hybrid',
  saas_fee_fixed = 0.00,
  saas_fee_percent = 0.0200,
  gateway_settings_json = COALESCE(gateway_settings_json, '{}'::jsonb) || jsonb_build_object(
    'saas_contract', jsonb_build_object(
      'cnpj', '12.345.678/0001-90',
      'phone', '(11) 98765-4321',
      'owner_name', 'Giovanni Rossi',
      'owner_email', 'admin@napoletana.com.br',
      'subscription_status', 'active',
      'plan_type', 'hybrid',
      'saas_monthly_fee', 99.00,
      'renewal_date', '2026-11-15'
    )
  )
WHERE tenant_id = '11111111-1111-1111-1111-111111111111';

UPDATE public.tenant_settings
SET
  saas_fee_type = 'fixed',
  saas_fee_fixed = 0.75,
  saas_fee_percent = 0.0000,
  gateway_settings_json = COALESCE(gateway_settings_json, '{}'::jsonb) || jsonb_build_object(
    'saas_contract', jsonb_build_object(
      'cnpj', '98.765.432/0001-10',
      'phone', '(21) 99988-7766',
      'owner_name', 'Vito Corleone',
      'owner_email', 'admin@doncorleone.com.br',
      'subscription_status', 'active',
      'plan_type', 'order_fee',
      'saas_monthly_fee', 0.00,
      'renewal_date', '2026-11-20'
    )
  )
WHERE tenant_id = '22222222-2222-2222-2222-222222222222';

UPDATE public.tenant_settings
SET
  saas_fee_type = 'fixed',
  saas_fee_fixed = 0.00,
  saas_fee_percent = 0.0000,
  gateway_settings_json = COALESCE(gateway_settings_json, '{}'::jsonb) || jsonb_build_object(
    'saas_contract', jsonb_build_object(
      'cnpj', '45.123.789/0001-55',
      'phone', '(11) 96666-1111',
      'owner_name', 'Carlos Mendes',
      'owner_email', 'admin@pizzariateste.com.br',
      'subscription_status', 'active',
      'plan_type', 'fixed',
      'saas_monthly_fee', 149.00,
      'renewal_date', '2026-11-25'
    )
  )
WHERE tenant_id = '33333333-3333-3333-3333-333333333333';
