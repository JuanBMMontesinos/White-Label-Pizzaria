'use client';

import { useEffect, useId } from 'react';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '@pizzaria/database';
import type { OrderHistoryItem } from '../../lib/orders-history-service';
import {
  formatOrderCurrency,
  formatOrderDate,
  formatOrderStatusLabel,
  getOrderStatusBadgeClass,
  formatOrderPaymentMethod,
  formatPaymentStatusLabel,
} from '../../lib/orders-history-service';

export interface OrderDetailsModalProps {
  order: OrderHistoryItem | null;
  isOpen: boolean;
  onClose: () => void;
  onPrintTicket?: (order: OrderHistoryItem) => void;
  onCancelOrder?: (order: OrderHistoryItem) => void;
  tenantName?: string;
}

function getPaymentBadgeClass(method: PaymentMethod | string | null | undefined): string {
  switch (method) {
    case 'pix':
      return 'bg-teal-950/70 border-teal-800/80 text-teal-300';
    case 'credit_card':
      return 'bg-blue-950/70 border-blue-800/80 text-blue-300';
    case 'debit_card':
      return 'bg-sky-950/70 border-sky-800/80 text-sky-300';
    case 'cash':
      return 'bg-amber-950/70 border-amber-800/80 text-amber-300';
    default:
      return 'bg-slate-800 border-slate-700 text-slate-300';
  }
}

function getPaymentStatusBadgeClass(status: PaymentStatus | string | null | undefined): string {
  switch (status) {
    case 'paid':
      return 'bg-emerald-950/60 border-emerald-800/60 text-emerald-300';
    case 'pending':
      return 'bg-amber-950/60 border-amber-800/60 text-amber-300';
    case 'failed':
      return 'bg-rose-950/60 border-rose-800/60 text-rose-300';
    case 'refunded':
      return 'bg-purple-950/60 border-purple-800/60 text-purple-300';
    default:
      return 'bg-slate-800 border-slate-700 text-slate-300';
  }
}

function sanitizePhoneForWhatsApp(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10 && !digits.startsWith('55')) {
    return `55${digits}`;
  }
  return digits;
}

interface TimelineStep {
  key: string;
  label: string;
  sublabel: string;
  icon: string;
}

const TIMELINE_STEPS_DELIVERY: readonly TimelineStep[] = [
  { key: 'received', label: 'Recebido', sublabel: 'Aprovado', icon: '📥' },
  { key: 'confirmed', label: 'Confirmado', sublabel: 'Cozinha', icon: '✓' },
  { key: 'preparing', label: 'No Forno', sublabel: 'Preparo', icon: '🔥' },
  { key: 'ready_for_pickup', label: 'Pronto', sublabel: 'Expedição', icon: '📦' },
  { key: 'in_transit', label: 'Em Rota', sublabel: 'Delivery', icon: '🛵' },
  { key: 'completed', label: 'Entregue', sublabel: 'Finalizado', icon: '✨' },
];

const TIMELINE_STEPS_TAKEAWAY: readonly TimelineStep[] = [
  { key: 'received', label: 'Recebido', sublabel: 'Aprovado', icon: '📥' },
  { key: 'confirmed', label: 'Confirmado', sublabel: 'Cozinha', icon: '✓' },
  { key: 'preparing', label: 'No Forno', sublabel: 'Preparo', icon: '🔥' },
  { key: 'ready_for_pickup', label: 'Pronto p/ Retirada', sublabel: 'Balcão', icon: '🛍️' },
  { key: 'completed', label: 'Entregue', sublabel: 'Retirado', icon: '✨' },
];

function getStatusStepIndex(
  status: OrderStatus | string | null | undefined,
  isDelivery: boolean,
): number {
  switch (status) {
    case 'pending_payment':
    case 'received':
      return 0;
    case 'confirmed':
      return 1;
    case 'preparing':
      return 2;
    case 'ready_for_pickup':
      return 3;
    case 'in_transit':
      return isDelivery ? 4 : 3;
    case 'delivered':
    case 'completed':
      return isDelivery ? 5 : 4;
    case 'canceled':
      return -1;
    default:
      return 0;
  }
}

export function OrderDetailsModal({
  order,
  isOpen,
  onClose,
  onPrintTicket,
  onCancelOrder,
  tenantName = 'Pizzaria',
}: OrderDetailsModalProps) {
  const titleId = useId();

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !order) return null;

  const isDelivery = order.deliveryType === 'delivery';
  const statusClass = getOrderStatusBadgeClass(order.status as OrderStatus);
  const statusLabel = formatOrderStatusLabel(order.status as OrderStatus);
  const paymentBadge = getPaymentBadgeClass(order.payment_method);
  const paymentMethodLabel = formatOrderPaymentMethod(order.payment_method);
  const paymentStatusClass = getPaymentStatusBadgeClass(order.payment_status);
  const paymentStatusLabel = formatPaymentStatusLabel(order.payment_status);

  const cleanPhone = sanitizePhoneForWhatsApp(order.customer_phone);
  const waSupportMsg = `Olá ${order.customer_name || 'Cliente'}, aqui é da equipe da ${tenantName}! Referente ao seu pedido ${order.order_number || `#${order.id.slice(0, 5)}`}: `;
  const waUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waSupportMsg)}`
    : null;

  // Google Maps link
  const addressQuery = order.parsedAddress
    ? [
        order.parsedAddress.street,
        order.parsedAddress.number,
        order.parsedAddress.neighborhood,
        order.parsedAddress.city,
      ]
        .filter(Boolean)
        .join(', ')
    : null;

  const googleMapsUrl = addressQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressQuery)}`
    : null;

  const totalAmount = Number(order.total_amount || 0);
  const deliveryFee = Number(order.delivery_fee || 0);
  const subtotalItems = Math.max(0, totalAmount - deliveryFee);

  const steps = isDelivery ? TIMELINE_STEPS_DELIVERY : TIMELINE_STEPS_TAKEAWAY;
  const currentStepIndex = getStatusStepIndex(order.status, isDelivery);
  const isCanceled = order.status === 'canceled';
  const canCancel = !isCanceled && order.status !== 'completed' && order.status !== 'delivered';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-sm animate-fadeIn"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl overflow-hidden ring-1 ring-orange-500/20">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-orange-600 to-amber-500 text-white shadow-lg shadow-orange-950/40">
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
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id={titleId} className="text-xl font-black text-white tracking-tight">
                  Raio-X do Pedido {order.order_number || `#${order.id.slice(0, 5)}`}
                </h2>
                {order.priority && (
                  <span className="rounded-full bg-red-500/20 border border-red-500/40 px-2 py-0.5 text-[10px] font-extrabold text-red-400 animate-pulse">
                    ⚡ Prioritário
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Criado em {formatOrderDate(order.created_at)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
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

        {/* Status & Badges Subheader */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-900/40 px-6 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold border ${statusClass}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {statusLabel}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-300">
              {isDelivery ? '🛵 Delivery' : '🛍️ Balcão / Retirada'}
            </span>

            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${paymentBadge}`}
            >
              💳 {paymentMethodLabel}
            </span>

            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${paymentStatusClass}`}
            >
              {paymentStatusLabel}
            </span>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-slate-400 block">Total do Pedido</span>
            <span className="text-lg font-black text-emerald-400">
              {formatOrderCurrency(totalAmount)}
            </span>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-800">
          {/* Status Timeline Section */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Linha do Tempo de Status
              </span>
              {isCanceled && (
                <span className="text-xs font-extrabold text-rose-400 bg-rose-950/60 px-2 py-0.5 rounded-full border border-rose-800/60">
                  🚫 Cancelado
                </span>
              )}
            </div>

            {isCanceled ? (
              <div className="rounded-xl border border-rose-800/60 bg-rose-950/30 p-3.5 flex items-start gap-3">
                <span className="text-2xl shrink-0">🛑</span>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-rose-200">
                    Este pedido foi cancelado no sistema
                  </h4>
                  <p className="text-xs text-rose-300/80">
                    Motivo registrado:{' '}
                    <span className="font-semibold text-white">
                      {order.priority_reason || 'Cancelamento operacional'}
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Última atualização: {formatOrderDate(order.updated_at)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="relative flex items-center justify-between gap-1 overflow-x-auto py-2">
                {steps.map((step, idx) => {
                  const isCompleted = idx <= currentStepIndex;
                  const isCurrent = idx === currentStepIndex;

                  return (
                    <div
                      key={step.key}
                      className="flex-1 flex flex-col items-center min-w-[70px] relative text-center group"
                    >
                      {/* Connector Line */}
                      {idx > 0 && (
                        <div
                          className={`absolute top-4 -left-1/2 w-full h-1 -z-0 transition-colors ${
                            idx <= currentStepIndex ? 'bg-emerald-500' : 'bg-slate-800'
                          }`}
                        />
                      )}

                      {/* Circle Indicator */}
                      <div
                        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition-all ${
                          isCurrent
                            ? 'bg-gradient-to-tr from-orange-500 to-amber-500 text-white ring-4 ring-orange-500/30 scale-110 shadow-lg'
                            : isCompleted
                              ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-950/50'
                              : 'bg-slate-800 text-slate-500 border border-slate-700'
                        }`}
                      >
                        {isCompleted && !isCurrent ? '✓' : step.icon}
                      </div>

                      {/* Step Labels */}
                      <span
                        className={`mt-2 text-[11px] font-bold leading-tight ${
                          isCurrent
                            ? 'text-orange-400'
                            : isCompleted
                              ? 'text-white'
                              : 'text-slate-500'
                        }`}
                      >
                        {step.label}
                      </span>
                      <span className="text-[9px] text-slate-400">{step.sublabel}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Customer & Delivery Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Customer Information Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Dados do Cliente
              </span>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {order.customer_name || 'Consumidor Balcão'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {order.customer_phone || 'Telefone não informado'}
                  </p>
                </div>

                {/* 1-Click WhatsApp Shortcut */}
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3 py-1.5 text-xs font-bold text-emerald-300 shadow-sm hover:bg-emerald-900/80 active:scale-95 transition-all"
                    title="Abrir WhatsApp com mensagem de suporte pronta"
                  >
                    <span>💬</span>
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>

              {order.customer_notes && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                  <span className="font-bold text-amber-300">Obs Geral do Cliente: </span>
                  {order.customer_notes}
                </div>
              )}
            </div>

            {/* Logistics & Address Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Logística de Entrega
                </span>
                {googleMapsUrl && isDelivery && (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-400 hover:text-sky-300 transition-colors"
                    title="Ver rota e localização no Google Maps"
                  >
                    <span>📍 Google Maps</span>
                    <span className="text-[10px]">↗</span>
                  </a>
                )}
              </div>

              {isDelivery && order.parsedAddress ? (
                <div className="text-xs text-slate-300 space-y-1">
                  <div className="font-semibold text-white">
                    {order.parsedAddress.street}, {order.parsedAddress.number}
                    {order.parsedAddress.complement && ` (${order.parsedAddress.complement})`}
                  </div>
                  <div>
                    Bairro: {order.parsedAddress.neighborhood || 'Não informado'}
                    {order.parsedAddress.city && ` - ${order.parsedAddress.city}`}
                  </div>
                  {order.parsedAddress.postalCode && (
                    <div className="text-slate-400">CEP: {order.parsedAddress.postalCode}</div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-300 py-1">
                  <span className="text-xl">🛍️</span>
                  <div>
                    <div className="font-semibold text-white">Retirada no Balcão</div>
                    <div className="text-slate-400">Cliente retira pessoalmente no restaurante</div>
                  </div>
                </div>
              )}

              {order.courier_name && (
                <div className="border-t border-slate-800 pt-2 text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">Entregador Responsável:</span>{' '}
                  {order.courier_name} {order.courier_vehicle ? `(${order.courier_vehicle})` : ''}
                </div>
              )}
            </div>
          </div>

          {/* Itemized Items List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Itens Discriminados ({order.items?.length || 0})
              </span>
              <span className="text-xs text-slate-400">Subtotal</span>
            </div>

            <div className="divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900/40 overflow-hidden">
              {order.items?.map((item, idx) => {
                const flavors = item.flavors || [];

                return (
                  <div
                    key={item.id || idx}
                    className="p-4 flex items-start justify-between gap-4 hover:bg-slate-900/30 transition-colors"
                  >
                    <div className="space-y-2 flex-1">
                      {/* Product Name & Size */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-500/20 text-orange-400 text-xs font-black">
                          {item.quantity}x
                        </span>
                        <span className="text-sm font-bold text-white">{item.productName}</span>
                        {item.sizeName && (
                          <span className="rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                            {item.sizeName} ({item.slices ?? 8} fatias)
                          </span>
                        )}
                      </div>

                      {/* Flavor fractions */}
                      {flavors.length > 0 && (
                        <div className="pl-8 text-xs text-slate-300 space-y-1">
                          {flavors.map((flavor, fIdx) => (
                            <div key={fIdx} className="flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
                              <span className="font-semibold text-white">
                                {flavors.length > 1 ? `1/${flavors.length} ` : ''}
                                {flavor}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Crust / Borda */}
                      {item.crustName && (
                        <div className="pl-8 text-xs text-amber-300/90 flex items-center gap-1.5">
                          <span>🟡 Borda:</span>
                          <span className="font-semibold">{item.crustName}</span>
                        </div>
                      )}

                      {/* Special Customer Item Notes (Highlighted in Yellow as requested) */}
                      {item.notes && (
                        <div className="ml-8 rounded-xl border border-amber-500/40 bg-amber-500/15 p-2 text-xs text-amber-200 font-medium flex items-center gap-2">
                          <span className="text-base">⚠️</span>
                          <div>
                            <span className="font-bold text-amber-300">Obs do item: </span>
                            {item.notes}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Pricing Breakdown */}
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-slate-200">
                        {formatOrderCurrency(item.subtotal || item.quantity * item.unitPrice)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.quantity}x {formatOrderCurrency(item.unitPrice)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Financial Breakdown Section */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Subtotal dos Itens</span>
              <span className="font-semibold text-slate-200">
                {formatOrderCurrency(subtotalItems)}
              </span>
            </div>

            <div className="flex justify-between text-xs text-slate-400">
              <span>Taxa de Entrega</span>
              <span className="font-semibold text-slate-200">
                {deliveryFee > 0 ? formatOrderCurrency(deliveryFee) : 'Grátis'}
              </span>
            </div>

            <div className="border-t border-slate-800 pt-2.5 flex justify-between items-center text-sm font-bold text-white">
              <div>
                <span className="text-base font-black">Total Final</span>
                <span className="text-xs font-normal text-slate-400 ml-2">
                  ({paymentMethodLabel})
                </span>
              </div>
              <span className="text-xl font-black text-emerald-400">
                {formatOrderCurrency(totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/90 px-6 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            >
              Fechar (ESC)
            </button>

            {/* Cancel Button */}
            {canCancel && onCancelOrder && (
              <button
                type="button"
                onClick={() => onCancelOrder(order)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-800/60 bg-rose-950/50 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-900/80 hover:text-white active:scale-95 transition-all"
                title="Cancelar pedido com registro de auditoria"
              >
                <span>🚫</span>
                <span>Cancelar Pedido</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onPrintTicket && (
              <button
                type="button"
                onClick={() => onPrintTicket(order)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-orange-950/40 hover:from-orange-600 hover:to-amber-700 active:scale-95 transition-all"
              >
                <span>🖨️</span>
                <span>Reimprimir Comanda</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
