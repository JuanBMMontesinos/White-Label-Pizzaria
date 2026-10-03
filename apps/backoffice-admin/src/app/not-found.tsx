import Link from 'next/link';
import { Button } from '@pizzaria/ui';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-background-light dark:bg-background-dark font-body">
      <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center text-3xl mb-4">
        🍕
      </div>
      <h1 className="text-4xl font-extrabold text-text-main-light dark:text-text-main-dark mb-2">
        404 - Página Não Encontrada
      </h1>
      <p className="text-sm text-text-sec-light dark:text-text-sec-dark max-w-md mb-6">
        A página que você está procurando não existe ou foi movida no painel master.
      </p>
      <Link href="/dashboard">
        <Button variant="primary" size="md">
          Voltar ao Dashboard Executivo
        </Button>
      </Link>
    </div>
  );
}
