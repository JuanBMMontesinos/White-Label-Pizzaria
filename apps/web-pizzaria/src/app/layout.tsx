import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { getOperationalSession } from '@/lib/tenant';
import { TenantSessionProvider } from '@/components/providers/TenantSessionProvider';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plus-jakarta-sans',
});

export const viewport: Viewport = {
  themeColor: '#fa6f29',
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const { tenant, user, hasSubdomain } = await getOperationalSession();
  const titlePrefix = hasSubdomain || user ? tenant.name : 'Portal da Pizzaria';

  return {
    title: `${titlePrefix} | Gestão de Cozinha & Pedidos`,
    description: `Painel operacional exclusivo (${tenant.name}) para gestão de comandas, forno, PDV e expedição.`,
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: '/icon.svg', type: 'image/svg+xml' },
        { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
        { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      ],
      apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
      shortcut: '/favicon.ico',
    },
    manifest: '/site.webmanifest',
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { tenant, user, hasSubdomain } = await getOperationalSession();

  return (
    <html lang="pt-BR" className={plusJakartaSans.variable}>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased font-body bg-[var(--color-background)] text-[var(--color-text-main)]">
        <TenantSessionProvider
          initialTenant={tenant}
          initialUser={user}
          initialHasSubdomain={hasSubdomain}
        >
          {children}
        </TenantSessionProvider>
      </body>
    </html>
  );
}
