import { createClient } from './supabase/client';
import type { DeliveryAddress } from './order-service';

export interface TenantCustomerProfile {
  tenantId: string;
  userId?: string;
  name: string;
  email?: string;
  phone: string;
  address?: DeliveryAddress;
  updatedAt?: string;
}

export interface SaveTenantCustomerProfileInput {
  tenantId: string;
  tenantSlug: string;
  name: string;
  email?: string;
  phone: string;
  address?: DeliveryAddress;
}

/**
 * Loads the customer's profile and delivery address isolated for the given pizzeria (tenantId)
 * from Supabase (`public.tenant_customers` via BFF `/api/customer-profile`), falling back to
 * tenant-isolated localStorage when unauthenticated or offline.
 */
export async function fetchTenantCustomerProfile(
  tenantId: string,
  tenantSlug?: string,
): Promise<TenantCustomerProfile | null> {
  if (typeof window === 'undefined' || !tenantId) return null;

  try {
    const res = await fetch(`/api/customer-profile?tenantId=${encodeURIComponent(tenantId)}`, {
      method: 'GET',
      cache: 'no-store',
    });

    if (res.ok) {
      const json = (await res.json()) as { profile?: TenantCustomerProfile | null };
      if (json?.profile) {
        if (tenantSlug) {
          saveProfileToLocalCache(tenantSlug, json.profile);
        }
        return json.profile;
      }
    }
  } catch {
    // Fallback to direct Supabase query or localStorage cache
  }

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: row } = await supabase
        .from('tenant_customers')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (row) {
        const profile: TenantCustomerProfile = {
          tenantId: row.tenant_id,
          userId: row.user_id,
          name: row.full_name || '',
          email: row.email || user.email || undefined,
          phone: row.phone || '',
          address:
            row.cep || row.street || row.number
              ? {
                  cep: row.cep || '',
                  street: row.street || '',
                  number: row.number || '',
                  neighborhood: row.neighborhood || '',
                  city: row.city || 'São Paulo',
                  state: row.state || 'SP',
                  complement: row.complement || undefined,
                  referencePoint: row.reference_point || undefined,
                }
              : undefined,
          updatedAt: row.updated_at,
        };
        if (tenantSlug) {
          saveProfileToLocalCache(tenantSlug, profile);
        }
        return profile;
      }
    }
  } catch {
    // Ignore direct query error
  }

  return null;
}

/**
 * Persists the customer's personal data (Name, Phone, Email) and Delivery Address
 * strictly isolated by `tenantId` in Supabase (`public.tenant_customers`) and local cache.
 */
export async function saveTenantCustomerProfile(
  input: SaveTenantCustomerProfileInput,
): Promise<TenantCustomerProfile | null> {
  if (typeof window === 'undefined' || !input.tenantId) return null;

  const cleanProfile: TenantCustomerProfile = {
    tenantId: input.tenantId,
    name: input.name.trim(),
    email: input.email?.trim() || undefined,
    phone: input.phone.trim(),
    address: input.address
      ? {
          cep: input.address.cep.trim(),
          street: input.address.street.trim(),
          number: input.address.number.trim(),
          neighborhood: input.address.neighborhood.trim(),
          city: input.address.city.trim() || 'São Paulo',
          state: input.address.state.trim() || 'SP',
          complement: input.address.complement?.trim() || undefined,
          referencePoint: input.address.referencePoint?.trim() || undefined,
        }
      : undefined,
  };

  if (input.tenantSlug) {
    saveProfileToLocalCache(input.tenantSlug, cleanProfile);
  }

  try {
    const res = await fetch('/api/customer-profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: input.tenantId,
        name: cleanProfile.name,
        email: cleanProfile.email,
        phone: cleanProfile.phone,
        address: cleanProfile.address,
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as { profile?: TenantCustomerProfile | null };
      if (json?.profile) {
        if (input.tenantSlug) {
          saveProfileToLocalCache(input.tenantSlug, json.profile);
        }
        return json.profile;
      }
    }
  } catch {
    // Fallback to direct Supabase upsert
  }

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      await supabase.from('tenant_customers').upsert(
        {
          tenant_id: input.tenantId,
          user_id: user.id,
          full_name: cleanProfile.name || user.user_metadata?.full_name || 'Cliente',
          email: cleanProfile.email || user.email || null,
          phone: cleanProfile.phone || null,
          cep: cleanProfile.address?.cep || null,
          street: cleanProfile.address?.street || null,
          number: cleanProfile.address?.number || null,
          complement: cleanProfile.address?.complement || null,
          neighborhood: cleanProfile.address?.neighborhood || null,
          city: cleanProfile.address?.city || 'São Paulo',
          state: cleanProfile.address?.state || 'SP',
          reference_point: cleanProfile.address?.referencePoint || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'tenant_id,user_id' },
      );
    }
  } catch {
    // Ignore direct upsert fallback error
  }

  return cleanProfile;
}

function saveProfileToLocalCache(tenantSlug: string, profile: TenantCustomerProfile): void {
  if (typeof window === 'undefined' || !tenantSlug) return;
  try {
    const key = `pizzaria_customer_profile_${tenantSlug.toLowerCase().trim()}`;
    const existingRaw = localStorage.getItem(key);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    const merged = {
      name: profile.name || (existing.name as string) || '',
      phone: profile.phone || (existing.phone as string) || '',
      email: profile.email || (existing.email as string) || undefined,
      address: profile.address || existing.address || undefined,
    };
    localStorage.setItem(key, JSON.stringify(merged));
  } catch {
    // Ignore storage errors
  }
}
