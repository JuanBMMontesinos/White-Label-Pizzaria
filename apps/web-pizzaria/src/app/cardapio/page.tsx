import { Card, CardHeader, CardTitle, CardContent, Badge, Button } from '@pizzaria/ui';

export default function CardapioPage() {
  return (
    <main className="min-h-screen p-6 bg-background-light dark:bg-background-dark font-body">
      <header className="flex flex-col justify-between gap-4 border-b border-border-light dark:border-border-dark pb-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold text-text-main-light dark:text-text-main-dark">
              📋 Gestão de Cardápio & Estoque
            </h1>
            <Badge variant="primary" size="md">
              24 Itens Ativos
            </Badge>
          </div>
          <p className="mt-1 text-sm text-text-sec-light dark:text-text-sec-dark">
            Ative, pause ou ajuste preços e ingredientes dos produtos da sua unidade
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm">
            Categorias
          </Button>
          <Button variant="primary" size="sm">
            + Novo Produto
          </Button>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card variant="default">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Margherita Clássica</CardTitle>
              <Badge variant="success" size="sm">
                Disponível
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
              Molho pelati San Marzano, mozzarella fior di latte, manjericão fresco e azeite
              extravirgem.
            </p>
            <div className="mt-4 flex justify-between items-center">
              <span className="text-base font-bold text-text-main-light dark:text-text-main-dark">
                R$ 58,00
              </span>
              <Button variant="outline" size="sm">
                Pausar Item
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Calabresa com Cebola Roxa</CardTitle>
              <Badge variant="success" size="sm">
                Disponível
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
              Calabresa artesanal curada, cebola roxa caramelizada e azeitonas pretas azapa.
            </p>
            <div className="mt-4 flex justify-between items-center">
              <span className="text-base font-bold text-text-main-light dark:text-text-main-dark">
                R$ 54,00
              </span>
              <Button variant="outline" size="sm">
                Pausar Item
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Burrata com Pesto</CardTitle>
              <Badge variant="warning" size="sm">
                Estoque Baixo
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
              Burrata fresca de búfala inteira, pesto de manjericão genovês e tomate cereja
              confitado.
            </p>
            <div className="mt-4 flex justify-between items-center">
              <span className="text-base font-bold text-text-main-light dark:text-text-main-dark">
                R$ 68,00
              </span>
              <Button variant="outline" size="sm">
                Editar
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
