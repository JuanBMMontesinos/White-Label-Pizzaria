# 🚀 Guia de Inicialização do Desenvolvedor & Agentes de IA (Getting Started)

> **Classificação**: Manual Operacional de Onboarding e Engenharia de Software  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Orquestração**: Turborepo + pnpm Workspaces  
> **Versão**: 1.0 (Fase 1 - Baseline de Produção)

---

## 📑 Sumário

1. [Visão Geral do Ambiente](#1-visão-geral-do-ambiente)
2. [Pré-requisitos de Sistema](#2-pré-requisitos-de-sistema)
3. [Instalação e Configuração Passo a Passo](#3-instalação-e-configuração-passo-a-passo)
   - 3.1 [Clonando o Repositório e Instalando Dependências](#31-clonando-o-repositório-e-instalando-dependências)
   - 3.2 [Configuração das Variáveis de Ambiente](#32-configuração-das-variáveis-de-ambiente)
4. [Provisionamento da Infraestrutura Local](#4-provisionamento-da-infraestrutura-local)
   - 4.1 [Inicialização dos Serviços Docker (Redis 7 & Mailpit)](#41-inicialização-dos-serviços-docker-redis-7--mailpit)
   - 4.2 [Inicialização do Supabase Local e Migrações](#42-inicialização-do-supabase-local-e-migrações)
   - 4.3 [Geração de Tipos TypeScript Atualizados](#43-geração-de-tipos-typescript-atualizados)
   - 4.4 [Deploy de Migrações em Ambiente Supabase Cloud](#44-deploy-de-migrações-em-ambiente-supabase-cloud)
5. [Execução em Modo de Desenvolvimento](#5-execução-em-modo-de-desenvolvimento)
   - 5.1 [Iniciando Todo o Ecossistema em Paralelo](#51-iniciando-todo-o-ecossistema-em-paralelo)
   - 5.2 [Executando Aplicações Isoladas](#52-executando-aplicações-isoladas)
   - 5.3 [Portas e URLs do Ambiente Local](#53-portas-e-urls-do-ambiente-local)
   - 5.4 [Usuários de Teste e Credenciais Pré-configuradas (Seed)](#54-usuários-de-teste-e-credenciais-pré-configuradas-seed)
6. [Scripts e Comandos do Monorepo](#6-scripts-e-comandos-do-monorepo)
7. [Diretrizes Específicas para Agentes de IA](#7-diretrizes-específicas-para-agentes-de-ia)
8. [Resolução de Problemas Comuns (Troubleshooting)](#8-resolução-de-problemas-comuns-troubleshooting)

---

## 1. Visão Geral do Ambiente

O monorepo da **Pizzaria White-Label** organiza todo o ecossistema de software em um único repositório orquestrado com **Turborepo** e **pnpm Workspaces**:

- **6 Aplicações do Monorepo**:
  - `apps/backend-api` (Porta 3333): API REST Fastify v4 & WebSockets (Catálogo, Motor de Pedidos, Split, Push Notifications, IA e Self-Healing).
  - `apps/web-client` (Porta 3000): Storefront do consumidor final (Next.js 15 App Router).
  - `apps/web-pizzaria` (Porta 3001): Painel da pizzaria: KDS (Cozinha/Forno), Balcão, Caixa (PDV), Estoque Preditivo e Gestor (Next.js 15).
  - `apps/backoffice-admin` (Porta 3002): Painel do Superadmin SaaS para onboarding de franquias, planos e governança global (Next.js 15).
  - `apps/mobile-android`: Aplicativo móvel nativo em Kotlin e Jetpack Compose com suporte a push notifications (FCM) e offline cache.
  - `apps/mobile-ios`: Aplicativo móvel nativo em Swift e SwiftUI (iOS 17+) com suporte a push notifications (APNs).
- **5 Pacotes Compartilhados**:
  - `packages/api-contracts`: Schemas Zod, DTOs tipados, contratos de push e validações RFC 7807.
  - `packages/database`: Cliente Supabase tipado, 8 migrações SQL e políticas RLS Zero-Trust.
  - `packages/design-tokens`: Tokens de cores, tipografia e espaçamentos (Web, Android Compose e iOS SwiftUI).
  - `packages/security`: Middleware Next.js com Strict CSP, Nonce dinâmico, Rate Limiting e Blind Indexing.
  - `packages/ai-engine`: Motor unificado de IA (Google Gemini 1.5 Flash para OCR de cardápios, algoritmo WMA de previsão de insumos, precificação dinâmica e triagem de erros de produção).

---

## 2. Pré-requisitos de Sistema

Antes de iniciar, certifique-se de ter os seguintes binários instalados em seu ambiente:

| Ferramenta           |     Versão Recomendada     | Finalidade                                        | Como Verificar           |
| :------------------- | :------------------------: | :------------------------------------------------ | :----------------------- |
| **Node.js**          |  `v20.x` ou `v22.x` (LTS)  | Runtime JavaScript/TypeScript                     | `node -v`                |
| **pnpm**             |     `v9.x` ou `v12.x`      | Gerenciador de pacotes rápido e determinístico    | `pnpm -v`                |
| **Docker & Compose** | `v24.x+` / Compose `v2.x+` | Contêineres de apoio (Redis 7, Mailpit, Supabase) | `docker compose version` |
| **Supabase CLI**     |         `v1.140+`          | Gerenciador de migrações e banco PostgreSQL local | `npx supabase --version` |
| **Git**              |          `v2.40+`          | Controle de versão e automação de hooks Husky     | `git --version`          |
| **JDK (Java SDK)**   |       `17.x` ou `21`       | Compilação do aplicativo móvel Android            | `javac -version`         |
| **Android Studio**   |     `Giraffe+ / Koala`     | IDE e SDK de desenvolvimento Android (Compose)    | Android Studio About     |
| **Xcode (macOS)**    |          `15.x+`           | Compilação do aplicativo móvel iOS (SwiftUI)      | `xcodebuild -version`    |

---

## 3. Instalação e Configuração Passo a Passo

### 3.1 Clonando o Repositório e Instalando Dependências

Abra seu terminal no diretório de projetos e execute:

```bash
# 1. Clonar o repositório
git clone https://github.com/JuanBMMontesinos/White-Label-Pizzaria.git
cd White-Label-Pizzaria

# 2. Instalar todas as dependências em todo o workspace
pnpm install
```

> **Nota para Agentes e Desenvolvedores**: O pnpm fará o link automático de todos os pacotes internos (`@pizzaria/api-contracts`, `@pizzaria/database`, `@pizzaria/ai-engine`, etc.) usando `workspace:*`.

---

### 3.2 Configuração das Variáveis de Ambiente

O projeto adota uma matriz centralizada de variáveis com modelo em `.env.example`. Copie o template para a raiz e para cada uma das aplicações:

```bash
# Copiar na raiz do monorepo
cp .env.example .env.local

# Copiar para as aplicações Next.js
cp .env.example apps/web-client/.env.local
cp .env.example apps/web-pizzaria/.env.local
cp .env.example apps/backoffice-admin/.env.local
```

#### Dicionário de Variáveis Críticas de Ambiente:

| Variável                           | Valor Padrão Local                                        | Descrição / Finalidade                                                    |
| :--------------------------------- | :-------------------------------------------------------- | :------------------------------------------------------------------------ |
| `NODE_ENV`                         | `development`                                             | Ambiente de execução.                                                     |
| `NEXT_PUBLIC_WEB_CLIENT_URL`       | `http://localhost:3000`                                   | URL base do portal do consumidor.                                         |
| `NEXT_PUBLIC_WEB_PIZZARIA_URL`     | `http://localhost:3001`                                   | URL base do portal da cozinha/gestor.                                     |
| `NEXT_PUBLIC_BACKOFFICE_ADMIN_URL` | `http://localhost:3002`                                   | URL base do painel superadmin.                                            |
| `NEXT_PUBLIC_SUPABASE_URL`         | `http://127.0.0.1:54321`                                  | Endpoint da API Supabase Local.                                           |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`    | `eyJh... (chave pública)`                                 | Chave anônima segura para o navegador.                                    |
| `SUPABASE_SERVICE_ROLE_KEY`        | `eyJh... (chave privada)`                                 | Chave com privilégio total (apenas para backend). **NUNCA expor na web!** |
| `DATABASE_URL`                     | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` | Conexão direta PostgreSQL para migrações.                                 |
| `REDIS_URL`                        | `redis://127.0.0.1:6379`                                  | Cache, idempotência e rate-limiting.                                      |
| `JWT_SECRET`                       | `super_secret_jwt_random_token_min_32_characters_long`    | Chave secreta de alta entropia para tokens e sessões.                     |
| `PAYMENT_WEBHOOK_SECRET`           | `whsec_dummy_webhook_secret_key`                          | Chave HMAC-SHA256 para validar webhooks de pagamento.                     |
| `GEMINI_API_KEY`                   | `AIzaSy... (chave Google GenAI)`                          | Chave de API para o Google Gemini 1.5 Flash (OCR de Cardápio).            |
| `MOCK_AI_OCR`                      | `false`                                                   | Flag para simular resposta do OCR sem consumir quota em testes locais.    |
| `FIREBASE_PROJECT_ID`              | `pizzaria-white-label`                                    | ID do projeto Firebase para despacho de Push FCM.                         |
| `FIREBASE_CLIENT_EMAIL`            | `firebase-adminsdk@...iam.gserviceaccount.com`            | E-mail da conta de serviço para o Firebase Admin SDK.                     |
| `FIREBASE_PRIVATE_KEY`             | `-----BEGIN PRIVATE KEY-----\n...`                        | Chave privada RSA para autenticação com o FCM v1.                         |
| `SELF_HEALING_GITHUB_TOKEN`        | `ghp_... (personal access token)`                         | Token com escopo de repositório para disparar o pipeline de auto-reparo.  |
| `SELF_HEALING_REPO`                | `JuanBMMontesinos/White-Label-Pizzaria`                   | Repositório alvo do dispatch do workflow de Self-Healing.                 |

---

## 4. Provisionamento da Infraestrutura Local

### 4.1 Inicialização dos Serviços Docker (Redis 7 & Mailpit)

Inicie os contêineres de Redis e do servidor SMTP de desenvolvimento (Mailpit):

```bash
# Subir Redis 7 e Mailpit em background
docker compose -f infrastructure/docker-compose.yml up -d

# Verificar se os contêineres estão em execução
docker compose -f infrastructure/docker-compose.yml ps
```

---

### 4.2 Inicialização do Supabase Local e Migrações

O ecossistema local do Supabase roda via contêineres Docker gerenciados pela CLI:

```bash
# 1. Iniciar o Supabase local (PostgreSQL, Auth GoTrue, Storage, Studio)
npx supabase start

# 2. Resetar o banco e aplicar todas as migrações e o seed de dados
npx supabase db reset
```

O comando `npx supabase db reset` executa em ordem cronológica:

1. `packages/database/supabase/migrations/00001_initial_schema.sql`: Cria as 11 tabelas fundamentais, enums (`user_role`, `order_status`, etc.), triggers e 100% das políticas de segurança RLS Zero-Trust.
2. `packages/database/supabase/migrations/00002_catalog_products_price.sql`: Normaliza o suporte a preço base em produtos do catálogo.
3. `packages/database/supabase/migrations/00003_order_engine_lifecycle.sql`: Normaliza o ciclo de vida dos pedidos para compatibilidade total com a máquina de estados FSM.
4. `packages/database/supabase/migrations/00004_payment_gateway_split.sql`: Cria as tabelas `payments` (transações e split), `processed_events` (idempotência e defesa contra replay de webhooks) e adiciona configurações de split e gateway na tabela `tenant_settings`.
5. `packages/database/supabase/migrations/00005_realtime_order_events.sql`: Cria a tabela imutável `order_status_history` e triggers para transmissão em tempo real via Supabase Realtime CDC.
6. `packages/database/supabase/migrations/00006_user_devices_and_push_notifications.sql`: Cria as tabelas `user_devices` (tokens FCM/APNs) e `notification_logs` (auditoria de push).
7. `packages/database/supabase/migrations/00007_inventory_and_stock_prediction.sql`: Cria as tabelas `inventory_items` e `stock_prediction_reports` para a esteira preditiva WMA.
8. `packages/database/supabase/migrations/00008_dynamic_pricing_and_peak_management.sql`: Adiciona coluna `products.min_cost_price` e cria tabelas `dynamic_pricing_configs` e `dynamic_pricing_events`.
9. `packages/database/supabase/seed.sql`: Popula dados realistas de 3 pizzarias ("Bella Napoli", "Fornalha Mineira" e "Don Corleone"), categorias, produtos, pizzas, insumos e contas de teste.

---

### 4.3 Geração de Tipos TypeScript Atualizados

Sempre que uma migração for criada ou modificada no schema SQL, regenere os tipos do TypeScript para manter tipagem ponta a ponta no cliente:

```bash
# Extrai o esquema tipado direto do banco local para o pacote database
npx supabase gen types typescript --local > packages/database/src/types.ts

# Compilar os pacotes compartilhados
pnpm build
```

---

### 4.4 Deploy de Migrações em Ambiente Supabase Cloud

Para aplicar as migrações em um projeto hospedado no Supabase Cloud (Staging ou Produção):

```bash
# 1. Realizar login na CLI do Supabase (uma única vez)
npx supabase login

# 2. Vincular o repositório local ao projeto remoto na nuvem
npx supabase link --project-ref <SEU_PROJECT_REF_ID>

# 3. Aplicar as migrações pendentes em produção
npx supabase db push

# 4. Validar as regras de RLS e integridade de schema na nuvem
npx supabase db lint
```

---

## 5. Execução em Modo de Desenvolvimento

### 5.1 Iniciando Todo o Ecossistema em Paralelo

Com o Docker e o Supabase em execução, suba todas as aplicações com um único comando orquestrado via Turborepo:

```bash
pnpm dev
```

Este comando inicia em paralelo com hot-reload ativo:

- `@pizzaria/web-client` na porta `3000`
- `@pizzaria/web-pizzaria` na porta `3001`
- `@pizzaria/backoffice-admin` na porta `3002`

---

### 5.2 Executando Aplicações Isoladas

Se desejar trabalhar em apenas uma parte específica da plataforma:

```bash
# Executar apenas o Web Client do Consumidor
pnpm --filter @pizzaria/web-client dev

# Executar apenas o Painel da Cozinha / Loja
pnpm --filter @pizzaria/web-pizzaria dev

# Executar apenas o Backoffice Superadmin
pnpm --filter @pizzaria/backoffice-admin dev
```

---

### 5.3 Portas e URLs do Ambiente Local

| Serviço                  | URL de Acesso                                    | Descrição                                         |
| :----------------------- | :----------------------------------------------- | :------------------------------------------------ |
| **Backend API Core**     | [http://localhost:3333](http://localhost:3333)   | API REST Fastify v4, WebSockets e Webhooks.       |
| **Web Client**           | [http://localhost:3000](http://localhost:3000)   | Loja e cardápio do consumidor final.              |
| **Web Pizzaria (KDS)**   | [http://localhost:3001](http://localhost:3001)   | Tela de Cozinha (Forno/Bancada), Caixa e PDV.     |
| **Backoffice Admin**     | [http://localhost:3002](http://localhost:3002)   | Superadmin SaaS, franquias e relatórios.          |
| **Supabase Studio**      | [http://localhost:54323](http://localhost:54323) | Painel visual para consultar tabelas, Auth e RLS. |
| **Supabase API Gateway** | [http://localhost:54321](http://localhost:54321) | Endpoint REST PostgREST e Auth GoTrue.            |
| **PostgreSQL Direto**    | `127.0.0.1:54322`                                | Acesso direto via DBeaver, psql ou DataGrip.      |
| **Mailpit Web UI**       | [http://localhost:8025](http://localhost:8025)   | Visualização de e-mails transacionais enviados.   |
| **Redis In-Memory**      | `127.0.0.1:6379`                                 | Cache e rate limiting.                            |

---

### 5.4 Usuários de Teste e Credenciais Pré-configuradas (Seed)

O arquivo `seed.sql` pré-configura as seguintes credenciais operacionais:

> 🔑 **Senha Padrão para TODOS os Usuários de Teste**: `Pizzaria@2026!`

| E-mail                         | Papel (`role`) | Tenant Vinculado      | Acesso / Permissões                                           |
| :----------------------------- | :------------- | :-------------------- | :------------------------------------------------------------ |
| `admin@pizzaria.com.br`        | `superadmin`   | Global (`NULL`)       | Acesso irrestrito a todos os tenants e ao `backoffice-admin`. |
| `gestor@bellanapoli.com.br`    | `tenant_admin` | Pizzaria Bella Napoli | Gestão do cardápio, horários e equipe da Bella Napoli.        |
| `cozinha@bellanapoli.com.br`   | `kitchen`      | Pizzaria Bella Napoli | Acesso à tela de Cozinha (KDS) para mudar pedidos para forno. |
| `motoboy@bellanapoli.com.br`   | `courier`      | Pizzaria Bella Napoli | Acesso aos pedidos despachados para rota de entrega.          |
| `atendente@bellanapoli.com.br` | `attendant`    | Pizzaria Bella Napoli | Lançamento de pedidos balcão e gestão do caixa da loja.       |
| `cliente@gmail.com`            | `customer`     | Pizzaria Bella Napoli | Consumidor com histórico de pedidos pré-carregados.           |

---

## 6. Scripts e Comandos do Monorepo

| Comando                                              | Descrição                                                                               |
| :--------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| `pnpm dev`                                           | Inicia todos os apps em desenvolvimento com Turborepo.                                  |
| `pnpm build`                                         | Gera bundles de produção de todos os pacotes e aplicações (10 workspaces).              |
| `pnpm type-check`                                    | Executa validação estrita de tipos TypeScript (`tsc --noEmit`) em todo o monorepo.      |
| `pnpm lint`                                          | Analisa todo o código com ESLint e regras de cibersegurança (`eslint-plugin-security`). |
| `pnpm lint:fix`                                      | Corrige problemas automáticos de formatação e linting.                                  |
| `pnpm test`                                          | Executa a suíte de testes unitários e de integração (Vitest).                           |
| `pnpm test:e2e`                                      | Executa a suíte de testes End-to-End com Playwright (modo headless).                    |
| `pnpm test:e2e:ui`                                   | Executa a suíte E2E com o painel gráfico interativo do Playwright.                      |
| `pnpm format`                                        | Formata o código com Prettier em conformidade com o padrão do projeto.                  |
| `pnpm format:check`                                  | Verifica se algum arquivo viola o padrão do Prettier.                                   |
| `pnpm security:audit`                                | Executa auditoria de vulnerabilidades de dependências (`pnpm audit`).                   |
| `pnpm ai:self-heal`                                  | Dispara localmente o agente autônomo de autocorreção de bugs via IA.                    |
| `pnpm --filter @pizzaria/ai-engine test`             | Executa a suíte completa de testes unitários do motor de IA (OCR, WMA e Self-Healing).  |
| `cd apps/mobile-android && ./gradlew assembleDebug`  | Compila o APK de desenvolvimento Android (Compose).                                     |
| `cd apps/mobile-ios && xcodebuild -scheme MobileApp` | Compila o projeto nativo iOS para simulador ou dispositivo.                             |
| `pnpm clean`                                         | Limpa diretórios `.next`, `dist` e caches temporários.                                  |

---

## 7. Diretrizes Específicas para Agentes de IA

Ao atuar como desenvolvedor ou arquiteto autônomo neste repositório, você **DEVE** seguir rigorosamente as regras abaixo:

1. **Uso dos Pacotes Internos**:
   - Sempre importe contratos e schemas através de `@pizzaria/api-contracts`.
   - Sempre utilize os utilitários de sanitização, headers e rate-limiting de `@pizzaria/security`.
   - Nunca instale dependências redundantes dentro de `apps/*` que já existam nos pacotes compartilhados.
2. **PostgreSQL RLS Zero-Trust é Sagrado**:
   - Qualquer nova tabela criada DEVE conter `ALTER TABLE public.nova_tabela ENABLE ROW LEVEL SECURITY;`.
   - Toda consulta no cliente do navegador DEVE passar por RLS.
   - NUNCA utilize `createAdminClient` no frontend ou em rotas públicas. O cliente admin com `SUPABASE_SERVICE_ROLE_KEY` é de uso exclusivo de rotas de webhook e tarefas cron do backend.
3. **Validação de Código Obrigatória**:
   - Antes de concluir qualquer tarefa, execute `pnpm type-check` e `pnpm lint` para garantir que nenhuma regressão foi introduzida.
4. **Idempotência em Operações Críticas**:
   - Mutações que criam pedidos ou transações financeiras devem validar `X-Idempotency-Key` com o `IdempotencyValidator`.

---

## 8. Resolução de Problemas Comuns (Troubleshooting)

### Problema 1: Portas já em uso (3000, 3001, 3002 ou 54321)

- **Sintoma**: Erro `listen EADDRINUSE: address already in use :::3000`.
- **Solução**: Localize o processo que está ocupando a porta e encerre-o:
  - Windows PowerShell:
    ```powershell
    Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess | Stop-Process -Force
    ```
  - Linux / macOS:
    ```bash
    kill -9 $(lsof -ti:3000)
    ```

### Problema 2: Consultas no Supabase retornando array vazio `[]`

- **Sintoma**: O código executa `supabase.from('orders').select('*')` e não retorna nenhum registro, apesar de existirem dados no banco.
- **Causa**: O **Row Level Security (RLS)** está bloqueando o acesso porque o usuário não está autenticado ou pertence a outro `tenant_id`.
- **Solução**: Faça login como `cliente@gmail.com` ou `gestor@bellanapoli.com.br`, ou passe o token Bearer no cabeçalho `Authorization`.

### Problema 3: Docker Daemon não está rodando

- **Sintoma**: `npx supabase start` falha com `Cannot connect to the Docker daemon`.
- **Solução**: Certifique-se de que o Docker Desktop ou o serviço `dockerd` está ativo no seu sistema operacional antes de rodar os comandos do Supabase.

### Problema 4: Falha de compilação com erro de tipagem no `@pizzaria/database`

- **Sintoma**: TypeScript reclama de propriedades inexistentes ao consultar o cliente Supabase.
- **Solução**: Regenere os tipos a partir do schema atualizado:
  ```bash
  npx supabase gen types typescript --local > packages/database/src/types.ts
  pnpm build
  ```
