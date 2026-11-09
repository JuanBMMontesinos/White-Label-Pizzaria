-- ==============================================================================
-- Migration: 00020_ai_knowledge_base_search_rpc.sql
-- Description: RPC function for vector similarity semantic search in ai_knowledge_base
-- Multi-Tenant scoped via filter_tenant_id and cosine distance
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.match_tenant_knowledge_base (
  query_embedding extensions.vector(768),
  filter_tenant_id UUID,
  filter_category TEXT DEFAULT NULL,
  match_count INT DEFAULT 5,
  similarity_threshold FLOAT DEFAULT 0.4
)
RETURNS TABLE (
  id UUID,
  tenant_id UUID,
  category TEXT,
  title TEXT,
  content TEXT,
  similarity FLOAT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  RETURN QUERY
  SELECT
    kb.id,
    kb.tenant_id,
    kb.category,
    kb.title,
    kb.content,
    1 - (kb.embedding <=> query_embedding) AS similarity
  FROM public.ai_knowledge_base kb
  WHERE kb.tenant_id = filter_tenant_id
    AND kb.active = true
    AND (filter_category IS NULL OR kb.category = filter_category)
    AND (kb.embedding IS NOT NULL)
    AND (1 - (kb.embedding <=> query_embedding)) >= similarity_threshold
  ORDER BY kb.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.match_tenant_knowledge_base TO authenticated, service_role, anon;
