'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  fetchStockMovements,
  type StockMovementRecord,
  type MovementType,
} from '../../lib/stock-service';

interface StockHistoryModalProps {
  isOpen: boolean;
  tenantId: string;
  onClose: () => void;
}

function getMovementTypeBadge(type: MovementType) {
  switch (type) {
    case 'PURCHASE_IN':
      return {
        label: '+ Compra',
        icon: 'shopping_cart',
        className: 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60',
      };
    case 'MANUAL_ENTRY':
      return {
        label: '+ Entrada Manual',
        icon: 'add_circle',
        className: 'bg-blue-950/60 text-blue-300 border-blue-700/60',
      };
    case 'INVENTORY_COUNT':
      return {
        label: '= Balanço / Contagem',
        icon: 'tune',
        className: 'bg-indigo-950/60 text-indigo-300 border-indigo-700/60',
      };
    case 'LOSS':
      return {
        label: '- Perda / Descarte',
        icon: 'delete_sweep',
        className: 'bg-rose-950/60 text-rose-300 border-rose-700/60',
      };
    case 'SALE_DEDUCTION':
      return {
        label: '- Venda (KDS)',
        icon: 'local_fire_department',
        className: 'bg-orange-950/60 text-orange-300 border-orange-700/60',
      };
    default:
      return {
        label: type,
        icon: 'receipt',
        className: 'bg-slate-800 text-slate-300 border-slate-700',
      };
  }
}

function formatMovementDate(dateStr?: string) {
  if (!dateStr) return 'Recente';
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

export function StockHistoryModal({ isOpen, tenantId, onClose }: StockHistoryModalProps) {
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    const data = await fetchStockMovements(tenantId, 30);
    setMovements(data);
    setIsLoading(false);
  }, [tenantId]);

  useEffect(() => {
    if (isOpen) {
      loadHistory();
    }
  }, [isOpen, loadHistory]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 p-5 bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600/20 text-orange-400 border border-orange-500/30">
              <span className="material-symbols-outlined text-xl">history</span>
            </span>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Histórico de Movimentações de Estoque
              </h2>
              <p className="text-xs text-slate-400 font-sans">
                Rastreabilidade de compras, balanços físicos e consumo operacional
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadHistory}
              disabled={isLoading}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="Recarregar histórico"
            >
              <span
                className={`material-symbols-outlined text-sm ${isLoading ? 'animate-spin' : ''}`}
              >
                refresh
              </span>
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {isLoading ? (
            <div className="py-16 text-center text-slate-400 text-xs">
              <span className="material-symbols-outlined text-3xl animate-spin text-orange-500 mb-2 block">
                progress_activity
              </span>
              Carregando histórico de movimentações...
            </div>
          ) : movements.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-2">
              <span className="material-symbols-outlined text-4xl text-slate-600">
                receipt_long
              </span>
              <p className="text-sm font-bold text-slate-300">
                Nenhuma movimentação registrada ainda
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                À medida que entradas de compra, contagens ou perdas forem registradas na tabela, o
                livro-razão aparecerá aqui.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-950/40">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/80 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3.5">Data/Hora</th>
                    <th className="py-3 px-3.5">Insumo</th>
                    <th className="py-3 px-3.5">Tipo</th>
                    <th className="py-3 px-3.5 text-right">Qtd Movimentada</th>
                    <th className="py-3 px-3.5 text-right">Saldo Resultante</th>
                    <th className="py-3 px-3.5">Observação / Fornecedor</th>
                    <th className="py-3 px-3.5">Responsável</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {movements.map((m, idx) => {
                    const badge = getMovementTypeBadge(m.movement_type);
                    const isPositive = m.quantity > 0;

                    return (
                      <tr key={m.id || idx} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-3.5 text-slate-400 text-[11px] whitespace-nowrap">
                          {formatMovementDate(m.created_at)}
                        </td>
                        <td className="py-3 px-3.5 font-sans font-bold text-white capitalize">
                          {m.item_key}
                        </td>
                        <td className="py-3 px-3.5 font-sans whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${badge.className}`}
                          >
                            <span className="material-symbols-outlined text-[12px]">
                              {badge.icon}
                            </span>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-bold whitespace-nowrap">
                          <span className={isPositive ? 'text-emerald-400' : 'text-rose-400'}>
                            {isPositive ? `+${m.quantity}` : m.quantity}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right text-slate-200 font-bold whitespace-nowrap">
                          {m.new_stock}
                        </td>
                        <td className="py-3 px-3.5 font-sans text-slate-400 text-[11px] max-w-xs truncate">
                          {m.notes || '—'}
                          {m.cost_per_unit && m.cost_per_unit > 0 ? (
                            <span className="text-orange-300 font-mono text-[10px] block">
                              Custo: R$ {m.cost_per_unit.toFixed(2)}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-3 px-3.5 font-sans text-slate-400 text-[11px]">
                          {m.created_by || 'Gerência'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 p-4 bg-slate-950/40 shrink-0 text-xs text-slate-400">
          <span>Exibindo as movimentações mais recentes do estabelecimento.</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
