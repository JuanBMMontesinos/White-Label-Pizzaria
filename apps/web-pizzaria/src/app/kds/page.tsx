import { Card, CardHeader, CardTitle, CardContent, Badge, Button } from '@pizzaria/ui';

export default function KDSPage() {
  return (
    <main className="min-h-screen p-6 bg-background-light dark:bg-background-dark font-body">
      <header className="flex flex-col justify-between gap-4 border-b border-border-light dark:border-border-dark pb-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold text-text-main-light dark:text-text-main-dark">
              🔥 Sistema de Exibição de Cozinha (KDS)
            </h1>
            <Badge variant="preparing" size="md" dot>
              Forno Ativo
            </Badge>
          </div>
          <p className="mt-1 text-sm text-text-sec-light dark:text-text-sec-dark">
            Fila de preparação de pedidos e controle de tempos de fornada em tempo real
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm">
            Filtro: Todas as Comandas
          </Button>
          <Button variant="primary" size="sm">
            + Nova Comanda
          </Button>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card variant="default">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Comanda #1042</CardTitle>
              <Badge variant="pending" size="sm" dot>
                Recebido
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-semibold">1x Pizza Margherita (Grande)</p>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1">
              Obs: Borda recheada de catupiry
            </p>
            <div className="mt-4 pt-3 border-t border-border-light dark:border-border-dark flex justify-between items-center">
              <span className="text-xs text-text-muted-light dark:text-text-muted-dark">
                Tempo: 4 min
              </span>
              <Button variant="primary" size="sm">
                Iniciar Preparo
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Comanda #1041</CardTitle>
              <Badge variant="preparing" size="sm" dot>
                No Forno
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-semibold">1x Pizza Calabresa Especial (Média)</p>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1">
              Obs: Sem cebola
            </p>
            <div className="mt-4 pt-3 border-t border-border-light dark:border-border-dark flex justify-between items-center">
              <span className="text-xs text-text-muted-light dark:text-text-muted-dark">
                Tempo: 12 min
              </span>
              <Button variant="outline" size="sm">
                Despachar
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Comanda #1040</CardTitle>
              <Badge variant="in-transit" size="sm">
                Pronto / Despacho
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-semibold">2x Pizza Quatro Queijos (Família)</p>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1">
              Entregador: Carlos Santos
            </p>
            <div className="mt-4 pt-3 border-t border-border-light dark:border-border-dark flex justify-between items-center">
              <span className="text-xs text-text-muted-light dark:text-text-muted-dark">
                Aguardando coleta
              </span>
              <Badge variant="delivered" size="sm">
                Concluído
              </Badge>
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
