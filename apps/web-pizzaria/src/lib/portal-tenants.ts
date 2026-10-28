import { createClient } from './supabase/client';
import { PORTAL_TENANTS, type PortalTenantInfo } from './rbac';

/**
 * Fetches all active tenants from Supabase with their branding settings.
 * Safely falls back to static PORTAL_TENANTS fixtures if the database is unreachable
 * or if no tenants are found (e.g. offline local development).
 */
export async function fetchDynamicPortalTenants(): Promise<PortalTenantInfo[]> {
  try {
    const supabase = createClient();
    const [tenantsRes, settingsRes] = await Promise.all([
      supabase
        .from('tenants')
        .select('id, slug, business_name, active')
        .eq('active', true)
        .order('business_name', { ascending: true }),
      supabase
        .from('tenant_settings')
        .select('tenant_id, primary_color, secondary_color, logo_url'),
    ]);

    if (!tenantsRes.data || tenantsRes.data.length === 0) {
      return [...PORTAL_TENANTS];
    }

    const settingsMap = new Map<
      string,
      {
        primary_color?: string | null;
        secondary_color?: string | null;
        logo_url?: string | null;
      }
    >();

    for (const s of settingsRes.data || []) {
      settingsMap.set(s.tenant_id, {
        primary_color: s.primary_color,
        secondary_color: s.secondary_color,
        logo_url: s.logo_url,
      });
    }

    const dynamicTenants: PortalTenantInfo[] = tenantsRes.data.map((t) => {
      const settings = settingsMap.get(t.id);
      const seedMatch = PORTAL_TENANTS.find((p) => p.id === t.id || p.slug === t.slug);

      return {
        id: t.id,
        slug: t.slug,
        name: t.business_name,
        shortName: seedMatch?.shortName || t.business_name,
        badge: seedMatch?.badge || 'Unidade Operacional',
        primaryColor: settings?.primary_color || seedMatch?.primaryColor || '#C1121F',
        secondaryColor: settings?.secondary_color || seedMatch?.secondaryColor || '#780000',
        logoUrl: settings?.logo_url ?? seedMatch?.logoUrl ?? null,
        active: t.active,
      };
    });

    return dynamicTenants;
  } catch {
    return [...PORTAL_TENANTS];
  }
}

/**
 * Helper to determine whether the development portal switcher/directory should be displayed.
 * Strict rule: NEVER display in production or on Vercel deployments.
 */
export function isDevPortalDirectoryEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_ENABLE_DEV_PORTAL_DIRECTORY === 'true') {
    return true;
  }

  if (process.env.NODE_ENV === 'production') {
    return false;
  }

  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname.toLowerCase();
    if (hostname.endsWith('.vercel.app')) {
      return false;
    }
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost');
  }

  return process.env.NODE_ENV === 'development';
}
