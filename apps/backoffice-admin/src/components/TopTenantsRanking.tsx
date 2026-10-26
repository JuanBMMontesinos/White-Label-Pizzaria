'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@pizzaria/ui';
import { formatCurrency, formatNumber } from '../lib/utils/formatters';
import type { TenantWithDetails } from '../lib/data/types';

interface TopTenantsRankingProps {
  tenants: TenantWithDetails[];
}

export function TopTenantsRanking({ tenants }: TopTenantsRankingProps) {
  // Sort by accumulated GMV descending
  const sorted = [...tenants].sort((a, b) => b.accumulated_gmv - a.accumulated_gmv).slice(0, 5);

  return (
    <Card variant="default" className="border-border-light dark:border-border-dark">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-xl font-extrabold text-text-main-light dark:text-text-main-dark">
            Ranking de Pizzarias por GMV
          </CardTitle>
          <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-0.5">
            Lojas com maior volume de vendas processadas no ecossistema
          </p>
        </div>
        <a
          href="/tenants"
          className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
        >
          Ver Todas ({tenants.length}) →
        </a>
      </CardHeader>

      <CardContent className="pt-3">
        <div className="divide-y divide-border-light/70 dark:divide-border-dark/70">
          {sorted.map((tenant, index) => {
            const commission =
              tenant.plan_type === 'order_fee'
                ? tenant.orders_count * (tenant.saas_fee_fixed > 0 ? tenant.saas_fee_fixed : 0.75) +
                  tenant.accumulated_gmv * tenant.saas_fee_percent
                : tenant.plan_type === 'hybrid'
                  ? tenant.saas_monthly_fee + tenant.accumulated_gmv * tenant.saas_fee_percent
                  : tenant.saas_monthly_fee;

            return (
              <div
                key={tenant.id}
                className="py-3 flex items-center justify-between gap-4 hover:bg-surface-light-subtle/50 dark:hover:bg-surface-dark-subtle/50 px-2 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-extrabold text-xs ${
                      index === 0
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 ring-2 ring-amber-400'
                        : index === 1
                          ? 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                          : index === 2
                            ? 'bg-amber-700/20 text-amber-900 dark:text-amber-400'
                            : 'bg-surface-light-subtle dark:bg-surface-dark-subtle text-text-sec-light dark:text-text-sec-dark'
                    }`}
                  >
                    #{index + 1}
                  </div>

                  <div
                    className="w-10 h-10 rounded-xl overflow-hidden bg-cover bg-center shrink-0 border border-border-light dark:border-border-dark"
                    style={{ backgroundImage: `url(${tenant.logo_url})` }}
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-text-main-light dark:text-text-main-dark truncate">
                        {tenant.business_name}
                      </span>
                      {tenant.active ? (
                        <span className="w-2 h-2 rounded-full bg-emerald-500" title="Ativa" />
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-rose-500" title="Suspensa" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-text-sec-light dark:text-text-sec-dark">
                      <span className="font-mono text-[11px]">{tenant.slug}.pizzaria.app</span>
                      <span>•</span>
                      <span>{formatNumber(tenant.orders_count)} pedidos</span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
                    {formatCurrency(tenant.accumulated_gmv)}
                  </div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    Comissão SaaS: {formatCurrency(commission)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
