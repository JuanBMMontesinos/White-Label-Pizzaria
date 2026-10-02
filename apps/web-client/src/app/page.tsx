import { headers } from 'next/headers';
import { getTenantCatalog } from '../lib/catalog';
import { StorefrontClient } from '../components/StorefrontClient';

export const revalidate = 0; // Dynamic server rendering per request

export default async function HomePage() {
  const headersList = await headers();
  const tenantSlug = headersList.get('x-tenant-slug') || 'bella-napoli';

  const catalog = await getTenantCatalog(tenantSlug);

  return <StorefrontClient catalog={catalog} />;
}
