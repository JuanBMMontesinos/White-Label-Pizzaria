import type { NextRequest } from 'next/server';

export interface ResolvedTenant {
  slug: string;
  id?: string;
  source: 'header' | 'subdomain' | 'query' | 'cookie' | 'default';
}

const SYSTEM_SUBDOMAINS = ['www', 'admin', 'app', 'api', 'backoffice', 'mailpit', 'kds'];

/**
 * Optional map for custom root domains when purchased in the future.
 * Example: ['fornerianapoletana.com.br', 'forneria-napoletana']
 */
export const CUSTOM_DOMAIN_MAP: ReadonlyMap<string, string> = new Map<string, string>([]);

/**
 * Normalizes legacy tenant slugs to their canonical database slugs in Supabase.
 * - 'pizzaria-teste' -> 'pizzaria-teste-online'
 * - 'don-corleone' -> 'don-corleone-pizzaria'
 */
export function normalizeTenantSlug(rawSlug: string): string {
  const clean = rawSlug.toLowerCase().trim();
  switch (clean) {
    case 'pizzaria-teste':
      return 'pizzaria-teste-online';
    case 'don-corleone':
      return 'don-corleone-pizzaria';
    default:
      return clean;
  }
}

/**
 * Extracts tenant slug from a hostname (supports *.vercel.app, *.localhost, and custom domains).
 */
export function extractTenantSlugFromHostname(hostname: string): string | null {
  const cleanHost = (hostname.split(':')[0] || '').toLowerCase().trim();
  if (!cleanHost) return null;

  // 1. Check custom domain mapping first
  const mappedCustomDomain = CUSTOM_DOMAIN_MAP.get(cleanHost);
  if (mappedCustomDomain) {
    return normalizeTenantSlug(mappedCustomDomain);
  }

  // 2. Subdomain resolution (e.g. 'forneria-napoletana.vercel.app', 'pizzaria-teste-online.vercel.app', 'don-corleone-pizzaria.vercel.app')
  const parts = cleanHost.split('.');
  if (parts.length >= 2) {
    const subdomain = parts[0]?.toLowerCase();
    if (
      subdomain &&
      !SYSTEM_SUBDOMAINS.includes(subdomain) &&
      subdomain !== 'localhost' &&
      subdomain !== '127'
    ) {
      return normalizeTenantSlug(subdomain);
    }
  }

  return null;
}

/**
 * Resolves the tenant from incoming request headers, subdomain, cookie, or query param.
 */
export function resolveTenant(request: NextRequest): ResolvedTenant {
  // 1. Explicit header injection (e.g. from reverse proxy or test runner)
  const headerTenantSlug = request.headers.get('x-tenant-slug');
  const headerTenantId = request.headers.get('x-tenant-id');
  if (headerTenantSlug) {
    return {
      slug: normalizeTenantSlug(headerTenantSlug),
      id: headerTenantId || undefined,
      source: 'header',
    };
  }

  // 2. Subdomain / Custom Domain resolution (primary method on Vercel & *.localhost)
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
  const subdomainSlug = extractTenantSlugFromHostname(host);
  if (subdomainSlug) {
    return {
      slug: subdomainSlug,
      source: 'subdomain',
    };
  }

  // 3. Query param (fallback for plain localhost:3000 & E2E test runner)
  const queryTenant = request.nextUrl.searchParams.get('tenant');
  if (queryTenant) {
    return {
      slug: normalizeTenantSlug(queryTenant),
      source: 'query',
    };
  }

  // 4. Cookie check (persists tenant across clean URLs when browsing on plain localhost:3000)
  const cookieTenant = request.cookies.get('pizzaria_tenant_slug')?.value;
  if (cookieTenant) {
    return {
      slug: normalizeTenantSlug(cookieTenant),
      source: 'cookie',
    };
  }

  // 5. Default fallback tenant
  const defaultSlug = normalizeTenantSlug(process.env.DEFAULT_TENANT_SLUG || 'forneria-napoletana');
  return {
    slug: defaultSlug,
    source: 'default',
  };
}

/**
 * Resolves the active tenant slug on the client-side (browser) without requiring ?tenant= in URLs.
 */
export function resolveClientTenantSlug(fallbackSlug?: string | null): string {
  if (typeof window !== 'undefined') {
    // 1. Subdomain / Custom Domain in browser URL
    const fromHost = extractTenantSlugFromHostname(window.location.hostname);
    if (fromHost) {
      return fromHost;
    }

    // 2. Query param fallback (only if explicitly provided on localhost)
    const urlParams = new URLSearchParams(window.location.search);
    const querySlug = urlParams.get('tenant') || urlParams.get('tenantId');
    if (querySlug) {
      return normalizeTenantSlug(querySlug);
    }

    // 3. Cookie set by Next.js middleware
    const cookieMatch = document.cookie
      .split('; ')
      .find((row) => row.startsWith('pizzaria_tenant_slug='));
    const cookieSlug = cookieMatch?.split('=')[1];
    if (cookieSlug) {
      return normalizeTenantSlug(decodeURIComponent(cookieSlug));
    }

    // 4. LocalStorage fallback
    try {
      const storedSlug = localStorage.getItem('pizzaria_active_tenant_slug');
      if (storedSlug) {
        return normalizeTenantSlug(storedSlug);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  return normalizeTenantSlug(fallbackSlug || 'forneria-napoletana');
}
