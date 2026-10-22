'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { OperationalNav } from '../../components/OperationalNav';
import { fetchStockMenuItems, type StockMenuItem } from '../../lib/menu-service';
import { useTenantSession } from '../../components/providers/TenantSessionProvider';
import { isRouteAllowedForRole } from '../../lib/rbac';

export default function CardapioDashboardPage() {
  const { tenant, user } = useTenantSession();
  const tenantId = tenant.id;
  const canImportWithAi = isRouteAllowedForRole(
    '/cardapio/importar-ia',
    user?.role || 'tenant_admin',
  );

  const [items, setItems] = useState<StockMenuItem[]>([]);

  useEffect(() => {
    fetchStockMenuItems(tenantId).then(setItems).catch(console.error);
  }, [tenantId]);

  const activeCount = items.filter((i) => i.active).length;
  const pausedCount = items.filter((i) => !i.active).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      <OperationalNav currentTenantId={tenantId} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <span>📋</span> Gestão de Cardápio & Produtos
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-bold text-emerald-400">
                {activeCount} Ativos
              </span>
              {pausedCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 border border-rose-500/40 px-2.5 py-0.5 text-xs font-bold text-rose-400">
                  {pausedCount} Esgotados
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Catálogo de pizzas, bebidas, bordas recheadas e controle rápido de estoque
            </p>
          </div>

          <div className="flex items-center gap-3">
            {canImportWithAi && (
              <Link
                href="/cardapio/importar-ia"
                className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs shadow-md shadow-orange-950/40 transition-all"
              >
                <span className="material-symbols-outlined text-base">auto_awesome</span>
                Importar com Foto (IA)
              </Link>
            )}
            <Link
              href="/cardapio/disponibilidade"
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-black px-4 py-2.5 rounded-xl text-xs transition-all"
            >
              <span className="material-symbols-outlined text-base">pause_circle</span>
              Pausar Itens Esgotados
            </Link>
          </div>
        </div>

        {/* Featured Callout Banner for Fast Stock Pause */}
        <div className="rounded-2xl bg-gradient-to-r from-orange-950/50 via-slate-900 to-amber-950/40 border border-orange-500/40 p-5 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <span className="material-symbols-outlined text-2xl">flash_on</span>
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Acabou um ingrediente no meio da noite?
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Use a tela de pausa rápida para remover produtos do cardápio dos clientes web e
                mobile instantaneamente.
              </p>
            </div>
          </div>

          <Link
            href="/cardapio/disponibilidade"
            className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-black font-extrabold px-4 py-2 rounded-xl text-xs whitespace-nowrap transition-colors"
          >
            <span>Acessar Pausa de Cardápio</span>
            <span className="material-symbols-outlined text-sm">arrow_forward</span>
          </Link>
        </div>

        {/* Catalog Items Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 bg-slate-900/80 transition-all ${
                item.active ? 'border-slate-800' : 'border-rose-900/60 bg-rose-950/10'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {item.categoryLabel}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    item.active
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}
                >
                  {item.active ? 'Ativo' : 'Esgotado'}
                </span>
              </div>

              <h3 className="font-extrabold text-white text-sm">{item.name}</h3>
              {item.description && (
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description}</p>
              )}

              <div className="flex justify-between items-center mt-3 pt-3 border-t border-slate-800">
                <span className="font-mono font-bold text-amber-400 text-xs">
                  {item.price ? `R$ ${item.price.toFixed(2).replace('.', ',')}` : 'Sob consulta'}
                </span>

                <Link
                  href="/cardapio/disponibilidade"
                  className="text-[11px] font-bold text-slate-300 hover:text-white underline underline-offset-2"
                >
                  {item.active ? 'Pausar no Estoque' : 'Reativar Item'}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
