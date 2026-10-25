'use client';

import { useMemo } from 'react';
import type { OrderHistorySummary } from '../../lib/orders-history-service';
import { formatOrderCurrency } from '../../lib/orders-history-service';

export interface OrderMetricsSummaryProps {
  metrics: OrderHistorySummary | null | undefined;
  isLoading?: boolean;
}

export function OrderMetricsSummary({ metrics, isLoading = false }: OrderMetricsSummaryProps) {
  const computed = useMemo(() => {
    if (!metrics) {
      return {
        formattedRevenue: 'R$ 0,00',
        completedCount: 0,
        totalOrders: 0,
        completionRate: '0%',
        formattedTicket: 'R$ 0,00',
        canceledCount: 0,
        cancellationRate: '0.0%',
        isCancellationLow: true,
      };
    }

    const total = metrics.totalOrders || 0;
    const completed = metrics.completedCount || 0;
    const canceled = metrics.canceledCount || 0;

    const completionRatePct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const cancellationRateVal = total > 0 ? (canceled / total) * 100 : 0;
    const cancellationRateStr = cancellationRateVal.toFixed(1) + '%';

    return {
      formattedRevenue: formatOrderCurrency(metrics.grossRevenue || 0),
      completedCount: completed,
      totalOrders: total,
      completionRate: `${completionRatePct}% do total`,
      formattedTicket: formatOrderCurrency(metrics.averageTicket || 0),
      canceledCount: canceled,
      cancellationRate: cancellationRateStr,
      isCancellationLow: cancellationRateVal <= 5,
    };
  }, [metrics]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg relative overflow-hidden animate-pulse"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded bg-slate-800" />
              <div className="h-9 w-9 rounded-xl bg-slate-800" />
            </div>
            <div className="mt-4 h-7 w-32 rounded bg-slate-800" />
            <div className="mt-3 flex items-center gap-2">
              <div className="h-3 w-16 rounded bg-slate-800/80" />
              <div className="h-3 w-20 rounded bg-slate-800/80" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
      {/* Card 1: Faturamento Total */}
      <div className="group relative overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-b from-slate-900/95 to-slate-950 p-5 shadow-lg shadow-black/20 transition-all duration-200 hover:border-emerald-500/40 hover:shadow-xl hover:shadow-emerald-950/20 hover:-translate-y-0.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Faturamento Total
          </span>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 group-hover:scale-105 transition-transform">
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
                d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
        </div>

        <div className="mt-3">
          <div
            data-testid="metric-gross-revenue"
            className="text-2xl sm:text-3xl font-black text-white tracking-tight"
          >
            {computed.formattedRevenue}
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-950/50 border border-emerald-800/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
            ✓ Consolidado
          </span>
          <span className="truncate">Exclui pedidos cancelados</span>
        </div>
      </div>

      {/* Card 2: Total de Pedidos Concluídos */}
      <div className="group relative overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-b from-slate-900/95 to-slate-950 p-5 shadow-lg shadow-black/20 transition-all duration-200 hover:border-sky-500/40 hover:shadow-xl hover:shadow-sky-950/20 hover:-translate-y-0.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Pedidos Concluídos
          </span>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 group-hover:scale-105 transition-transform">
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
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-2">
          <div
            data-testid="metric-completed-count"
            className="text-2xl sm:text-3xl font-black text-white tracking-tight"
          >
            {computed.completedCount}
          </div>
          <span className="text-xs text-slate-400 font-medium">entregues</span>
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-400">
          <span className="inline-flex items-center rounded-md bg-sky-950/50 border border-sky-800/40 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
            {computed.completionRate}
          </span>
          <span className="truncate">de {computed.totalOrders} pedidos totais</span>
        </div>
      </div>

      {/* Card 3: Ticket Médio */}
      <div className="group relative overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-b from-slate-900/95 to-slate-950 p-5 shadow-lg shadow-black/20 transition-all duration-200 hover:border-amber-500/40 hover:shadow-xl hover:shadow-amber-950/20 hover:-translate-y-0.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Ticket Médio
          </span>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 group-hover:scale-105 transition-transform">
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
                d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
              />
            </svg>
          </div>
        </div>

        <div className="mt-3">
          <div
            data-testid="metric-average-ticket"
            className="text-2xl sm:text-3xl font-black text-white tracking-tight"
          >
            {computed.formattedTicket}
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-400">
          <span className="inline-flex items-center rounded-md bg-amber-950/50 border border-amber-800/40 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
            Média
          </span>
          <span className="truncate">Por pedido faturado</span>
        </div>
      </div>

      {/* Card 4: Taxa de Cancelamento */}
      <div className="group relative overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-b from-slate-900/95 to-slate-950 p-5 shadow-lg shadow-black/20 transition-all duration-200 hover:border-rose-500/40 hover:shadow-xl hover:shadow-rose-950/20 hover:-translate-y-0.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Taxa de Cancelamento
          </span>
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl border group-hover:scale-105 transition-transform ${
              computed.isCancellationLow
                ? 'bg-slate-800 text-slate-400 border-slate-700'
                : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}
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
                d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
              />
            </svg>
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-2">
          <div
            data-testid="metric-cancellation-rate"
            className={`text-2xl sm:text-3xl font-black tracking-tight ${
              computed.canceledCount > 0 ? 'text-rose-400' : 'text-white'
            }`}
          >
            {computed.cancellationRate}
          </div>
          <span className="text-xs text-slate-400 font-medium">dos pedidos</span>
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-400">
          <span
            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
              computed.isCancellationLow
                ? 'bg-emerald-950/50 border-emerald-800/40 text-emerald-300'
                : 'bg-rose-950/50 border-rose-800/40 text-rose-300'
            }`}
          >
            {computed.canceledCount} {computed.canceledCount === 1 ? 'cancelado' : 'cancelados'}
          </span>
          <span className="truncate">
            {computed.isCancellationLow ? 'Dentro da meta (<5%)' : 'Atenção operacional'}
          </span>
        </div>
      </div>
    </div>
  );
}
