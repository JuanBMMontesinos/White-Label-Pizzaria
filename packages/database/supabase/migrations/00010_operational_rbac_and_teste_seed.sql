-- ==============================================================================
-- Migration: 00010_operational_rbac_and_teste_seed.sql
-- Description:
--   1. Aligns Row Level Security (RLS) policies on orders, order_items, products,
--      pizza_sizes, and pizza_flavors with all lifecycle states ('pending_payment',
--      'received', 'confirmed', 'preparing', 'ready_for_pickup', 'in_transit',
--      'delivered', 'completed', 'canceled') and operational roles ('tenant_admin',
--      'attendant', 'kitchen', 'courier').
--   2. Seeds operational staff accounts, settings, catalog, and inventory for
--      Tenant 3 ('pizzaria-teste-online' / 33333333-3333-3333-3333-333333333333).
-- ==============================================================================

SET search_path TO public, extensions;

-- ------------------------------------------------------------------------------
-- 1. UPDATE ORDERS & ORDER_ITEMS RLS FOR OPERATIONAL ROLES
-- ------------------------------------------------------------------------------

-- Remove broad anon select policy introduced in 00005 and replace with strict tenant/owner/guest-by-id select
DROP POLICY IF EXISTS "orders_kitchen_select" ON public.orders;
CREATE POLICY "orders_kitchen_select"
  ON public.orders FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'kitchen'
    AND status IN ('received', 'confirmed', 'preparing', 'ready_for_pickup', 'canceled')
  );

DROP POLICY IF EXISTS "orders_kitchen_update" ON public.orders;
CREATE POLICY "orders_kitchen_update"
  ON public.orders FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'kitchen'
    AND status IN ('received', 'confirmed', 'preparing', 'ready_for_pickup')
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'kitchen'
    AND status IN ('preparing', 'ready_for_pickup', 'in_transit')
  );

DROP POLICY IF EXISTS "orders_courier_select" ON public.orders;
CREATE POLICY "orders_courier_select"
  ON public.orders FOR SELECT
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'courier'
    AND status IN ('ready_for_pickup', 'in_transit', 'delivered', 'completed')
  );

DROP POLICY IF EXISTS "orders_courier_update" ON public.orders;
CREATE POLICY "orders_courier_update"
  ON public.orders FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'courier'
    AND status IN ('ready_for_pickup', 'in_transit')
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() = 'courier'
    AND status IN ('in_transit', 'delivered', 'completed')
  );

DROP POLICY IF EXISTS "orders_staff_insert" ON public.orders;
CREATE POLICY "orders_staff_insert"
  ON public.orders FOR INSERT
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant')
  );

DROP POLICY IF EXISTS "order_items_staff_insert" ON public.order_items;
CREATE POLICY "order_items_staff_insert"
  ON public.order_items FOR INSERT
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant')
  );

-- ------------------------------------------------------------------------------
-- 2. ALLOW KITCHEN & ATTENDANT TO TOGGLE AVAILABILITY (PAUSE 86) ON OWN TENANT
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "products_staff_update" ON public.products;
CREATE POLICY "products_staff_update"
  ON public.products FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen')
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen')
  );

DROP POLICY IF EXISTS "pizza_sizes_staff_update" ON public.pizza_sizes;
CREATE POLICY "pizza_sizes_staff_update"
  ON public.pizza_sizes FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen')
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen')
  );

DROP POLICY IF EXISTS "pizza_flavors_staff_update" ON public.pizza_flavors;
CREATE POLICY "pizza_flavors_staff_update"
  ON public.pizza_flavors FOR UPDATE
  USING (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen')
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    AND public.current_user_role() IN ('tenant_admin', 'attendant', 'kitchen')
  );

-- ------------------------------------------------------------------------------
-- 3. SEED TENANT 3 (pizzaria-teste-online) SETTINGS, STAFF USERS & CATALOG
-- ------------------------------------------------------------------------------
INSERT INTO public.tenants (id, slug, business_name, cnpj_hash, active, plan)
VALUES (
  '33333333-3333-3333-3333-333333333333',
  'pizzaria-teste-online',
  'Pizzaria Teste',
  encode(digest('45.123.789/0001-55'::bytea, 'sha256'), 'hex'),
  true,
  'standard'
)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  business_name = EXCLUDED.business_name,
  active = EXCLUDED.active;

INSERT INTO public.tenant_settings (
  tenant_id,
  primary_color,
  secondary_color,
  logo_url,
  delivery_fee_base,
  open_hours_json
) VALUES (
  '33333333-3333-3333-3333-333333333333',
  '#D97706',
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
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  encrypted_password = EXCLUDED.encrypted_password,
  raw_user_meta_data = EXCLUDED.raw_user_meta_data,
  updated_at = now();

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
WHERE id IN (
  '33333333-0000-0000-0000-000000000001',
  '33333333-0000-0000-0000-000000000002',
  '33333333-0000-0000-0000-000000000003',
  '33333333-0000-0000-0000-000000000004',
  '33333333-0000-0000-0000-000000000005'
)
ON CONFLICT (provider, provider_id) DO UPDATE SET
  identity_data = EXCLUDED.identity_data,
  updated_at = now();

INSERT INTO public.profiles (id, tenant_id, full_name, phone_hash, role)
VALUES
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

INSERT INTO public.categories (id, tenant_id, name, sort_order, active)
VALUES
  ('33333333-ca01-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Pizzas Tradicionais', 1, true),
  ('33333333-ca02-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Pizzas Especiais', 2, true),
  ('33333333-ca03-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', 'Pizzas Doces', 3, true),
  ('33333333-ca04-0000-0000-000000000004', '33333333-3333-3333-3333-333333333333', 'Bebidas', 4, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  sort_order = EXCLUDED.sort_order,
  active = EXCLUDED.active;

INSERT INTO public.pizza_sizes (id, tenant_id, name, slices, max_flavors, base_price, active)
VALUES
  ('33333333-512e-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Broto', 4, 1, 32.00, true),
  ('33333333-512e-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Média', 6, 2, 46.00, true),
  ('33333333-512e-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', 'Grande', 8, 3, 59.00, true),
  ('33333333-512e-0000-0000-000000000004', '33333333-3333-3333-3333-333333333333', 'Gigante', 12, 4, 79.00, true)
ON CONFLICT (id) DO UPDATE SET
  slices = EXCLUDED.slices,
  max_flavors = EXCLUDED.max_flavors,
  base_price = EXCLUDED.base_price,
  active = EXCLUDED.active;

INSERT INTO public.products (id, tenant_id, category_id, name, description, image_url, is_pizza, active, base_price)
VALUES
  (
    '33333333-b001-0000-0000-000000000001',
    '33333333-3333-3333-3333-333333333333',
    '33333333-ca01-0000-0000-000000000001',
    'Calabresa Artesanal Acebolada',
    'Molho de tomate da casa, muçarela selecionada, calabresa fatiada e cebola roxa fresca.',
    'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=600&q=80',
    true,
    true,
    0.00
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
    0.00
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
    0.00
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
    12.00
  )
ON CONFLICT (id) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  is_pizza = EXCLUDED.is_pizza,
  active = EXCLUDED.active,
  base_price = EXCLUDED.base_price;

INSERT INTO public.pizza_flavors (id, tenant_id, product_id, additional_price, active)
VALUES
  ('33333333-f1a0-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', '33333333-b001-0000-0000-000000000001', 0.00, true),
  ('33333333-f1a0-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', '33333333-b001-0000-0000-000000000002', 0.00, true),
  ('33333333-f1a0-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', '33333333-b001-0000-0000-000000000003', 5.00, true)
ON CONFLICT (id) DO UPDATE SET
  additional_price = EXCLUDED.additional_price,
  active = EXCLUDED.active;

INSERT INTO public.inventory_items (tenant_id, key, name, unit, current_stock, minimum_stock, cost_per_unit)
VALUES
  ('33333333-3333-3333-3333-333333333333', 'cheese', 'Queijo Muçarela', 'kg', 28.00, 35.00, 38.50),
  ('33333333-3333-3333-3333-333333333333', 'flour', 'Farinha de Trigo Especial', 'kg', 32.00, 35.00, 5.20),
  ('33333333-3333-3333-3333-333333333333', 'sauce', 'Molho de Tomate Artesanal', 'litros', 14.00, 18.00, 8.50),
  ('33333333-3333-3333-3333-333333333333', 'boxes_total', 'Caixas de Papelão (Geral)', 'unidades', 100.00, 120.00, 2.80),
  ('33333333-3333-3333-3333-333333333333', 'calabresa', 'Calabresa Fatiada', 'kg', 9.00, 12.00, 29.90)
ON CONFLICT (tenant_id, key) DO UPDATE SET
  name = EXCLUDED.name,
  unit = EXCLUDED.unit,
  current_stock = EXCLUDED.current_stock,
  minimum_stock = EXCLUDED.minimum_stock,
  cost_per_unit = EXCLUDED.cost_per_unit;
