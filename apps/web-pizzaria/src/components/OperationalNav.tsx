'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { KNOWN_TENANTS, DEFAULT_TENANT_ID } from '../lib/kds-service';

interface OperationalNavProps {
  currentTenantId?: string;
  onSelectTenant?: (tenantId: string) => void;
}

export function OperationalNav({
  currentTenantId = DEFAULT_TENANT_ID,
  onSelectTenant,
}: OperationalNavProps) {
  const pathname = usePathname();
  const [selectedTenant, setSelectedTenant] = useState<string>(currentTenantId);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);

  useEffect(() => {
    setSelectedTenant(currentTenantId);
  }, [currentTenantId]);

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

  const handleTenantChange = (newId: string) => {
    setSelectedTenant(newId);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('kds_selected_tenant_id', newId);
      } catch {
        // Ignore
      }
    }
    if (onSelectTenant) {
      onSelectTenant(newId);
    }
  };

  const navItems = [
    { href: '/kds', label: 'KDS Cozinha', icon: 'local_fire_department', badge: 'Live' },
    { href: '/caixa/pdv', label: 'PDV Balcão', icon: 'point_of_sale', shortcut: 'F2' },
    { href: '/caixa/fechamento', label: 'Fechamento de Caixa', icon: 'account_balance_wallet' },
    {
      href: '/cardapio/disponibilidade',
      label: 'Pausa de Cardápio',
      icon: 'pause_circle',
      badge: 'Estoque',
    },
    { href: '/estoque', label: 'Estoque IA', icon: 'insights', badge: 'Predição' },
    { href: '/precificacao', label: 'Preço Dinâmico', icon: 'trending_up', badge: 'Yield' },
    { href: '/cardapio/importar-ia', label: 'Importar com IA', icon: 'auto_awesome', badge: 'IA' },
    { href: '/cardapio', label: 'Cardápio Geral', icon: 'menu_book' },
  ];

  return (
    <>
      <header className="border-b border-slate-800 bg-slate-950 text-white sticky top-0 z-40 shadow-lg print:hidden">
        <div className="mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Logo & Tenant selector */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-600 via-orange-500 to-red-600 text-xl shadow-md shadow-orange-950/40 hover:scale-105 active:scale-95 transition-all"
              title="Início Painel"
            >
              🍕
            </Link>

            <div className="hidden sm:block">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Pizzaria White-Label
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedTenant}
                  onChange={(e) => handleTenantChange(e.target.value)}
                  className="bg-slate-900 border border-slate-700 hover:border-slate-600 text-white text-xs font-semibold rounded-lg px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-orange-500 cursor-pointer"
                >
                  {KNOWN_TENANTS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.badge})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Operational Links */}
          <nav className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none">
            {navItems.map((item) => {
              const isActive =
                item.href === '/caixa' ? pathname === '/caixa' : pathname?.startsWith(item.href);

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

          {/* Clock, Shortcuts help & Status */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowShortcutsModal(true)}
              className="flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-300 transition-colors"
              title="Atalhos de Teclado"
            >
              <span className="material-symbols-outlined text-[15px] text-amber-400">keyboard</span>
              <span className="hidden lg:inline text-[11px]">Atalhos</span>
            </button>

            <div className="hidden md:flex items-center gap-2 bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-1 font-mono text-xs text-amber-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{currentTime || '--:--:--'}</span>
            </div>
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
                <span className="text-slate-300 font-medium">Limpar comanda / Novo Pedido</span>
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
