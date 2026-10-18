import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { getTenantCatalog } from '../lib/catalog';
import { extractTenantSlugFromHostname } from '../lib/tenant';
import { buildTenantThemeStyle } from '../lib/theme';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plus-jakarta-sans',
});

async function resolveActiveTenantSlug(): Promise<string> {
  const headersList = await headers();
  const cookieStore = await cookies();
  const host = headersList.get('x-forwarded-host') || headersList.get('host') || '';

  return (
    headersList.get('x-tenant-slug') ||
    extractTenantSlugFromHostname(host) ||
    cookieStore.get('pizzaria_tenant_slug')?.value ||
    process.env.DEFAULT_TENANT_SLUG ||
    'forneria-napoletana'
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const tenantSlug = await resolveActiveTenantSlug();
  const catalog = await getTenantCatalog(tenantSlug);

  return {
    title: `${catalog.tenant.businessName} | Pedidos Online`,
    description: 'A autêntica pizza artesanal com fermentação lenta e forno a lenha.',
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tenantSlug = await resolveActiveTenantSlug();
  const catalog = await getTenantCatalog(tenantSlug);
  const themeStyle = buildTenantThemeStyle(
    catalog.tenant.primaryColor,
    catalog.tenant.secondaryColor,
  );

  return (
    <html lang="pt-BR" className={plusJakartaSans.variable} style={themeStyle}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased font-body bg-[var(--color-background)] text-[var(--color-text-main)]">
        {children}
      </body>
    </html>
  );
}
