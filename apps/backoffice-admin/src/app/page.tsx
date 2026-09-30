export default function BackofficeAdminPage() {
  return (
    <main className="min-h-screen p-8">
      <header className="border-b border-[var(--color-border)] pb-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-extrabold text-[var(--color-text-main)]">
              🛡️ Backoffice Executivo & Superadmin
            </h1>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Controle de franquias, faturamento, auditoria de segurança e métricas do ecossistema
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
              Ambiente Seguro (DevSecOps)
            </span>
          </div>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Volume de Vendas (Hoje)
          </h2>
          <p className="mt-2 text-3xl font-extrabold text-[var(--color-text-main)]">R$ 14.850,00</p>
          <span className="mt-2 inline-block text-xs font-medium text-emerald-600">
            ↑ +18.4% em relação a ontem
          </span>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Franquias Ativas
          </h2>
          <p className="mt-2 text-3xl font-extrabold text-[var(--color-brand-primary)]">
            8 Unidades
          </p>
          <span className="mt-2 inline-block text-xs font-medium text-[var(--color-text-secondary)]">
            100% de disponibilidade
          </span>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Total de Pedidos Mês
          </h2>
          <p className="mt-2 text-3xl font-extrabold text-blue-600">3.412</p>
          <span className="mt-2 inline-block text-xs font-medium text-blue-600">
            Ticket médio: R$ 86,50
          </span>
        </div>
      </section>
    </main>
  );
}
