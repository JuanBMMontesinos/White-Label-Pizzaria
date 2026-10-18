import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { extractTenantSlugFromHostname } from '../lib/tenant';
import { getTenantCssVariables } from '../lib/theme';
import { getTenantBranding } from '../lib/theme-server';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plus-jakarta-sans',
});

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const cookieStore = await cookies();
  const host = headersList.get('x-forwarded-host') || headersList.get('host') || '';

  const tenantSlug =
    headersList.get('x-tenant-slug') ||
    extractTenantSlugFromHostname(host) ||
    cookieStore.get('pizzaria_tenant_slug')?.value ||
    process.env.DEFAULT_TENANT_SLUG ||
    'forneria-napoletana';

  const branding = await getTenantBranding(tenantSlug);

  return {
    title: `${branding.businessName} | Pedidos Online`,
    description: `A autêntica pizza artesanal da ${branding.businessName}. Pedidos online com entrega rápida e Pix instantâneo.`,
    icons: branding.logoUrl ? [{ url: branding.logoUrl }] : undefined,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const headersList = await headers();
  const cookieStore = await cookies();
  const host = headersList.get('x-forwarded-host') || headersList.get('host') || '';

  const tenantSlug =
    headersList.get('x-tenant-slug') ||
    extractTenantSlugFromHostname(host) ||
    cookieStore.get('pizzaria_tenant_slug')?.value ||
    process.env.DEFAULT_TENANT_SLUG ||
    'forneria-napoletana';

  const branding = await getTenantBranding(tenantSlug);
  const cssVars = getTenantCssVariables(branding.primaryColor, branding.secondaryColor);

  return (
    <html lang="pt-BR" className={plusJakartaSans.variable} style={cssVars as React.CSSProperties}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
        <style
          id="tenant-theme-variables"
          dangerouslySetInnerHTML={{
            __html: `:root { ${Object.entries(cssVars)
              .map(([k, v]) => `${k}: ${v};`)
              .join(' ')} }`,
          }}
        />
      </head>
      <body className="min-h-screen antialiased font-body bg-[var(--color-background)] text-[var(--color-text-main)]">
        {children}
      </body>
    </html>
  );
}
