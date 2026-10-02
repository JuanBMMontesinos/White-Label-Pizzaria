'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Button,
  Badge,
} from '@pizzaria/ui';
import { createClient } from '../../lib/supabase/client';

function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') || '/kds';
  const errorCode = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(
    errorCode === 'unauthorized_role'
      ? 'Seu usuário não possui permissão para acessar o painel operacional da pizzaria.'
      : errorCode === 'forbidden'
        ? 'Acesso negado. Faça login com uma conta autorizada.'
        : '',
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrorMessage(error.message || 'Falha ao autenticar.');
        setIsLoading(false);
        return;
      }

      window.location.href = redirectTo;
    } catch {
      setErrorMessage('Erro inesperado de comunicação com o servidor.');
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md p-8 shadow-card border-border-light dark:border-border-dark">
      <div className="flex justify-center mb-4">
        <Badge variant="primary" size="md">
          🍕 Painel da Operação & Cozinha
        </Badge>
      </div>

      <CardHeader className="text-center mb-6">
        <CardTitle className="text-2xl font-extrabold text-text-main-light dark:text-text-main-dark">
          Login Operacional
        </CardTitle>
        <CardDescription className="text-text-sec-light dark:text-text-sec-dark mt-1">
          Acesso restrito para gerentes, cozinha (KDS) e atendentes
        </CardDescription>
      </CardHeader>

      <CardContent>
        {errorMessage && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="E-mail Corporativo"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="operador@pizzaria.com"
          />

          <Input
            label="Senha de Acesso"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />

          <CardFooter className="pt-2 px-0 pb-0 border-t-0 mt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              isLoading={isLoading}
            >
              Entrar no Painel
            </Button>
          </CardFooter>
        </form>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark">
      <Suspense fallback={<div className="text-sm font-semibold">Carregando formulário...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
