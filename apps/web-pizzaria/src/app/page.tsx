import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent, Badge, Button } from '@pizzaria/ui';

export default function PizzariaDashboardPage() {
  return (
    <main className="min-h-screen p-6 bg-background-light dark:bg-background-dark font-body">
      <header className="flex flex-col justify-between gap-4 border-b border-border-light dark:border-border-dark pb-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold text-text-main-light dark:text-text-main-dark">
              🍕 Painel da Pizzaria - Cozinha & Forno
            </h1>
            <Badge variant="success" size="md" dot>
              Forno Ativo & Conectado
            </Badge>
          </div>
          <p className="mt-1 text-sm text-text-sec-light dark:text-text-sec-dark">
            Gerenciamento em tempo real de comandas, produção e despacho
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/kds">
            <Button variant="primary" size="md">
              Acessar KDS Cozinha
            </Button>
          </Link>
          <Link href="/caixa">
            <Button variant="secondary" size="md">
              Caixa
            </Button>
          </Link>
          <Link href="/cardapio">
            <Button variant="outline" size="md">
              Cardápio
            </Button>
          </Link>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-4">
        <Card variant="default">
          <CardHeader>
            <CardTitle>Novos / Pendentes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-order-pending">3</p>
            <Badge variant="pending" size="sm" className="mt-3">
              Aguardando confirmação
            </Badge>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <CardTitle>No Forno / Preparando</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-primary">5</p>
            <Badge variant="preparing" size="sm" className="mt-3">
              Tempo médio: 14 min
            </Badge>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <CardTitle>Em Rota / Despachados</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-purple-600">2</p>
            <Badge variant="in-transit" size="sm" className="mt-3">
              2 motoboys ativos
            </Badge>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <CardTitle>Entregues Hoje</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-emerald-600">42</p>
            <Badge variant="delivered" size="sm" className="mt-3">
              100% no prazo
            </Badge>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
