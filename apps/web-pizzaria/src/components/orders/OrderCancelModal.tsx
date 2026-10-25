'use client';

import { useState, useEffect, useId } from 'react';
import type { OrderHistoryItem } from '../../lib/orders-history-service';
import { formatOrderCurrency, formatOrderStatusLabel } from '../../lib/orders-history-service';

export interface OrderCancelModalProps {
  order: OrderHistoryItem | null;
  isOpen: boolean;
  onClose: () => void;
  onOrderCanceled?: (updatedOrder: OrderHistoryItem, reason: string) => void;
}

export const PRESET_CANCEL_REASONS = [
  {
    id: 'desistencia',
    label: 'Desistência do cliente',
    description: 'Cliente entrou em contato solicitando o cancelamento do pedido.',
    icon: '👤',
  },
  {
    id: 'atraso',
    label: 'Atraso excessivo',
    description: 'Tempo de espera na fila do forno ultrapassou o limite operacional tolerável.',
    icon: '⏱️',
  },
  {
    id: 'fora_do_raio',
    label: 'Endereço fora do raio',
    description: 'Local de entrega excede o raio máximo atendido pela unidade de entrega.',
    icon: '📍',
  },
  {
    id: 'falta_insumos',
    label: 'Falta de insumos no estoque',
    description: 'Ruptura ou falta de ingredientes essenciais para o preparo dos itens.',
    icon: '📦',
  },
  {
    id: 'outro',
    label: 'Outro motivo (especificar)',
    description: 'Justificativa operacional customizada detalhada abaixo.',
    icon: '📝',
  },
] as const;

export function OrderCancelModal({
  order,
  isOpen,
  onClose,
  onOrderCanceled,
}: OrderCancelModalProps) {
  const [selectedReasonId, setSelectedReasonId] = useState<string>('');
  const [customJustification, setCustomJustification] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const titleId = useId();
  const descId = useId();

  // Reset form when modal opens or closes
  useEffect(() => {
    if (isOpen) {
      setSelectedReasonId('');
      setCustomJustification('');
      setErrorMessage(null);
      setIsSubmitting(false);
    }
  }, [isOpen, order?.id]);

  // Handle escape key to dismiss
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !order) return null;

  const isOther = selectedReasonId === 'outro';
  const isValid = selectedReasonId !== '' && (!isOther || customJustification.trim().length >= 5);

  const handleConfirmCancel = async () => {
    if (!isValid || isSubmitting) return;

    let finalReason = '';
    switch (selectedReasonId) {
      case 'desistencia':
        finalReason = 'Desistência do cliente';
        break;
      case 'atraso':
        finalReason = 'Atraso excessivo';
        break;
      case 'fora_do_raio':
        finalReason = 'Endereço fora do raio';
        break;
      case 'falta_insumos':
        finalReason = 'Falta de insumos no estoque';
        break;
      case 'outro':
        finalReason = customJustification.trim();
        break;
      default:
        finalReason = 'Cancelado pela operação';
        break;
    }

    if (!isOther && customJustification.trim()) {
      finalReason = `${finalReason} - Obs: ${customJustification.trim()}`;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/orders', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          orderId: order.id,
          status: 'canceled',
          reason: finalReason,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || 'Erro ao cancelar pedido. Tente novamente.');
      }

      const updatedOrder: OrderHistoryItem = {
        ...order,
        status: 'canceled',
        priority_reason: finalReason,
        updated_at: new Date().toISOString(),
      };

      if (onOrderCanceled) {
        onOrderCanceled(updatedOrder, finalReason);
      }
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao processar cancelamento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-sm animate-fadeIn"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-xl flex-col rounded-3xl border border-rose-900/60 bg-slate-950 shadow-2xl overflow-hidden ring-1 ring-rose-500/20">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-rose-950/80 bg-rose-950/30 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-rose-600 to-red-700 text-white shadow-lg shadow-rose-950/50">
              <svg
                className="h-6 w-6"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <div>
              <h2 id={titleId} className="text-lg font-black text-white tracking-tight">
                Cancelar Pedido {order.order_number || `#${order.id.slice(0, 5)}`}
              </h2>
              <p className="text-xs text-rose-300/80">
                Ação de segurança com registro imediato no histórico de auditoria
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition-colors"
            title="Fechar (ESC)"
          >
            <svg
              className="h-5 w-5"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Order Details Brief Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/60 px-6 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="font-semibold text-white">{order.customer_name || 'Cliente'}</span>
            <span className="text-slate-500">•</span>
            <span>{order.items?.length || 0} itens</span>
            <span className="text-slate-500">•</span>
            <span className="font-mono font-bold text-emerald-400">
              {formatOrderCurrency(Number(order.total_amount || 0))}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[11px]">Status atual:</span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 font-bold text-[11px] text-slate-300 border border-slate-700">
              {formatOrderStatusLabel(order.status)}
            </span>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 scrollbar-thin scrollbar-thumb-slate-800">
          {/* Security Alert Box */}
          <div
            id={descId}
            className="rounded-2xl border border-rose-800/40 bg-rose-950/20 p-4 text-xs text-rose-200 flex items-start gap-3"
          >
            <span className="text-xl shrink-0 mt-0.5">⚠️</span>
            <div className="space-y-1">
              <p className="font-bold text-rose-100">
                Esta ação interrompe imediatamente o pedido e é irreversível!
              </p>
              <p className="text-rose-300/80 leading-relaxed">
                O pedido sairá da esteira da cozinha (KDS) e da rota de entrega. A alteração ficará
                gravada com identificação do usuário, timestamp e justificativa no log de auditoria.
              </p>
            </div>
          </div>

          {/* Preset Reasons Selector */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
              Selecione o motivo do cancelamento <span className="text-rose-400">*</span>
            </label>

            <div className="grid grid-cols-1 gap-2">
              {PRESET_CANCEL_REASONS.map((reason) => {
                const isSelected = selectedReasonId === reason.id;
                return (
                  <button
                    key={reason.id}
                    type="button"
                    onClick={() => setSelectedReasonId(reason.id)}
                    className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-rose-500 bg-rose-950/40 text-white ring-1 ring-rose-500/50'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                    }`}
                  >
                    <span className="text-xl shrink-0 mt-0.5">{reason.icon}</span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{reason.label}</span>
                        <span
                          className={`h-4 w-4 rounded-full border flex items-center justify-center text-[10px] ${
                            isSelected
                              ? 'border-rose-500 bg-rose-600 text-white'
                              : 'border-slate-700 bg-slate-800'
                          }`}
                        >
                          {isSelected && '✓'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {reason.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Additional / Custom Justification Field */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="cancel-custom-justification"
                className="text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                {isOther ? 'Justificativa Detalhada *' : 'Complemento / Observações (opcional)'}
              </label>
              {isOther && (
                <span className="text-[10px] text-slate-400">
                  {customJustification.trim().length}/5 caracteres mín.
                </span>
              )}
            </div>

            <textarea
              id="cancel-custom-justification"
              rows={3}
              value={customJustification}
              onChange={(e) => setCustomJustification(e.target.value)}
              placeholder={
                isOther
                  ? 'Descreva detalhadamente a justificativa operacional deste cancelamento...'
                  : 'Adicione detalhes adicionais (ex: protocolo de ligação, acordo com cliente)...'
              }
              className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500 transition-all resize-none"
            />
          </div>

          {/* Error Message Box */}
          {errorMessage && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-xs text-rose-300 flex items-center gap-2">
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="flex items-center justify-between border-t border-slate-800/80 bg-slate-950/90 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-40 transition-colors"
          >
            Voltar e Manter Pedido
          </button>

          <button
            type="button"
            onClick={handleConfirmCancel}
            disabled={!isValid || isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-rose-950/50 hover:from-red-500 hover:to-rose-600 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {isSubmitting ? (
              <>
                <svg
                  className="h-4 w-4 animate-spin text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Registrando Cancelamento...</span>
              </>
            ) : (
              <>
                <span>🚫</span>
                <span>Confirmar Cancelamento Irreversível</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
