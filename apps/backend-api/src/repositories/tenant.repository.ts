import type { TypedSupabaseClient } from '@pizzaria/database';
import type { TenantContext, TenantSettingsContext } from '../types/tenant.js';
import { supabaseAdmin } from '../lib/supabase.js';

interface CachedTenant {
  data: TenantContext;
  expiresAt: number;
}

export interface ITenantRepository {
  findBySlug(slug: string): Promise<TenantContext | null>;
  findById(id: string): Promise<TenantContext | null>;
  findSettingsByTenantId(tenantId: string): Promise<TenantSettingsContext | null>;
  invalidateCache(slugOrId?: string): void;
}

export class TenantRepository implements ITenantRepository {
  private client: TypedSupabaseClient;
  // High-performance in-memory cache for peak weekend traffic
  private cache = new Map<string, CachedTenant>();
  private readonly ttlMs = 60 * 1000; // 60 seconds TTL

  constructor(client: TypedSupabaseClient = supabaseAdmin) {
    this.client = client;
  }

  public async findBySlug(slug: string): Promise<TenantContext | null> {
    const normalizedSlug = slug.trim().toLowerCase();
    const cacheKey = `slug:${normalizedSlug}`;
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const { data, error } = await this.client
      .from('tenants')
      .select('id, slug, business_name, cnpj_hash, active, plan, created_at, updated_at')
      .eq('slug', normalizedSlug)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const tenantContext: TenantContext = {
      id: data.id,
      slug: data.slug,
      businessName: data.business_name,
      cnpjHash: data.cnpj_hash,
      active: data.active,
      plan: data.plan,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };

    this.cache.set(cacheKey, {
      data: tenantContext,
      expiresAt: Date.now() + this.ttlMs,
    });
    this.cache.set(`id:${tenantContext.id}`, {
      data: tenantContext,
      expiresAt: Date.now() + this.ttlMs,
    });

    return tenantContext;
  }

  public async findById(id: string): Promise<TenantContext | null> {
    const cacheKey = `id:${id}`;
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const { data, error } = await this.client
      .from('tenants')
      .select('id, slug, business_name, cnpj_hash, active, plan, created_at, updated_at')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const tenantContext: TenantContext = {
      id: data.id,
      slug: data.slug,
      businessName: data.business_name,
      cnpjHash: data.cnpj_hash,
      active: data.active,
      plan: data.plan,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };

    this.cache.set(cacheKey, {
      data: tenantContext,
      expiresAt: Date.now() + this.ttlMs,
    });
    this.cache.set(`slug:${tenantContext.slug}`, {
      data: tenantContext,
      expiresAt: Date.now() + this.ttlMs,
    });

    return tenantContext;
  }

  public async findSettingsByTenantId(tenantId: string): Promise<TenantSettingsContext | null> {
    const { data, error } = await this.client
      .from('tenant_settings')
      .select(
        'tenant_id, primary_color, secondary_color, logo_url, delivery_fee_base, open_hours_json',
      )
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      tenantId: data.tenant_id,
      primaryColor: data.primary_color,
      secondaryColor: data.secondary_color,
      logoUrl: data.logo_url,
      deliveryFeeBase: Number(data.delivery_fee_base),
      openHoursJson: data.open_hours_json as Record<string, unknown> | null,
    };
  }

  public invalidateCache(slugOrId?: string): void {
    if (slugOrId) {
      this.cache.delete(`slug:${slugOrId.toLowerCase()}`);
      this.cache.delete(`id:${slugOrId}`);
    } else {
      this.cache.clear();
    }
  }
}

export const tenantRepository = new TenantRepository();
