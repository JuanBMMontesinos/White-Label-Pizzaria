# 🍕 Backend API Core - Pizzaria White-Label Monorepo

Serviço de alta performance desenvolvido com **Node.js 20+**, **Fastify**, **TypeScript estrito** e **Supabase (PostgreSQL + Auth + RLS)**, projetado especificamente para suportar picos de pedidos durante fins de semana.

---

## 🏛️ Arquitetura em Camadas (Clean Architecture)

```
apps/backend-api/
├── src/
│   ├── config/             # Validação de variáveis de ambiente com Zod (env.ts)
│   ├── types/              # Tipagens de domínio, FastifyRequest augmentation e contextos
│   ├── lib/                # Singletons e clientes utilitários:
│   │   ├── supabase.ts     # Supabase Admin (Service Role) e Authenticated Client (RLS)
│   │   ├── logger.ts       # Pino estruturado com sanitização/redação de PII e senhas
│   │   └── errors.ts       # Hierarquia AppError e formatação RFC 7807 (Problem Details)
│   ├── repositories/       # Acesso a dados e queries Supabase (com cache em memória TTL)
│   │   ├── tenant.repository.ts
│   │   ├── auth.repository.ts
│   │   └── health.repository.ts
│   ├── services/           # Regras puras de negócio e orquestração
│   │   ├── tenant.service.ts
│   │   ├── auth.service.ts
│   │   └── health.service.ts
│   ├── middlewares/        # Interceptadores e guards de segurança
│   │   ├── tenant-resolver.ts  # Resolução via X-Tenant-Slug ou subdomínio
│   │   ├── auth-guard.ts       # Validação JWT Supabase e isolamento de tenant
│   │   ├── error-handler.ts    # Captura global RFC 7807 (sem vazamento de stack em prod)
│   │   ├── rate-limit.ts       # Limitador de taxa isolado por IP e Tenant
│   │   └── security.ts         # Helmet e CORS com whitelist dinâmica de subdomínios
│   ├── controllers/        # Recepção HTTP, parsing e mapeamento de status
│   │   ├── health.controller.ts
│   │   ├── tenant.controller.ts
│   │   └── auth.controller.ts
│   ├── routes/             # Definição e registro modular de rotas
│   ├── app.ts              # Fábrica da aplicação Fastify (plugins, hooks, decorators)
│   └── server.ts           # Bootstrap do servidor e graceful shutdown (SIGINT/SIGTERM)
└── test/                   # Testes automatizados com fastify.inject() e node:test
```

---

## 🛡️ Middlewares de Segurança & Multi-Tenancy

### 1. `tenantResolver`

- Detecta o tenant através do cabeçalho `X-Tenant-Slug` ou do subdomínio da requisição (`bella-napoli.pizzaria.com.br`).
- Valida a existência do tenant e se está **ativo** (`active === true`).
- Injeta o objeto `req.tenant` no contexto da requisição Fastify.
- Se o tenant estiver inativo ou bloqueado por inadimplência/manutenção, retorna **HTTP 403 Forbidden** com RFC 7807.
- Implementa **cache em memória com TTL de 60 segundos** para garantir tempos de resposta sub-milissegundo durante picos de pedidos.

### 2. `authGuard`

- Valida o Bearer JWT do **Supabase Auth** no cabeçalho `Authorization`.
- Recupera o perfil e papel (`role`) na tabela `profiles`.
- **Isolamento Estrito Multi-Tenant**: Garante que `req.user.tenantId === req.tenant.id`. Caso um usuário de uma loja tente acessar recursos de outra, a requisição é sumariamente bloqueada com **HTTP 403 Forbidden**. Usuários com papel `superadmin` possuem acesso global concedido.
- Injeta `req.user` e instancia o cliente `req.supabase` configurado com o token do usuário para respeitar **Row Level Security (RLS)** do PostgreSQL.

### 3. `errorHandler` (RFC 7807 Problem Details)

- Todas as exceções e erros de validação (Zod) são serializados no formato `application/problem+json`:

```json
{
  "type": "https://api.pizzaria.com/errors/validation-error",
  "title": "Validation Error",
  "status": 422,
  "detail": "Um ou mais campos da requisição falharam na validação.",
  "code": "VALIDATION_FAILED",
  "instance": "/api/v1/auth/login",
  "invalidParams": [
    { "name": "email", "reason": "E-mail informado é inválido", "code": "invalid_string" }
  ],
  "timestamp": "2026-10-01T23:00:00.000Z"
}
```

- Em ambiente de produção (`NODE_ENV=production`), `stack traces` e mensagens de erro internas são omitidos.

### 4. `helmet` & `cors`

- Cabeçalhos de segurança obrigatórios (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, CSP estrito).
- Whitelist dinâmica de CORS aceitando domínios locais e subdomínios `*.pizzaria.com.br`.

---

## 🩺 Healthcheck & Métricas

Rota `GET /health`:

```json
{
  "status": "healthy",
  "timestamp": "2026-10-01T23:08:37.000Z",
  "uptimeSeconds": 142,
  "environment": "development",
  "nodeVersion": "v24.19.0",
  "database": {
    "status": "up",
    "latencyMs": 12
  },
  "memory": {
    "rssMb": 85.34,
    "heapTotalMb": 45.12,
    "heapUsedMb": 28.67,
    "externalMb": 4.12,
    "heapUsedPercentage": 63.54
  }
}
```

---

## 🚀 Comandos Turborepo

No diretório raiz ou dentro de `apps/backend-api`:

```bash
# Executa servidor de desenvolvimento com hot-reload (tsx watch)
pnpm --filter @pizzaria/backend-api dev

# Compila o projeto TypeScript para dist/
pnpm --filter @pizzaria/backend-api build

# Executa os testes automatizados
pnpm --filter @pizzaria/backend-api test

# Verificação estrita de tipagem
pnpm --filter @pizzaria/backend-api type-check
```
