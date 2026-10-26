'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTenantSession } from './providers/TenantSessionProvider';
import {
  ALL_OPERATIONAL_ITEMS,
  getDefaultRouteForRole,
  getRoleBadgeClass,
  getRoleLabel,
  isRouteAllowedForRole,
  resolvePortalTenant,
  type OperationalItem,
} from '../lib/rbac';

export { ALL_OPERATIONAL_ITEMS, type OperationalItem };

interface OperationalNavProps {
  currentTenantId?: string;
  onSelectTenant?: (tenantId: string) => void;
}

export function OperationalNav({ currentTenantId }: OperationalNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { tenant, user, signOut } = useTenantSession();
  const [currentTime, setCurrentTime] = useState<string>('');
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);

  const activeTenant = useMemo(() => {
    if (currentTenantId) {
      return resolvePortalTenant(currentTenantId) || tenant;
    }
    return tenant;
  }, [currentTenantId, tenant]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'F8' &&
        pathname !== '/caixa/pdv' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        const role = user?.role || 'tenant_admin';
        if (isRouteAllowedForRole('/pedidos', role)) {
          e.preventDefault();
          router.push('/pedidos');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pathname, router, user?.role]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const visibleNavItems = useMemo(() => {
    const role = user?.role || 'tenant_admin';
    return ALL_OPERATIONAL_ITEMS.filter((item) => isRouteAllowedForRole(item.href, role));
  }, [user?.role]);

  const homeHref = getDefaultRouteForRole(user?.role || 'tenant_admin');

  return (
    <>
      <header className="border-b border-slate-800 bg-slate-950 text-white sticky top-0 z-40 shadow-lg print:hidden">
        <div className="mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Logo & Isolated Pizzeria Identity (NO tenant switcher dropdown) */}
          <div className="flex items-center gap-3">
            <Link
              href={homeHref}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-600 via-orange-500 to-red-600 text-xl shadow-md shadow-orange-950/40 hover:scale-105 active:scale-95 transition-all overflow-hidden border border-white/20"
              style={
                activeTenant.logoUrl
                  ? {
                      backgroundImage: `url(${activeTenant.logoUrl})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }
                  : { backgroundColor: activeTenant.primaryColor || '#C1121F' }
              }
              title="Início Painel"
            >
              {!activeTenant.logoUrl && '🍕'}
            </Link>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Unidade Logada
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.2 text-[10px] font-bold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Isolada
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  data-testid="active-tenant-name"
                  className="text-xs sm:text-sm font-extrabold text-white tracking-tight"
                >
                  {activeTenant.name}
                </span>
                <span className="hidden md:inline-block rounded-md bg-slate-900 border border-slate-800 px-2 py-0.5 text-[10px] font-semibold text-orange-400">
                  {activeTenant.badge}
                </span>
              </div>
            </div>
          </div>

          {/* Role-filtered Operational Links */}
          <nav className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none">
            {visibleNavItems.map((item) => {
              const isActive =
                item.href === '/cardapio'
                  ? pathname === '/cardapio'
                  : pathname?.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-sm shadow-orange-500/30'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px] leading-none">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.shortcut && !isActive && (
                    <kbd className="hidden md:inline-block rounded bg-slate-800 px-1 text-[9px] font-mono text-slate-400">
                      {item.shortcut}
                    </kbd>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Logged-in Staff Badge, Shortcuts, Clock & Logout */}
          <div className="flex items-center gap-2.5">
            {user && (
              <div className="hidden sm:flex items-center gap-2 rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-1">
                <div className="flex flex-col text-right">
                  <span className="text-[11px] font-bold text-white leading-tight">
                    {user.fullName}
                  </span>
                  <span
                    className={`mt-0.5 inline-block rounded border px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider ${getRoleBadgeClass(user.role)}`}
                  >
                    {getRoleLabel(user.role)}
                  </span>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowShortcutsModal(true)}
              className="flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition-colors"
              title="Atalhos de Teclado"
            >
              <span className="material-symbols-outlined text-[15px] text-amber-400">keyboard</span>
              <span className="hidden xl:inline text-[11px]">Atalhos</span>
            </button>

            <div className="hidden lg:flex items-center gap-2 bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-1.5 font-mono text-xs text-amber-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{currentTime || '--:--:--'}</span>
            </div>

            <button
              onClick={() => void signOut()}
              className="flex items-center gap-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/60 px-2.5 py-1.5 text-xs font-bold text-rose-200 transition-colors"
              title="Encerrar sessão operacional"
            >
              <span className="material-symbols-outlined text-[15px]">logout</span>
              <span className="hidden md:inline text-[11px]">Sair</span>
            </button>
          </div>
        </div>
      </header>

      {/* Keyboard shortcuts modal */}
      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl text-white animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xl">⚡</span>
                <h3 className="text-base font-extrabold text-white">Atalhos Operacionais do PDV</h3>
              </div>
              <button
                onClick={() => setShowShortcutsModal(false)}
                className="text-slate-400 hover:text-white rounded-lg p-1"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between items-center bg-slate-800/60 p-2 rounded-lg">
                <span className="text-slate-300 font-medium">Buscar produto no cardápio</span>
                <kbd className="rounded bg-slate-700 px-2 py-0.5 font-mono text-amber-400 font-bold">
                  F2 / Ctrl+K
                </kbd>
              </div>
              <div className="flex justify-between items-center bg-slate-800/60 p-2 rounded-lg">
                <span className="text-slate-300 font-medium">Buscar cliente por telefone</span>
                <kbd className="rounded bg-slate-700 px-2 py-0.5 font-mono text-amber-400 font-bold">
                  F3
                </kbd>
              </div>
              <div className="flex justify-between items-center bg-slate-800/60 p-2 rounded-lg">
                <span className="text-slate-300 font-medium">
                  Finalizar Pedido / Abrir Pagamento
                </span>
                <kbd className="rounded bg-slate-700 px-2 py-0.5 font-mono text-emerald-400 font-bold">
                  F4 / Enter
                </kbd>
              </div>
              <div className="flex justify-between items-center bg-slate-800/60 p-2 rounded-lg">
                <span className="text-slate-300 font-medium">Consulta de Pedidos (Histórico)</span>
                <kbd className="rounded bg-slate-700 px-2 py-0.5 font-mono text-amber-400 font-bold">
                  F8
                </kbd>
              </div>
              <div className="flex justify-between items-center bg-slate-800/60 p-2 rounded-lg">
                <span className="text-slate-300 font-medium">
                  Limpar comanda / Novo Pedido (no PDV)
                </span>
                <kbd className="rounded bg-slate-700 px-2 py-0.5 font-mono text-rose-400 font-bold">
                  F8
                </kbd>
              </div>
              <div className="flex justify-between items-center bg-slate-800/60 p-2 rounded-lg">
                <span className="text-slate-300 font-medium">Formas de Pagamento no Modal</span>
                <span className="font-mono text-slate-300">
                  <kbd className="bg-slate-700 px-1.5 py-0.5 rounded mr-1">1</kbd>Dinheiro
                  <kbd className="bg-slate-700 px-1.5 py-0.5 rounded mx-1">2</kbd>Débito
                  <kbd className="bg-slate-700 px-1.5 py-0.5 rounded mx-1">3</kbd>Crédito
                  <kbd className="bg-slate-700 px-1.5 py-0.5 rounded ml-1">4</kbd>Pix
                </span>
              </div>
              <div className="flex justify-between items-center bg-slate-800/60 p-2 rounded-lg">
                <span className="text-slate-300 font-medium">Fechar modais / Voltar</span>
                <kbd className="rounded bg-slate-700 px-2 py-0.5 font-mono text-slate-300">ESC</kbd>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowShortcutsModal(false)}
                className="w-full bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold py-2 rounded-xl text-xs transition-all shadow-md"
              >
                Entendido (Fechar)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
