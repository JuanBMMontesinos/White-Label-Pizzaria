import { cookies, headers } from 'next/headers';
import { getTenantCatalog } from '../lib/catalog';
import { extractTenantSlugFromHostname } from '../lib/tenant';
import { StorefrontClient } from '../components/StorefrontClient';

export const revalidate = 0; // Dynamic server rendering per request

export default async function HomePage() {
  const headersList = await headers();
  const cookieStore = await cookies();
  const host = headersList.get('x-forwarded-host') || headersList.get('host') || '';

  const tenantSlug =
    headersList.get('x-tenant-slug') ||
    extractTenantSlugFromHostname(host) ||
    cookieStore.get('pizzaria_tenant_slug')?.value ||
    process.env.DEFAULT_TENANT_SLUG ||
    'forneria-napoletana';

  const catalog = await getTenantCatalog(tenantSlug);

  return <StorefrontClient catalog={catalog} />;
}
