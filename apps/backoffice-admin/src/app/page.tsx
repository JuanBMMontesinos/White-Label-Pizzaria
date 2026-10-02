import { Card, CardHeader, CardTitle, CardContent, Badge, Button } from '@pizzaria/ui';

export default function BackofficeAdminPage() {
  return (
    <main className="min-h-screen p-8 bg-background-light dark:bg-background-dark font-body">
      <header className="border-b border-border-light dark:border-border-dark pb-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-extrabold text-text-main-light dark:text-text-main-dark">
                🛡️ Backoffice Executivo & Superadmin
              </h1>
              <Badge variant="success" size="md" dot>
                Produção Ativa
              </Badge>
            </div>
            <p className="mt-1 text-sm text-text-sec-light dark:text-text-sec-dark">
              Controle de franquias, faturamento, auditoria de segurança e métricas do ecossistema
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm">
              Logs de Auditoria
            </Button>
            <Button variant="primary" size="sm">
              + Nova Franquia
            </Button>
          </div>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card variant="default">
          <CardHeader>
            <CardTitle>Volume de Vendas (Hoje)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-text-main-light dark:text-text-main-dark">
              R$ 14.850,00
            </p>
            <Badge variant="success" size="sm" className="mt-3">
              ↑ +18.4% vs ontem
            </Badge>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <CardTitle>Franquias Ativas</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-primary">8 Unidades</p>
            <Badge variant="info" size="sm" className="mt-3">
              100% de disponibilidade
            </Badge>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <CardTitle>Total de Pedidos Mês</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-sky-600">3.412</p>
            <Badge variant="primary" size="sm" className="mt-3">
              Ticket médio: R$ 86,50
            </Badge>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
