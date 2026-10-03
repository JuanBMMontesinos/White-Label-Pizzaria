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

function SuperadminLoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') || '/';
  const errorCode = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(
    errorCode === 'unauthorized_superadmin'
      ? 'Acesso restrito exclusivamente a Superadministradores do ecossistema.'
      : errorCode === 'forbidden'
        ? 'Acesso negado para este perfil de usuário.'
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
        setErrorMessage(error.message || 'Falha na autenticação do superadmin.');
        setIsLoading(false);
        return;
      }

      window.location.href = redirectTo;
    } catch {
      setErrorMessage('Erro inesperado de comunicação com o servidor de autenticação.');
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md p-8 shadow-card border-border-light dark:border-border-dark">
      <div className="flex justify-center mb-4">
        <Badge variant="error" size="md">
          🛡️ Superadmin & Executivo
        </Badge>
      </div>

      <CardHeader className="text-center mb-6">
        <CardTitle className="text-2xl font-extrabold text-text-main-light dark:text-text-main-dark">
          Painel Central Superadmin
        </CardTitle>
        <CardDescription className="text-text-sec-light dark:text-text-sec-dark mt-1">
          Acesso de alta segurança com MFA e auditoria contínua de acessos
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
            label="E-mail de Administrador"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="superadmin@pizzaria.com"
          />

          <Input
            label="Chave Secreta / Senha"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
          />

          <CardFooter className="pt-2 px-0 pb-0 border-t-0 mt-2 flex flex-col gap-3">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              isLoading={isLoading}
            >
              Autenticar com Perfil Superadmin
            </Button>

            {process.env.NODE_ENV === 'development' && (
              <div className="w-full pt-3 border-t border-dashed border-border-light dark:border-border-dark flex flex-col gap-2">
                <p className="text-xs text-center text-text-sec-light dark:text-text-sec-dark font-medium">
                  ⚡ Ambiente de Testes & Avaliação
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    document.cookie = 'superadmin_dev_mode=true; path=/; max-age=86400';
                    window.location.href = redirectTo === '/' ? '/dashboard' : redirectTo;
                  }}
                  className="w-full text-xs font-semibold"
                >
                  Entrar Imediatamente como Superadmin (Dev)
                </Button>
              </div>
            )}
          </CardFooter>
        </form>
      </CardContent>
    </Card>
  );
}

export default function SuperadminLoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark font-body">
      <Suspense fallback={<div className="text-sm font-semibold">Carregando formulário...</div>}>
        <SuperadminLoginForm />
      </Suspense>
    </main>
  );
}
