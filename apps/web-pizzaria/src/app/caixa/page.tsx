'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { OperationalNav } from '../../components/OperationalNav';
import { fetchDailyCashSummary, type DailyCashSummary } from '../../lib/cash-service';
import { DEFAULT_TENANT_ID } from '../../lib/kds-service';

export default function CaixaDashboardPage() {
  const [tenantId, setTenantId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('kds_selected_tenant_id') || DEFAULT_TENANT_ID;
      } catch {
        return DEFAULT_TENANT_ID;
      }
    }
    return DEFAULT_TENANT_ID;
  });

  const [summary, setSummary] = useState<DailyCashSummary | null>(null);

  useEffect(() => {
    fetchDailyCashSummary(tenantId).then(setSummary).catch(console.error);
  }, [tenantId]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      <OperationalNav currentTenantId={tenantId} onSelectTenant={setTenantId} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <span>💰</span> Gestão de Caixa & PDV
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-bold text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Caixa Aberto
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Frente de caixa ultra-rápida, conciliação de gaveta, sangrias e fechamento fiscal de
              turno
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/caixa/pdv"
              className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 via-teal-600 to-emerald-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs shadow-md shadow-emerald-950/40 transition-all"
            >
              <span className="material-symbols-outlined text-base">point_of_sale</span>
              Abrir PDV Balcão [F2]
            </Link>

            <Link
              href="/caixa/fechamento"
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors"
            >
              <span className="material-symbols-outlined text-base">lock_clock</span>
              Fechamento de Caixa
            </Link>
          </div>
        </div>

        {/* Quick Launch Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            href="/caixa/pdv"
            className="group relative rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-slate-800 p-6 hover:border-emerald-500/60 shadow-lg transition-all"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4">
                <span className="material-symbols-outlined text-2xl">point_of_sale</span>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 font-bold">
                Atalho F2
              </span>
            </div>
            <h2 className="text-lg font-black text-white group-hover:text-emerald-300 transition-colors">
              Frente de Caixa / PDV Rápido &rarr;
            </h2>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Lançamento de pedidos presenciais e recebidos por telefone em menos de 30 segundos,
              com busca rápida de clientes, atalhos de teclado e maquininha integrada.
            </p>
          </Link>

          <Link
            href="/caixa/fechamento"
            className="group relative rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 border border-slate-800 p-6 hover:border-amber-500/60 shadow-lg transition-all"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4">
                <span className="material-symbols-outlined text-2xl">account_balance_wallet</span>
              </div>
              <span className="text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 font-bold">
                Relatório & Gaveta
              </span>
            </div>
            <h2 className="text-lg font-black text-white group-hover:text-amber-300 transition-colors">
              Fechamento de Turno & Caixa Diário &rarr;
            </h2>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Consolidação de vendas por método de pagamento, conferência física da gaveta de
              dinheiro, registro de sangrias, suprimentos e emissão de relatório para impressão.
            </p>
          </Link>
        </div>

        {/* Financial Snapshot */}
        <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-extrabold text-white mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-amber-400">insights</span>
            Resumo Financeiro em Tempo Real (Hoje)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-xs text-slate-400 font-semibold block mb-1">
                Faturamento Bruto
              </span>
              <span className="text-2xl font-black font-mono text-white">
                R$ {(summary?.grossRevenue || 0).toFixed(2).replace('.', ',')}
              </span>
              <span className="text-[10px] text-emerald-400 mt-1 block font-bold">
                {summary?.totalOrders || 0} pedidos faturados
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-xs text-slate-400 font-semibold block mb-1">
                Dinheiro em Espécie (Gaveta)
              </span>
              <span className="text-2xl font-black font-mono text-amber-400">
                R${' '}
                {(summary?.drawerReconciliation.expectedInDrawer || 0).toFixed(2).replace('.', ',')}
              </span>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Fundo R$ 200 + Vendas - Sangrias
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-xs text-slate-400 font-semibold block mb-1">Ticket Médio</span>
              <span className="text-2xl font-black font-mono text-sky-400">
                R$ {(summary?.averageTicket || 0).toFixed(2).replace('.', ',')}
              </span>
              <span className="text-[10px] text-slate-400 mt-1 block">Média por comanda</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
