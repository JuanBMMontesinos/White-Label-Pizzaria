'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  fetchMenuCategoriesWithCount,
  createMenuCategory,
  updateMenuCategory,
  deleteMenuCategory,
  type MenuCategory,
} from '../../lib/menu-service';

interface CategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  onCategoriesChanged: () => void;
}

export function CategoriesModal({
  isOpen,
  onClose,
  tenantId,
  onCategoriesChanged,
}: CategoriesModalProps) {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [active, setActive] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    if (!tenantId) return;
    setIsLoading(true);
    try {
      const data = await fetchMenuCategoriesWithCount(tenantId);
      setCategories(data);
    } catch (err) {
      console.error('[CategoriesModal] Erro ao carregar categorias:', err);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (isOpen) {
      loadCategories();
      setFeedback(null);
      resetForm();
    }
  }, [isOpen, loadCategories]);

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setName('');
    const nextOrder = categories.length > 0 ? (categories.length + 1).toString() : '1';
    setSortOrder(nextOrder);
    setActive(true);
  };

  const startEditing = (cat: MenuCategory) => {
    setIsEditing(true);
    setEditingId(cat.id);
    setName(cat.name);
    setSortOrder((cat.sortOrder ?? 1).toString());
    setActive(cat.active ?? true);
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'O nome da categoria é obrigatório.' });
      return;
    }

    const parsedOrder = parseInt(sortOrder, 10);
    const safeOrder = isNaN(parsedOrder) ? 1 : parsedOrder;

    setIsSubmitting(true);
    setFeedback(null);

    try {
      if (isEditing && editingId) {
        const result = await updateMenuCategory(tenantId, editingId, {
          name: name.trim(),
          sortOrder: safeOrder,
          active,
        });

        if (result.success) {
          setFeedback({ type: 'success', message: 'Categoria atualizada com sucesso!' });
          resetForm();
          await loadCategories();
          onCategoriesChanged();
        } else {
          setFeedback({
            type: 'error',
            message: result.error || 'Erro ao atualizar categoria.',
          });
        }
      } else {
        const result = await createMenuCategory(tenantId, {
          name: name.trim(),
          sortOrder: safeOrder,
          active,
        });

        if (result.success) {
          setFeedback({ type: 'success', message: 'Nova categoria cadastrada com sucesso!' });
          resetForm();
          await loadCategories();
          onCategoriesChanged();
        } else {
          setFeedback({
            type: 'error',
            message: result.error || 'Erro ao cadastrar categoria.',
          });
        }
      }
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: (err as Error)?.message || 'Ocorreu um erro inesperado.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (cat: MenuCategory) => {
    const newActive = !cat.active;
    try {
      const res = await updateMenuCategory(tenantId, cat.id, { active: newActive });
      if (res.success) {
        setCategories((prev) =>
          prev.map((c) => (c.id === cat.id ? { ...c, active: newActive } : c)),
        );
        onCategoriesChanged();
      }
    } catch (err) {
      console.error('[CategoriesModal] Erro ao alternar status da categoria:', err);
    }
  };

  const handleDeleteCategory = async (cat: MenuCategory) => {
    const count = cat.productCount ?? 0;
    if (count > 0) {
      setFeedback({
        type: 'error',
        message: `Esta categoria não pode ser excluída pois possui ${count} produto(s) vinculado(s). Reatribua os produtos para outra categoria primeiro.`,
      });
      return;
    }

    try {
      const res = await deleteMenuCategory(tenantId, cat.id);
      if (res.success) {
        setFeedback({ type: 'success', message: 'Categoria excluída com sucesso!' });
        setDeleteConfirmId(null);
        await loadCategories();
        onCategoriesChanged();
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'Erro ao excluir categoria.',
        });
      }
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: (err as Error)?.message || 'Erro ao excluir categoria.',
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <span className="material-symbols-outlined text-2xl">category</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-white">Gestão de Categorias do Cardápio</h2>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-amber-400 border border-amber-500/30">
                  {categories.length} Categorias
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Organize as seções da vitrine do cliente e do caixa PDV da pizzaria.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Feedback Alert */}
          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2.5 animate-in fade-in duration-150 ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-950/50 border-rose-500/40 text-rose-300'
              }`}
            >
              <span className="material-symbols-outlined text-base">
                {feedback.type === 'success' ? 'check_circle' : 'error'}
              </span>
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Form: Create or Edit Category */}
          <form
            onSubmit={handleSubmit}
            className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm">
                  {isEditing ? 'edit_note' : 'add_circle'}
                </span>
                {isEditing ? 'Editar Categoria' : 'Adicionar Nova Categoria'}
              </span>

              {isEditing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-bold text-slate-400 hover:text-slate-200 underline"
                >
                  Cancelar Edição
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              {/* Category Name */}
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Nome da Categoria:
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Pizzas Premium, Calzones, Entradas..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                  required
                />
              </div>

              {/* Sort Order */}
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Ordem de Exibição:
                </label>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:border-amber-500"
                />
              </div>

              {/* Action Button */}
              <div className="sm:col-span-3 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-[38px] flex items-center justify-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 text-slate-950 font-black px-4 rounded-xl text-xs transition-all cursor-pointer shadow-md shadow-amber-950/40"
                >
                  <span className="material-symbols-outlined text-base">
                    {isEditing ? 'save' : 'add'}
                  </span>
                  <span>{isEditing ? 'Salvar' : 'Adicionar'}</span>
                </button>
              </div>
            </div>

            {/* Checkbox active */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="cat-active"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-amber-500 focus:ring-0 cursor-pointer"
              />
              <label
                htmlFor="cat-active"
                className="text-xs font-medium text-slate-300 cursor-pointer select-none"
              >
                Ativa no cardápio público (clientes podem ver produtos desta categoria)
              </label>
            </div>
          </form>

          {/* Categories List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-1">
              <span>Categorias Existentes ({categories.length})</span>
              <span className="text-[11px] text-slate-500">
                Produtos vinculados determinam se a categoria pode ser apagada
              </span>
            </div>

            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                <span className="material-symbols-outlined animate-spin text-2xl text-amber-400">
                  sync
                </span>
                <span>Carregando categorias...</span>
              </div>
            ) : categories.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 rounded-2xl bg-slate-950/40 border border-slate-800/80">
                Nenhuma categoria cadastrada ainda.
              </div>
            ) : (
              <div className="space-y-2">
                {categories.map((cat) => {
                  const productCount = cat.productCount ?? 0;
                  const canDelete = productCount === 0;
                  const isConfirmingDelete = deleteConfirmId === cat.id;

                  return (
                    <div
                      key={cat.id}
                      className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        cat.active
                          ? 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
                          : 'bg-slate-950/30 border-rose-900/30 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-lg bg-slate-800 text-amber-400 flex items-center justify-center text-xs font-black shrink-0">
                          {cat.sortOrder ?? 1}
                        </span>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-white">{cat.name}</span>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                                cat.active
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                  : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                              }`}
                            >
                              {cat.active ? 'Ativa' : 'Pausada'}
                            </span>

                            {/* Product Count Badge */}
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${
                                productCount > 0
                                  ? 'bg-slate-800/80 text-slate-300 border-slate-700'
                                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[11px]">
                                inventory_2
                              </span>
                              <span>
                                {productCount} {productCount === 1 ? 'produto' : 'produtos'}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Controls / Actions */}
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        {/* Toggle Active Button */}
                        <button
                          type="button"
                          onClick={() => handleToggleActive(cat)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors ${
                            cat.active
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                              : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
                          }`}
                          title={cat.active ? 'Pausar categoria' : 'Ativar categoria'}
                        >
                          {cat.active ? 'Ativa' : 'Pausada'}
                        </button>

                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => startEditing(cat)}
                          className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                          title="Editar categoria"
                        >
                          <span className="material-symbols-outlined text-lg">edit</span>
                        </button>

                        {/* Delete / Lock Button */}
                        {canDelete ? (
                          isConfirmingDelete ? (
                            <div className="flex items-center gap-1 bg-rose-950/80 border border-rose-500/50 p-1 rounded-xl">
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat)}
                                className="px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black rounded-lg transition-colors"
                              >
                                Excluir
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(null)}
                                className="px-1.5 text-slate-400 hover:text-white text-[10px]"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(cat.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition-colors"
                              title="Excluir categoria não utilizada"
                            >
                              <span className="material-symbols-outlined text-lg">delete</span>
                            </button>
                          )
                        ) : (
                          <div
                            className="p-1.5 text-slate-600 cursor-not-allowed flex items-center"
                            title={`Esta categoria não pode ser excluída pois possui ${productCount} produto(s) vinculado(s).`}
                          >
                            <span className="material-symbols-outlined text-lg">lock</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Information & Business Rule Banner */}
          <div className="p-3.5 rounded-2xl bg-slate-950/50 border border-slate-800 text-slate-400 text-xs flex items-start gap-2.5">
            <span className="material-symbols-outlined text-amber-400 text-base shrink-0 mt-0.5">
              shield
            </span>
            <div>
              <p className="font-bold text-slate-200">
                Regra de Integridade do Cardápio & Histórico Fiscal:
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Categorias que já possuem produtos cadastrados no banco de dados não podem ser
                excluídas para evitar que pratos fiquem órfãos ou que pedidos históricos sejam
                corrompidos. Para remover uma categoria em uso, reatribua os produtos para outra
                seção antes de excluí-la.
              </p>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/60 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
