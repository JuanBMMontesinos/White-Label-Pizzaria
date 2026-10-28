'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  buildPortalTenantUrl,
  formatPortalTenantHost,
  type PortalTenantInfo,
} from '../../lib/rbac';
import { fetchDynamicPortalTenants, isDevPortalDirectoryEnabled } from '../../lib/portal-tenants';

interface DevPortalDirectoryProps {
  currentHost: string | null;
  currentSubdomainTenantId?: string | null;
  onTenantsLoaded?: (tenants: PortalTenantInfo[]) => void;
}

/**
 * Development-only portal switcher directory.
 * Renders on localhost to allow rapid switching between seed and newly created pizzerias.
 * In production or on Vercel deployments, this component returns null to preserve tenant isolation.
 */
export function DevPortalDirectory({
  currentHost,
  currentSubdomainTenantId,
  onTenantsLoaded,
}: DevPortalDirectoryProps) {
  const [isDev, setIsDev] = useState<boolean>(() => isDevPortalDirectoryEnabled());
  const [tenants, setTenants] = useState<PortalTenantInfo[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    setIsDev(isDevPortalDirectoryEnabled());
  }, []);

  const loadTenants = useCallback(async () => {
    if (!isDevPortalDirectoryEnabled()) return;
    setIsLoading(true);
    try {
      const data = await fetchDynamicPortalTenants();
      setTenants(data);
      if (onTenantsLoaded) {
        onTenantsLoaded(data);
      }
    } catch {
      // Fallback handled inside fetchDynamicPortalTenants
    } finally {
      setIsLoading(false);
    }
  }, [onTenantsLoaded]);

  useEffect(() => {
    if (isDev) {
      void loadTenants();
    }
  }, [isDev, loadTenants]);

  // NEVER render in production or on Vercel deployments
  if (!isDev) {
    return null;
  }

  return (
    <div
      data-testid="dev-portal-directory"
      className="rounded-2xl border border-dashed border-amber-300 dark:border-amber-700/60 bg-amber-50/60 dark:bg-amber-950/20 p-5 shadow-sm"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs" aria-hidden="true">
            ⚡
          </span>
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            Portais Operacionais (Apenas em Desenvolvimento)
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadTenants()}
          disabled={isLoading}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 underline disabled:opacity-50 transition-opacity"
          title="Recarregar pizzarias cadastradas do banco de dados"
        >
          {isLoading ? 'Atualizando...' : 'Recarregar'}
        </button>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3 text-center">
        {tenants.length} unidade(s) ativa(s) carregada(s). Novas pizzarias cadastradas no Backoffice
        aparecem aqui automaticamente.
      </p>

      <div className="grid grid-cols-1 gap-2.5 max-h-72 overflow-y-auto pr-1">
        {tenants.map((item) => {
          const isCurrent = currentSubdomainTenantId === item.id;
          const portalUrl = buildPortalTenantUrl(item.slug, currentHost, '/');
          const portalHostLabel = formatPortalTenantHost(item.slug, currentHost);

          return (
            <a
              key={item.id}
              href={portalUrl}
              className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs transition-all ${
                isCurrent
                  ? 'border-orange-500/60 bg-orange-500/15 text-orange-700 dark:text-orange-300 font-bold shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:border-orange-500/40 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {item.logoUrl ? (
                  <div
                    className="w-6 h-6 rounded-md bg-cover bg-center border border-slate-200 dark:border-slate-700 shrink-0"
                    style={{
                      backgroundImage: `url(${item.logoUrl})`,
                      borderColor: item.primaryColor || '#C1121F',
                    }}
                  />
                ) : (
                  <span className="shrink-0" aria-hidden="true">
                    🍕
                  </span>
                )}
                <div className="truncate">
                  <div className="font-bold truncate flex items-center gap-1.5">
                    <span>{item.name}</span>
                    {item.badge && (
                      <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                    {portalHostLabel}
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold shrink-0 ml-2">
                {isCurrent ? 'Portal Atual' : 'Acessar →'}
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
