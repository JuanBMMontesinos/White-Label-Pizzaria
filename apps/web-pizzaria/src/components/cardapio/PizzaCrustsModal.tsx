'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  fetchPizzaCrusts,
  createPizzaCrust,
  updatePizzaCrust,
  deletePizzaCrust,
  toggleItemAvailability,
  type PizzaCrustItem,
} from '../../lib/menu-service';

interface PizzaCrustsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  onCrustsChanged: () => void;
  initialSelectedCrustId?: string | null;
}

export function PizzaCrustsModal({
  isOpen,
  onClose,
  tenantId,
  onCrustsChanged,
  initialSelectedCrustId,
}: PizzaCrustsModalProps) {
  const [crusts, setCrusts] = useState<PizzaCrustItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [additionalPrice, setAdditionalPrice] = useState('10.00');
  const [isDefault, setIsDefault] = useState(false);
  const [active, setActive] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const loadCrusts = useCallback(async () => {
    if (!tenantId) return;
    setIsLoading(true);
    try {
      const data = await fetchPizzaCrusts(tenantId);
      setCrusts(data);
    } catch (err) {
      console.error('[PizzaCrustsModal] Erro ao carregar bordas:', err);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (isOpen) {
      loadCrusts();
      setFeedback(null);
    }
  }, [isOpen, loadCrusts]);

  // If opened to edit a specific crust directly
  useEffect(() => {
    if (initialSelectedCrustId && crusts.length > 0) {
      const target = crusts.find((c) => c.id === initialSelectedCrustId);
      if (target) {
        startEditing(target);
      }
    }
  }, [initialSelectedCrustId, crusts]);

  if (!isOpen) return null;

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setName('');
    setAdditionalPrice('10.00');
    setIsDefault(false);
    setActive(true);
    setFeedback(null);
  };

  const startCreating = () => {
    setIsEditing(true);
    setEditingId(null);
    setName('');
    setAdditionalPrice('10.00');
    setIsDefault(false);
    setActive(true);
    setFeedback(null);
  };

  const startEditing = (crust: PizzaCrustItem) => {
    setIsEditing(true);
    setEditingId(crust.id);
    setName(crust.name);
    setAdditionalPrice(crust.additionalPrice.toFixed(2));
    setIsDefault(crust.isDefault);
    setActive(crust.active);
    setFeedback(null);
  };

  const handleSaveCrust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({
        type: 'error',
        message: 'O nome da borda é obrigatório (ex: Borda de Catupiry).',
      });
      return;
    }

    const priceNum = parseFloat(additionalPrice.replace(',', '.'));
    if (isNaN(priceNum) || priceNum < 0) {
      setFeedback({ type: 'error', message: 'Informe um valor adicional válido (0 para grátis).' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      if (editingId) {
        // Update
        const res = await updatePizzaCrust(tenantId, editingId, {
          name: name.trim(),
          additionalPrice: isDefault ? 0 : priceNum,
          isDefault,
          active,
        });

        if (res.success) {
          setFeedback({
            type: 'success',
            message: `Borda "${name.trim()}" atualizada com sucesso!`,
          });
          resetForm();
          await loadCrusts();
          onCrustsChanged();
        } else {
          setFeedback({ type: 'error', message: res.error || 'Erro ao atualizar borda.' });
        }
      } else {
        // Create
        const res = await createPizzaCrust(tenantId, {
          name: name.trim(),
          additionalPrice: isDefault ? 0 : priceNum,
          isDefault,
          active,
        });

        if (res.success) {
          setFeedback({
            type: 'success',
            message: `Borda "${name.trim()}" cadastrada com sucesso!`,
          });
          resetForm();
          await loadCrusts();
          onCrustsChanged();
        } else {
          setFeedback({ type: 'error', message: res.error || 'Erro ao criar borda.' });
        }
      }
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: (err as Error)?.message || 'Erro inesperado.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (crust: PizzaCrustItem) => {
    const newActive = !crust.active;
    const res = await toggleItemAvailability(tenantId, crust.id, 'crust', newActive);
    if (res.success) {
      setCrusts((prev) => prev.map((c) => (c.id === crust.id ? { ...c, active: newActive } : c)));
      onCrustsChanged();
    }
  };

  const handleDeleteCrust = async (crust: PizzaCrustItem) => {
    const confirmed = window.confirm(
      `Deseja realmente excluir a opção de borda "${crust.name}" do cardápio?`,
    );
    if (!confirmed) return;

    const res = await deletePizzaCrust(tenantId, crust.id);
    if (res.success) {
      setFeedback({ type: 'success', message: `Borda "${crust.name}" excluída com sucesso!` });
      await loadCrusts();
      onCrustsChanged();
    } else {
      setFeedback({ type: 'error', message: res.error || 'Erro ao excluir borda.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30">
              <span className="material-symbols-outlined text-2xl">bakery_dining</span>
            </div>
            <div>
              <h2 className="text-lg font-black text-white">Gestão de Bordas Recheadas</h2>
              <p className="text-xs text-slate-400">
                Configure as opções de massa e bordas especiais disponíveis no portal do cliente.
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
              <span>Passo 3 do Construtor de Pizza no Portal do Cliente</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Todas as opções ativas cadastradas aqui aparecem no{' '}
              <strong>Passo 3 (Borda & Observações)</strong> do portal do cliente e no PDV Balcão.
              Se acabar um recheio de borda (ex: Catupiry), basta pausar a opção aqui ou na tela de
              Estoque.
            </p>
          </div>

          {/* Form Create / Edit Section */}
          {isEditing ? (
            <form
              onSubmit={handleSaveCrust}
              className="p-4 rounded-2xl bg-slate-950/80 border border-orange-500/40 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-black text-white flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base text-orange-400">
                    {editingId ? 'edit' : 'add_circle'}
                  </span>
                  {editingId ? 'Editar Opção de Borda' : 'Nova Opção de Borda'}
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
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-slate-300">
                    Nome da Borda <span className="text-orange-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Borda Recheada de Catupiry Original, Borda Vulcão de Cheddar"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:border-orange-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">
                    Valor Adicional (+ R$) <span className="text-orange-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-500 font-bold">
                      R$
                    </span>
                    <input
                      type="text"
                      required
                      disabled={isDefault}
                      value={isDefault ? '0.00' : additionalPrice}
                      onChange={(e) => setAdditionalPrice(e.target.value)}
                      placeholder="10,00"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-amber-400 font-mono font-bold text-xs focus:border-orange-500 disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="space-y-1 flex flex-col justify-end">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                    <input
                      type="checkbox"
                      checked={isDefault}
                      onChange={(e) => {
                        setIsDefault(e.target.checked);
                        if (e.target.checked) setAdditionalPrice('0.00');
                      }}
                      className="rounded border-slate-700 bg-slate-900 text-orange-500 focus:ring-orange-500"
                    />
                    <span>Massa Tradicional (Grátis / Padrão)</span>
                  </label>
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
                  <span>Borda ativa para pedidos dos clientes</span>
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
                    <span>{editingId ? 'Salvar Borda' : 'Cadastrar Borda'}</span>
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
                <span>+ Nova Borda Recheada</span>
              </button>
            </div>
          )}

          {/* Crusts List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Opções de Borda Cadastradas ({crusts.length})
            </h3>

            {isLoading ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                Carregando opções de borda...
              </div>
            ) : crusts.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-950/60 border border-slate-800 text-center text-slate-400 text-xs">
                Nenhuma borda cadastrada para esta pizzaria.
              </div>
            ) : (
              <div className="space-y-2">
                {crusts.map((c) => (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      c.active
                        ? 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                        : 'bg-slate-950/40 border-slate-800/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 shrink-0">
                        <span className="material-symbols-outlined text-xl">
                          {c.isDefault ? 'radio_button_checked' : 'bakery_dining'}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-white">{c.name}</span>
                          {c.isDefault && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                              Padrão
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              c.active
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            }`}
                          >
                            {c.active ? 'Ativa' : 'Pausada'}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400 block mt-0.5">
                          {c.additionalPrice > 0
                            ? `Adicional no pedido: + R$ ${c.additionalPrice.toFixed(2).replace('.', ',')}`
                            : 'Opção sem acréscimo de valor (Grátis)'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">
                          Preço Adicional
                        </span>
                        <span className="font-mono font-black text-amber-400 text-sm">
                          {c.additionalPrice > 0
                            ? `+ R$ ${c.additionalPrice.toFixed(2).replace('.', ',')}`
                            : 'Grátis'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(c)}
                          className={`text-xs font-bold px-2.5 py-1.5 rounded-xl border transition-colors ${
                            c.active
                              ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                              : 'border-emerald-500/40 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                          }`}
                        >
                          {c.active ? 'Pausar' : 'Ativar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(c)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-orange-400 hover:bg-slate-800 transition-colors"
                          title="Editar Borda"
                        >
                          <span className="material-symbols-outlined text-base">edit</span>
                        </button>
                        {!c.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCrust(c)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Excluir Borda"
                          >
                            <span className="material-symbols-outlined text-base">delete</span>
                          </button>
                        )}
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
