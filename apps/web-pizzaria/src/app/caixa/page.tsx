import { Card, CardHeader, CardTitle, CardContent, Badge, Button } from '@pizzaria/ui';

export default function CaixaPage() {
  return (
    <main className="min-h-screen p-6 bg-background-light dark:bg-background-dark font-body">
      <header className="flex flex-col justify-between gap-4 border-b border-border-light dark:border-border-dark pb-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold text-text-main-light dark:text-text-main-dark">
              💰 Caixa & Fechamento de Turno
            </h1>
            <Badge variant="success" size="md" dot>
              Caixa Aberto
            </Badge>
          </div>
          <p className="mt-1 text-sm text-text-sec-light dark:text-text-sec-dark">
            Registro de sangrias, recebimentos em dinheiro/PIX e conferência financeira
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm">
            Sangria / Suprimento
          </Button>
          <Button variant="danger" size="sm">
            Fechar Turno
          </Button>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card variant="default">
          <CardHeader>
            <CardTitle>Saldo em Dinheiro</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-text-main-light dark:text-text-main-dark">
              R$ 840,00
            </p>
            <span className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1 inline-block">
              Fundo de troco: R$ 200,00
            </span>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <CardTitle>Total PIX</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-emerald-600">R$ 2.150,00</p>
            <span className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1 inline-block">
              34 transações confirmadas
            </span>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <CardTitle>Total Cartão (POS / Link)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-sky-600">R$ 3.420,00</p>
            <span className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1 inline-block">
              Débito e Crédito integrados
            </span>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
