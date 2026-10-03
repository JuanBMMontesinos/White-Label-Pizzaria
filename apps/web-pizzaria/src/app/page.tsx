import Link from 'next/link';
import { OperationalNav } from '../components/OperationalNav';

export default function PizzariaDashboardPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      <OperationalNav />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-8">
        {/* Hero Banner */}
        <section className="rounded-3xl bg-gradient-to-r from-orange-950/60 via-slate-900 to-amber-950/40 border border-orange-500/30 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="relative z-10 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-xs font-bold text-emerald-400 mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Operação White-Label Ativa
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
              Portal Operacional da Pizzaria
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Painel centralizado de atendimento de balcão (PDV), gestão de produção em tempo real
              (KDS), conciliação de caixa diário e pausa instantânea de cardápio.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-6">
              <Link
                href="/caixa/pdv"
                className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold px-5 py-3 rounded-2xl text-xs shadow-lg shadow-emerald-950/50 transition-all hover:scale-105 active:scale-95"
              >
                <span className="material-symbols-outlined text-lg">point_of_sale</span>
                <span>Lançar Pedido Balcão (PDV) [F2]</span>
              </Link>

              <Link
                href="/kds"
                className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-extrabold px-5 py-3 rounded-2xl text-xs shadow-lg shadow-orange-950/50 transition-all hover:scale-105 active:scale-95"
              >
                <span className="material-symbols-outlined text-lg">local_fire_department</span>
                <span>KDS Cozinha & Forno</span>
              </Link>

              <Link
                href="/caixa/fechamento"
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold px-4 py-3 rounded-2xl text-xs transition-colors"
              >
                <span className="material-symbols-outlined text-lg">account_balance_wallet</span>
                <span>Fechamento de Caixa</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Modules Grid */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: PDV Balcão */}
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

          {/* Card 2: Fechamento de Turno */}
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

          {/* Card 3: Pausa de Cardápio */}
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
                imediata no Supabase refletida nos clientes web e mobile.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-bold text-orange-400">
              <span>Acessar Pausa de Estoque</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </div>
          </Link>
        </section>

        {/* Real-time kitchen indicator */}
        <section className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🍕</span>
              <div>
                <h3 className="font-extrabold text-white text-base">
                  Cozinha & KDS Conectados em Tempo Real
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pedidos lançados no PDV Balcão tocam alarme sonoro e entram instantaneamente na
                  esteira do KDS.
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
