'use client';

import { useState } from 'react';
import type { StockMenuItem } from '../../lib/menu-service';

interface DeleteProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: StockMenuItem | null;
  onConfirmDelete: (productId: string) => Promise<boolean>;
}

export function DeleteProductModal({
  isOpen,
  onClose,
  product,
  onConfirmDelete,
}: DeleteProductModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !product) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      const success = await onConfirmDelete(product.id);
      if (success) {
        onClose();
      }
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Erro ao excluir o produto.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-slate-900 border border-rose-900/50 rounded-3xl shadow-2xl overflow-hidden p-6 space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl">warning</span>
          </div>
          <div>
            <h3 className="text-base font-black text-white">Excluir Produto Permanentemente</h3>
            <p className="text-xs text-slate-400">Esta ação é irreversível.</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
          <p className="text-xs text-slate-300">
            Você tem certeza que deseja remover o produto do cardápio?
          </p>
          <div className="font-extrabold text-white text-sm bg-slate-900 p-2.5 rounded-xl border border-slate-700/60 flex items-center justify-between">
            <span>{product.name}</span>
            <span className="text-xs font-mono text-amber-400">
              {product.price ? `R$ ${product.price.toFixed(2).replace('.', ',')}` : ''}
            </span>
          </div>
          <p className="text-[11px] text-emerald-400 flex items-center gap-1 mt-1">
            <span className="material-symbols-outlined text-sm">verified</span>
            Verificado: Este produto nunca foi vendido e pode ser removido com segurança.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={isDeleting}
            onClick={handleDelete}
            className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs shadow-md shadow-rose-950/50 transition-all cursor-pointer"
          >
            {isDeleting ? (
              <>
                <span className="material-symbols-outlined text-base animate-spin">
                  progress_activity
                </span>
                <span>Excluindo...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-base">delete_forever</span>
                <span>Sim, Excluir Produto</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
