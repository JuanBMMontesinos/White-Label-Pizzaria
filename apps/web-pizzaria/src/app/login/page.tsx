'use client';

import { useState, Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Button,
  Badge,
} from '@pizzaria/ui';
import { createClient } from '../../lib/supabase/client';
import { useTenantSession } from '../../components/providers/TenantSessionProvider';
import {
  buildPortalTenantUrl,
  extractSubdomainSlug,
  formatPortalTenantHost,
  getDefaultRouteForRole,
  isOperationalRole,
  isRouteAllowedForRole,
  PORTAL_TENANTS,
  resolvePortalTenant,
} from '../../lib/rbac';

function LoginForm() {
  const searchParams = useSearchParams();
  const { tenant, hasSubdomain } = useTenantSession();

  const redirectToParam = searchParams.get('redirectTo');
  const errorCode = searchParams.get('error');
  const expectedSlug = searchParams.get('expectedSlug');
  const expectedName = searchParams.get('expectedName');

  const currentHost = typeof window !== 'undefined' ? window.location.host : null;

  const currentHostSubdomain = useMemo(() => {
    if (!currentHost) return hasSubdomain ? tenant.slug : null;
    return extractSubdomainSlug(currentHost);
  }, [currentHost, hasSubdomain, tenant.slug]);

  const subdomainTenant = useMemo(() => {
    const resolved = resolvePortalTenant(currentHostSubdomain);
    if (resolved) {
      return hasSubdomain && tenant.id === resolved.id ? tenant : resolved;
    }
    return hasSubdomain ? tenant : null;
  }, [currentHostSubdomain, hasSubdomain, tenant]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [redirectPortalLink, setRedirectPortalLink] = useState<{
    url: string;
    name: string;
  } | null>(() => {
    if (errorCode === 'wrong_tenant' && expectedSlug) {
      return {
        url: buildPortalTenantUrl(expectedSlug, currentHost, '/login'),
        name: expectedName || expectedSlug,
      };
    }
    return null;
  });

  const [errorMessage, setErrorMessage] = useState(() => {
    if (errorCode === 'tenant_suspended' || subdomainTenant?.active === false) {
      return `🚫 Esta instância (${subdomainTenant?.name || tenant.name}) foi temporariamente suspensa pelo administrador da plataforma SaaS${
        subdomainTenant?.suspensionReason ? `: "${subdomainTenant.suspensionReason}"` : ''
      }. Regularize a assinatura junto ao Backoffice Master para reativar o painel operacional.`;
    }
    if (errorCode === 'account_deactivated') {
      return 'Sua conta de colaborador foi desativada pelo administrador. Entre em contato com a gerência da unidade.';
    }
    if (errorCode === 'unauthorized_role') {
      return 'Esta conta não possui permissão operacional. Clientes devem utilizar o portal de pedidos (porta 3000).';
    }
    if (errorCode === 'wrong_tenant') {
      return `Sua conta pertence à unidade "${expectedName || expectedSlug || 'outra pizzaria'}" e não tem permissão para acessar o portal de ${subdomainTenant?.name || tenant.name}.`;
    }
    if (errorCode === 'forbidden') {
      return 'Acesso negado. Faça login com uma conta autorizada desta pizzaria.';
    }
    return '';
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');
    setRedirectPortalLink(null);

    try {
      const supabase = createClient();
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !authData.user) {
        setErrorMessage(error?.message || 'E-mail ou senha inválidos.');
        setIsLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('id, tenant_id, full_name, role, is_active')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (profile?.is_active === false) {
        await supabase.auth.signOut();
        setErrorMessage(
          'Sua conta de colaborador foi desativada pelo administrador. Entre em contato com a gerência da unidade.',
        );
        setIsLoading(false);
        return;
      }

      const role =
        profile?.role ||
        (authData.user.app_metadata?.['role'] as string | undefined) ||
        (authData.user.user_metadata?.['role'] as string | undefined);
      const userTenantId =
        profile?.tenant_id ||
        (authData.user.user_metadata?.['tenant_id'] as string | undefined) ||
        null;

      if (!isOperationalRole(role)) {
        await supabase.auth.signOut();
        setErrorMessage(
          'Acesso negado: contas de clientes não podem acessar o Portal Operacional da Pizzaria.',
        );
        setIsLoading(false);
        return;
      }

      let userTenant = resolvePortalTenant(userTenantId);
      if (!userTenant && userTenantId) {
        const { data: dbTenant } = await supabase
          .from('tenants')
          .select('id, slug, business_name, active')
          .eq('id', userTenantId)
          .maybeSingle();
        if (dbTenant) {
          userTenant = {
            id: dbTenant.id,
            slug: dbTenant.slug,
            name: dbTenant.business_name,
            shortName: dbTenant.business_name,
            badge: 'Unidade Operacional',
            primaryColor: '#C1121F',
            active: dbTenant.active,
          };
        }
      } else if (userTenant && userTenantId) {
        const { data: dbTenant } = await supabase
          .from('tenants')
          .select('active')
          .eq('id', userTenantId)
          .maybeSingle();
        if (dbTenant) {
          userTenant = { ...userTenant, active: dbTenant.active };
        }
      }

      if (
        role !== 'superadmin' &&
        (subdomainTenant?.active === false || userTenant?.active === false)
      ) {
        await supabase.auth.signOut();
        setErrorMessage(
          `🚫 Acesso suspenso: a instância ${subdomainTenant?.name || userTenant?.name || 'desta pizzaria'} encontra-se temporariamente bloqueada pelo administrador da plataforma SaaS.`,
        );
        setIsLoading(false);
        return;
      }

      // Enforce subdomain isolation if accessing a specific pizzeria subdomain
      if (subdomainTenant && role !== 'superadmin' && userTenantId !== subdomainTenant.id) {
        await supabase.auth.signOut();
        const targetName = userTenant?.name || 'outra pizzaria';
        setErrorMessage(
          `Acesso bloqueado: o usuário "${email.trim()}" pertence exclusivamente à unidade ${targetName} e não pode acessar o portal de ${subdomainTenant.name}.`,
        );
        if (userTenant) {
          setRedirectPortalLink({
            url: buildPortalTenantUrl(userTenant.slug, currentHost, '/login'),
            name: userTenant.name,
          });
        }
        setIsLoading(false);
        return;
      }

      const defaultRoute = getDefaultRouteForRole(role);
      const targetRoute =
        redirectToParam && isRouteAllowedForRole(redirectToParam, role)
          ? redirectToParam
          : defaultRoute;

      window.location.href = targetRoute;
    } catch {
      setErrorMessage('Erro inesperado de comunicação com o servidor.');
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-lg space-y-6">
      <Card className="w-full p-8 shadow-card border-border-light dark:border-border-dark">
        <div className="flex flex-col items-center gap-2 mb-4">
          {subdomainTenant?.logoUrl && (
            <div
              className="w-14 h-14 rounded-2xl bg-cover bg-center border-2 shadow-md mb-1"
              style={{
                backgroundImage: `url(${subdomainTenant.logoUrl})`,
                borderColor: subdomainTenant.primaryColor || '#C1121F',
              }}
            />
          )}
          <Badge variant="primary" size="md">
            🍕 {subdomainTenant ? subdomainTenant.badge : 'Gestão de Cozinha & Pedidos'}
          </Badge>
          {subdomainTenant && (
            <span
              data-testid="login-tenant-name"
              className="text-xs font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400"
              style={{ color: subdomainTenant.primaryColor || undefined }}
            >
              {subdomainTenant.name}
            </span>
          )}
        </div>

        <CardHeader className="text-center mb-6">
          <CardTitle className="text-2xl font-extrabold text-text-main-light dark:text-text-main-dark">
            {subdomainTenant ? subdomainTenant.shortName : 'Portal da Pizzaria'}
          </CardTitle>
          <CardDescription className="text-text-sec-light dark:text-text-sec-dark mt-1">
            {subdomainTenant
              ? `Acesso restrito à equipe operacional de ${subdomainTenant.name}`
              : 'Acesse com sua credencial corporativa ou selecione o portal exclusivo da sua pizzaria abaixo'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300 space-y-2"
            >
              <p className="font-semibold">{errorMessage}</p>
              {redirectPortalLink && (
                <a
                  href={redirectPortalLink.url}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 transition-colors"
                >
                  <span>Ir para o portal de {redirectPortalLink.name}</span>
                  <span>→</span>
                </a>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label="E-mail Corporativo"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                subdomainTenant?.slug === 'don-corleone-pizzaria'
                  ? 'admin@doncorleone.com.br'
                  : subdomainTenant?.slug === 'pizzaria-teste-online'
                    ? 'admin@pizzariateste.com.br'
                    : 'admin@napoletana.com.br'
              }
            />

            <Input
              label="Senha de Acesso"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />

            <CardFooter className="pt-2 px-0 pb-0 border-t-0 mt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={isLoading}
              >
                Entrar no Painel Operacional
              </Button>
            </CardFooter>
          </form>
        </CardContent>
      </Card>

      {/* Dedicated Subdomain Directory when accessing root localhost:3001 or switching portals */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-sm">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 text-center">
          Portais Operacionais Isolados por Pizzaria
        </p>
        <div className="grid grid-cols-1 gap-2.5">
          {PORTAL_TENANTS.map((item) => {
            const isCurrent = subdomainTenant?.id === item.id;
            const portalUrl = buildPortalTenantUrl(item.slug, currentHost, '/');
            const portalHostLabel = formatPortalTenantHost(item.slug, currentHost);

            return (
              <a
                key={item.id}
                href={portalUrl}
                className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs transition-all ${
                  isCurrent
                    ? 'border-orange-500/60 bg-orange-500/10 text-orange-700 dark:text-orange-300 font-bold'
                    : 'border-slate-200 dark:border-slate-800 hover:border-orange-500/40 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span>🍕</span>
                  <div>
                    <div className="font-bold">{item.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {portalHostLabel}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold">
                  {isCurrent ? 'Portal Atual' : 'Acessar →'}
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark">
      <Suspense fallback={<div className="text-sm font-semibold">Carregando formulário...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
