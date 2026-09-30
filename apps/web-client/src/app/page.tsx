export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <div className="max-w-2xl rounded-2xl bg-[var(--color-surface)] p-8 shadow-xl border border-[var(--color-border)]">
        <span className="inline-block rounded-full bg-[var(--color-brand-primary-subtle)] px-4 py-1.5 text-sm font-semibold text-[var(--color-brand-primary)]">
          🍕 Forno a Lenha & Massa Artesanal
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-[var(--color-text-main)] sm:text-5xl">
          Pizzaria Bella Napoli
        </h1>
        <p className="mt-4 text-lg text-[var(--color-text-secondary)]">
          Experimente a melhor pizza com ingredientes selecionados, entregue quente e rápida na sua
          porta.
        </p>
        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:justify-center">
          <a
            href="#cardapio"
            className="rounded-xl bg-[var(--color-brand-primary)] px-6 py-3 font-semibold text-white shadow-lg transition hover:bg-[var(--color-brand-primary-dark)]"
          >
            Ver Cardápio Completo
          </a>
          <a
            href="#pedidos"
            className="rounded-xl border border-[var(--color-border)] px-6 py-3 font-semibold text-[var(--color-text-main)] transition hover:bg-[var(--color-surface-subtle)]"
          >
            Acompanhar Pedido
          </a>
        </div>
      </div>
    </main>
  );
}
