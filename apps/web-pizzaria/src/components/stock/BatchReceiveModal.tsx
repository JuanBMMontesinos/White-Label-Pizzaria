'use client';

import { useState, useEffect } from 'react';
import type { StockComparisonItem } from '@pizzaria/ai-engine';
import { recordBatchStockMovements, type BatchMovementItem } from '../../lib/stock-service';

interface BatchReceiveModalProps {
  isOpen: boolean;
  itemsToBuy: StockComparisonItem[];
  tenantId: string;
  periodLabel: string;
  onClose: () => void;
  onSuccess: (updatedStocks: Array<{ key: string; newStock: number }>, message: string) => void;
}

interface ItemFormRow {
  key: string;
  name: string;
  unit: string;
  currentStock: number;
  recommended: number;
  selected: boolean;
  receivedQty: string;
  costPerUnit: string;
}

export function BatchReceiveModal({
  isOpen,
  itemsToBuy,
  tenantId,
  periodLabel,
  onClose,
  onSuccess,
}: BatchReceiveModalProps) {
  const [rows, setRows] = useState<ItemFormRow[]>([]);
  const [generalNotes, setGeneralNotes] = useState<string>('Recebimento Semanal • Cotação IA WMA');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setGeneralNotes('Recebimento Semanal • Cotação IA WMA');
      setErrorMessage(null);
      setRows(
        itemsToBuy.map((item) => ({
          key: item.key,
          name: item.name,
          unit: item.unit,
          currentStock: item.currentStock,
          recommended: item.recommendedPurchase,
          selected: true,
          receivedQty: String(item.recommendedPurchase),
          costPerUnit: '',
        })),
      );
    }
  }, [isOpen, itemsToBuy]);

  if (!isOpen) return null;

  const selectedCount = rows.filter((r) => r.selected).length;

  const handleToggleAll = (select: boolean) => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: select })));
  };

  const handleToggleRow = (key: string) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, selected: !r.selected } : r)));
  };

  const handleQtyChange = (key: string, val: string) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, receivedQty: val } : r)));
  };

  const handleCostChange = (key: string, val: string) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, costPerUnit: val } : r)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemsToProcess = rows.filter((r) => r.selected && parseFloat(r.receivedQty) > 0);

    if (itemsToProcess.length === 0) {
      setErrorMessage('Selecione pelo menos um insumo com quantidade maior que zero.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const payloadItems: BatchMovementItem[] = itemsToProcess.map((r) => ({
      itemKey: r.key,
      quantity: parseFloat(r.receivedQty),
      costPerUnit: r.costPerUnit ? parseFloat(r.costPerUnit) : undefined,
      notes: generalNotes,
    }));

    const res = await recordBatchStockMovements({
      tenantId,
      items: payloadItems,
      movementType: 'PURCHASE_IN',
      batchNotes: generalNotes,
      createdBy: 'Gerência Web (Lote IA)',
    });

    setIsSubmitting(false);

    if (res.success && res.updatedItems) {
      onSuccess(
        res.updatedItems,
        `✨ Sucesso! ${res.updatedCount || payloadItems.length} insumos abastecidos no estoque. O balanço para o fim de semana está seguro!`,
      );
      onClose();
    } else {
      setErrorMessage(res.error || 'Erro ao processar recebimento em lote.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 p-5 bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-950/40">
              <span className="material-symbols-outlined text-2xl">local_shipping</span>
            </span>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Receber Compras Previstas em Lote
                <span className="rounded-full bg-orange-500/20 text-orange-400 border border-orange-500/30 px-2 py-0.5 text-[10px] font-mono font-bold">
                  FASE 2 • 1 CLIQUE
                </span>
              </h2>
              <p className="text-xs text-slate-400 font-sans">
                {periodLabel} • Atualize o estoque conferindo a lista de compras sugerida pela IA.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        {rows.length === 0 ? (
          <div className="py-20 text-center space-y-3 p-6">
            <span className="material-symbols-outlined text-5xl text-emerald-400">verified</span>
            <h3 className="text-lg font-bold text-white">Estoque 100% Abastecido!</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto font-sans">
              Todos os insumos registrados já cobrem com folga a demanda projetada para este fim de
              semana. Não há compras pendentes recomendadas.
            </p>
            <div className="pt-2">
              <button
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
            {/* Barra de Ações Rápidas & Fornecedor */}
            <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleToggleAll(true)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
                >
                  Marcar Todos
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleAll(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
                >
                  Desmarcar Todos
                </button>
                <span className="text-slate-400 font-mono text-[11px] ml-1">
                  ({selectedCount} de {rows.length} selecionados)
                </span>
              </div>

              <div className="flex items-center gap-2 flex-1 max-w-sm min-w-[200px]">
                <span className="text-[11px] text-slate-400 whitespace-nowrap">Observação:</span>
                <input
                  type="text"
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                  placeholder="Ex: Entrega Distribuidora Laticínios"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-orange-500 font-sans"
                />
              </div>
            </div>

            {/* Lista com Checklist dos Insumos */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
              {rows.map((row) => {
                const numReceived = parseFloat(row.receivedQty) || 0;
                const newStockPreview = Math.round((row.currentStock + numReceived) * 100) / 100;

                return (
                  <div
                    key={row.key}
                    className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      row.selected
                        ? 'bg-slate-950/80 border-orange-500/40 shadow-sm'
                        : 'bg-slate-950/30 border-slate-800/80 opacity-60'
                    }`}
                  >
                    {/* Checkbox e Nome do Insumo */}
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onChange={() => handleToggleRow(row.key)}
                        className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-sm font-bold text-white flex items-center gap-2 font-sans">
                          {row.name}
                          <span className="text-[11px] font-mono text-slate-400 font-normal">
                            ({row.unit})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-2 font-mono mt-0.5">
                          <span>
                            Estoque atual:{' '}
                            <strong>
                              {row.currentStock} {row.unit}
                            </strong>
                          </span>
                          <span>•</span>
                          <span className="text-orange-400">
                            Sugerido: +{row.recommended} {row.unit}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Inputs de Quantidade Recebida e Custo */}
                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <div className="text-right">
                        <label className="text-[10px] text-slate-400 block font-sans">
                          Qtd Recebida:
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            disabled={!row.selected}
                            value={row.receivedQty}
                            onChange={(e) => handleQtyChange(row.key, e.target.value)}
                            className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono text-right focus:border-orange-500 focus:outline-none disabled:opacity-40"
                          />
                          <span className="text-[11px] font-mono text-slate-400">{row.unit}</span>
                        </div>
                      </div>

                      <div className="text-right hidden md:block">
                        <label className="text-[10px] text-slate-400 block font-sans">
                          Custo Unit. (R$):
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          disabled={!row.selected}
                          value={row.costPerUnit}
                          onChange={(e) => handleCostChange(row.key, e.target.value)}
                          placeholder="Opcional"
                          className="w-20 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-mono text-right focus:border-orange-500 focus:outline-none disabled:opacity-40"
                        />
                      </div>

                      <div className="text-right pl-2 border-l border-slate-800 min-w-[80px]">
                        <span className="text-[10px] text-slate-400 block font-sans">
                          Novo Saldo:
                        </span>
                        <span className="text-xs font-mono font-bold text-emerald-400">
                          {row.selected ? `${newStockPreview} ${row.unit}` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mensagem de Erro */}
            {errorMessage && (
              <div className="mx-5 mb-2 p-3 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-xs flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Footer de Confirmação */}
            <div className="flex items-center justify-between border-t border-slate-800 p-4 bg-slate-950/60 shrink-0">
              <span className="text-xs text-slate-400">
                {selectedCount > 0
                  ? `Pronto para adicionar as compras de ${selectedCount} insumo(s) ao estoque.`
                  : 'Nenhum insumo selecionado.'}
              </span>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || selectedCount === 0}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 font-bold text-xs text-white shadow-lg shadow-orange-950/40 disabled:opacity-50 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">check_circle</span>
                  {isSubmitting
                    ? 'Gravando no Estoque...'
                    : `Confirmar Entrada (${selectedCount} itens)`}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
