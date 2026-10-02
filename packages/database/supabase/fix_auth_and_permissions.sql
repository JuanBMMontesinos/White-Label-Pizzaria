-- ==============================================================================
-- FIX SUPABASE AUTH & PERMISSIONS FOR WHITE-LABEL PIZZARIA
-- Script: fix_auth_and_permissions.sql
-- Description: 
--  1. Concede permissões essenciais ao schema public para os roles do Supabase
--     (anon, authenticated, service_role).
--  2. Normaliza colunas de token em auth.users para evitar erros 500
--     ("Database error querying schema").
--  3. Popula a tabela auth.identities para habilitar login com e-mail/senha no GoTrue.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. CONCESSÃO DE PERMISSÕES AO SCHEMA E TABELAS PÚBLICAS
-- ------------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO postgres, anon, authenticated, service_role, supabase_auth_admin;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 2. NORMALIZAÇÃO DE COLUNAS DE TOKEN EM auth.users (EVITA ERRO 500 NO GOTRUE)
-- ------------------------------------------------------------------------------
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
-- 3. SINCRONIZAÇÃO DE IDENTIDADES EM auth.identities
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

-- ------------------------------------------------------------------------------
-- 4. GARANTIR ATUALIZAÇÃO DOS METADADOS DE ROLE NOS USUÁRIOS SEED
-- ------------------------------------------------------------------------------
UPDATE auth.users
SET raw_app_meta_data = jsonb_build_object(
  'provider', 'email',
  'providers', jsonb_build_array('email')
)
WHERE raw_app_meta_data IS NULL OR raw_app_meta_data = '{}'::jsonb;
