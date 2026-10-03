'use client';

import { Card, CardContent, Badge } from '@pizzaria/ui';
import { formatCurrency, formatNumber } from '../lib/utils/formatters';
import type { ExecutiveMetrics } from '../lib/data/types';

interface ExecutiveMetricsCardsProps {
  metrics: ExecutiveMetrics;
}

export function ExecutiveMetricsCards({ metrics }: ExecutiveMetricsCardsProps) {
  const fixedPct =
    metrics.saas_revenue_total > 0
      ? Math.round((metrics.saas_revenue_fixed_total / metrics.saas_revenue_total) * 100)
      : 52;
  const splitPct = 100 - fixedPct;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
      {/* 1. GMV TOTAL */}
      <Card
        variant="default"
        className="relative overflow-hidden border-border-light dark:border-border-dark bg-gradient-to-br from-surface-light via-surface-light to-amber-500/5 dark:from-surface-dark dark:via-surface-dark dark:to-amber-500/10 hover:shadow-lg transition-all"
      >
        <div className="absolute top-0 right-0 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider uppercase text-text-sec-light dark:text-text-sec-dark flex items-center gap-1.5">
              <span>🍕</span> GMV Total no Mês
            </span>
            <Badge variant="success" size="sm" className="font-bold">
              ↑ +{metrics.gmv_growth_pct}%
            </Badge>
          </div>

          <div className="mt-4">
            <h3 className="text-3xl font-extrabold text-text-main-light dark:text-text-main-dark tracking-tight">
              {formatCurrency(metrics.gmv_total_month)}
            </h3>
            <p className="mt-1 text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
              Volume bruto transacionado por todas as pizzarias
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-border-light/80 dark:border-border-dark/80 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-text-sec-light dark:text-text-sec-dark block text-[11px]">
                Pizzas Vendidas
              </span>
              <span className="font-extrabold text-text-main-light dark:text-text-main-dark">
                {formatNumber(metrics.total_pizzas_sold)} unid.
              </span>
            </div>
            <div>
              <span className="text-text-sec-light dark:text-text-sec-dark block text-[11px]">
                Ticket Médio
              </span>
              <span className="font-extrabold text-text-main-light dark:text-text-main-dark">
                {formatCurrency(metrics.average_ticket)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. RECEITA DO SAAS */}
      <Card
        variant="default"
        className="relative overflow-hidden border-border-light dark:border-border-dark bg-gradient-to-br from-surface-light via-surface-light to-emerald-500/5 dark:from-surface-dark dark:via-surface-dark dark:to-emerald-500/10 hover:shadow-lg transition-all"
      >
        <div className="absolute top-0 right-0 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <span>💰</span> Receita do SaaS
            </span>
            <Badge variant="success" size="sm" className="font-bold">
              ↑ +{metrics.saas_revenue_growth_pct}%
            </Badge>
          </div>

          <div className="mt-4">
            <h3 className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
              {formatCurrency(metrics.saas_revenue_total)}
            </h3>
            <p className="mt-1 text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
              Mensalidades fixas + comissões split automáticas
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-border-light/80 dark:border-border-dark/80 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-text-sec-light dark:text-text-sec-dark flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Mensalidades ({fixedPct}%):
              </span>
              <span className="text-text-main-light dark:text-text-main-dark font-bold">
                {formatCurrency(metrics.saas_revenue_fixed_total)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-text-sec-light dark:text-text-sec-dark flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-sky-500" />
                Split por Pedido ({splitPct}%):
              </span>
              <span className="text-text-main-light dark:text-text-main-dark font-bold">
                {formatCurrency(metrics.saas_revenue_split_total)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. PIZZARIAS ATIVAS */}
      <Card
        variant="default"
        className="relative overflow-hidden border-border-light dark:border-border-dark bg-gradient-to-br from-surface-light via-surface-light to-primary/5 dark:from-surface-dark dark:via-surface-dark dark:to-primary/10 hover:shadow-lg transition-all"
      >
        <div className="absolute top-0 right-0 w-28 h-28 bg-primary/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider uppercase text-primary flex items-center gap-1.5">
              <span>🏪</span> Pizzarias Ativas
            </span>
            <Badge variant="info" size="sm" className="font-bold">
              {metrics.platform_uptime_pct}% Uptime
            </Badge>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-extrabold text-primary tracking-tight">
                {metrics.active_tenants_count}
              </h3>
              <span className="text-sm font-semibold text-text-sec-light dark:text-text-sec-dark">
                / {metrics.total_tenants_count} instâncias
              </span>
            </div>
            <p className="mt-1 text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
              Lojas operando em tempo real na plataforma
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-border-light/80 dark:border-border-dark/80 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                {metrics.active_tenants_count} operando
              </span>
            </div>
            {metrics.suspended_tenants_count > 0 ? (
              <span className="font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900/60">
                {metrics.suspended_tenants_count} suspensa
              </span>
            ) : (
              <span className="text-text-sec-light dark:text-text-sec-dark font-medium">
                0 inadimplentes
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 4. SPLIT & LIQUIDAÇÃO */}
      <Card
        variant="default"
        className="relative overflow-hidden border-border-light dark:border-border-dark bg-gradient-to-br from-surface-light via-surface-light to-indigo-500/5 dark:from-surface-dark dark:via-surface-dark dark:to-indigo-500/10 hover:shadow-lg transition-all"
      >
        <div className="absolute top-0 right-0 w-28 h-28 bg-indigo-500/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider uppercase text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
              <span>⚡</span> Split Automático
            </span>
            <Badge variant="primary" size="sm" className="font-bold">
              Take-rate {metrics.average_take_rate_pct.toFixed(1)}%
            </Badge>
          </div>

          <div className="mt-4">
            <h3 className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 tracking-tight">
              D+0 Pix
            </h3>
            <p className="mt-1 text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
              Repasse financeiro instantâneo aos lojistas
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-border-light/80 dark:border-border-dark/80 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-text-sec-light dark:text-text-sec-dark block text-[11px]">
                Pix (Split Direto)
              </span>
              <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                67% do volume
              </span>
            </div>
            <div>
              <span className="text-text-sec-light dark:text-text-sec-dark block text-[11px]">
                Cartão Gateway
              </span>
              <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                26% do volume
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
