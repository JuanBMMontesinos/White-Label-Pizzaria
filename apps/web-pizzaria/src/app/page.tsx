export default function PizzariaDashboardPage() {
  return (
    <main className="min-h-screen p-6">
      <header className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-[var(--color-text-main)]">
            🍕 Painel da Pizzaria - Cozinha & Forno
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Gerenciamento em tempo real de comandas, produção e despacho
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
            <span className="h-2 w-2 rounded-full bg-green-600 animate-pulse"></span>
            Forno Ativo & Conectado
          </span>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-4">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
          <span className="text-sm font-medium text-[var(--color-text-secondary)]">
            Novos / Pendentes
          </span>
          <p className="mt-2 text-3xl font-bold text-blue-600">3</p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
          <span className="text-sm font-medium text-[var(--color-text-secondary)]">
            No Forno / Preparando
          </span>
          <p className="mt-2 text-3xl font-bold text-[var(--color-brand-primary)]">5</p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
          <span className="text-sm font-medium text-[var(--color-text-secondary)]">
            Em Rota / Despachados
          </span>
          <p className="mt-2 text-3xl font-bold text-purple-600">2</p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
          <span className="text-sm font-medium text-[var(--color-text-secondary)]">
            Entregues Hoje
          </span>
          <p className="mt-2 text-3xl font-bold text-green-600">42</p>
        </div>
      </section>
    </main>
  );
}
