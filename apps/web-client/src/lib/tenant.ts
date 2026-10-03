import type { NextRequest } from 'next/server';

export interface ResolvedTenant {
  slug: string;
  id?: string;
  source: 'header' | 'subdomain' | 'query' | 'cookie' | 'default';
}

/**
 * Resolves the tenant from incoming request headers, query param, or subdomain.
 */
export function resolveTenant(request: NextRequest): ResolvedTenant {
  // 1. Explicit header injection (e.g. from reverse proxy or test runner)
  const headerTenantSlug = request.headers.get('x-tenant-slug');
  const headerTenantId = request.headers.get('x-tenant-id');
  if (headerTenantSlug) {
    return {
      slug: headerTenantSlug.toLowerCase(),
      id: headerTenantId || undefined,
      source: 'header',
    };
  }

  // 2. Query param (dev/preview testing)
  const queryTenant = request.nextUrl.searchParams.get('tenant');
  if (queryTenant) {
    return {
      slug: queryTenant.toLowerCase(),
      source: 'query',
    };
  }

  // 2.1 Cookie check
  const cookieTenant = request.cookies.get('pizzaria_tenant_slug')?.value;
  if (cookieTenant) {
    return {
      slug: cookieTenant.toLowerCase(),
      source: 'cookie',
    };
  }

  // 3. Subdomain resolution
  const host = request.headers.get('host') || '';
  const hostname = host.split(':')[0] || '';
  const parts = hostname.split('.');

  // Example: 'bella-napoli.localhost' or 'bella-napoli.delivery.com'
  if (parts.length >= 2) {
    const subdomain = parts[0]?.toLowerCase();
    const systemSubdomains = ['www', 'admin', 'app', 'api', 'backoffice', 'mailpit', 'kds'];
    if (
      subdomain &&
      !systemSubdomains.includes(subdomain) &&
      subdomain !== 'localhost' &&
      subdomain !== '127'
    ) {
      return {
        slug: subdomain,
        source: 'subdomain',
      };
    }
  }

  // 4. Default fallback tenant
  const defaultSlug = process.env.DEFAULT_TENANT_SLUG || 'bella-napoli';
  return {
    slug: defaultSlug,
    source: 'default',
  };
}
