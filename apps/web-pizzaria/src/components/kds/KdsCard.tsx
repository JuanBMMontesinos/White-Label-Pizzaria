'use client';

import { useState } from 'react';
import type { KdsOrder, KdsStage } from '../../lib/kds-types';
import { KdsTimer } from './KdsTimer';
import { formatFlavorsDivision } from '../../lib/kds-service';

interface KdsCardProps {
  order: KdsOrder;
  stage: KdsStage;
  onAdvance: (order: KdsOrder) => void;
  onApprovePix?: (order: KdsOrder) => void;
  onRollback?: (order: KdsOrder) => void;
  onPrint: (order: KdsOrder) => void;
  isProcessing?: boolean;
}

export function KdsCard({
  order,
  stage,
  onAdvance,
  onApprovePix,
  onRollback,
  onPrint,
  isProcessing = false,
}: KdsCardProps) {
  const [showAddressDetails, setShowAddressDetails] = useState(false);

  const isPendingPix =
    order.status === 'pending_payment' ||
    (order.paymentMethod === 'pix' && order.paymentStatus === 'pending');

  const isInTransit = order.status === 'in_transit';

  // Button labels and colors tailored for each stage
  let actionButtonLabel = '';
  let actionButtonClass = '';

  if (stage === 'new') {
    actionButtonLabel = '🔥 Aceitar e Preparar';
    actionButtonClass =
      'bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 active:scale-[0.98] text-white shadow-lg shadow-orange-500/20';
  } else if (stage === 'preparing') {
    actionButtonLabel = '✅ Marcar como Pronto';
    actionButtonClass =
      'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.98] text-white shadow-lg shadow-emerald-600/20';
  } else if (isInTransit) {
    actionButtonLabel = '🎉 Confirmar Entrega';
    actionButtonClass =
      'bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 active:scale-[0.98] text-white shadow-lg shadow-emerald-500/20';
  } else {
    actionButtonLabel =
      order.deliveryType === 'takeaway' ? '🏪 Notificar Balcão' : '🛵 Despachar c/ Motoboy';
    actionButtonClass =
      'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.98] text-white shadow-lg shadow-blue-600/20';
  }

  // Card border highlight based on stage and priority
  let cardBorder = 'border-slate-800 bg-slate-900/95';
  if (order.priority) {
    cardBorder = 'border-amber-500/80 bg-slate-900 ring-2 ring-amber-500/30';
  } else if (isPendingPix) {
    cardBorder = 'border-amber-400/70 bg-slate-900/95 ring-1 ring-amber-400/30';
  } else if (stage === 'new') {
    cardBorder = 'border-amber-500/40 bg-slate-900/95 hover:border-amber-500/60';
  } else if (stage === 'preparing') {
    cardBorder = 'border-orange-500/40 bg-slate-900/95 hover:border-orange-500/60';
  } else {
    cardBorder = 'border-emerald-500/40 bg-slate-900/95 hover:border-emerald-500/60';
  }

  return (
    <div
      data-testid="kds-order-card"
      data-order-number={order.orderNumber}
      className={`group relative flex flex-col justify-between rounded-2xl border ${cardBorder} p-4 shadow-xl transition-all duration-200`}
    >
      {/* ---------------- CARD TOP HEADER ---------------- */}
      <div>
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div className="flex flex-col">
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-2xl font-black font-mono tracking-tight text-white">
                {order.orderNumber}
              </span>
              {order.priority && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-500/60 px-2 py-0.5 text-[11px] font-extrabold text-amber-300 animate-pulse">
                  ⚡ URGENTE
                </span>
              )}
              {isPendingPix && (
                <span
                  data-testid="kds-badge-pending-pix"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/60 px-2 py-0.5 text-[11px] font-extrabold text-amber-300 animate-pulse"
                >
                  ⏳ AGUARDANDO PIX
                </span>
              )}
              {!isPendingPix &&
                (order.paymentMethod === 'pix' || order.paymentStatus === 'paid') && (
                  <span
                    data-testid="kds-badge-paid-pix"
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/50 px-2 py-0.5 text-[11px] font-extrabold text-emerald-300"
                  >
                    ✅ PIX PAGO
                  </span>
                )}
            </div>

            {/* Delivery / Takeaway indicator */}
            <div className="mt-1 flex items-center flex-wrap gap-2 text-xs">
              {order.deliveryType === 'delivery' ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-blue-950/70 border border-blue-600/40 px-2 py-0.5 font-bold text-blue-300">
                  🛵 Delivery
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md bg-purple-950/70 border border-purple-600/40 px-2 py-0.5 font-bold text-purple-300">
                  🥡 Balcão / Retirada
                </span>
              )}

              {order.customerName && (
                <span className="font-semibold text-slate-300 truncate max-w-[130px]">
                  {order.customerName}
                </span>
              )}

              {typeof order.totalAmount === 'number' && order.totalAmount > 0 && (
                <span className="font-mono font-bold text-amber-400">
                  R$ {order.totalAmount.toFixed(2).replace('.', ',')}
                </span>
              )}
            </div>
          </div>

          {/* Color-Coded Elapsed Stopwatch */}
          <div className="flex flex-col items-end gap-1.5">
            <KdsTimer createdAt={order.createdAt} />
            {/* Quick Thermal Print Trigger */}
            <button
              onClick={() => onPrint(order)}
              title="Imprimir comanda térmica (80mm/58mm)"
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-2 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <span>🖨️</span>
              <span className="text-[11px]">Imprimir</span>
            </button>
          </div>
        </div>

        {/* Priority Reason Alert (if present) */}
        {order.priority && order.priorityReason && (
          <div className="mt-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
            <strong>Motivo:</strong> {order.priorityReason}
          </div>
        )}

        {/* In Transit Courier Badge */}
        {isInTransit && order.courierName && (
          <div className="mt-2.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-2.5 py-1.5 text-xs text-blue-200 flex items-center justify-between">
            <span>
              🏍️ <strong>Em Rota:</strong> {order.courierName}
            </span>
            <span className="text-[10px] font-bold uppercase text-blue-300">A Caminho</span>
          </div>
        )}

        {/* Customer Address (Delivery only - collapsible or concise) */}
        {order.deliveryAddress && (
          <div className="mt-2.5 rounded-lg bg-slate-950/60 p-2 text-xs text-slate-400 border border-slate-800/80">
            <div className="flex items-center justify-between">
              <span className="truncate text-slate-300">
                📍 {order.deliveryAddress.street}, {order.deliveryAddress.number}
              </span>
              <button
                onClick={() => setShowAddressDetails(!showAddressDetails)}
                className="ml-1 text-[11px] text-blue-400 hover:underline shrink-0"
              >
                {showAddressDetails ? 'Ocultar' : 'Ver mais'}
              </button>
            </div>
            {showAddressDetails && (
              <div className="mt-1.5 space-y-0.5 border-t border-slate-800/60 pt-1 text-[11px] text-slate-300">
                {order.deliveryAddress.complement && (
                  <p>Compl: {order.deliveryAddress.complement}</p>
                )}
                <p>
                  Bairro: {order.deliveryAddress.neighborhood} - {order.deliveryAddress.city}
                </p>
                {order.customerPhone && <p>Tel: {order.customerPhone}</p>}
              </div>
            )}
          </div>
        )}

        {/* ---------------- ORDER ITEMS & PIZZA DETAILS ---------------- */}
        <div className="mt-3.5 space-y-3">
          {order.items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3 transition-colors hover:bg-slate-950/70"
            >
              {/* Item Header with Quantity & Product Name */}
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-orange-500/20 text-orange-400 font-extrabold text-xs">
                    {item.quantity}x
                  </span>
                  <span className="text-sm font-bold text-white leading-tight">
                    {item.productName}
                  </span>
                </div>

                {/* Size & Slices Pill */}
                {item.sizeName && (
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300 shrink-0">
                    {item.sizeName}
                    {item.slices ? ` (${item.slices}f)` : ''}
                  </span>
                )}
              </div>

              {/* Division of Flavors (ex: 1/2 Calabresa / 1/2 Quatro Queijos) */}
              {item.flavors && item.flavors.length > 0 && (
                <div className="mt-2 pl-8">
                  <p className="text-xs font-semibold text-amber-200/90 leading-snug">
                    {formatFlavorsDivision(item)}
                  </p>
                </div>
              )}

              {/* Crust (Borda) */}
              {item.crustName && (
                <div className="mt-1 pl-8 flex items-center gap-1.5 text-xs text-slate-400">
                  <span>🥖</span>
                  <span>
                    Borda: <strong className="text-slate-200">{item.crustName}</strong>
                  </span>
                </div>
              )}

              {/* CRITICAL: Observations in High-Visibility Yellow Accent */}
              {item.notes && (
                <div className="mt-2.5 rounded-lg border-2 border-amber-400/80 bg-amber-400/20 p-2 text-center shadow-sm">
                  <p className="text-xs font-black tracking-wide text-amber-300 uppercase">
                    ⚠️ OBS: {item.notes}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* General Order Notes (if specified by customer) */}
        {order.customerNotes && (
          <div className="mt-3 rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-2.5 text-xs">
            <span className="font-bold text-yellow-300">📝 Obs. do Pedido:</span>{' '}
            <span className="text-yellow-100 font-medium">{order.customerNotes}</span>
          </div>
        )}
      </div>

      {/* ---------------- CARD BOTTOM ACTION BUTTONS ---------------- */}
      <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-2">
        {/* Pix Confirmation / Webhook Approval Action (Admin/KDS Side) */}
        {stage === 'new' && isPendingPix && onApprovePix && (
          <button
            data-testid="simulate-pix-approval-btn"
            type="button"
            onClick={() => onApprovePix(order)}
            disabled={isProcessing}
            className="w-full flex h-11 min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 active:scale-[0.98] text-white text-xs font-extrabold uppercase tracking-wide shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
          >
            {isProcessing ? (
              <span className="animate-spin text-base">⏳</span>
            ) : (
              <span>⚡ Confirmar Pagamento Pix</span>
            )}
          </button>
        )}

        <div className="flex items-center gap-2">
          {/* Optional Rollback Button (if not in first stage) */}
          {stage !== 'new' && onRollback && (
            <button
              onClick={() => onRollback(order)}
              disabled={isProcessing}
              title="Voltar pedido para a etapa anterior"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white active:scale-95 disabled:opacity-50 transition-all text-base"
            >
              ↩
            </button>
          )}

          {/* LARGE TOUCH-FRIENDLY ONE-TOUCH ADVANCE BUTTON */}
          <button
            data-testid="kds-advance-btn"
            onClick={() => onAdvance(order)}
            disabled={isProcessing}
            className={`flex-1 flex h-13 min-h-[52px] items-center justify-center gap-2 rounded-xl text-sm font-extrabold uppercase tracking-wide transition-all disabled:opacity-50 ${actionButtonClass}`}
          >
            {isProcessing ? (
              <span className="animate-spin text-lg">⏳</span>
            ) : (
              <span>{actionButtonLabel}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
