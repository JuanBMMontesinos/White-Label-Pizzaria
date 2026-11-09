-- ==============================================================================
-- Migration: 00018_tenant_channels_and_ai_agent.sql
-- Description:
--   1. Enables pgvector extension for AI RAG semantic search.
--   2. Updates public.tenant_customers to support dynamic guest registration from
--      WhatsApp/Telegram without requiring an initial auth.users record.
--   3. Creates public.tenant_channel_settings for isolated WhatsApp (Evolution API)
--      and Telegram Bot API credentials, states and AI agent personality per pizzeria.
--   4. Creates public.ai_agent_conversations and public.ai_agent_messages for LangGraph
--      session management, message history, live handoff and deduplication.
--   5. Creates public.ai_knowledge_base with vector(768) embeddings for pizzeria FAQ,
--      allergens, ingredients and operational policies with HNSW vector index.
--   6. Links public.orders to communication channels and conversations.
--   7. Configures comprehensive Row Level Security (RLS) policies and triggers.
-- System: Pizzaria Platform SaaS Multi-Tenant
-- ==============================================================================

SET search_path TO public, extensions;

-- ------------------------------------------------------------------------------
-- 1. ENABLE EXTENSIONS
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- ------------------------------------------------------------------------------
-- 2. ENHANCE public.tenant_customers FOR DYNAMIC WHATSAPP/TELEGRAM REGISTRATION
-- ------------------------------------------------------------------------------
-- Every customer record has a guaranteed provisioned user_id in auth.users.
-- user_id is strictly NOT NULL.

-- Add channel_origin and notes columns if not present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tenant_customers' AND column_name = 'channel_origin'
  ) THEN
    ALTER TABLE public.tenant_customers
      ADD COLUMN channel_origin TEXT NOT NULL DEFAULT 'web'
      CHECK (channel_origin IN ('web', 'whatsapp', 'telegram', 'phone', 'balcao'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tenant_customers' AND column_name = 'notes'
  ) THEN
    ALTER TABLE public.tenant_customers
      ADD COLUMN notes TEXT;
  END IF;
END $$;

-- Fast unique lookup by phone per pizzeria (ensures one record per customer phone in each store)
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_customers_tenant_phone
  ON public.tenant_customers(tenant_id, phone)
  WHERE phone IS NOT NULL AND phone != '';

-- Update RLS INSERT policy to allow inserting guest customers without user_id
DROP POLICY IF EXISTS "tenant_customers_insert_policy" ON public.tenant_customers;
CREATE POLICY "tenant_customers_insert_policy"
  ON public.tenant_customers FOR INSERT
  WITH CHECK (
    (user_id IS NOT NULL AND auth.uid() = user_id)
    OR (tenant_id = public.current_user_tenant_id() AND public.current_user_role() IN ('tenant_admin', 'attendant'))
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  );

-- ------------------------------------------------------------------------------
-- 3. CREATE public.tenant_channel_settings (WHATSAPP & TELEGRAM PER PIZZERIA)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_channel_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,

  -- WhatsApp (Evolution API / Multi-Device Instance)
  whatsapp_enabled BOOLEAN NOT NULL DEFAULT false,
  whatsapp_phone_number TEXT,
  whatsapp_phone_number_clean TEXT,
  whatsapp_instance_name TEXT UNIQUE,
  whatsapp_instance_token TEXT,
  whatsapp_connection_status TEXT NOT NULL DEFAULT 'disconnected'
    CHECK (whatsapp_connection_status IN ('disconnected', 'qrcode', 'connecting', 'connected')),
  whatsapp_qrcode_base64 TEXT,

  -- Telegram (Bot API)
  telegram_enabled BOOLEAN NOT NULL DEFAULT false,
  telegram_bot_token TEXT,
  telegram_bot_username TEXT,
  telegram_webhook_secret TEXT,
  telegram_connection_status TEXT NOT NULL DEFAULT 'disconnected'
    CHECK (telegram_connection_status IN ('disconnected', 'connecting', 'connected')),

  -- AI Agent Personality and Automation Flags
  agent_name TEXT NOT NULL DEFAULT 'Luigi',
  agent_welcome_message TEXT,
  agent_tone TEXT NOT NULL DEFAULT 'cordial_e_agil'
    CHECK (agent_tone IN ('cordial_e_agil', 'tradicional_italiano', 'descontraido')),
  agent_auto_handoff_minutes INT NOT NULL DEFAULT 3,
  proactive_order_updates BOOLEAN NOT NULL DEFAULT true,
  allow_ai_orders BOOLEAN NOT NULL DEFAULT true,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_tenant_channel_settings_tenant UNIQUE (tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_tenant_channel_settings_tenant
  ON public.tenant_channel_settings(tenant_id);

CREATE INDEX IF NOT EXISTS idx_tenant_channel_settings_instance
  ON public.tenant_channel_settings(whatsapp_instance_name);

CREATE INDEX IF NOT EXISTS idx_tenant_channel_settings_tg_username
  ON public.tenant_channel_settings(telegram_bot_username);

-- Trigger updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tenant_channel_settings_updated_at ON public.tenant_channel_settings;
CREATE TRIGGER trg_tenant_channel_settings_updated_at
  BEFORE UPDATE ON public.tenant_channel_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Enable RLS
ALTER TABLE public.tenant_channel_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_channel_settings_admin_policy" ON public.tenant_channel_settings;
CREATE POLICY "tenant_channel_settings_admin_policy"
  ON public.tenant_channel_settings
  FOR ALL
  USING (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  );

-- Secure public view for storefronts & mobile clients without exposing secret tokens
CREATE OR REPLACE VIEW public.tenant_public_channels AS
  SELECT
    t.id AS tenant_id,
    t.slug AS tenant_slug,
    t.business_name,
    cs.whatsapp_enabled,
    cs.whatsapp_phone_number,
    cs.whatsapp_phone_number_clean,
    cs.telegram_enabled,
    cs.telegram_bot_username,
    cs.agent_name,
    cs.agent_welcome_message,
    cs.agent_tone,
    cs.allow_ai_orders
  FROM public.tenants t
  LEFT JOIN public.tenant_channel_settings cs ON cs.tenant_id = t.id
  WHERE t.active = true;

-- Grant select to anon and authenticated on public view
GRANT SELECT ON public.tenant_public_channels TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. CREATE public.ai_agent_conversations (THREADS & SESSIONS)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_agent_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'telegram', 'web')),
  external_contact_id TEXT NOT NULL, -- Phone number (WhatsApp) or Chat ID (Telegram)
  contact_name TEXT,
  customer_id UUID REFERENCES public.tenant_customers(id) ON DELETE SET NULL,
  active_order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,

  current_stage TEXT NOT NULL DEFAULT 'greeting'
    CHECK (current_stage IN (
      'greeting',
      'browsing_menu',
      'configuring_pizza',
      'reviewing_cart',
      'collecting_address',
      'calculating_delivery',
      'selecting_payment',
      'awaiting_payment',
      'tracking_order',
      'human_handoff',
      'completed'
    )),

  is_human_handoff BOOLEAN NOT NULL DEFAULT false,
  human_operator_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  handoff_requested_at TIMESTAMPTZ,
  handoff_reason TEXT,

  cart_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_message_preview TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),

  CONSTRAINT uq_channel_contact UNIQUE (tenant_id, channel, external_contact_id)
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_lookup
  ON public.ai_agent_conversations(tenant_id, channel, external_contact_id);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_handoff
  ON public.ai_agent_conversations(tenant_id, is_human_handoff, last_message_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_customer
  ON public.ai_agent_conversations(customer_id);

DROP TRIGGER IF EXISTS trg_ai_agent_conversations_updated_at ON public.ai_agent_conversations;
CREATE TRIGGER trg_ai_agent_conversations_updated_at
  BEFORE UPDATE ON public.ai_agent_conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.ai_agent_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_agent_conversations_isolation_policy" ON public.ai_agent_conversations;
CREATE POLICY "ai_agent_conversations_isolation_policy"
  ON public.ai_agent_conversations
  FOR ALL
  USING (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  );

-- ------------------------------------------------------------------------------
-- 5. CREATE public.ai_agent_messages (MESSAGE HISTORY & DEDUPLICATION)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_agent_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_agent_conversations(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('customer', 'ai_agent', 'human_operator', 'system')),
  sender_id TEXT,
  content TEXT NOT NULL,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  message_id_external TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conv_created
  ON public.ai_agent_messages(conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_ai_messages_tenant_created
  ON public.ai_agent_messages(tenant_id, created_at DESC);

-- Unique index for webhook message deduplication
CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_messages_external_dedup
  ON public.ai_agent_messages(tenant_id, message_id_external)
  WHERE message_id_external IS NOT NULL AND message_id_external != '';

ALTER TABLE public.ai_agent_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_agent_messages_isolation_policy" ON public.ai_agent_messages;
CREATE POLICY "ai_agent_messages_isolation_policy"
  ON public.ai_agent_messages
  FOR ALL
  USING (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  );

-- ------------------------------------------------------------------------------
-- 6. CREATE public.ai_knowledge_base (RAG SEMANTIC SEARCH WITH pgvector)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_knowledge_base (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('alergicos', 'ingredientes', 'horarios', 'entregas', 'politicas', 'faq_geral')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding extensions.vector(768), -- Gemini text-embedding-004 dimensions
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_ai_kb_tenant_cat
  ON public.ai_knowledge_base(tenant_id, category, active);

-- HNSW Vector Index for fast cosine similarity RAG lookups
CREATE INDEX IF NOT EXISTS idx_ai_kb_embedding_hnsw
  ON public.ai_knowledge_base
  USING hnsw (embedding extensions.vector_cosine_ops);

DROP TRIGGER IF EXISTS trg_ai_knowledge_base_updated_at ON public.ai_knowledge_base;
CREATE TRIGGER trg_ai_knowledge_base_updated_at
  BEFORE UPDATE ON public.ai_knowledge_base
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.ai_knowledge_base ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_knowledge_base_isolation_policy" ON public.ai_knowledge_base;
CREATE POLICY "ai_knowledge_base_isolation_policy"
  ON public.ai_knowledge_base
  FOR ALL
  USING (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  )
  WITH CHECK (
    tenant_id = public.current_user_tenant_id()
    OR public.is_superadmin()
    OR auth.role() = 'service_role'
  );

-- ------------------------------------------------------------------------------
-- 7. EXTEND public.orders TO LINK COMMUNICATION CHANNELS & CONVERSATIONS
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'channel_origin'
  ) THEN
    ALTER TABLE public.orders
      ADD COLUMN channel_origin TEXT NOT NULL DEFAULT 'web'
      CHECK (channel_origin IN ('web', 'whatsapp', 'telegram', 'kds_manual'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'ai_conversation_id'
  ) THEN
    ALTER TABLE public.orders
      ADD COLUMN ai_conversation_id UUID REFERENCES public.ai_agent_conversations(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_orders_channel_origin
  ON public.orders(tenant_id, channel_origin);

CREATE INDEX IF NOT EXISTS idx_orders_ai_conversation
  ON public.orders(ai_conversation_id);

-- ------------------------------------------------------------------------------
-- 8. SEED DEFAULT SETTINGS FOR EXISTING TENANTS
-- ------------------------------------------------------------------------------
INSERT INTO public.tenant_channel_settings (
  tenant_id,
  whatsapp_enabled,
  whatsapp_instance_name,
  whatsapp_connection_status,
  telegram_enabled,
  telegram_connection_status,
  agent_name,
  agent_tone,
  allow_ai_orders
)
SELECT
  t.id,
  false,
  'tenant_' || REPLACE(t.id::text, '-', '_'),
  'disconnected',
  false,
  'disconnected',
  'Luigi',
  'cordial_e_agil',
  true
FROM public.tenants t
ON CONFLICT (tenant_id) DO NOTHING;
