'use client';

import { useState, useEffect } from 'react';
import { Navbar } from '../../components/Navbar';
import { ExecutiveMetricsCards } from '../../components/ExecutiveMetricsCards';
import { WeeklyTrendChart } from '../../components/WeeklyTrendChart';
import { TopTenantsRanking } from '../../components/TopTenantsRanking';
import { TenantOnboardingWizard } from '../../components/TenantOnboardingWizard';
import { AuditLogsModal } from '../../components/AuditLogsModal';
import { Card, CardHeader, CardTitle, CardContent, Badge, Button } from '@pizzaria/ui';
import { formatCurrency } from '../../lib/utils/formatters';
import type { ExecutiveMetrics, TenantWithDetails } from '../../lib/data/types';

export default function ExecutiveDashboardPage() {
  const [metrics, setMetrics] = useState<ExecutiveMetrics | null>(null);
  const [tenants, setTenants] = useState<TenantWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<string>('agora');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setIsLoading(true);
    try {
      const [resMetrics, resTenants] = await Promise.all([
        fetch('/api/metrics').then((r) => r.json()),
        fetch('/api/tenants').then((r) => r.json()),
      ]);

      if (resMetrics.success && resMetrics.data) {
        setMetrics(resMetrics.data);
      }
      if (resTenants.success && resTenants.data) {
        setTenants(resTenants.data);
      }
      setLastRefreshed(new Date().toLocaleTimeString('pt-BR'));
    } catch (err) {
      console.error('Erro ao carregar dados do dashboard executivo', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleExportReport = () => {
    const csvRows = [
      [
        'Pizzaria',
        'Slug',
        'CNPJ',
        'Proprietario',
        'Email',
        'Status',
        'Plano',
        'Mensalidade SaaS (R$)',
        'Taxa Pedido (R$)',
        'Take Rate (%)',
        'Pedidos',
        'GMV Acumulado (R$)',
        'Renovacao',
      ].join(';'),
      ...tenants.map((t) =>
        [
          `"${t.business_name.replace(/"/g, '""')}"`,
          t.slug,
          t.cnpj,
          `"${t.owner_name.replace(/"/g, '""')}"`,
          t.owner_email,
          t.active ? 'Ativa' : 'Suspensa',
          `"${t.plan}"`,
          t.saas_monthly_fee.toFixed(2),
          t.saas_fee_fixed.toFixed(2),
          (t.saas_fee_percent * 100).toFixed(2),
          String(t.orders_count),
          t.accumulated_gmv.toFixed(2),
          t.renewal_date,
        ].join(';'),
      ),
    ];

    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-executivo-saas-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportNotice(
      'Relatório executivo consolidado (CSV) exportado com os dados reais das pizzarias!',
    );
    setTimeout(() => setExportNotice(null), 5000);
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark font-body text-text-main-light dark:text-text-main-dark transition-colors">
      <Navbar
        onOpenAuditLogs={() => setIsAuditModalOpen(true)}
        onOpenNewTenant={() => setIsWizardOpen(true)}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-light/80 dark:border-border-dark/80 pb-6">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-text-main-light dark:text-text-main-dark">
                Painel Master do Dono do SaaS
              </h1>
              <Badge variant="success" size="md" dot>
                Produção Ativa
              </Badge>
            </div>
            <p className="mt-1 text-sm text-text-sec-light dark:text-text-sec-dark max-w-3xl">
              Métricas consolidadas de faturamento global (GMV), comissões de split por pedido,
              mensalidades e governança de instâncias white-label.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <span className="text-xs text-text-sec-light dark:text-text-sec-dark mr-2 hidden sm:inline">
              Atualizado: {lastRefreshed}
            </span>

            <Button
              variant="secondary"
              size="sm"
              onClick={loadDashboardData}
              className="text-xs"
              title="Recarregar métricas"
            >
              🔄 Atualizar
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportReport}
              className="text-xs font-semibold"
            >
              📥 Exportar Relatório
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsWizardOpen(true)}
              className="text-xs font-bold shadow-sm"
            >
              + Nova Instância
            </Button>
          </div>
        </div>

        {/* Export Toast Notification */}
        {exportNotice && (
          <div className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between animate-in fade-in duration-200">
            <span>✅ {exportNotice}</span>
            <button onClick={() => setExportNotice(null)} className="text-sm font-bold">
              ✕
            </button>
          </div>
        )}

        {/* Loading Skeleton or Content */}
        {isLoading && !metrics ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark animate-pulse"
              />
            ))}
          </div>
        ) : metrics ? (
          <>
            {/* 1. Executive KPI Cards */}
            <section aria-label="KPIs Executivos Globais">
              <ExecutiveMetricsCards metrics={metrics} />
            </section>

            {/* 2. Recharts Weekly Trends Chart */}
            <section aria-label="Gráficos de Tendência">
              <WeeklyTrendChart data={metrics.weekly_trends} />
            </section>

            {/* 3. Franchises Ranking & Payment Split Distribution */}
            <section
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              aria-label="Ranking e Meios de Pagamento"
            >
              {/* Ranking (7 cols) */}
              <div className="lg:col-span-7">
                <TopTenantsRanking tenants={tenants} />
              </div>

              {/* Payment Split & Governance (5 cols) */}
              <div className="lg:col-span-5 space-y-6">
                <Card variant="default" className="border-border-light dark:border-border-dark">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-extrabold text-text-main-light dark:text-text-main-dark">
                      Distribuição do Split por Canal
                    </CardTitle>
                    <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-0.5">
                      Processamento transacional nos gateways de pagamento
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {metrics.payment_distribution.map((item) => (
                      <div key={item.method} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-text-main-light dark:text-text-main-dark flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.label}
                          </span>
                          <span className="font-mono font-extrabold text-text-main-light dark:text-text-main-dark">
                            {formatCurrency(item.volume)} ({item.percentage}%)
                          </span>
                        </div>
                        {/* Progress Bar */}
                        <div className="w-full h-2 rounded-full bg-surface-light-subtle dark:bg-surface-dark-subtle overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                          />
                        </div>
                      </div>
                    ))}

                    <div className="pt-3 border-t border-border-light dark:border-border-dark flex items-center justify-between text-xs">
                      <span className="text-text-sec-light dark:text-text-sec-dark font-medium">
                        Liquidação Automática
                      </span>
                      <Badge variant="success" size="sm" dot>
                        Split D+0 em Conformidade
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                {/* Quick Franchise Management Callout */}
                <Card
                  variant="subtle"
                  className="border-border-light dark:border-border-dark bg-gradient-to-br from-primary/5 to-transparent"
                >
                  <CardContent className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <h4 className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
                        Gestão de Instâncias & Inadimplência
                      </h4>
                      <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1">
                        Visualize todas as {tenants.length} pizzarias, datas de renovação e controle
                        de bloqueios de segurança.
                      </p>
                    </div>
                    <a href="/tenants">
                      <Button variant="primary" size="sm" className="shrink-0 font-bold">
                        Acessar Lojas →
                      </Button>
                    </a>
                  </CardContent>
                </Card>
              </div>
            </section>
          </>
        ) : null}
      </main>

      {/* Onboarding Wizard Modal */}
      <TenantOnboardingWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onSuccess={() => {
          loadDashboardData();
        }}
      />

      {/* Security SIEM Audit Logs Modal */}
      <AuditLogsModal isOpen={isAuditModalOpen} onClose={() => setIsAuditModalOpen(false)} />
    </div>
  );
}
