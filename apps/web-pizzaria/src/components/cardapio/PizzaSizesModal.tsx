'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  fetchPizzaSizes,
  createPizzaSize,
  updatePizzaSize,
  deletePizzaSize,
  toggleItemAvailability,
  type PizzaSizeItem,
} from '../../lib/menu-service';

interface PizzaSizesModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  onSizesChanged: () => void;
  initialSelectedSizeId?: string | null;
}

export function PizzaSizesModal({
  isOpen,
  onClose,
  tenantId,
  onSizesChanged,
  initialSelectedSizeId,
}: PizzaSizesModalProps) {
  const [sizes, setSizes] = useState<PizzaSizeItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [slices, setSlices] = useState(8);
  const [maxFlavors, setMaxFlavors] = useState(2);
  const [basePrice, setBasePrice] = useState('58.00');
  const [active, setActive] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const loadSizes = useCallback(async () => {
    if (!tenantId) return;
    setIsLoading(true);
    try {
      const data = await fetchPizzaSizes(tenantId);
      setSizes(data);
    } catch (err) {
      console.error('[PizzaSizesModal] Erro ao carregar tamanhos:', err);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (isOpen) {
      loadSizes();
      setFeedback(null);
    }
  }, [isOpen, loadSizes]);

  // If opened to edit a specific size directly
  useEffect(() => {
    if (initialSelectedSizeId && sizes.length > 0) {
      const target = sizes.find((s) => s.id === initialSelectedSizeId);
      if (target) {
        startEditing(target);
      }
    }
  }, [initialSelectedSizeId, sizes]);

  if (!isOpen) return null;

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setName('');
    setSlices(8);
    setMaxFlavors(2);
    setBasePrice('58.00');
    setActive(true);
    setFeedback(null);
  };

  const startCreating = () => {
    setIsEditing(true);
    setEditingId(null);
    setName('');
    setSlices(8);
    setMaxFlavors(2);
    setBasePrice('58.00');
    setActive(true);
    setFeedback(null);
  };

  const startEditing = (size: PizzaSizeItem) => {
    setIsEditing(true);
    setEditingId(size.id);
    setName(size.name);
    setSlices(size.slices);
    setMaxFlavors(size.maxFlavors);
    setBasePrice(size.basePrice.toFixed(2));
    setActive(size.active);
    setFeedback(null);
  };

  const handleSaveSize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'O nome do tamanho é obrigatório (ex: Grande).' });
      return;
    }

    const priceNum = parseFloat(basePrice.replace(',', '.'));
    if (isNaN(priceNum) || priceNum <= 0) {
      setFeedback({ type: 'error', message: 'Informe um preço base válido maior que zero.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      if (editingId) {
        // Update
        const res = await updatePizzaSize(tenantId, editingId, {
          name: name.trim(),
          slices: Number(slices),
          maxFlavors: Number(maxFlavors),
          basePrice: priceNum,
          active,
        });

        if (res.success) {
          setFeedback({
            type: 'success',
            message: `Tamanho "${name.trim()}" atualizado com sucesso!`,
          });
          resetForm();
          await loadSizes();
          onSizesChanged();
        } else {
          setFeedback({ type: 'error', message: res.error || 'Erro ao atualizar tamanho.' });
        }
      } else {
        // Create
        const res = await createPizzaSize(tenantId, {
          name: name.trim(),
          slices: Number(slices),
          maxFlavors: Number(maxFlavors),
          basePrice: priceNum,
          active,
        });

        if (res.success) {
          setFeedback({
            type: 'success',
            message: `Tamanho "${name.trim()}" cadastrado com sucesso!`,
          });
          resetForm();
          await loadSizes();
          onSizesChanged();
        } else {
          setFeedback({ type: 'error', message: res.error || 'Erro ao criar tamanho.' });
        }
      }
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: (err as Error)?.message || 'Erro inesperado.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (size: PizzaSizeItem) => {
    const newActive = !size.active;
    const res = await toggleItemAvailability(tenantId, size.id, 'size', newActive);
    if (res.success) {
      setSizes((prev) => prev.map((s) => (s.id === size.id ? { ...s, active: newActive } : s)));
      onSizesChanged();
    }
  };

  const handleDeleteSize = async (size: PizzaSizeItem) => {
    const confirmed = window.confirm(
      `Deseja realmente excluir o tamanho "${size.name}"? Se houver pedidos no histórico, a exclusão será bloqueada.`,
    );
    if (!confirmed) return;

    const res = await deletePizzaSize(tenantId, size.id);
    if (res.success) {
      setFeedback({ type: 'success', message: `Tamanho "${size.name}" excluído com sucesso!` });
      await loadSizes();
      onSizesChanged();
    } else {
      setFeedback({ type: 'error', message: res.error || 'Erro ao excluir tamanho.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30">
              <span className="material-symbols-outlined text-2xl">straighten</span>
            </div>
            <div>
              <h2 className="text-lg font-black text-white">Gestão de Tamanhos de Pizza</h2>
              <p className="text-xs text-slate-400">
                Configure fatias, limites de sabores fracionados e preços base da massa.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-base">
                  {feedback.type === 'success' ? 'check_circle' : 'error'}
                </span>
                <span>{feedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-slate-400 hover:text-white ml-2"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          )}

          {/* Callout Info */}
          <div className="p-3.5 rounded-2xl bg-orange-950/30 border border-orange-500/30 text-xs text-slate-300 space-y-1">
            <div className="flex items-center gap-2 font-bold text-orange-400">
              <span className="material-symbols-outlined text-base">info</span>
              <span>Como funcionam os preços no Portal do Cliente?</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              O preço de cada pizza no modal &quot;Monte sua Pizza&quot; é a soma do{' '}
              <strong className="text-white">Preço Base do Tamanho</strong> + o{' '}
              <strong className="text-white">Adicional do Sabor</strong>. Na vitrine, o valor
              &quot;A partir de&quot; usa automaticamente o menor tamanho ativo cadastrado aqui.
            </p>
          </div>

          {/* Form Create / Edit Section */}
          {isEditing ? (
            <form
              onSubmit={handleSaveSize}
              className="p-4 rounded-2xl bg-slate-950/80 border border-orange-500/40 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-black text-white flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base text-orange-400">
                    {editingId ? 'edit' : 'add_circle'}
                  </span>
                  {editingId ? 'Editar Tamanho de Pizza' : 'Novo Tamanho de Pizza'}
                </span>
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-bold text-slate-400 hover:text-slate-200"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">
                    Nome do Tamanho <span className="text-orange-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Gigante, Família, Média"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:border-orange-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">
                    Preço Base da Massa (R$) <span className="text-orange-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-500 font-bold">
                      R$
                    </span>
                    <input
                      type="text"
                      required
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      placeholder="68,00"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-amber-400 font-mono font-bold text-xs focus:border-orange-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Quantidade de Fatias</label>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={slices}
                    onChange={(e) => setSlices(parseInt(e.target.value, 10) || 8)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:border-orange-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">
                    Máximo de Sabores Fracionados
                  </label>
                  <select
                    value={maxFlavors}
                    onChange={(e) => setMaxFlavors(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:border-orange-500"
                  >
                    <option value={1}>Até 1 sabor (Inteira)</option>
                    <option value={2}>Até 2 sabores (1/2)</option>
                    <option value={3}>Até 3 sabores (1/3)</option>
                    <option value={4}>Até 4 sabores (1/4)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-orange-500 focus:ring-orange-500"
                  />
                  <span>Tamanho ativo para pedidos</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-extrabold px-4 py-1.5 rounded-xl text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    {isSubmitting && (
                      <span className="material-symbols-outlined text-sm animate-spin">
                        progress_activity
                      </span>
                    )}
                    <span>{editingId ? 'Salvar Tamanho' : 'Cadastrar Tamanho'}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={startCreating}
                className="flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-black font-black px-3.5 py-2 rounded-xl text-xs shadow-md transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">add_circle</span>
                <span>+ Novo Tamanho</span>
              </button>
            </div>
          )}

          {/* Sizes List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Tamanhos Configurados ({sizes.length})
            </h3>

            {isLoading ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                Carregando tamanhos do cardápio...
              </div>
            ) : sizes.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-950/60 border border-slate-800 text-center text-slate-400 text-xs">
                Nenhum tamanho configurado para esta pizzaria.
              </div>
            ) : (
              <div className="space-y-2">
                {sizes.map((s) => (
                  <div
                    key={s.id}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      s.active
                        ? 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                        : 'bg-slate-950/40 border-slate-800/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 shrink-0">
                        <span className="material-symbols-outlined text-xl">local_pizza</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-white">{s.name}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              s.active
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            }`}
                          >
                            {s.active ? 'Ativo' : 'Pausado'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
                          <span>{s.slices} fatias</span>
                          <span>•</span>
                          <span>Até {s.maxFlavors} sabores</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">
                          Preço Base
                        </span>
                        <span className="font-mono font-black text-amber-400 text-sm">
                          R$ {s.basePrice.toFixed(2).replace('.', ',')}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(s)}
                          className={`text-xs font-bold px-2.5 py-1.5 rounded-xl border transition-colors ${
                            s.active
                              ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                              : 'border-emerald-500/40 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                          }`}
                        >
                          {s.active ? 'Pausar' : 'Ativar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(s)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-orange-400 hover:bg-slate-800 transition-colors"
                          title="Editar Tamanho"
                        >
                          <span className="material-symbols-outlined text-base">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSize(s)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Excluir Tamanho"
                        >
                          <span className="material-symbols-outlined text-base">delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-slate-800 bg-slate-950/80">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Concluir & Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
