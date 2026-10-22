import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { getOperationalSession } from '@/lib/tenant';
import { TenantSessionProvider } from '@/components/providers/TenantSessionProvider';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plus-jakarta-sans',
});

export async function generateMetadata(): Promise<Metadata> {
  const { tenant, user, hasSubdomain } = await getOperationalSession();
  const titlePrefix = hasSubdomain || user ? tenant.name : 'Portal da Pizzaria';

  return {
    title: `${titlePrefix} | Gestão de Cozinha & Pedidos`,
    description: `Painel operacional exclusivo (${tenant.name}) para gestão de comandas, forno, PDV e expedição.`,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { tenant, user, hasSubdomain } = await getOperationalSession();

  return (
    <html lang="pt-BR" className={plusJakartaSans.variable}>
      <head>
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
