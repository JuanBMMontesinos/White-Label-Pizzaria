'use client';

import type { StockMenuItem } from '../../lib/menu-service';

interface ProductDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: StockMenuItem | null;
  onEdit: (product: StockMenuItem) => void;
  onToggleStatus: (product: StockMenuItem) => void;
  onDelete: (product: StockMenuItem) => void;
}

export function ProductDetailsModal({
  isOpen,
  onClose,
  product,
  onEdit,
  onToggleStatus,
  onDelete,
}: ProductDetailsModalProps) {
  if (!isOpen || !product) return null;

  const salesCount = product.salesCount || 0;
  const canDelete = product.canDelete ?? salesCount === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header Image or Gradient Banner */}
        <div className="relative h-48 sm:h-56 w-full bg-slate-950 overflow-hidden">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-950 to-orange-950/40 text-slate-600">
              <span className="material-symbols-outlined text-6xl">restaurant_menu</span>
              <span className="text-xs font-bold mt-2 text-slate-500">Sem imagem cadastrada</span>
            </div>
          )}

          {/* Close Button Floating */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 h-9 w-9 rounded-full bg-slate-950/80 hover:bg-slate-950 border border-slate-700 text-white flex items-center justify-center transition-all shadow-lg"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>

          {/* Status Badges Overlay */}
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between pointer-events-none">
            <span className="text-[11px] uppercase tracking-wider font-extrabold px-3 py-1 rounded-full bg-slate-950/90 text-amber-400 border border-amber-500/30 backdrop-blur-md">
              {product.categoryLabel}
            </span>

            <span
              className={`text-xs font-extrabold px-3 py-1 rounded-full backdrop-blur-md border ${
                product.active
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
              }`}
            >
              {product.active ? '● Ativo no Cardápio' : '○ Esgotado / Pausado'}
            </span>
          </div>
        </div>

        {/* Content Details */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-white">{product.name}</h2>
              <span className="text-xs text-slate-400 mt-0.5 block">
                Tipo:{' '}
                <strong className="text-slate-300">
                  {product.isPizza ? 'Pizza Artesanal (Sabor)' : 'Produto Unitário'}
                </strong>
              </span>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                Preço Base
              </span>
              <span className="text-xl font-black font-mono text-amber-400">
                {product.price
                  ? `R$ ${product.price.toFixed(2).replace('.', ',')}`
                  : 'Sob consulta'}
              </span>
            </div>
          </div>

          {/* Descrição */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-sm text-orange-400">description</span>
              Descrição & Ingredientes
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              {product.description || 'Nenhuma descrição informada para este produto.'}
            </p>
          </div>

          {/* Regra de Negócio: Histórico de Vendas e Status de Exclusão */}
          <div
            className={`p-4 rounded-2xl border ${
              canDelete
                ? 'bg-emerald-950/20 border-emerald-500/30'
                : 'bg-amber-950/20 border-amber-500/30'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  canDelete
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                }`}
              >
                <span className="material-symbols-outlined text-xl">
                  {canDelete ? 'check_circle' : 'lock'}
                </span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-extrabold text-white">
                    {canDelete
                      ? 'Elegível para Exclusão Permanente'
                      : 'Exclusão Bloqueada por Histórico de Vendas'}
                  </h4>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      canDelete
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {salesCount === 0 ? '✨ Nunca vendido' : `🔥 ${salesCount} pedido(s)`}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {canDelete
                    ? 'Este produto ainda não possui registros de vendas em pedidos anteriores. Você pode excluí-lo permanentemente do banco de dados.'
                    : 'Este produto já possui vendas registradas. Por conformidade fiscal e integridade do histórico de pedidos, ele não pode ser excluído. Para retirá-lo da visualização dos clientes, pause o item.'}
                </p>
              </div>
            </div>
          </div>

          {/* Metadados de Auditoria */}
          <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-400 pt-2 border-t border-slate-800">
            <div>
              <span className="block text-slate-500 font-bold">Identificador:</span>
              <span className="font-mono text-[10px] text-slate-400 truncate block">
                {product.id}
              </span>
            </div>
            <div>
              <span className="block text-slate-500 font-bold">Última Atualização:</span>
              <span>{product.updatedAt || 'Recentemente'}</span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-800 bg-slate-950/80">
          <div>
            {canDelete ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(product);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
              >
                <span className="material-symbols-outlined text-base">delete</span>
                <span>Excluir Produto</span>
              </button>
            ) : (
              <div
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-900 border border-slate-800 cursor-not-allowed opacity-75"
                title="Este produto possui histórico de vendas e não pode ser excluído."
              >
                <span className="material-symbols-outlined text-base">lock</span>
                <span>Exclusão Bloqueada (Possui Vendas)</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleStatus(product)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                product.active
                  ? 'border-rose-900/60 bg-rose-950/20 text-rose-300 hover:bg-rose-950/40'
                  : 'border-emerald-900/60 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-950/40'
              }`}
            >
              <span className="material-symbols-outlined text-base">
                {product.active ? 'pause_circle' : 'play_circle'}
              </span>
              <span>{product.active ? 'Pausar no Estoque' : 'Reativar no Cardápio'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(product);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-orange-500 hover:bg-orange-600 text-black shadow-md transition-colors"
            >
              <span className="material-symbols-outlined text-base">edit</span>
              <span>Editar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
