-- ==============================================================================
-- Seed: White-Label Multi-Tenant Development & Testing Data
-- System: Pizzaria Platform
-- Description: Seeds 3 distinct white-label tenants with staff, menu, orders,
--              status history, and LGPD-compliant audit logs.
-- ==============================================================================

-- Ensure extensions schema (pgcrypto, uuid-ossp) is in the search path
SET search_path TO public, extensions;

-- Ensure public schema permissions for Supabase roles
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO postgres, anon, authenticated, service_role, supabase_auth_admin;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 1. TENANTS (White-Label Organizations - Must exist before user profiles)
-- ------------------------------------------------------------------------------
INSERT INTO public.tenants (
  id,
  slug,
  business_name,
  cnpj_hash,
  cnpj,
  phone,
  owner_name,
  owner_email,
  active,
  plan,
  subscription_status,
  plan_type,
  saas_monthly_fee,
  renewal_date
)
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    'forneria-napoletana',
    'Forneria Napoletana Artesanal LTDA',
    encode(digest('12.345.678/0001-90'::bytea, 'sha256'), 'hex'),
    '12.345.678/0001-90',
    '(11) 98765-4321',
    'Giovanni Rossi',
    'admin@napoletana.com.br',
    true,
    'premium',
    'active',
    'hybrid',
    99.00,
    '2026-11-15'
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'don-corleone-pizzaria',
    'Don Corleone Pizzaria Gourmet ME',
    encode(digest('98.765.432/0001-10'::bytea, 'sha256'), 'hex'),
    '98.765.432/0001-10',
    '(21) 99988-7766',
    'Vito Corleone',
    'admin@doncorleone.com.br',
    true,
    'standard',
    'active',
    'order_fee',
    0.00,
    '2026-11-20'
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    'pizzaria-teste-online',
    'Pizzaria Teste',
    encode(digest('45.123.789/0001-55'::bytea, 'sha256'), 'hex'),
    '45.123.789/0001-55',
    '(11) 96666-1111',
    'Carlos Mendes',
    'admin@pizzariateste.com.br',
    true,
    'standard',
    'active',
    'fixed',
    149.00,
    '2026-11-25'
  )
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  business_name = EXCLUDED.business_name,
  cnpj_hash = EXCLUDED.cnpj_hash,
  cnpj = EXCLUDED.cnpj,
  phone = EXCLUDED.phone,
  owner_name = EXCLUDED.owner_name,
  owner_email = EXCLUDED.owner_email,
  active = EXCLUDED.active,
  plan = EXCLUDED.plan,
  subscription_status = EXCLUDED.subscription_status,
  plan_type = EXCLUDED.plan_type,
  saas_monthly_fee = EXCLUDED.saas_monthly_fee,
  renewal_date = EXCLUDED.renewal_date;

-- ------------------------------------------------------------------------------
-- 2. TENANT SETTINGS (Branding & Operational Configs)
-- ------------------------------------------------------------------------------
INSERT INTO public.tenant_settings (
  tenant_id,
  primary_color,
  secondary_color,
  logo_url,
  delivery_fee_base,
  open_hours_json
) VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    '#C1121F', -- Classic Neapolitan Red
    '#780000',
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    7.50,
    '{
      "timezone": "America/Sao_Paulo",
      "monday": {"open": "18:00", "close": "23:30", "isOpen": true},
      "tuesday": {"open": "18:00", "close": "23:30", "isOpen": true},
      "wednesday": {"open": "18:00", "close": "23:30", "isOpen": true},
      "thursday": {"open": "18:00", "close": "23:30", "isOpen": true},
      "friday": {"open": "18:00", "close": "00:30", "isOpen": true},
      "saturday": {"open": "18:00", "close": "01:00", "isOpen": true},
      "sunday": {"open": "18:00", "close": "23:30", "isOpen": true}
    }'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '#1B4332', -- Elegant Sicilian Olive Green
    '#2D6A4F',
    'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=400&q=80',
    8.00,
    '{
      "timezone": "America/Sao_Paulo",
      "monday": {"isOpen": false},
      "tuesday": {"open": "18:30", "close": "23:30", "isOpen": true},
      "wednesday": {"open": "18:30", "close": "23:30", "isOpen": true},
      "thursday": {"open": "18:30", "close": "23:30", "isOpen": true},
      "friday": {"open": "18:30", "close": "00:00", "isOpen": true},
      "saturday": {"open": "18:30", "close": "00:30", "isOpen": true},
      "sunday": {"open": "18:30", "close": "23:00", "isOpen": true}
    }'::jsonb
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    '#D97706', -- Warm Amber Artisanal
    '#92400E',
    'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&q=80',
    6.50,
    '{
      "timezone": "America/Sao_Paulo",
      "monday": {"open": "18:00", "close": "23:59", "isOpen": true},
      "tuesday": {"open": "18:00", "close": "23:59", "isOpen": true},
      "wednesday": {"open": "18:00", "close": "23:59", "isOpen": true},
      "thursday": {"open": "18:00", "close": "23:59", "isOpen": true},
      "friday": {"open": "18:00", "close": "01:00", "isOpen": true},
      "saturday": {"open": "18:00", "close": "01:00", "isOpen": true},
      "sunday": {"open": "18:00", "close": "23:59", "isOpen": true}
    }'::jsonb
  )
ON CONFLICT (tenant_id) DO UPDATE SET
  primary_color = EXCLUDED.primary_color,
  secondary_color = EXCLUDED.secondary_color,
  logo_url = EXCLUDED.logo_url,
  delivery_fee_base = EXCLUDED.delivery_fee_base,
  open_hours_json = EXCLUDED.open_hours_json;

-- ------------------------------------------------------------------------------
-- 3. AUTH USERS (Supabase Auth Mock Identities)
-- Password for all mock accounts: 'PizzariaPass123!'
-- Hash generated via crypt('PizzariaPass123!', gen_salt('bf'))
-- ------------------------------------------------------------------------------
INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  recovery_token,
  confirmation_token,
  email_change_token_new,
  email_change,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  created_at,
  updated_at
) VALUES
  -- Superadmin
  (
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'superadmin@pizzaria.platform',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Administrador Global", "role": "superadmin"}',
    true,
    now(),
    now()
  ),
  -- Tenant 1 Staff & Customers (Forneria Napoletana)
  (
    '11111111-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin@napoletana.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Giovanni Rossi", "role": "tenant_admin", "tenant_id": "11111111-1111-1111-1111-111111111111", "phone": "+5511988881111"}',
    false,
    now(),
    now()
  ),
  (
    '11111111-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'cozinha@napoletana.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Chef Mario Batali", "role": "kitchen", "tenant_id": "11111111-1111-1111-1111-111111111111"}',
    false,
    now(),
    now()
  ),
  (
    '11111111-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'atendimento@napoletana.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Lucia Santos", "role": "attendant", "tenant_id": "11111111-1111-1111-1111-111111111111"}',
    false,
    now(),
    now()
  ),
  (
    '11111111-0000-0000-0000-000000000004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'entregador@napoletana.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Carlos Motoboy", "role": "courier", "tenant_id": "11111111-1111-1111-1111-111111111111"}',
    false,
    now(),
    now()
  ),
  (
    '11111111-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'cliente.lucas@gmail.com',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Lucas Silva", "role": "customer", "tenant_id": "11111111-1111-1111-1111-111111111111", "phone": "+5511977772222"}',
    false,
    now(),
    now()
  ),
  -- Tenant 2 Staff & Customers (Don Corleone Pizzas)
  (
    '22222222-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin@doncorleone.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Vito Corleone", "role": "tenant_admin", "tenant_id": "22222222-2222-2222-2222-222222222222", "phone": "+5521999993333"}',
    false,
    now(),
    now()
  ),
  (
    '22222222-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'pizzaiolo@doncorleone.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Santino Corleone", "role": "kitchen", "tenant_id": "22222222-2222-2222-2222-222222222222"}',
    false,
    now(),
    now()
  ),
  (
    '22222222-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'atendente@doncorleone.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Connie Corleone", "role": "attendant", "tenant_id": "22222222-2222-2222-2222-222222222222"}',
    false,
    now(),
    now()
  ),
  (
    '22222222-0000-0000-0000-000000000004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'entregador@doncorleone.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Luca Brasi", "role": "courier", "tenant_id": "22222222-2222-2222-2222-222222222222"}',
    false,
    now(),
    now()
  ),
  (
    '22222222-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'cliente.mariana@gmail.com',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Mariana Souza", "role": "customer", "tenant_id": "22222222-2222-2222-2222-222222222222", "phone": "+5521988884444"}',
    false,
    now(),
    now()
  ),
  -- Tenant 3 Staff & Customers (Pizzaria Teste)
  (
    '33333333-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin@pizzariateste.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Carlos Mendes", "role": "tenant_admin", "tenant_id": "33333333-3333-3333-3333-333333333333", "phone": "+5511966661111"}',
    false,
    now(),
    now()
  ),
  (
    '33333333-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'cozinha@pizzariateste.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Roberto Silva", "role": "kitchen", "tenant_id": "33333333-3333-3333-3333-333333333333"}',
    false,
    now(),
    now()
  ),
  (
    '33333333-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'atendimento@pizzariateste.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Fernanda Lima", "role": "attendant", "tenant_id": "33333333-3333-3333-3333-333333333333"}',
    false,
    now(),
    now()
  ),
  (
    '33333333-0000-0000-0000-000000000004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'entregador@pizzariateste.com.br',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Lucas Oliveira", "role": "courier", "tenant_id": "33333333-3333-3333-3333-333333333333"}',
    false,
    now(),
    now()
  ),
  (
    '33333333-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'cliente.teste@gmail.com',
    crypt('PizzariaPass123!', gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Pedro Almeida", "role": "customer", "tenant_id": "33333333-3333-3333-3333-333333333333", "phone": "+5511955554444"}',
    false,
    now(),
    now()
  )
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 3.1 AUTH IDENTITIES (Required for Supabase GoTrue email authentication)
-- ------------------------------------------------------------------------------
INSERT INTO auth.identities (
  id,
  user_id,
  identity_data,
  provider,
  provider_id,
  last_sign_in_at,
  created_at,
  updated_at
)
SELECT
  id,
  id,
  jsonb_build_object('sub', id::text, 'email', email),
  'email',
  email,
  now(),
  now(),
  now()
FROM auth.users
ON CONFLICT (provider, provider_id) DO UPDATE SET
  identity_data = EXCLUDED.identity_data,
  updated_at = now();

UPDATE auth.users
SET
  confirmation_token = COALESCE(confirmation_token, ''),
  recovery_token = COALESCE(recovery_token, ''),
  email_change = COALESCE(email_change, ''),
  email_change_token_new = COALESCE(email_change_token_new, '')
WHERE
  confirmation_token IS NULL
  OR recovery_token IS NULL
  OR email_change IS NULL
  OR email_change_token_new IS NULL;

-- ------------------------------------------------------------------------------
-- 4. PROFILES (Ensuring all auth users have profiles in public schema)
-- ------------------------------------------------------------------------------
INSERT INTO public.profiles (id, tenant_id, full_name, phone_hash, role)
VALUES
  -- Global Superadmin
  (
    '00000000-0000-0000-0000-000000000001',
    NULL,
    'Administrador Global',
    NULL,
    'superadmin'
  ),
  -- Tenant 1
  (
    '11111111-0000-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111',
    'Giovanni Rossi',
    encode(digest('+5511988881111'::bytea, 'sha256'), 'hex'),
    'tenant_admin'
  ),
  (
    '11111111-0000-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    'Chef Mario Batali',
    NULL,
    'kitchen'
  ),
  (
    '11111111-0000-0000-0000-000000000003',
    '11111111-1111-1111-1111-111111111111',
    'Lucia Santos',
    NULL,
    'attendant'
  ),
  (
    '11111111-0000-0000-0000-000000000004',
    '11111111-1111-1111-1111-111111111111',
    'Carlos Motoboy',
    NULL,
    'courier'
  ),
  (
    '11111111-0000-0000-0000-000000000005',
    '11111111-1111-1111-1111-111111111111',
    'Lucas Silva',
    encode(digest('+5511977772222'::bytea, 'sha256'), 'hex'),
    'customer'
  ),
  -- Tenant 2
  (
    '22222222-0000-0000-0000-000000000001',
    '22222222-2222-2222-2222-222222222222',
    'Vito Corleone',
    encode(digest('+5521999993333'::bytea, 'sha256'), 'hex'),
    'tenant_admin'
  ),
  (
    '22222222-0000-0000-0000-000000000002',
    '22222222-2222-2222-2222-222222222222',
    'Santino Corleone',
    NULL,
    'kitchen'
  ),
  (
    '22222222-0000-0000-0000-000000000003',
    '22222222-2222-2222-2222-222222222222',
    'Connie Corleone',
    NULL,
    'attendant'
  ),
  (
    '22222222-0000-0000-0000-000000000004',
    '22222222-2222-2222-2222-222222222222',
    'Luca Brasi',
    NULL,
    'courier'
  ),
  (
    '22222222-0000-0000-0000-000000000005',
    '22222222-2222-2222-2222-222222222222',
    'Mariana Souza',
    encode(digest('+5521988884444'::bytea, 'sha256'), 'hex'),
    'customer'
  ),
  -- Tenant 3
  (
    '33333333-0000-0000-0000-000000000001',
    '33333333-3333-3333-3333-333333333333',
    'Carlos Mendes',
    encode(digest('+5511966661111'::bytea, 'sha256'), 'hex'),
    'tenant_admin'
  ),
  (
    '33333333-0000-0000-0000-000000000002',
    '33333333-3333-3333-3333-333333333333',
    'Roberto Silva',
    NULL,
    'kitchen'
  ),
  (
    '33333333-0000-0000-0000-000000000003',
    '33333333-3333-3333-3333-333333333333',
    'Fernanda Lima',
    NULL,
    'attendant'
  ),
  (
    '33333333-0000-0000-0000-000000000004',
    '33333333-3333-3333-3333-333333333333',
    'Lucas Oliveira',
    NULL,
    'courier'
  ),
  (
    '33333333-0000-0000-0000-000000000005',
    '33333333-3333-3333-3333-333333333333',
    'Pedro Almeida',
    encode(digest('+5511955554444'::bytea, 'sha256'), 'hex'),
    'customer'
  )
ON CONFLICT (id) DO UPDATE SET
  tenant_id = EXCLUDED.tenant_id,
  full_name = EXCLUDED.full_name,
  phone_hash = EXCLUDED.phone_hash,
  role = EXCLUDED.role;

-- ------------------------------------------------------------------------------
-- 5. CATEGORIES
-- ------------------------------------------------------------------------------
INSERT INTO public.categories (id, tenant_id, name, sort_order, active)
VALUES
  -- Tenant 1
  ('11111111-ca01-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Pizzas Salgadas Tradicionais', 1, true),
  ('11111111-ca02-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Pizzas Especiais D.O.C.', 2, true),
  ('11111111-ca03-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Pizzas Doces Artesanais', 3, true),
  ('11111111-ca04-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Bebidas & Vinhos', 4, true),

  -- Tenant 2
  ('22222222-ca01-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Pizzas Clássicas da Casa', 1, true),
  ('22222222-ca02-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Pizzas Premium do Chef', 2, true),
  ('22222222-ca03-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'Calzones Recheados', 3, true),
  ('22222222-ca04-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', 'Bebidas & Cervejas Especiais', 4, true),

  -- Tenant 3
  ('33333333-ca01-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Pizzas Tradicionais', 1, true),
  ('33333333-ca02-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Pizzas Especiais', 2, true),
  ('33333333-ca03-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', 'Pizzas Doces', 3, true),
  ('33333333-ca04-0000-0000-000000000004', '33333333-3333-3333-3333-333333333333', 'Bebidas', 4, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  sort_order = EXCLUDED.sort_order,
  active = EXCLUDED.active;

-- ------------------------------------------------------------------------------
-- 6. PIZZA SIZES (Broto, Média, Grande, Gigante)
-- ------------------------------------------------------------------------------
INSERT INTO public.pizza_sizes (id, tenant_id, name, slices, max_flavors, base_price, active)
VALUES
  -- Tenant 1 Sizes
  ('11111111-512e-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Broto', 4, 1, 38.00, true),
  ('11111111-512e-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Média', 6, 2, 54.00, true),
  ('11111111-512e-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Grande', 8, 3, 68.00, true),
  ('11111111-512e-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Gigante', 12, 4, 88.00, true),

  -- Tenant 2 Sizes
  ('22222222-512e-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Broto', 4, 1, 35.00, true),
  ('22222222-512e-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Média', 6, 2, 49.00, true),
  ('22222222-512e-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'Grande', 8, 3, 62.00, true),
  ('22222222-512e-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', 'Gigante', 12, 4, 82.00, true),

  -- Tenant 3 Sizes
  ('33333333-512e-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Broto', 4, 1, 32.00, true),
  ('33333333-512e-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Média', 6, 2, 46.00, true),
  ('33333333-512e-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', 'Grande', 8, 3, 59.00, true),
  ('33333333-512e-0000-0000-000000000004', '33333333-3333-3333-3333-333333333333', 'Gigante', 12, 4, 79.00, true)
ON CONFLICT (id) DO UPDATE SET
  slices = EXCLUDED.slices,
  max_flavors = EXCLUDED.max_flavors,
  base_price = EXCLUDED.base_price,
  active = EXCLUDED.active;

-- ------------------------------------------------------------------------------
-- 7. PRODUCTS (Pizzas, Calzones, Drinks)
-- ------------------------------------------------------------------------------
INSERT INTO public.products (id, tenant_id, category_id, name, description, image_url, is_pizza, active, min_cost_price)
VALUES
  -- Tenant 1 Products
  (
    '11111111-b001-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '11111111-ca01-0000-0000-000000000001',
    'Margherita Verace D.O.C.',
    'Molho de tomate San Marzano DOP, mozzarella di bufala campana, manjericão fresco e azeite extravirgem.',
    'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    32.00
  ),
  (
    '11111111-b001-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '11111111-ca01-0000-0000-000000000001',
    'Diavola Calabrese',
    'Molho San Marzano, mozzarella fior di latte, salame calabrese piccante artesanal e gotas de mel de pimenta.',
    'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    38.00
  ),
  (
    '11111111-b001-0000-0000-000000000003',
    '11111111-1111-1111-1111-111111111111',
    '11111111-ca02-0000-0000-000000000002',
    'Quattro Formaggi Cremosi',
    'Fior di latte, gorgonzola dolce DOP, queijo fontina e lascas de parmigiano reggiano 24 meses.',
    'https://images.unsplash.com/photo-1573821663912-569905455b1a?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    46.00
  ),
  (
    '11111111-b001-0000-0000-000000000004',
    '11111111-1111-1111-1111-111111111111',
    '11111111-ca03-0000-0000-000000000003',
    'Nutella com Morangos Frescos',
    'Creme de avelã Nutella genuíno, morangos orgânicos laminados e lâminas de amêndoas tostadas.',
    'https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    36.00
  ),
  (
    '11111111-b001-0000-0000-000000000005',
    '11111111-1111-1111-1111-111111111111',
    '11111111-ca04-0000-0000-000000000004',
    'Coca-Cola Original 2L',
    'Refrigerante garrafa pet 2 litros gelada.',
    'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=600&q=80',
    false,
    true,
    9.00
  ),

  -- Tenant 2 Products
  (
    '22222222-b001-0000-0000-000000000001',
    '22222222-2222-2222-2222-222222222222',
    '22222222-ca01-0000-0000-000000000001',
    'Calabresa Imperial com Cebola Roxa',
    'Calabresa defumada artesanal fatiada fina, mussarela premium, cebola roxa caramelizada e azeitonas pretas.',
    'https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    36.00
  ),
  (
    '22222222-b001-0000-0000-000000000002',
    '22222222-2222-2222-2222-222222222222',
    '22222222-ca01-0000-0000-000000000001',
    'Frango Desfiado com Catupiry Original',
    'Peito de frango cozido e temperado com ervas finas, coberto com requeijão Catupiry legítimo.',
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    38.00
  ),
  (
    '22222222-b001-0000-0000-000000000003',
    '22222222-2222-2222-2222-222222222222',
    '22222222-ca02-0000-0000-000000000002',
    'Parma Crudo com Rúcula Selvagem',
    'Presunto tipo Parma curado, folhas frescas de rúcula, raspas de queijo grana padano e redução de balsâmico.',
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    44.00
  ),
  (
    '22222222-b001-0000-0000-000000000004',
    '22222222-2222-2222-2222-222222222222',
    '22222222-ca03-0000-0000-000000000003',
    'Calzone Siciliano Supremo',
    'Massa fechada crocante recheada com ricota fresca temperada, lombo defumado e queijo provolone.',
    'https://images.unsplash.com/photo-1595854341625-f33ee10dbf94?auto=format&fit=crop&w=600&q=80',
    false,
    true,
    28.00
  ),
  (
    '22222222-b001-0000-0000-000000000005',
    '22222222-2222-2222-2222-222222222222',
    '22222222-ca04-0000-0000-000000000004',
    'Cerveja Artesanal IPA 500ml',
    'Cerveja Indian Pale Ale artesanal de trigo e lúpulos cítricos selecionados.',
    'https://images.unsplash.com/photo-1608270191778-999335efd0fb?auto=format&fit=crop&w=600&q=80',
    false,
    true,
    11.00
  ),

  -- Tenant 3 Products (Pizzaria Teste)
  (
    '33333333-b001-0000-0000-000000000001',
    '33333333-3333-3333-3333-333333333333',
    '33333333-ca01-0000-0000-000000000001',
    'Calabresa Artesanal Acebolada',
    'Molho de tomate da casa, muçarela selecionada, calabresa fatiada e cebola roxa fresca.',
    'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    40.00
  ),
  (
    '33333333-b001-0000-0000-000000000002',
    '33333333-3333-3333-3333-333333333333',
    '33333333-ca01-0000-0000-000000000001',
    'Marguerita Clássica',
    'Molho de tomate artesanal, muçarela derretida, rodelas de tomate e manjericão fresco.',
    'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    32.00
  ),
  (
    '33333333-b001-0000-0000-000000000003',
    '33333333-3333-3333-3333-333333333333',
    '33333333-ca02-0000-0000-000000000002',
    'Portuguesa Completa',
    'Presunto magro, muçarela, ovos cozidos, cebola, ervilhas frescas e azeitonas pretas.',
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    42.00
  ),
  (
    '33333333-b001-0000-0000-000000000004',
    '33333333-3333-3333-3333-333333333333',
    '33333333-ca04-0000-0000-000000000004',
    'Guaraná Antarctica 2L',
    'Refrigerante Guaraná Antarctica garrafa 2 litros bem gelado.',
    'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=600&q=80',
    false,
    true,
    7.50
  )
ON CONFLICT (id) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  is_pizza = EXCLUDED.is_pizza,
  active = EXCLUDED.active,
  min_cost_price = EXCLUDED.min_cost_price;

-- ------------------------------------------------------------------------------
-- 8. PIZZA FLAVORS
-- ------------------------------------------------------------------------------
INSERT INTO public.pizza_flavors (id, tenant_id, product_id, additional_price, active)
VALUES
  -- Tenant 1 Flavors
  ('11111111-f1a0-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '11111111-b001-0000-0000-000000000001', 0.00, true),
  ('11111111-f1a0-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '11111111-b001-0000-0000-000000000002', 6.00, true),
  ('11111111-f1a0-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '11111111-b001-0000-0000-000000000003', 5.00, true),
  ('11111111-f1a0-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', '11111111-b001-0000-0000-000000000004', 8.00, true),

  -- Tenant 2 Flavors
  ('22222222-f1a0-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '22222222-b001-0000-0000-000000000001', 0.00, true),
  ('22222222-f1a0-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '22222222-b001-0000-0000-000000000002', 4.00, true),
  ('22222222-f1a0-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', '22222222-b001-0000-0000-000000000003', 12.00, true),

  -- Tenant 3 Flavors
  ('33333333-f1a0-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', '33333333-b001-0000-0000-000000000001', 0.00, true),
  ('33333333-f1a0-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', '33333333-b001-0000-0000-000000000002', 0.00, true),
  ('33333333-f1a0-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', '33333333-b001-0000-0000-000000000003', 5.00, true)
ON CONFLICT (id) DO UPDATE SET
  additional_price = EXCLUDED.additional_price,
  active = EXCLUDED.active;

-- ------------------------------------------------------------------------------
-- 8.1. PIZZA CRUSTS (Massa Tradicional & Bordas Recheadas)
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
ON CONFLICT (tenant_id, name) DO UPDATE SET
  slug = EXCLUDED.slug,
  additional_price = EXCLUDED.additional_price,
  is_default = EXCLUDED.is_default,
  sort_order = EXCLUDED.sort_order,
  active = EXCLUDED.active;

-- ------------------------------------------------------------------------------
-- 9. ORDERS (Samples showcasing lifecycle statuses: received, preparing, in_transit, completed)
-- ------------------------------------------------------------------------------
INSERT INTO public.orders (
  id,
  tenant_id,
  customer_profile_id,
  status,
  total_amount,
  delivery_fee,
  payment_method,
  payment_status,
  delivery_address_json,
  created_at
) VALUES
  -- Tenant 1: Order 1 (Status: received - Kitchen needs to see this)
  (
    '11111111-00d0-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '11111111-0000-0000-0000-000000000005',
    'received',
    75.50,
    7.50,
    'pix',
    'paid',
    '{
      "street": "Alameda dos Anapurus",
      "number": "450",
      "complement": "Apto 82",
      "neighborhood": "Moema",
      "city": "São Paulo",
      "state": "SP",
      "postal_code": "04087-001"
    }'::jsonb,
    now() - interval '25 minutes'
  ),
  -- Tenant 1: Order 2 (Status: preparing - In the oven)
  (
    '11111111-00d0-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '11111111-0000-0000-0000-000000000005',
    'preparing',
    89.50,
    7.50,
    'credit_card',
    'paid',
    '{
      "street": "Rua Pamplona",
      "number": "1200",
      "neighborhood": "Jardim Paulista",
      "city": "São Paulo",
      "state": "SP",
      "postal_code": "01405-001"
    }'::jsonb,
    now() - interval '40 minutes'
  ),
  -- Tenant 1: Order 3 (Status: completed - Past order)
  (
    '11111111-00d0-0000-0000-000000000003',
    '11111111-1111-1111-1111-111111111111',
    '11111111-0000-0000-0000-000000000005',
    'completed',
    61.50,
    7.50,
    'pix',
    'paid',
    '{
      "street": "Alameda dos Anapurus",
      "number": "450",
      "complement": "Apto 82",
      "neighborhood": "Moema",
      "city": "São Paulo",
      "state": "SP",
      "postal_code": "04087-001"
    }'::jsonb,
    now() - interval '2 days'
  ),
  -- Tenant 2: Order 1 (Status: in_transit - Courier handling)
  (
    '22222222-00d0-0000-0000-000000000001',
    '22222222-2222-2222-2222-222222222222',
    '22222222-0000-0000-0000-000000000005',
    'in_transit',
    82.00,
    8.00,
    'credit_card',
    'paid',
    '{
      "street": "Avenida Atlântica",
      "number": "2100",
      "complement": "Bloco B",
      "neighborhood": "Copacabana",
      "city": "Rio de Janeiro",
      "state": "RJ",
      "postal_code": "22041-001"
    }'::jsonb,
    now() - interval '18 minutes'
  )
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  total_amount = EXCLUDED.total_amount,
  delivery_fee = EXCLUDED.delivery_fee,
  payment_method = EXCLUDED.payment_method,
  payment_status = EXCLUDED.payment_status,
  delivery_address_json = EXCLUDED.delivery_address_json;

-- ------------------------------------------------------------------------------
-- 10. ORDER ITEMS
-- ------------------------------------------------------------------------------
INSERT INTO public.order_items (
  id,
  order_id,
  tenant_id,
  product_id,
  size_id,
  flavors_json,
  quantity,
  unit_price,
  subtotal
) VALUES
  -- Order 1: 1 Grande Pizza (2 flavors: Margherita + Diavola)
  (
    '11111111-17e0-0000-0000-000000000001',
    '11111111-00d0-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '11111111-b001-0000-0000-000000000001', -- Primary product
    '11111111-512e-0000-0000-000000000003', -- Grande size (base 68.00)
    '[
      {"flavor_id": "11111111-f1a0-0000-0000-000000000001", "name": "Margherita Verace D.O.C.", "additional_price": 0.00},
      {"flavor_id": "11111111-f1a0-0000-0000-000000000002", "name": "Diavola Calabrese", "additional_price": 6.00}
    ]'::jsonb,
    1,
    68.00,
    68.00
  ),
  -- Order 2: 1 Grande Pizza (Quattro Formaggi) + 1 Coca-Cola 2L
  (
    '11111111-17e0-0000-0000-000000000002',
    '11111111-00d0-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '11111111-b001-0000-0000-000000000003',
    '11111111-512e-0000-0000-000000000003',
    '[{"flavor_id": "11111111-f1a0-0000-0000-000000000003", "name": "Quattro Formaggi Cremosi", "additional_price": 5.00}]'::jsonb,
    1,
    73.00,
    73.00
  ),
  (
    '11111111-17e0-0000-0000-000000000003',
    '11111111-00d0-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '11111111-b001-0000-0000-000000000005',
    NULL, -- No pizza size (Beverage)
    NULL,
    1,
    9.00,
    9.00
  ),
  -- Tenant 2 Order 1: 1 Grande Pizza (Parma Crudo com Rúcula)
  (
    '22222222-17e0-0000-0000-000000000001',
    '22222222-00d0-0000-0000-000000000001',
    '22222222-2222-2222-2222-222222222222',
    '22222222-b001-0000-0000-000000000003',
    '22222222-512e-0000-0000-000000000003',
    '[{"flavor_id": "22222222-f1a0-0000-0000-000000000003", "name": "Parma Crudo com Rúcula Selvagem", "additional_price": 12.00}]'::jsonb,
    1,
    74.00,
    74.00
  )
ON CONFLICT (id) DO UPDATE SET
  quantity = EXCLUDED.quantity,
  unit_price = EXCLUDED.unit_price,
  subtotal = EXCLUDED.subtotal;

-- ------------------------------------------------------------------------------
-- 11. ORDER STATUS HISTORY (Explicit transitions beyond initial trigger)
-- ------------------------------------------------------------------------------
INSERT INTO public.order_status_history (
  id,
  order_id,
  tenant_id,
  from_status,
  to_status,
  changed_by,
  created_at
) VALUES
  (
    '11111111-4150-0000-0000-000000000001',
    '11111111-00d0-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    'received',
    'preparing',
    '11111111-0000-0000-0000-000000000002', -- Kitchen chef Mario
    now() - interval '30 minutes'
  ),
  (
    '22222222-4150-0000-0000-000000000001',
    '22222222-00d0-0000-0000-000000000001',
    '22222222-2222-2222-2222-222222222222',
    'received',
    'preparing',
    '22222222-0000-0000-0000-000000000002',
    now() - interval '15 minutes'
  ),
  (
    '22222222-4150-0000-0000-000000000002',
    '22222222-00d0-0000-0000-000000000001',
    '22222222-2222-2222-2222-222222222222',
    'preparing',
    'in_transit',
    '22222222-0000-0000-0000-000000000004', -- Courier Luca
    now() - interval '5 minutes'
  )
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 12. AUDIT LOGS (LGPD Immutable Security Log Examples)
-- ------------------------------------------------------------------------------
INSERT INTO public.audit_logs (
  id,
  tenant_id,
  actor_id,
  action,
  resource,
  details_json,
  ip_address,
  timestamp
) VALUES
  (
    '11111111-a0d1-0000-0000-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '11111111-0000-0000-0000-000000000001',
    'UPDATE_SETTINGS',
    'tenant_settings',
    '{"changed_fields": ["delivery_fee_base", "open_hours_json"], "reason": "Atualização tarifária semanal"}'::jsonb,
    '177.136.241.10',
    now() - interval '1 day'
  ),
  (
    '11111111-a0d1-0000-0000-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '11111111-0000-0000-0000-000000000005',
    'CREATE_ORDER',
    'orders',
    '{"order_id": "11111111-00d0-0000-0000-000000000001", "payment_method": "pix", "total": 75.50}'::jsonb,
    '187.58.12.94',
    now() - interval '25 minutes'
  ),
  (
    '22222222-a0d1-0000-0000-000000000001',
    '22222222-2222-2222-2222-222222222222',
    '22222222-0000-0000-0000-000000000004',
    'DISPATCH_ORDER',
    'orders',
    '{"order_id": "22222222-00d0-0000-0000-000000000001", "courier": "Luca Brasi", "status": "in_transit"}'::jsonb,
    '179.184.200.52',
    now() - interval '5 minutes'
  ),
  (
    '00000000-a0d1-0000-0000-000000000001',
    NULL,
    '00000000-0000-0000-0000-000000000001',
    'GLOBAL_BILLING_INSPECTION',
    'tenants',
    '{"action": "MONTHLY_RECONCILIATION", "tenants_audited": 2}'::jsonb,
    '200.189.112.5',
    now() - interval '3 hours'
  )
ON CONFLICT (id) DO NOTHING;
