'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { OperationalNav } from '../components/OperationalNav';
import { useTenantSession } from '../components/providers/TenantSessionProvider';
import { getRoleLabel, isRouteAllowedForRole } from '../lib/rbac';
import {
  fetchOrdersHistory,
  formatOrderCurrency,
  type OrderHistorySummary,
} from '../lib/orders-history-service';

export default function PizzariaDashboardPage() {
  const { tenant, user } = useTenantSession();
  const role = user?.role || 'tenant_admin';

  const [ordersSummary, setOrdersSummary] = useState<OrderHistorySummary | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    async function loadQuickMetrics() {
      setIsLoadingMetrics(true);
      try {
        const data = await fetchOrdersHistory({
          tenantId: tenant.id,
          limit: 10,
        });
        if (isMounted) {
          setOrdersSummary(data.metrics);
        }
      } catch (err) {
        console.error('Erro ao carregar métricas para o dashboard:', err);
      } finally {
        if (isMounted) {
          setIsLoadingMetrics(false);
        }
      }
    }

    loadQuickMetrics();

    return () => {
      isMounted = false;
    };
  }, [tenant.id]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      <OperationalNav currentTenantId={tenant.id} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-8">
        {/* Hero Banner */}
        <section className="rounded-3xl bg-gradient-to-r from-orange-950/60 via-slate-900 to-amber-950/40 border border-orange-500/30 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="relative z-10 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-xs font-bold text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Unidade Isolada: {tenant.badge}
              </span>
              {user && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800/90 border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-300">
                  👤 {user.fullName} ({getRoleLabel(user.role)})
                </span>
              )}
            </div>

            <h1
              data-testid="dashboard-tenant-title"
              className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight"
            >
              {tenant.name}
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Painel operacional exclusivo desta pizzaria para atendimento de balcão (PDV), gestão
              de produção em tempo real (KDS), conciliação de caixa diário e controle de cardápio.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-6">
              {isRouteAllowedForRole('/caixa/pdv', role) && (
                <Link
                  href="/caixa/pdv"
                  className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold px-5 py-3 rounded-2xl text-xs shadow-lg shadow-emerald-950/50 transition-all hover:scale-105 active:scale-95"
                >
                  <span className="material-symbols-outlined text-lg">point_of_sale</span>
                  <span>Lançar Pedido Balcão (PDV) [F2]</span>
                </Link>
              )}

              {isRouteAllowedForRole('/pedidos', role) && (
                <Link
                  href="/pedidos"
                  className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white font-extrabold px-4 py-3 rounded-2xl text-xs shadow-lg shadow-indigo-950/50 transition-all hover:scale-105 active:scale-95"
                >
                  <span className="material-symbols-outlined text-lg">receipt_long</span>
                  <span>Consulta de Pedidos [F8]</span>
                </Link>
              )}

              {isRouteAllowedForRole('/kds', role) && (
                <Link
                  href="/kds"
                  className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-extrabold px-5 py-3 rounded-2xl text-xs shadow-lg shadow-orange-950/50 transition-all hover:scale-105 active:scale-95"
                >
                  <span className="material-symbols-outlined text-lg">local_fire_department</span>
                  <span>KDS Cozinha & Forno</span>
                </Link>
              )}

              {isRouteAllowedForRole('/clientes', role) && (
                <Link
                  href="/clientes"
                  className="flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-extrabold px-4 py-3 rounded-2xl text-xs shadow-lg shadow-cyan-950/50 transition-all hover:scale-105 active:scale-95"
                >
                  <span className="material-symbols-outlined text-lg">groups</span>
                  <span>Clientes & Fidelidade</span>
                </Link>
              )}

              {isRouteAllowedForRole('/caixa/fechamento', role) && (
                <Link
                  href="/caixa/fechamento"
                  className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold px-4 py-3 rounded-2xl text-xs transition-colors"
                >
                  <span className="material-symbols-outlined text-lg">account_balance_wallet</span>
                  <span>Fechamento de Caixa</span>
                </Link>
              )}

              {isRouteAllowedForRole('/usuarios', role) && (
                <Link
                  href="/usuarios"
                  className="flex items-center gap-2 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white font-extrabold px-4 py-3 rounded-2xl text-xs shadow-lg shadow-red-950/50 transition-all hover:scale-105 active:scale-95"
                >
                  <span className="material-symbols-outlined text-lg">admin_panel_settings</span>
                  <span>Equipe & RBAC</span>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Modules Grid (Filtered by RBAC Role) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card: Consulta & Histórico de Pedidos (Spotlight Destaque) */}
          {isRouteAllowedForRole('/pedidos', role) && (
            <Link
              href="/pedidos"
              className="group rounded-3xl bg-gradient-to-b from-slate-900/90 to-indigo-950/20 border border-indigo-500/30 p-6 hover:border-indigo-400 hover:shadow-2xl hover:shadow-indigo-950/40 transition-all flex flex-col justify-between relative overflow-hidden"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform shadow-inner">
                    <span className="material-symbols-outlined text-2xl">receipt_long</span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 border border-indigo-500/40 px-2.5 py-1 text-[11px] font-black text-indigo-300">
                    Atalho [F8]
                  </span>
                </div>

                <h2 className="text-lg font-black text-white group-hover:text-indigo-300 transition-colors flex items-center gap-2">
                  <span>Consulta & Histórico de Pedidos</span>
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Raio-X de cada comanda, timeline operacional, reimpressão térmica (80mm/58mm),
                  justificativa de cancelamento e exportação rápida em planilha CSV.
                </p>

                {/* Métricas Rápidas Operacionais */}
                <div className="mt-4 pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-left">
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-2.5">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Total de Pedidos
                    </span>
                    <span className="text-base font-black text-white mt-0.5 block">
                      {isLoadingMetrics ? '...' : (ordersSummary?.totalOrders ?? 0)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-2.5">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Faturamento
                    </span>
                    <span className="text-base font-black text-emerald-400 mt-0.5 block">
                      {isLoadingMetrics
                        ? '...'
                        : formatOrderCurrency(ordersSummary?.grossRevenue ?? 0)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-indigo-400 group-hover:text-indigo-300">
                <span>Acessar Consulta de Pedidos</span>
                <span className="material-symbols-outlined text-sm group-hover:translate-x-1 transition-transform">
                  arrow_forward
                </span>
              </div>
            </Link>
          )}

          {/* Card 1: PDV Balcão */}
          {isRouteAllowedForRole('/caixa/pdv', role) && (
            <Link
              href="/caixa/pdv"
              className="group rounded-3xl bg-slate-900/80 border border-slate-800 p-6 hover:border-emerald-500/50 hover:shadow-xl hover:shadow-emerald-950/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4 group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-2xl">point_of_sale</span>
                </div>
                <h2 className="text-lg font-black text-white group-hover:text-emerald-300 transition-colors">
                  Frente de Caixa (PDV Rápido)
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Lançamento ágil de pedidos presenciais e telefônicos em &lt; 30s. Busca por
                  telefone, atalhos de teclado (F2, F3, F4), e pagamentos físicos.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-emerald-400">
                <span>Acessar Frente de Caixa</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </Link>
          )}

          {/* Card 2: Base de Clientes & CRM */}
          {isRouteAllowedForRole('/clientes', role) && (
            <Link
              href="/clientes"
              className="group rounded-3xl bg-slate-900/80 border border-slate-800 p-6 hover:border-cyan-500/50 hover:shadow-xl hover:shadow-cyan-950/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-4 group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-2xl">groups</span>
                </div>
                <h2 className="text-lg font-black text-white group-hover:text-cyan-300 transition-colors">
                  Base de Clientes & CRM
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Histórico de pedidos por telefone, preferências, múltiplos endereços de entrega,
                  busca instantânea por dígitos e métricas de recorrência desta unidade.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-cyan-400">
                <span>Acessar Gestão de Clientes</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </Link>
          )}

          {/* Card 3: Fechamento de Turno */}
          {isRouteAllowedForRole('/caixa/fechamento', role) && (
            <Link
              href="/caixa/fechamento"
              className="group rounded-3xl bg-slate-900/80 border border-slate-800 p-6 hover:border-amber-500/50 hover:shadow-xl hover:shadow-amber-950/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4 group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-2xl">account_balance_wallet</span>
                </div>
                <h2 className="text-lg font-black text-white group-hover:text-amber-300 transition-colors">
                  Fechamento de Caixa & Gaveta
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Resumo diário por forma de pagamento, conferência cega de gaveta, registro de
                  sangrias, suprimentos e emissão de relatório fiscal em PDF / Impressão.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-amber-400">
                <span>Acessar Fechamento de Caixa</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </Link>
          )}

          {/* Card 3: Pausa de Cardápio */}
          {isRouteAllowedForRole('/cardapio/disponibilidade', role) && (
            <Link
              href="/cardapio/disponibilidade"
              className="group rounded-3xl bg-slate-900/80 border border-slate-800 p-6 hover:border-orange-500/50 hover:shadow-xl hover:shadow-orange-950/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 mb-4 group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-2xl">pause_circle</span>
                </div>
                <h2 className="text-lg font-black text-white group-hover:text-orange-300 transition-colors">
                  Pausa Rápida de Cardápio
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Pausa instantânea de produtos ou ingredientes em falta com 1 clique. Atualização
                  imediata no Supabase refletida nos clientes web e mobile desta unidade.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-orange-400">
                <span>Acessar Pausa de Estoque</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </Link>
          )}

          {/* Card 4: Estoque IA (Manager only) */}
          {isRouteAllowedForRole('/estoque', role) && (
            <Link
              href="/estoque"
              className="group rounded-3xl bg-slate-900/80 border border-slate-800 p-6 hover:border-sky-500/50 hover:shadow-xl hover:shadow-sky-950/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-500/30 flex items-center justify-center text-sky-400 mb-4 group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-2xl">insights</span>
                </div>
                <h2 className="text-lg font-black text-white group-hover:text-sky-300 transition-colors">
                  Estoque & Predição IA
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Monitoramento de insumos críticos, alertas de ruptura e previsão semanal de
                  compras exclusiva para {tenant.shortName}.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-sky-400">
                <span>Acessar Estoque IA</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </Link>
          )}

          {/* Card 5: Precificação Dinâmica IA (Manager only) */}
          {isRouteAllowedForRole('/precificacao', role) && (
            <Link
              href="/precificacao"
              className="group rounded-3xl bg-slate-900/80 border border-slate-800 p-6 hover:border-purple-500/50 hover:shadow-xl hover:shadow-purple-950/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-4 group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-2xl">trending_up</span>
                </div>
                <h2 className="text-lg font-black text-white group-hover:text-purple-300 transition-colors">
                  Precificação Dinâmica (Yield)
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Promoções relâmpago em horários ociosos e modulação automática de pico para o
                  forno de {tenant.shortName}.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-purple-400">
                <span>Acessar Precificação IA</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </Link>
          )}

          {/* Card 6: Gestão de Cardápio & Importador IA */}
          {isRouteAllowedForRole('/cardapio', role) && (
            <Link
              href="/cardapio"
              className="group rounded-3xl bg-slate-900/80 border border-slate-800 p-6 hover:border-rose-500/50 hover:shadow-xl hover:shadow-rose-950/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4 group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-2xl">menu_book</span>
                </div>
                <h2 className="text-lg font-black text-white group-hover:text-rose-300 transition-colors">
                  Gestão de Cardápio Geral
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Catálogo de sabores, tamanhos, bebidas e precificação exclusiva de{' '}
                  {tenant.shortName}.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-rose-400">
                <span>Acessar Cardápio Geral</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </Link>
          )}

          {/* Card 7: Equipe, Usuários & Acessos (RBAC) */}
          {isRouteAllowedForRole('/usuarios', role) && (
            <Link
              href="/usuarios"
              data-testid="dashboard-card-usuarios"
              className="group rounded-3xl bg-slate-900/80 border border-slate-800 p-6 hover:border-red-500/50 hover:shadow-xl hover:shadow-red-950/20 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-400 group-hover:scale-110 transition-transform">
                    <span className="material-symbols-outlined text-2xl">admin_panel_settings</span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 border border-red-500/40 px-2.5 py-1 text-[11px] font-black text-red-300">
                    RBAC
                  </span>
                </div>
                <h2 className="text-lg font-black text-white group-hover:text-red-300 transition-colors">
                  Equipe, Usuários & Acessos (RBAC)
                </h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Gestão de colaboradores, convites por e-mail, auditoria de ações e matriz de
                  permissões granulares por cargo para {tenant.shortName}.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-red-400">
                <span>Gerenciar Equipe e Permissões</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </div>
            </Link>
          )}
        </section>

        {/* Real-time kitchen indicator */}
        <section className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🍕</span>
              <div>
                <h3 className="font-extrabold text-white text-base">
                  Cozinha & KDS Conectados em Tempo Real — {tenant.shortName}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pedidos lançados no PDV Balcão ou no portal online desta pizzaria entram
                  instantaneamente na esteira exclusiva do KDS.
                </p>
              </div>
            </div>

            <Link
              href="/kds"
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors"
            >
              <span>Abrir KDS Cozinha</span>
              <span className="material-symbols-outlined text-base">open_in_new</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
