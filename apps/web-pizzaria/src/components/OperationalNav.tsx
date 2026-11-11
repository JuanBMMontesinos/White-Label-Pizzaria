'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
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

export type NavCategory = 'operation' | 'menu_stock' | 'ai_automation' | 'admin';

export interface CategorizedNavGroup {
  id: NavCategory;
  label: string;
  items: OperationalItem[];
}

export function getItemCategory(href: string): NavCategory {
  switch (href) {
    case '/kds':
    case '/caixa/pdv':
    case '/caixa/fechamento':
    case '/pedidos':
    case '/clientes':
      return 'operation';
    case '/cardapio':
    case '/cardapio/disponibilidade':
      return 'menu_stock';
    case '/canais':
    case '/estoque':
    case '/precificacao':
    case '/cardapio/importar-ia':
      return 'ai_automation';
    case '/usuarios':
      return 'admin';
    default:
      return 'operation';
  }
}

function getCategoryLabel(category: NavCategory): string {
  switch (category) {
    case 'operation':
      return 'Operação';
    case 'menu_stock':
      return 'Cardápio & Estoque';
    case 'ai_automation':
      return 'Inteligência Artificial';
    case 'admin':
      return 'Administração';
  }
}

function getBadgeStyle(badge: string | undefined, isActive: boolean): string {
  if (isActive) {
    return 'bg-white/20 text-white border-white/30';
  }
  switch (badge) {
    case 'Live':
      return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    case 'Estoque':
    case '86':
      return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    case 'Predição':
      return 'bg-teal-500/20 text-teal-300 border-teal-500/30';
    case 'Yield':
      return 'bg-lime-500/20 text-lime-300 border-lime-500/30';
    case 'IA':
      return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
    case 'RBAC':
      return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
    default:
      return 'bg-slate-700/50 text-slate-300 border-slate-600/50';
  }
}

function getCollapsedBadgeDot(badge: string | undefined): string | null {
  switch (badge) {
    case 'Live':
      return 'bg-emerald-400 animate-pulse';
    case 'Estoque':
    case '86':
      return 'bg-amber-400';
    case 'Predição':
      return 'bg-teal-400';
    case 'Yield':
      return 'bg-lime-400';
    case 'IA':
      return 'bg-purple-400';
    case 'RBAC':
      return 'bg-rose-400';
    default:
      return null;
  }
}

function getUserInitials(name: string | undefined): string {
  if (!name) return 'OP';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return 'OP';
  if (parts.length === 1) {
    return first.slice(0, 2).toUpperCase();
  }
  const last = parts[parts.length - 1];
  const firstChar = first.charAt(0);
  const lastChar = last ? last.charAt(0) : '';
  return `${firstChar}${lastChar}`.toUpperCase();
}

interface OperationalNavProps {
  currentTenantId?: string;
  onSelectTenant?: (tenantId: string) => void;
  children?: React.ReactNode;
}

export function OperationalNav({ currentTenantId, children }: OperationalNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { tenant, user, signOut } = useTenantSession();
  const [currentTime, setCurrentTime] = useState<string>('');
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);

  const activeTenant = useMemo(() => {
    if (currentTenantId) {
      return resolvePortalTenant(currentTenantId) || tenant;
    }
    return tenant;
  }, [currentTenantId, tenant]);

  // Persistência do estado da sidebar no desktop
  useEffect(() => {
    try {
      const saved = localStorage.getItem('web_pizzaria_sidebar_collapsed');
      if (saved !== null) {
        setIsCollapsed(saved === 'true');
      }
    } catch {
      // ignore localStorage errors
    }
  }, []);

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('web_pizzaria_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Atalhos globais de teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle sidebar com Ctrl+B ou Cmd+B
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleCollapse();
        return;
      }

      // Atalho F8 para Pedidos (fora de campos de texto e PDV)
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

      // Fechar modal ou drawer com ESC
      if (e.key === 'Escape') {
        if (showShortcutsModal) setShowShortcutsModal(false);
        if (isMobileOpen) setIsMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pathname, router, user?.role, showShortcutsModal, isMobileOpen, toggleCollapse]);

  // Fecha o drawer mobile ao navegar entre rotas
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  // Relógio operacional em tempo real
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

  // Itens permitidos para o cargo atual
  const visibleNavItems = useMemo(() => {
    const role = user?.role || 'tenant_admin';
    return ALL_OPERATIONAL_ITEMS.filter((item) => isRouteAllowedForRole(item.href, role));
  }, [user?.role]);

  // Agrupamento semântico por categoria
  const groupedNavItems = useMemo(() => {
    const categories: NavCategory[] = ['operation', 'menu_stock', 'ai_automation', 'admin'];
    const groups: CategorizedNavGroup[] = [];

    for (const cat of categories) {
      const items = visibleNavItems.filter((item) => getItemCategory(item.href) === cat);
      if (items.length > 0) {
        groups.push({
          id: cat,
          label: getCategoryLabel(cat),
          items,
        });
      }
    }

    return groups;
  }, [visibleNavItems]);

  const homeHref = getDefaultRouteForRole(user?.role || 'tenant_admin');
  const userInitials = useMemo(() => getUserInitials(user?.fullName), [user?.fullName]);

  // Conteúdo da Sidebar (compartilhado entre desktop fixo e drawer mobile)
  const renderSidebarNav = (collapsed: boolean, onLinkClick?: () => void) => (
    <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4 scrollbar-thin">
      {groupedNavItems.map((group, groupIdx) => (
        <div key={group.id}>
          {/* Cabeçalho da seção ou divisor no modo colapsado */}
          {collapsed ? (
            groupIdx > 0 && <div className="border-t border-slate-800/80 my-2.5 mx-2" />
          ) : (
            <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5 select-none">
              {group.label}
            </p>
          )}

          {/* Links do grupo */}
          <div className="space-y-1">
            {group.items.map((item) => {
              const isActive =
                item.href === '/cardapio'
                  ? pathname === '/cardapio'
                  : pathname?.startsWith(item.href);

              const tooltipTitle = `${item.label}${item.shortcut ? ` (${item.shortcut})` : ''}${
                item.badge ? ` - ${item.badge}` : ''
              }`;

              if (collapsed) {
                // Layout no modo colapsado (ícones perfeitamente centralizados)
                const dotClass = getCollapsedBadgeDot(item.badge);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onLinkClick}
                    title={tooltipTitle}
                    aria-label={tooltipTitle}
                    className={`relative w-12 h-12 rounded-xl mx-auto flex items-center justify-center transition-all ${
                      isActive
                        ? 'bg-gradient-to-tr from-orange-500 to-amber-600 text-white shadow-md shadow-orange-950/40 ring-1 ring-white/20'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[22px] leading-none">
                      {item.icon}
                    </span>
                    {dotClass && (
                      <span
                        className={`absolute top-2 right-2.5 h-2 w-2 rounded-full border border-slate-900 ${dotClass}`}
                      />
                    )}
                  </Link>
                );
              }

              // Layout no modo expandido
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onLinkClick}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-md shadow-orange-950/40 ring-1 ring-white/10'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span className="material-symbols-outlined text-[19px] leading-none shrink-0">
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.badge && (
                      <span
                        className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border ${getBadgeStyle(
                          item.badge,
                          isActive,
                        )}`}
                      >
                        {item.badge}
                      </span>
                    )}
                    {item.shortcut && !isActive && (
                      <kbd className="hidden xl:inline-block rounded bg-slate-800 border border-slate-700 px-1 py-0.2 text-[9px] font-mono text-slate-400">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* ======================================================== */}
      {/* 1. SIDEBAR DESKTOP FIXA (>= lg)                          */}
      {/* ======================================================== */}
      <aside
        className={`hidden lg:flex fixed inset-y-0 left-0 z-40 bg-slate-900/95 backdrop-blur border-r border-slate-800 flex-col justify-between transition-all duration-300 select-none print:hidden ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
        aria-label="Navegação Lateral da Pizzaria"
      >
        {/* Topo da Sidebar: Logo & Unidade */}
        <div
          className={`border-b border-slate-800/80 flex items-center transition-all ${
            isCollapsed
              ? 'flex-col justify-center py-3 px-1 gap-2'
              : 'h-16 px-4 justify-between gap-3'
          }`}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <Link
              href={homeHref}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-600 via-orange-500 to-red-600 text-xl shadow-md shadow-orange-950/40 hover:scale-105 active:scale-95 transition-all overflow-hidden border border-white/20"
              style={
                activeTenant.logoUrl
                  ? {
                      backgroundImage: `url(${activeTenant.logoUrl})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }
                  : { backgroundColor: activeTenant.primaryColor || '#C1121F' }
              }
              title={`Início - ${activeTenant.name}`}
            >
              {!activeTenant.logoUrl && '🍕'}
            </Link>

            {!isCollapsed && (
              <div className="overflow-hidden">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                  Unidade Logada
                </span>
                <p
                  data-testid="active-tenant-name"
                  className="text-xs font-extrabold text-white tracking-tight truncate leading-tight"
                  title={activeTenant.name}
                >
                  {activeTenant.shortName || activeTenant.name}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.2 text-[9px] font-bold text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {activeTenant.badge}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Botão de Toggle da Sidebar (Expandir / Recolher) */}
          <button
            type="button"
            onClick={toggleCollapse}
            className={`rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ${
              isCollapsed ? 'w-10 h-8 flex items-center justify-center' : ''
            }`}
            title={
              isCollapsed
                ? 'Expandir menu lateral (Ctrl+B)'
                : 'Recolher menu lateral para ícones (Ctrl+B)'
            }
            aria-label={isCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
          >
            <span className="material-symbols-outlined text-[20px] leading-none">
              {isCollapsed ? 'keyboard_double_arrow_right' : 'keyboard_double_arrow_left'}
            </span>
          </button>
        </div>

        {/* Centro da Sidebar: Links Agrupados por Categoria */}
        {renderSidebarNav(isCollapsed)}

        {/* Rodapé da Sidebar: Usuário & Logout */}
        <div
          className={`border-t border-slate-800/80 bg-slate-900/60 transition-all ${
            isCollapsed ? 'py-3 px-2 flex flex-col items-center gap-2' : 'p-3'
          }`}
        >
          {isCollapsed ? (
            <>
              {/* Avatar Centralizado com Tooltip */}
              <div
                className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-amber-300 shadow-sm shrink-0 select-none cursor-default"
                title={`${user?.fullName || 'Operador'} (${getRoleLabel(user?.role)})`}
              >
                {userInitials}
              </div>

              {/* Botão de Logout Centralizado com Tooltip */}
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-10 h-10 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/40 flex items-center justify-center text-rose-300 hover:text-rose-100 transition-colors shrink-0"
                title="Encerrar sessão operacional"
                aria-label="Encerrar sessão"
              >
                <span className="material-symbols-outlined text-[19px] leading-none">logout</span>
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between gap-2 overflow-hidden">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-amber-300 shrink-0">
                  {userInitials}
                </div>
                <div className="flex flex-col overflow-hidden">
                  <span className="text-xs font-bold text-white truncate leading-tight">
                    {user?.fullName || 'Operador'}
                  </span>
                  <span
                    className={`mt-0.5 inline-block w-fit rounded border px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider ${getRoleBadgeClass(
                      user?.role,
                    )}`}
                  >
                    {getRoleLabel(user?.role)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                className="rounded-xl p-2 text-rose-300 hover:bg-rose-950/80 hover:text-rose-100 border border-transparent hover:border-rose-800/60 transition-colors shrink-0"
                title="Encerrar sessão operacional"
                aria-label="Encerrar sessão"
              >
                <span className="material-symbols-outlined text-[19px] leading-none">logout</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ======================================================== */}
      {/* 2. DRAWER MOBILE / TABLET (< lg) COM BACKDROP            */}
      {/* ======================================================== */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden" aria-modal="true" role="dialog">
          {/* Backdrop Escuro */}
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileOpen(false)}
          />

          {/* Drawer Lateral */}
          <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-slate-900 border-r border-slate-800 shadow-2xl flex flex-col justify-between z-10 animate-in slide-in-from-left duration-200">
            {/* Topo do Drawer */}
            <div className="h-16 px-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-600 to-red-600 text-lg shadow-md border border-white/20"
                  style={
                    activeTenant.logoUrl
                      ? {
                          backgroundImage: `url(${activeTenant.logoUrl})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }
                      : { backgroundColor: activeTenant.primaryColor || '#C1121F' }
                  }
                >
                  {!activeTenant.logoUrl && '🍕'}
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-extrabold text-white truncate leading-tight">
                    {activeTenant.name}
                  </p>
                  <span className="text-[9px] font-bold text-orange-400">{activeTenant.badge}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="Fechar Menu"
                aria-label="Fechar Menu"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Navegação Mobile */}
            {renderSidebarNav(false, () => setIsMobileOpen(false))}

            {/* Rodapé do Drawer */}
            <div className="p-3.5 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-amber-300 shrink-0">
                  {userInitials}
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-bold text-white truncate">{user?.fullName}</p>
                  <span className="text-[9px] font-extrabold uppercase text-slate-400">
                    {getRoleLabel(user?.role)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                className="p-2 rounded-xl text-rose-300 hover:bg-rose-950/80 border border-rose-800/40 transition-colors shrink-0"
                title="Sair"
              >
                <span className="material-symbols-outlined text-[19px]">logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. COLUNA DE CONTEÚDO PRINCIPAL (COM TOPBAR RESPONSIVA)   */}
      {/* ======================================================== */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          isCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        {/* Topbar Operacional Limpa e Profissional */}
        <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 py-2.5 sm:px-6 flex items-center justify-between shadow-md print:hidden">
          {/* Esquerda: Botão Hambúrguer (Mobile) ou Toggle (Desktop) + Identidade */}
          <div className="flex items-center gap-3">
            {/* Botão Mobile Hambúrguer (< lg) */}
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors"
              title="Abrir Menu de Navegação"
              aria-label="Abrir Menu de Navegação"
            >
              <span className="material-symbols-outlined text-[20px] leading-none">menu</span>
            </button>

            {/* Botão Desktop Toggle (>= lg) */}
            <button
              type="button"
              onClick={toggleCollapse}
              className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-colors"
              title={isCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              aria-label="Alternar menu lateral"
            >
              <span className="material-symbols-outlined text-[20px] leading-none">
                {isCollapsed ? 'menu' : 'menu_open'}
              </span>
            </button>

            {/* Identificação Institucional da Unidade Logada */}
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-extrabold text-white tracking-tight">
                {activeTenant.name}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-md bg-slate-900 border border-slate-800 px-2 py-0.5 text-[10px] font-semibold text-orange-400">
                {activeTenant.badge}
              </span>
              <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Isolada
              </span>
            </div>
          </div>

          {/* Direita: Atalhos, Relógio e Sair Rápido */}
          <div className="flex items-center gap-2.5">
            {/* Botão Atalhos de Teclado */}
            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition-colors"
              title="Atalhos Operacionais do Sistema"
            >
              <span className="material-symbols-outlined text-[16px] text-amber-400 leading-none">
                keyboard
              </span>
              <span className="hidden sm:inline text-[11px]">Atalhos</span>
            </button>

            {/* Relógio Digital com Pulso */}
            <div className="hidden sm:flex items-center gap-2 bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-1.5 font-mono text-xs text-amber-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{currentTime || '--:--:--'}</span>
            </div>

            {/* Perfil no Mobile / Botão Sair */}
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex items-center gap-1 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/60 px-2.5 py-1.5 text-xs font-bold text-rose-200 transition-colors"
              title="Encerrar sessão"
            >
              <span className="material-symbols-outlined text-[16px] leading-none">logout</span>
              <span className="hidden md:inline text-[11px]">Sair</span>
            </button>
          </div>
        </header>

        {/* Espaço para o Conteúdo das Páginas */}
        {children && <div className="flex-1 w-full">{children}</div>}
      </div>

      {/* ======================================================== */}
      {/* 4. MODAL DE ATALHOS OPERACIONAIS                         */}
      {/* ======================================================== */}
      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl text-white animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xl">⚡</span>
                <h3 className="text-base font-extrabold text-white">Atalhos Operacionais</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="text-slate-400 hover:text-white rounded-lg p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between items-center bg-slate-800/60 p-2 rounded-lg">
                <span className="text-slate-300 font-medium">Recolher / Expandir Menu Lateral</span>
                <kbd className="rounded bg-slate-700 px-2 py-0.5 font-mono text-amber-400 font-bold">
                  Ctrl+B
                </kbd>
              </div>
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
                <span className="text-slate-300 font-medium">Fechar modais / Voltar</span>
                <kbd className="rounded bg-slate-700 px-2 py-0.5 font-mono text-slate-300">ESC</kbd>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="w-full bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold py-2.5 rounded-xl text-xs transition-all shadow-md shadow-orange-950/40"
              >
                Entendido (Fechar)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
