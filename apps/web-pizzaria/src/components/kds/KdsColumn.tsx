'use client';

import type { KdsOrder, KdsStage } from '../../lib/kds-types';
import { KdsCard } from './KdsCard';

interface KdsColumnProps {
  stage: KdsStage;
  title: string;
  subtitle: string;
  icon: string;
  orders: KdsOrder[];
  onAdvanceOrder: (order: KdsOrder) => void;
  onApprovePixOrder?: (order: KdsOrder) => void;
  onRollbackOrder?: (order: KdsOrder) => void;
  onPrintOrder: (order: KdsOrder) => void;
  processingOrderId: string | null;
}

export function KdsColumn({
  stage,
  title,
  subtitle,
  icon,
  orders,
  onAdvanceOrder,
  onApprovePixOrder,
  onRollbackOrder,
  onPrintOrder,
  processingOrderId,
}: KdsColumnProps) {
  // Column color accents
  let headerBorderColor = '';
  let badgeColor = '';

  if (stage === 'new') {
    headerBorderColor = 'border-amber-500';
    badgeColor = 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  } else if (stage === 'preparing') {
    headerBorderColor = 'border-orange-500';
    badgeColor = 'bg-orange-500/20 text-orange-300 border-orange-500/40';
  } else {
    headerBorderColor = 'border-emerald-500';
    badgeColor = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  }

  return (
    <div
      data-testid={`kds-column-${stage}`}
      className="flex flex-col flex-1 min-w-[320px] max-w-full rounded-2xl bg-slate-900/60 border border-slate-800 shadow-xl overflow-hidden"
    >
      {/* ---------------- COLUMN HEADER ---------------- */}
      <div
        className={`flex items-center justify-between border-t-4 ${headerBorderColor} bg-slate-900 px-4 py-3.5 border-b border-slate-800`}
      >
        <div className="flex items-center gap-2.5">
          <span className="text-2xl">{icon}</span>
          <div>
            <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
              {title}
            </h2>
            <p className="text-[11px] text-slate-400 font-medium">{subtitle}</p>
          </div>
        </div>

        {/* Order count pill */}
        <span
          className={`rounded-full border px-2.5 py-1 text-xs font-black font-mono tracking-wider ${badgeColor}`}
        >
          {orders.length} {orders.length === 1 ? 'PEDIDO' : 'PEDIDOS'}
        </span>
      </div>

      {/* ---------------- SCROLLABLE CARDS CONTAINER ---------------- */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 max-h-[calc(100vh-180px)]">
        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500">
            <span className="text-4xl mb-2 opacity-50">{icon}</span>
            <p className="text-sm font-bold text-slate-400">Fila Vazia</p>
            <p className="text-xs text-slate-500 mt-1 max-w-[200px]">
              Nenhum pedido nesta fase operacional no momento.
            </p>
          </div>
        ) : (
          orders.map((order) => (
            <KdsCard
              key={order.id}
              order={order}
              stage={stage}
              onAdvance={onAdvanceOrder}
              onApprovePix={onApprovePixOrder}
              onRollback={onRollbackOrder}
              onPrint={onPrintOrder}
              isProcessing={processingOrderId === order.id}
            />
          ))
        )}
      </div>
    </div>
  );
}
