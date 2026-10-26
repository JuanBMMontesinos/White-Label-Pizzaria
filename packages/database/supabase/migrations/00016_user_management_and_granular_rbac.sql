-- ==============================================================================
-- Migration: 00016_user_management_and_granular_rbac.sql
-- Description:
--   1. Evolves public.profiles with email, phone, is_active, and last_login_at.
--   2. Creates composite and lookup indexes on profiles for active staff and emails.
--   3. Introduces granular Role-Based Access Control (RBAC):
--      - public.role_permissions (role catalog with default permissions for all 11 modules)
--      - public.user_permissions (granular per-user overrides: granted true/false)
--   4. Configures Row Level Security (RLS) for role and user permission tables.
--   5. Updates public.handle_new_user() trigger to synchronize email, phone, and is_active.
--   6. Seeds the complete permissions catalog across tenant_admin, attendant, kitchen, and courier.
-- System: Pizzaria Platform
-- ==============================================================================

SET search_path TO public, extensions;

-- ------------------------------------------------------------------------------
-- 1. EVOLVE public.profiles WITH USER MANAGEMENT COLUMNS & INDEXES
-- ------------------------------------------------------------------------------

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

-- Backfill initial email and phone from auth.users if available
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    UPDATE public.profiles p
    SET
      email = COALESCE(p.email, u.email),
      phone = COALESCE(p.phone, u.phone, (u.raw_user_meta_data->>'phone')::TEXT)
    FROM auth.users u
    WHERE p.id = u.id AND (p.email IS NULL OR p.phone IS NULL);
  END IF;
END $$;

-- Optimized indexes for staff querying and multi-tenant user authentication lookup
CREATE INDEX IF NOT EXISTS idx_profiles_tenant_active_role
  ON public.profiles(tenant_id, is_active, role);

CREATE INDEX IF NOT EXISTS idx_profiles_tenant_email
  ON public.profiles(tenant_id, email);

-- ------------------------------------------------------------------------------
-- 2. CREATE RBAC TABLES: role_permissions & user_permissions
-- ------------------------------------------------------------------------------

-- 2.1 Role-level default permissions catalog
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role public.user_role NOT NULL,
  permission_key TEXT NOT NULL,
  module_group TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (role, permission_key)
);

CREATE INDEX IF NOT EXISTS idx_role_permissions_role
  ON public.role_permissions(role);

-- 2.2 Granular user-level permission overrides
CREATE TABLE IF NOT EXISTS public.user_permissions (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (user_id, permission_key)
);

CREATE INDEX IF NOT EXISTS idx_user_permissions_tenant_user
  ON public.user_permissions(tenant_id, user_id);

-- Auto-update updated_at on user_permissions
DROP TRIGGER IF EXISTS trg_user_permissions_updated_at ON public.user_permissions;
CREATE TRIGGER trg_user_permissions_updated_at
  BEFORE UPDATE ON public.user_permissions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;

-- 3.1 role_permissions policies
-- Read-only for all authenticated users; changes restricted to superadmin.
DROP POLICY IF EXISTS "role_permissions_select_policy" ON public.role_permissions;
CREATE POLICY "role_permissions_select_policy"
  ON public.role_permissions FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "role_permissions_admin_write_policy" ON public.role_permissions;
CREATE POLICY "role_permissions_admin_write_policy"
  ON public.role_permissions FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- 3.2 user_permissions policies
-- SELECT: Users can read their own permissions, tenant_admins can read permissions in their tenant, superadmin can read all.
DROP POLICY IF EXISTS "user_permissions_select_policy" ON public.user_permissions;
CREATE POLICY "user_permissions_select_policy"
  ON public.user_permissions FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- INSERT / UPDATE / DELETE: Tenant admin can manage user permissions for users in their store; superadmin has global access.
DROP POLICY IF EXISTS "user_permissions_write_policy" ON public.user_permissions;
CREATE POLICY "user_permissions_write_policy"
  ON public.user_permissions FOR ALL
  TO authenticated
  USING (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  )
  WITH CHECK (
    (tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin')
    OR public.is_superadmin()
  );

-- ------------------------------------------------------------------------------
-- 4. UPDATE public.handle_new_user() TRIGGER FUNCTION
-- ------------------------------------------------------------------------------
-- Synchronizes email, phone, and is_active on user profile creation/updates from auth.users.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role user_role;
  v_tenant_id UUID;
  v_raw_role TEXT;
  v_phone TEXT;
  v_phone_hash TEXT;
  v_full_name TEXT;
  v_email TEXT;
  v_is_active BOOLEAN;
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

  v_tenant_id := NULL;
  IF NEW.raw_user_meta_data->>'tenant_id' IS NOT NULL THEN
    BEGIN
      SELECT id INTO v_tenant_id
      FROM public.tenants
      WHERE id = (NEW.raw_user_meta_data->>'tenant_id')::UUID;
    EXCEPTION
      WHEN OTHERS THEN
        v_tenant_id := NULL;
    END;
  END IF;

  v_phone := COALESCE(NEW.raw_user_meta_data->>'phone', NEW.phone);
  IF v_phone IS NOT NULL AND LENGTH(TRIM(v_phone)) > 0 THEN
    BEGIN
      v_phone_hash := encode(extensions.digest(convert_to(TRIM(v_phone), 'UTF8'), 'sha256'), 'hex');
    EXCEPTION
      WHEN undefined_function OR invalid_schema_name THEN
        BEGIN
          v_phone_hash := encode(public.digest(convert_to(TRIM(v_phone), 'UTF8'), 'sha256'), 'hex');
        EXCEPTION
          WHEN undefined_function THEN
            v_phone_hash := NULL;
        END;
    END;
  ELSE
    v_phone_hash := NULL;
  END IF;

  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Cliente'
  );

  v_email := NEW.email;
  v_is_active := COALESCE((NEW.raw_user_meta_data->>'is_active')::BOOLEAN, true);

  INSERT INTO public.profiles (
    id,
    tenant_id,
    full_name,
    phone_hash,
    role,
    email,
    phone,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    NEW.id,
    v_tenant_id,
    v_full_name,
    v_phone_hash,
    v_role,
    v_email,
    v_phone,
    v_is_active,
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  )
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = COALESCE(EXCLUDED.tenant_id, public.profiles.tenant_id),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, 'Cliente'), public.profiles.full_name),
    phone_hash = COALESCE(EXCLUDED.phone_hash, public.profiles.phone_hash),
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    is_active = COALESCE(EXCLUDED.is_active, public.profiles.is_active),
    updated_at = timezone('utc'::text, now());

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- ------------------------------------------------------------------------------
-- 5. SEED DEFAULT PERMISSIONS CATALOG FOR OPERATIONAL ROLES
-- ------------------------------------------------------------------------------
-- Covers all 11 modules:
-- 1. Painel, 2. PDV, 3. Caixa, 4. Pedidos, 5. Clientes, 6. KDS, 7. Expedição,
-- 8. Cardápio & IA, 9. Estoque & NFe, 10. Precificação IA, 11. Equipe & Acessos.

INSERT INTO public.role_permissions (role, permission_key, module_group, description)
VALUES
  -- ============================================================================
  -- TENANT ADMIN (Full access across all modules for their tenant)
  -- ============================================================================
  -- 1. Painel
  ('tenant_admin', 'dashboard.view', 'Painel', 'Visualizar dashboard e métricas gerais do restaurante'),
  -- 2. PDV
  ('tenant_admin', 'pos.access', 'PDV', 'Acessar frente de caixa e PDV'),
  ('tenant_admin', 'pos.create_order', 'PDV', 'Criar e lançar novos pedidos balcão/salão'),
  ('tenant_admin', 'pos.apply_discount', 'PDV', 'Aplicar descontos especiais no pedido'),
  -- 3. Caixa
  ('tenant_admin', 'cash.view', 'Caixa', 'Visualizar fluxo e movimentações do caixa'),
  ('tenant_admin', 'cash.manage_drawer', 'Caixa', 'Efetuar sangrias, reforços e suprimentos de caixa'),
  ('tenant_admin', 'cash.close_session', 'Caixa', 'Realizar conferência e fechamento de turno do caixa'),
  -- 4. Pedidos
  ('tenant_admin', 'orders.view', 'Pedidos', 'Consultar listagem e histórico de pedidos'),
  ('tenant_admin', 'orders.reprint_ticket', 'Pedidos', 'Reimprimir comandas e vias de entrega'),
  ('tenant_admin', 'orders.update_status', 'Pedidos', 'Alterar status operacional de pedidos'),
  ('tenant_admin', 'orders.cancel', 'Pedidos', 'Cancelar pedidos e autorizar estornos'),
  ('tenant_admin', 'orders.export_csv', 'Pedidos', 'Exportar relatórios de pedidos em CSV'),
  -- 5. Clientes
  ('tenant_admin', 'customers.view', 'Clientes', 'Consultar base e histórico de clientes'),
  ('tenant_admin', 'customers.create', 'Clientes', 'Cadastrar novos clientes'),
  ('tenant_admin', 'customers.edit', 'Clientes', 'Atualizar dados e endereços de clientes'),
  ('tenant_admin', 'customers.contact_whatsapp', 'Clientes', 'Disparar mensagens ou iniciar contato via WhatsApp'),
  ('tenant_admin', 'customers.export_lgpd', 'Clientes', 'Exportar dados de clientes sob diretrizes LGPD'),
  -- 6. KDS
  ('tenant_admin', 'kds.view', 'KDS', 'Visualizar tela de produção da cozinha (KDS)'),
  ('tenant_admin', 'kds.advance_status', 'KDS', 'Avançar etapas de preparo dos itens'),
  ('tenant_admin', 'kds.prioritize_order', 'KDS', 'Alterar prioridade de produção no KDS'),
  -- 7. Expedição
  ('tenant_admin', 'expedition.view', 'Expedição', 'Visualizar pedidos prontos e despacho'),
  ('tenant_admin', 'expedition.dispatch', 'Expedição', 'Atribuir entregadores e despachar entregas'),
  -- 8. Cardápio & IA
  ('tenant_admin', 'menu.view', 'Cardápio & IA', 'Visualizar catálogo e cardápio'),
  ('tenant_admin', 'menu.pause_items', 'Cardápio & IA', 'Pausar ou reativar produtos esgotados'),
  ('tenant_admin', 'menu.manage_catalog', 'Cardápio & IA', 'Criar e editar produtos, categorias e sabores'),
  ('tenant_admin', 'menu.ai_import', 'Cardápio & IA', 'Importar cardápio via IA (OCR / PDF)'),
  -- 9. Estoque & NFe
  ('tenant_admin', 'stock.view', 'Estoque & NFe', 'Consultar níveis de estoque e insumos'),
  ('tenant_admin', 'stock.manage_entries', 'Estoque & NFe', 'Lançar entradas manuais e perdas de estoque'),
  ('tenant_admin', 'stock.import_nfe', 'Estoque & NFe', 'Importar insumos via arquivo XML de NFe'),
  -- 10. Precificação IA
  ('tenant_admin', 'pricing.view', 'Precificação IA', 'Visualizar simulações e histórico de preços dinâmicos'),
  ('tenant_admin', 'pricing.manage_rules', 'Precificação IA', 'Configurar multiplicadores e regras de preço dinâmico'),
  -- 11. Equipe & Acessos
  ('tenant_admin', 'users.view', 'Equipe & Acessos', 'Visualizar membros da equipe e colaboradores'),
  ('tenant_admin', 'users.manage', 'Equipe & Acessos', 'Convidar, ativar/desativar e editar colaboradores'),
  ('tenant_admin', 'users.permissions', 'Equipe & Acessos', 'Gerenciar permissões granulares dos colaboradores'),

  -- ============================================================================
  -- ATTENDANT (Front-of-house, POS, Cashier, Orders, Customers, Expedition)
  -- ============================================================================
  -- 1. Painel
  ('attendant', 'dashboard.view', 'Painel', 'Visualizar dashboard e métricas gerais do restaurante'),
  -- 2. PDV
  ('attendant', 'pos.access', 'PDV', 'Acessar frente de caixa e PDV'),
  ('attendant', 'pos.create_order', 'PDV', 'Criar e lançar novos pedidos balcão/salão'),
  ('attendant', 'pos.apply_discount', 'PDV', 'Aplicar descontos especiais no pedido'),
  -- 3. Caixa
  ('attendant', 'cash.view', 'Caixa', 'Visualizar fluxo e movimentações do caixa'),
  ('attendant', 'cash.manage_drawer', 'Caixa', 'Efetuar sangrias, reforços e suprimentos de caixa'),
  ('attendant', 'cash.close_session', 'Caixa', 'Realizar conferência e fechamento de turno do caixa'),
  -- 4. Pedidos
  ('attendant', 'orders.view', 'Pedidos', 'Consultar listagem e histórico de pedidos'),
  ('attendant', 'orders.reprint_ticket', 'Pedidos', 'Reimprimir comandas e vias de entrega'),
  ('attendant', 'orders.update_status', 'Pedidos', 'Alterar status operacional de pedidos'),
  -- 5. Clientes
  ('attendant', 'customers.view', 'Clientes', 'Consultar base e histórico de clientes'),
  ('attendant', 'customers.create', 'Clientes', 'Cadastrar novos clientes'),
  ('attendant', 'customers.edit', 'Clientes', 'Atualizar dados e endereços de clientes'),
  ('attendant', 'customers.contact_whatsapp', 'Clientes', 'Disparar mensagens ou iniciar contato via WhatsApp'),
  -- 6. KDS
  ('attendant', 'kds.view', 'KDS', 'Visualizar tela de produção da cozinha (KDS)'),
  -- 7. Expedição
  ('attendant', 'expedition.view', 'Expedição', 'Visualizar pedidos prontos e despacho'),
  ('attendant', 'expedition.dispatch', 'Expedição', 'Atribuir entregadores e despachar entregas'),
  -- 8. Cardápio & IA
  ('attendant', 'menu.view', 'Cardápio & IA', 'Visualizar catálogo e cardápio'),
  ('attendant', 'menu.pause_items', 'Cardápio & IA', 'Pausar ou reativar produtos esgotados'),
  -- 9. Estoque & NFe
  ('attendant', 'stock.view', 'Estoque & NFe', 'Consultar níveis de estoque e insumos'),

  -- ============================================================================
  -- KITCHEN (Production, KDS, Menu Pause, Stock visibility)
  -- ============================================================================
  -- 4. Pedidos
  ('kitchen', 'orders.view', 'Pedidos', 'Consultar listagem e histórico de pedidos'),
  -- 6. KDS
  ('kitchen', 'kds.view', 'KDS', 'Visualizar tela de produção da cozinha (KDS)'),
  ('kitchen', 'kds.advance_status', 'KDS', 'Avançar etapas de preparo dos itens'),
  ('kitchen', 'kds.prioritize_order', 'KDS', 'Alterar prioridade de produção no KDS'),
  -- 8. Cardápio & IA
  ('kitchen', 'menu.view', 'Cardápio & IA', 'Visualizar catálogo e cardápio'),
  ('kitchen', 'menu.pause_items', 'Cardápio & IA', 'Pausar ou reativar produtos esgotados'),
  -- 9. Estoque & NFe
  ('kitchen', 'stock.view', 'Estoque & NFe', 'Consultar níveis de estoque e insumos'),

  -- ============================================================================
  -- COURIER (Delivery, Route & Dispatch)
  -- ============================================================================
  -- 4. Pedidos
  ('courier', 'orders.view', 'Pedidos', 'Consultar listagem e histórico de pedidos'),
  -- 7. Expedição
  ('courier', 'expedition.view', 'Expedição', 'Visualizar pedidos prontos e despacho'),
  ('courier', 'expedition.dispatch', 'Expedição', 'Atribuir entregadores e despachar entregas')

ON CONFLICT (role, permission_key) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 6. TABLE PERMISSIONS & GRANTS
-- ------------------------------------------------------------------------------
GRANT ALL ON public.role_permissions TO postgres, anon, authenticated, service_role;
GRANT ALL ON public.user_permissions TO postgres, anon, authenticated, service_role;
