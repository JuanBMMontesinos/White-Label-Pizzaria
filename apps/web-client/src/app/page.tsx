import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@pizzaria/ui';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center bg-background-light dark:bg-background-dark font-body">
      <Card className="max-w-2xl w-full p-8 shadow-card border-border-light dark:border-border-dark">
        <div className="flex justify-center mb-4">
          <Badge variant="primary" size="md" dot>
            🍕 Forno a Lenha & Massa Artesanal
          </Badge>
        </div>

        <CardHeader className="text-center mb-6">
          <CardTitle className="text-4xl font-extrabold tracking-tight text-text-main-light dark:text-text-main-dark sm:text-5xl font-display">
            Pizzaria Bella Napoli
          </CardTitle>
          <CardDescription className="mt-4 text-base text-text-sec-light dark:text-text-sec-dark max-w-lg mx-auto">
            Experimente a autêntica pizza artesanal com fermentação natural de 48h, ingredientes
            selecionados e entrega super rápida.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="flex flex-col gap-4 sm:flex-row sm:justify-center mt-4">
            <Button variant="primary" size="lg">
              Ver Cardápio Completo
            </Button>
            <Button variant="secondary" size="lg">
              Acompanhar Pedido
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
