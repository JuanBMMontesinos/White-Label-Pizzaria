/**
 * Utilitário de Resolução Dinâmica de URLs White-Label para o Backoffice Superadmin.
 *
 * Responsável por diferenciar e construir URLs da Vitrine do Consumidor (apps/web-client)
 * e do Painel Operacional/KDS da Pizzaria (apps/web-pizzaria) de acordo com o ambiente
 * corrente de execução (Localhost vs. Produção Vercel ou Domínio Customizado).
 */

export interface TenantUrlBundle {
  /** Ambiente detectado no runtime ('local' ou 'production') */
  environment: 'local' | 'production';
  /** Booleano conveniente indicando se o ambiente é local */
  isLocal: boolean;
  /** URL da Vitrine de Clientes resolvida para o ambiente corrente */
  storeUrl: string;
  /** URL do Painel Administrativo / KDS resolvida para o ambiente corrente */
  adminUrl: string;
  /** URL canônica para ambiente de desenvolvimento local (:3000) */
  localStoreUrl: string;
  /** URL canônica para ambiente de desenvolvimento local (:3001) */
  localAdminUrl: string;
  /** URL canônica para ambiente de produção / Vercel (customizada ou padrão) */
  productionStoreUrl: string;
  /** URL canônica para ambiente de produção / Vercel (customizada ou padrão) */
  productionAdminUrl: string;
  /** Indica se o tenant possui URLs personalizadas cadastradas */
  hasCustomUrls: boolean;
  /** URL customizada da loja, se houver */
  customStoreUrl: string | null;
  /** URL customizada do painel, se houver */
  customAdminUrl: string | null;
}

export interface ResolveUrlOptions {
  forceEnv?: 'local' | 'production';
  hostname?: string;
  port?: string | number;
  customStoreUrl?: string | null;
  customAdminUrl?: string | null;
}

/**
 * Detecta se o host informado ou a janela do navegador atual representam um ambiente local.
 */
export function isLocalEnvironment(customHostname?: string): boolean {
  // 1. Verificação explícita de override configurado via env var
  const forcedMode = process.env.NEXT_PUBLIC_FORCE_ENV_MODE;
  if (forcedMode === 'local') return true;
  if (forcedMode === 'production') return false;

  // 2. Extração do hostname
  let host = customHostname?.trim().toLowerCase();

  if (!host && typeof window !== 'undefined' && window.location) {
    host = window.location.hostname.toLowerCase();
  }

  if (host) {
    let cleanHost = host;
    if (cleanHost.startsWith('[') && cleanHost.includes(']')) {
      cleanHost = cleanHost.slice(1, cleanHost.indexOf(']'));
    } else if (cleanHost.includes(':') && !cleanHost.includes('::')) {
      cleanHost = cleanHost.split(':')[0] || '';
    }

    if (
      cleanHost === 'localhost' ||
      cleanHost === '127.0.0.1' ||
      cleanHost === '::1' ||
      cleanHost.endsWith('.localhost') ||
      cleanHost.endsWith('.local')
    ) {
      return true;
    }
    return false;
  }

  // 3. Fallback SSR (quando window não está disponível)
  if (process.env.VERCEL === '1') {
    return false;
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';
  if (appUrl.includes('localhost') || appUrl.includes('127.0.0.1')) {
    return true;
  }

  return process.env.NODE_ENV !== 'production';
}

/**
 * Retorna o domínio base configurado para a Vitrine de Clientes (web-client).
 */
export function getStoreBaseDomain(currentHostname?: string): string {
  if (process.env.NEXT_PUBLIC_STORE_BASE_DOMAIN) {
    return process.env.NEXT_PUBLIC_STORE_BASE_DOMAIN.trim().toLowerCase();
  }

  // Se estivermos em um domínio Vercel (ex: pizzaria-backoffice-admin.vercel.app),
  // o domínio padrão das lojas também é vercel.app
  if (currentHostname && currentHostname.toLowerCase().endsWith('.vercel.app')) {
    return 'vercel.app';
  }

  return 'vercel.app';
}

/**
 * Retorna o domínio base e sufixo operacional configurado para o Portal da Pizzaria (web-pizzaria).
 */
export function getPizzariaBaseDomain(currentHostname?: string): string {
  if (process.env.NEXT_PUBLIC_PIZZARIA_BASE_DOMAIN) {
    return process.env.NEXT_PUBLIC_PIZZARIA_BASE_DOMAIN.trim().toLowerCase();
  }

  if (currentHostname && currentHostname.toLowerCase().endsWith('.vercel.app')) {
    return 'vercel.app';
  }

  return 'vercel.app';
}

/**
 * Retorna o sufixo operacional do portal de gestão (padrão '-gestao' alinhado ao rbac.ts).
 */
export function getOperationalSuffix(): string {
  return process.env.NEXT_PUBLIC_OPERATIONAL_SLUG_SUFFIX || '-gestao';
}

/**
 * Constrói a URL da Vitrine de Clientes para um tenant.
 */
export function getTenantStoreUrl(slug: string, options?: ResolveUrlOptions): string {
  const cleanSlug = slug.trim().toLowerCase();
  const isLocal =
    options?.forceEnv === 'local'
      ? true
      : options?.forceEnv === 'production'
        ? false
        : isLocalEnvironment(options?.hostname);

  if (isLocal) {
    const port = options?.port ? `:${options.port}` : ':3000';
    return `http://${cleanSlug}.localhost${port}`;
  }

  // Se houver URL customizada para a loja, ela tem precedência em ambiente de produção
  if (options?.customStoreUrl && options.customStoreUrl.trim()) {
    return options.customStoreUrl.trim();
  }

  const storeDomain = getStoreBaseDomain(options?.hostname);
  return `https://${cleanSlug}.${storeDomain}`;
}

/**
 * Constrói a URL do Portal Operacional / Admin & KDS para um tenant.
 */
export function getTenantAdminUrl(slug: string, options?: ResolveUrlOptions): string {
  const cleanSlug = slug.trim().toLowerCase();
  const isLocal =
    options?.forceEnv === 'local'
      ? true
      : options?.forceEnv === 'production'
        ? false
        : isLocalEnvironment(options?.hostname);

  if (isLocal) {
    const port = options?.port ? `:${options.port}` : ':3001';
    return `http://${cleanSlug}.localhost${port}`;
  }

  // Se houver URL customizada para o painel, ela tem precedência em ambiente de produção
  if (options?.customAdminUrl && options.customAdminUrl.trim()) {
    return options.customAdminUrl.trim();
  }

  const pizzariaDomain = getPizzariaBaseDomain(options?.hostname);
  const suffix = getOperationalSuffix();
  return `https://${cleanSlug}${suffix}.${pizzariaDomain}`;
}

/**
 * Retorna um pacote consolidado contendo as URLs ativas e de ambos os ambientes.
 */
export function getTenantAllUrls(
  slug: string,
  customHostname?: string,
  customStoreUrl?: string | null,
  customAdminUrl?: string | null,
): TenantUrlBundle {
  const cleanSlug = slug.trim().toLowerCase();
  const isLocal = isLocalEnvironment(customHostname);
  const environment: 'local' | 'production' = isLocal ? 'local' : 'production';

  const localStoreUrl = `http://${cleanSlug}.localhost:3000`;
  const localAdminUrl = `http://${cleanSlug}.localhost:3001`;

  const storeDomain = getStoreBaseDomain(customHostname);
  const pizzariaDomain = getPizzariaBaseDomain(customHostname);
  const suffix = getOperationalSuffix();

  const defaultProductionStoreUrl = `https://${cleanSlug}.${storeDomain}`;
  const defaultProductionAdminUrl = `https://${cleanSlug}${suffix}.${pizzariaDomain}`;

  const hasCustomStore = Boolean(customStoreUrl && customStoreUrl.trim());
  const hasCustomAdmin = Boolean(customAdminUrl && customAdminUrl.trim());

  const productionStoreUrl = hasCustomStore ? customStoreUrl!.trim() : defaultProductionStoreUrl;
  const productionAdminUrl = hasCustomAdmin ? customAdminUrl!.trim() : defaultProductionAdminUrl;

  return {
    environment,
    isLocal,
    storeUrl: isLocal ? localStoreUrl : productionStoreUrl,
    adminUrl: isLocal ? localAdminUrl : productionAdminUrl,
    localStoreUrl,
    localAdminUrl,
    productionStoreUrl,
    productionAdminUrl,
    hasCustomUrls: hasCustomStore || hasCustomAdmin,
    customStoreUrl: hasCustomStore ? customStoreUrl!.trim() : null,
    customAdminUrl: hasCustomAdmin ? customAdminUrl!.trim() : null,
  };
}
