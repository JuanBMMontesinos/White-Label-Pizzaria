'use client';

import { useState, useEffect } from 'react';
import type { StockComparisonItem } from '@pizzaria/ai-engine';
import { recordStockMovement, type MovementType } from '../../lib/stock-service';

interface StockEntryModalProps {
  isOpen: boolean;
  item: StockComparisonItem | null;
  tenantId: string;
  onClose: () => void;
  onSuccess: (itemKey: string, newStock: number, message: string) => void;
}

export function StockEntryModal({
  isOpen,
  item,
  tenantId,
  onClose,
  onSuccess,
}: StockEntryModalProps) {
  const [mode, setMode] = useState<MovementType>('PURCHASE_IN');
  const [quantity, setQuantity] = useState<string>('');
  const [costPerUnit, setCostPerUnit] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && item) {
      setMode('PURCHASE_IN');
      // Sugere a compra recomendada como valor inicial se houver déficit
      setQuantity(item.recommendedPurchase > 0 ? String(item.recommendedPurchase) : '');
      setCostPerUnit('');
      setNotes('');
      setErrorMessage(null);
    }
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const currentStock = item.currentStock;
  const numQuantity = parseFloat(quantity) || 0;

  let projectedStock = currentStock;
  if (mode === 'PURCHASE_IN' || mode === 'MANUAL_ENTRY') {
    projectedStock = currentStock + Math.abs(numQuantity);
  } else if (mode === 'INVENTORY_COUNT') {
    projectedStock = Math.max(0, numQuantity);
  } else if (mode === 'LOSS') {
    projectedStock = Math.max(0, currentStock - Math.abs(numQuantity));
  }
  projectedStock = Math.round(projectedStock * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numQuantity <= 0 && mode !== 'INVENTORY_COUNT') {
      setErrorMessage('Informe uma quantidade maior que zero.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const res = await recordStockMovement({
      tenantId,
      itemKey: item.key,
      movementType: mode,
      quantity: numQuantity,
      costPerUnit: costPerUnit ? parseFloat(costPerUnit) : undefined,
      notes: notes.trim() || undefined,
      createdBy: 'Gerência Web',
    });

    setIsSubmitting(false);

    if (res.success && typeof res.newStock === 'number') {
      const modeLabel =
        mode === 'PURCHASE_IN'
          ? `+${numQuantity} ${item.unit} adicionados via Compra`
          : mode === 'INVENTORY_COUNT'
            ? `Estoque ajustado para ${numQuantity} ${item.unit}`
            : `-${numQuantity} ${item.unit} registrados`;

      onSuccess(
        item.key,
        res.newStock,
        `✅ Estoque de ${item.name} atualizado! ${modeLabel}. Saldo final: ${res.newStock} ${item.unit}.`,
      );
      onClose();
    } else {
      setErrorMessage(res.error || 'Erro ao registrar movimentação no estoque.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 p-5 bg-slate-950/40">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600/20 text-orange-400 border border-orange-500/30">
              <span className="material-symbols-outlined text-xl">inventory_2</span>
            </span>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Entrada / Ajuste de Estoque
              </h2>
              <p className="text-xs text-slate-400 font-sans">
                {item.name} • Unidade de controle:{' '}
                <span className="font-mono text-orange-300 font-semibold">{item.unit}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Tabs de Modo de Movimentação */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setMode('PURCHASE_IN')}
              className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
                mode === 'PURCHASE_IN'
                  ? 'bg-orange-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="material-symbols-outlined text-sm">add_shopping_cart</span>
              <span>+ Compra</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('INVENTORY_COUNT')}
              className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
                mode === 'INVENTORY_COUNT'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="material-symbols-outlined text-sm">tune</span>
              <span>= Balanço</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('LOSS')}
              className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
                mode === 'LOSS'
                  ? 'bg-rose-700 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="material-symbols-outlined text-sm">delete_sweep</span>
              <span>- Perda</span>
            </button>
          </div>

          {/* Cards de Comparativo em Tempo Real */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-[11px] text-slate-400 block font-sans">
                Estoque Registrado Atual
              </span>
              <span className="text-xl font-mono font-bold text-slate-200 mt-1 block">
                {currentStock}{' '}
                <span className="text-xs text-slate-400 font-normal">{item.unit}</span>
              </span>
            </div>

            <div
              className={`p-3 rounded-xl border ${
                projectedStock > currentStock
                  ? 'bg-emerald-950/30 border-emerald-700/50'
                  : projectedStock < currentStock
                    ? 'bg-rose-950/30 border-rose-700/50'
                    : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <span className="text-[11px] text-slate-400 block font-sans">
                Novo Saldo Projetado
              </span>
              <span
                className={`text-xl font-mono font-bold mt-1 block ${
                  projectedStock > currentStock
                    ? 'text-emerald-400'
                    : projectedStock < currentStock
                      ? 'text-rose-400'
                      : 'text-slate-200'
                }`}
              >
                {projectedStock} <span className="text-xs font-normal">{item.unit}</span>
              </span>
            </div>
          </div>

          {/* Atalho com a sugestão de compra da IA */}
          {item.recommendedPurchase > 0 && mode === 'PURCHASE_IN' && (
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-orange-950/30 border border-orange-800/40 text-xs">
              <span className="text-orange-300">
                💡 Faltam{' '}
                <strong>
                  {item.recommendedPurchase} {item.unit}
                </strong>{' '}
                para cobrir o fim de semana.
              </span>
              <button
                type="button"
                onClick={() => setQuantity(String(item.recommendedPurchase))}
                className="px-2.5 py-1 rounded-lg bg-orange-600/30 hover:bg-orange-600 border border-orange-500 text-orange-200 hover:text-white font-mono text-[11px] font-bold transition-colors"
              >
                Preencher +{item.recommendedPurchase}
              </button>
            </div>
          )}

          {/* Campo Quantidade */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
              <span>
                {mode === 'PURCHASE_IN'
                  ? `Quantidade a Adicionar (${item.unit}):`
                  : mode === 'INVENTORY_COUNT'
                    ? `Nova Quantidade Total Contada (${item.unit}):`
                    : `Quantidade Perdida/Descartada (${item.unit}):`}
              </span>
              <span className="text-[11px] text-slate-500 font-normal">Ex: 50 ou 12.5</span>
            </label>
            <div className="relative">
              <input
                type="number"
                step="any"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0.00"
                autoFocus
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-3.5 pr-24 py-2.5 text-base text-white font-mono focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
              <span className="absolute right-8 top-1/2 -translate-y-1/2 text-sm font-mono font-medium text-slate-400 pointer-events-none select-none">
                {item.unit}
              </span>
            </div>
          </div>

          {/* Campos Opcionais: Custo e Observação */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400">
                Custo Unitário R$ (opcional):
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={costPerUnit}
                onChange={(e) => setCostPerUnit(e.target.value)}
                placeholder="Ex: 38.50"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400">
                Observação / Fornecedor:
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Laticínios Scala - NF 104"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-sans focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Mensagem de Erro */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Ações */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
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
              disabled={isSubmitting || numQuantity <= 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 font-bold text-xs text-white shadow-lg shadow-orange-950/40 disabled:opacity-50 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">check</span>
              {isSubmitting
                ? 'Salvando no Estoque...'
                : mode === 'PURCHASE_IN'
                  ? `Confirmar Entrada (+${numQuantity || 0} ${item.unit})`
                  : mode === 'INVENTORY_COUNT'
                    ? `Salvar Contagem (${numQuantity || 0} ${item.unit})`
                    : `Confirmar Perda (-${numQuantity || 0} ${item.unit})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
