'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { OperationalNav } from '../../../components/OperationalNav';
import {
  fetchStockMenuItems,
  toggleItemAvailability,
  reactivateAllStockItems,
  type StockMenuItem,
} from '../../../lib/menu-service';
import { DEFAULT_TENANT_ID } from '../../../lib/kds-service';

export default function CardapioDisponibilidadePage() {
  const [tenantId, setTenantId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('kds_selected_tenant_id') || DEFAULT_TENANT_ID;
      } catch {
        return DEFAULT_TENANT_ID;
      }
    }
    return DEFAULT_TENANT_ID;
  });

  const [items, setItems] = useState<StockMenuItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);

  // Toast feedback state
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'warning' | 'info';
  } | null>(null);

  const loadItems = useCallback(async (selectedTenant: string) => {
    setIsLoading(true);
    try {
      const data = await fetchStockMenuItems(selectedTenant);
      setItems(data);
    } catch (err) {
      console.error('[Cardapio Disponibilidade] Erro ao carregar itens:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems(tenantId);
  }, [tenantId, loadItems]);

  // Auto dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Stats calculation
  const totalCount = items.length;
  const activeCount = items.filter((i) => i.active).length;
  const pausedCount = items.filter((i) => !i.active).length;

  // Toggle item active status in 1 click
  const handleToggle = async (item: StockMenuItem) => {
    setTogglingItemId(item.id);
    const newActiveState = !item.active;

    try {
      await toggleItemAvailability(
        tenantId,
        item.id,
        item.type,
        newActiveState,
        newActiveState ? undefined : 'Pausado instantaneamente pelo painel',
      );

      // Optimistic state update
      setItems((prev) =>
        prev.map((it) => {
          if (it.id === item.id) {
            return {
              ...it,
              active: newActiveState,
              pausedReason: newActiveState ? undefined : 'Pausado por falta de estoque',
              updatedAt: `Hoje às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
            };
          }
          return it;
        }),
      );

      setToastMessage({
        text: newActiveState
          ? `✅ "${item.name}" reativado! Já disponível no cardápio de clientes.`
          : `⚠️ "${item.name}" pausado! Ocultado imediatamente do cardápio online.`,
        type: newActiveState ? 'success' : 'warning',
      });
    } catch (err) {
      console.error('[Cardapio Disponibilidade] Erro no toggle:', err);
    } finally {
      setTogglingItemId(null);
    }
  };

  // Reactivate all
  const handleReactivateAll = async () => {
    const confirmAll = window.confirm(
      'Deseja reativar todos os produtos e ingredientes esgotados de volta para o cardápio?',
    );
    if (!confirmAll) return;

    try {
      await reactivateAllStockItems(tenantId);
      setItems((prev) => prev.map((i) => ({ ...i, active: true, pausedReason: undefined })));
      setToastMessage({
        text: '✨ Todos os itens do cardápio foram reativados com sucesso!',
        type: 'success',
      });
    } catch (err) {
      console.error('[Cardapio Disponibilidade] Erro ao reativar todos:', err);
    }
  };

  // Filtered items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchesCat = true;
      if (selectedCategory === 'pausados') {
        matchesCat = !item.active;
      } else if (selectedCategory !== 'todos') {
        matchesCat = item.category === selectedCategory;
      }

      return matchesSearch && matchesCat;
    });
  }, [items, searchQuery, selectedCategory]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Top Operational Navigation */}
      <OperationalNav currentTenantId={tenantId} onSelectTenant={setTenantId} />

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Header with Title and Counters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <span className="text-amber-400">⏸️</span> Pausa Rápida de Cardápio & Estoque
              </h1>
              <span className="bg-amber-500/20 text-amber-400 border border-amber-500/40 px-2.5 py-0.5 rounded-full text-xs font-bold">
                {isLoading ? 'Sincronizando...' : '1 Clique'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Acabou o Gorgonzola ou a Coca-Cola? Pause o item aqui e ele sai na hora do cardápio
              dos clientes web e mobile.
            </p>
          </div>

          {/* Quick Metrics & Batch Reactivate */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs">
              <span className="flex items-center gap-1 font-bold text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                {activeCount} Disponíveis
              </span>
              <span className="text-slate-600">|</span>
              <span className="flex items-center gap-1 font-bold text-rose-400">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                {pausedCount} Esgotados
              </span>
            </div>

            {pausedCount > 0 && (
              <button
                type="button"
                onClick={handleReactivateAll}
                className="flex items-center gap-1 bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700 text-emerald-300 font-bold px-3 py-1.5 rounded-xl text-xs transition-colors"
                title="Reativar todos os itens pausados para o novo turno"
              >
                <span className="material-symbols-outlined text-[16px]">restart_alt</span>
                Reativar Todos ({pausedCount})
              </button>
            )}
          </div>
        </div>

        {/* Real-time Notice Banner */}
        <div className="bg-gradient-to-r from-amber-950/30 to-slate-900 border border-amber-500/30 rounded-2xl p-3.5 flex items-center justify-between text-xs text-amber-200">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-amber-400 text-xl">bolt</span>
            <span>
              <strong>Sincronização em Tempo Real Ativa:</strong> As alterações de disponibilidade
              são salvas no banco Supabase e propagadas instantaneamente para todas as telas de
              pedido.
            </span>
          </div>
        </div>

        {/* Filter Toolbar & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Instant Search Bar */}
          <div className="relative flex-1 min-w-[260px]">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-slate-400 text-lg">
              search
            </span>
            <input
              type="text"
              placeholder="Buscar item ou ingrediente para pausar (ex: Gorgonzola, Coca, Broto)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-white text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs overflow-x-auto scrollbar-none">
            <button
              onClick={() => setSelectedCategory('todos')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                selectedCategory === 'todos'
                  ? 'bg-amber-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Todos ({totalCount})
            </button>
            <button
              onClick={() => setSelectedCategory('pizzas_salgadas')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                selectedCategory === 'pizzas_salgadas'
                  ? 'bg-amber-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🍕 Pizzas
            </button>
            <button
              onClick={() => setSelectedCategory('bebidas')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                selectedCategory === 'bebidas'
                  ? 'bg-amber-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🥤 Bebidas
            </button>
            <button
              onClick={() => setSelectedCategory('tamanhos')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                selectedCategory === 'tamanhos'
                  ? 'bg-amber-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              📏 Tamanhos
            </button>
            <button
              onClick={() => setSelectedCategory('ingredientes')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                selectedCategory === 'ingredientes'
                  ? 'bg-amber-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🧀 Recheios & Bordas
            </button>
            <button
              onClick={() => setSelectedCategory('pausados')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                selectedCategory === 'pausados'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'text-rose-400 hover:text-white'
              }`}
            >
              ⚠️ Apenas Esgotados ({pausedCount})
            </button>
          </div>
        </div>

        {/* ----------------- ITEMS GRID ----------------- */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                item.active
                  ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                  : 'bg-rose-950/20 border-rose-900/70 shadow-sm shadow-rose-950/30'
              }`}
            >
              <div>
                {/* Header of card: Name & Category badge */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                      {item.categoryLabel}
                    </span>
                    <h3 className="font-extrabold text-white text-sm leading-tight">{item.name}</h3>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      item.active
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        item.active ? 'bg-emerald-400' : 'bg-rose-400'
                      }`}
                    />
                    {item.active ? 'Disponível' : 'ESGOTADO / PAUSADO'}
                  </span>
                </div>

                {/* Description / Notes */}
                {item.description && (
                  <p className="text-xs text-slate-400 line-clamp-2 mb-3 leading-relaxed">
                    {item.description}
                  </p>
                )}

                {/* Paused alert reason if inactive */}
                {!item.active && (
                  <div className="mb-3 p-2 rounded-xl bg-rose-950/60 border border-rose-800/80 text-[11px] text-rose-300">
                    <span className="font-bold block">
                      Motivo: {item.pausedReason || 'Falta de estoque'}
                    </span>
                    {item.updatedAt && (
                      <span className="text-[9px] text-rose-400/80 block mt-0.5">
                        {item.updatedAt}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Footer: Price & 1-Click Toggle Button */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 mt-2">
                {item.price !== undefined ? (
                  <span className="font-mono font-bold text-xs text-amber-400">
                    R$ {item.price.toFixed(2).replace('.', ',')}
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500 font-mono">Item Base</span>
                )}

                <button
                  type="button"
                  disabled={togglingItemId === item.id}
                  onClick={() => handleToggle(item)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all shadow-md active:scale-95 ${
                    item.active
                      ? 'bg-rose-950/70 hover:bg-rose-900 border border-rose-800 text-rose-300 hover:text-white'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-emerald-950/40'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {item.active ? 'pause' : 'play_arrow'}
                  </span>
                  <span>
                    {togglingItemId === item.id
                      ? 'Salvando...'
                      : item.active
                        ? 'Pausar (Acabou)'
                        : 'Reativar no Cardápio'}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {filteredItems.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-slate-500 text-center">
            <span className="material-symbols-outlined text-4xl mb-2 text-slate-600">
              inventory_2
            </span>
            <p className="text-sm font-bold text-slate-400">
              Nenhum item encontrado com esse filtro
            </p>
            <p className="text-xs text-slate-600 mt-1">
              Limpe o campo de busca ou selecione outra categoria
            </p>
          </div>
        )}
      </main>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900 border border-slate-700 p-4 rounded-2xl shadow-2xl text-white text-xs animate-in slide-in-from-bottom duration-200">
          <span>{toastMessage.text}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white ml-2 text-xs"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
