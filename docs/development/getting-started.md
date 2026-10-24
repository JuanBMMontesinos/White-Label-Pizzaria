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
9. `packages/database/supabase/migrations/00009_tenant_customers_and_oauth_fix.sql`: Cria a tabela `public.tenant_customers` com isolamento por `tenant_id` para clientes OAuth/PKCE.
10. `packages/database/supabase/migrations/00010_operational_rbac_and_teste_seed.sql`: Atualiza políticas RLS operacionais (`kitchen`, `courier`, `attendant`) em `orders`, `order_items`, `products`, `pizza_sizes` e `pizza_flavors` e provisiona os usuários e catálogo da **Pizzaria Teste**.
11. `packages/database/supabase/migrations/00011_pizza_crusts_and_pricing_sync.sql`: Cria tabela `public.pizza_crusts` (bordas recheadas com precificação por tamanho e tenant) e vincula bordas selecionadas ao motor de pedidos.
12. `packages/database/supabase/migrations/00012_dynamic_pricing_storefront_integration.sql`: Integra as regras de precificação dinâmica e modulação de picos aos endpoints e componentes da vitrine do consumidor (`web-client`).
13. `packages/database/supabase/migrations/00013_inventory_movements_and_manual_entry.sql`: Cria a tabela `public.inventory_movements` (livro-razão/ledger de auditoria imutável), políticas RLS Zero-Trust e seed estruturado de BOM de insumos operacionais.
14. `packages/database/supabase/migrations/00014_nfe_import_and_movement_keys.sql`: Estende o livro-razão com referências fiscais (`nfe_key`, `invoice_number`) e cria a tabela `public.nfe_imports` com constraint única anti-duplicidade `(tenant_id, nfe_key)`.
15. `packages/database/supabase/seed.sql`: Popula dados realistas das 3 pizzarias ("Forneria Napoletana Artesanal LTDA", "Don Corleone Pizzaria Gourmet ME" e "Pizzaria Teste"), categorias, tamanhos, sabores, produtos, insumos e contas operacionais/clientes.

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

### 4.5 Publicação Multi-Tenant na Vercel (`web-client` e `web-pizzaria`)

As duas aplicações front-end multi-tenant são publicadas em projetos separados na Vercel a partir do mesmo repositório Git:

| Pizzaria                               | Vitrine de Clientes (`apps/web-client`)     | Portal Operacional (`apps/web-pizzaria`)           |
| :------------------------------------- | :------------------------------------------ | :------------------------------------------------- |
| **Pizzaria Teste**                     | `https://pizzaria-teste-online.vercel.app/` | `https://pizzaria-teste-online-gestao.vercel.app/` |
| **Forneria Napoletana Artesanal LTDA** | `https://forneria-napoletana.vercel.app/`   | `https://forneria-napoletana-gestao.vercel.app/`   |
| **Don Corleone Pizzaria Gourmet ME**   | `https://don-corleone-pizzaria.vercel.app/` | `https://don-corleone-pizzaria-gestao.vercel.app/` |

**Configuração do projeto `web-pizzaria` na Vercel:**

1. **Root Directory:** `apps/web-pizzaria`
2. **Build Command:** `cd ../.. && pnpm turbo run build --filter=@pizzaria/web-pizzaria`
3. **Install Command:** `pnpm install --frozen-lockfile`
4. **Variáveis de Ambiente:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` e `GEMINI_API_KEY`.
5. **Domínios (`Settings > Domains`):** Adicionar `pizzaria-teste-online-gestao.vercel.app`, `forneria-napoletana-gestao.vercel.app` e `don-corleone-pizzaria-gestao.vercel.app` (a função `normalizeOperationalSlug` em `apps/web-pizzaria/src/lib/rbac.ts` reconhece automaticamente sufixos como `-gestao`, `-admin`, `-painel` e `-kds`).
6. **Supabase Auth (`Authentication > URL Configuration > Redirect URLs`):** Incluir `https://pizzaria-teste-online-gestao.vercel.app/**`, `https://forneria-napoletana-gestao.vercel.app/**` e `https://don-corleone-pizzaria-gestao.vercel.app/**`.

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

| Serviço                                      | URL de Acesso                                                                              | Descrição                                                           |
| :------------------------------------------- | :----------------------------------------------------------------------------------------- | :------------------------------------------------------------------ |
| **Backend API Core**                         | [http://localhost:3333](http://localhost:3333)                                             | API REST Fastify v4, WebSockets e Webhooks.                         |
| **Web Client — Pizzaria Teste**              | [http://pizzaria-teste-online.localhost:3000](http://pizzaria-teste-online.localhost:3000) | Loja online e cardápio da Pizzaria Teste.                           |
| **Web Client — Forneria Napoletana**         | [http://forneria-napoletana.localhost:3000](http://forneria-napoletana.localhost:3000)     | Loja online e cardápio da Forneria Napoletana Artesanal LTDA.       |
| **Web Client — Don Corleone**                | [http://don-corleone-pizzaria.localhost:3000](http://don-corleone-pizzaria.localhost:3000) | Loja online e cardápio da Don Corleone Pizzaria Gourmet ME.         |
| **Portal da Pizzaria — Pizzaria Teste**      | [http://pizzaria-teste-online.localhost:3001](http://pizzaria-teste-online.localhost:3001) | Painel operacional isolado (KDS, PDV, Caixa, Estoque) — Teste.      |
| **Portal da Pizzaria — Forneria Napoletana** | [http://forneria-napoletana.localhost:3001](http://forneria-napoletana.localhost:3001)     | Painel operacional isolado (KDS, PDV, Caixa, Estoque) — Napoletana. |
| **Portal da Pizzaria — Don Corleone**        | [http://don-corleone-pizzaria.localhost:3001](http://don-corleone-pizzaria.localhost:3001) | Painel operacional isolado (KDS, PDV, Caixa, Estoque) — Corleone.   |
| **Backoffice Admin**                         | [http://localhost:3002](http://localhost:3002)                                             | Superadmin SaaS, franquias e relatórios.                            |
| **Supabase Studio**                          | [http://localhost:54323](http://localhost:54323)                                           | Painel visual para consultar tabelas, Auth e RLS.                   |
| **Supabase API Gateway**                     | [http://localhost:54321](http://localhost:54321)                                           | Endpoint REST PostgREST e Auth GoTrue.                              |
| **PostgreSQL Direto**                        | `127.0.0.1:54322`                                                                          | Acesso direto via DBeaver, psql ou DataGrip.                        |
| **Mailpit Web UI**                           | [http://localhost:8025](http://localhost:8025)                                             | Visualização de e-mails transacionais enviados.                     |
| **Redis In-Memory**                          | `127.0.0.1:6379`                                                                           | Cache e rate limiting.                                              |

---

### 5.4 Usuários de Teste e Credenciais Pré-configuradas (`seed.sql`)

O arquivo `packages/database/supabase/seed.sql` (e a migration `00010_operational_rbac_and_teste_seed.sql`) pré-configura as credenciais abaixo, com **isolamento estrito por subdomínio e por papel (RBAC)**:

> 🔑 **Senha Padrão para TODOS os Usuários do Seed**: `PizzariaPass123!`

| Pizzaria (`slug`)                               | Portal Operacional (`:3001`)                  | E-mail                                                                              | Nome                 | Papel (`role`) | Escopo de Acesso (RBAC)                                                                                     |
| :---------------------------------------------- | :-------------------------------------------- | :---------------------------------------------------------------------------------- | :------------------- | :------------- | :---------------------------------------------------------------------------------------------------------- |
| **Global SaaS**                                 | `http://localhost:3002`                       | `superadmin@pizzaria.platform`                                                      | Administrador Global | `superadmin`   | Backoffice SaaS (`:3002`) e auditoria global.                                                               |
| **Forneria Napoletana** (`forneria-napoletana`) | `http://forneria-napoletana.localhost:3001`   | `admin@napoletana.com.br`                                                           | Giovanni Rossi       | `tenant_admin` | Acesso total da unidade (`/`, `/kds`, `/caixa/*`, `/cardapio/*`, `/estoque`, `/precificacao`).              |
| **Forneria Napoletana** (`forneria-napoletana`) | `http://forneria-napoletana.localhost:3001`   | `cozinha@napoletana.com.br`                                                         | Chef Mario Batali    | `kitchen`      | Cozinha KDS (`/kds`) e Pausa Rápida 86 (`/cardapio/disponibilidade`).                                       |
| **Forneria Napoletana** (`forneria-napoletana`) | `http://forneria-napoletana.localhost:3001`   | `atendimento@napoletana.com.br`                                                     | Lucia Santos         | `attendant`    | Painel (`/`), PDV e Caixa (`/caixa/*`), KDS (`/kds`) e Cardápio (`/cardapio`, `/cardapio/disponibilidade`). |
| **Forneria Napoletana** (`forneria-napoletana`) | `http://forneria-napoletana.localhost:3001`   | `entregador@napoletana.com.br`                                                      | Carlos Motoboy       | `courier`      | KDS em Modo Expedição (`/kds` — coluna Pronto / Em Rota / Entregue).                                        |
| **Don Corleone** (`don-corleone-pizzaria`)      | `http://don-corleone-pizzaria.localhost:3001` | `admin@doncorleone.com.br`                                                          | Vito Corleone        | `tenant_admin` | Acesso total da unidade (`/`, `/kds`, `/caixa/*`, `/cardapio/*`, `/estoque`, `/precificacao`).              |
| **Don Corleone** (`don-corleone-pizzaria`)      | `http://don-corleone-pizzaria.localhost:3001` | `pizzaiolo@doncorleone.com.br`                                                      | Santino Corleone     | `kitchen`      | Cozinha KDS (`/kds`) e Pausa Rápida 86 (`/cardapio/disponibilidade`).                                       |
| **Don Corleone** (`don-corleone-pizzaria`)      | `http://don-corleone-pizzaria.localhost:3001` | `atendente@doncorleone.com.br`                                                      | Connie Corleone      | `attendant`    | Painel (`/`), PDV e Caixa (`/caixa/*`), KDS (`/kds`) e Cardápio (`/cardapio`, `/cardapio/disponibilidade`). |
| **Don Corleone** (`don-corleone-pizzaria`)      | `http://don-corleone-pizzaria.localhost:3001` | `entregador@doncorleone.com.br`                                                     | Luca Brasi           | `courier`      | KDS em Modo Expedição (`/kds` — coluna Pronto / Em Rota / Entregue).                                        |
| **Pizzaria Teste** (`pizzaria-teste-online`)    | `http://pizzaria-teste-online.localhost:3001` | `admin@pizzariateste.com.br`                                                        | Carlos Mendes        | `tenant_admin` | Acesso total da unidade (`/`, `/kds`, `/caixa/*`, `/cardapio/*`, `/estoque`, `/precificacao`).              |
| **Pizzaria Teste** (`pizzaria-teste-online`)    | `http://pizzaria-teste-online.localhost:3001` | `cozinha@pizzariateste.com.br`                                                      | Roberto Silva        | `kitchen`      | Cozinha KDS (`/kds`) e Pausa Rápida 86 (`/cardapio/disponibilidade`).                                       |
| **Pizzaria Teste** (`pizzaria-teste-online`)    | `http://pizzaria-teste-online.localhost:3001` | `atendimento@pizzariateste.com.br`                                                  | Fernanda Lima        | `attendant`    | Painel (`/`), PDV e Caixa (`/caixa/*`), KDS (`/kds`) e Cardápio (`/cardapio`, `/cardapio/disponibilidade`). |
| **Pizzaria Teste** (`pizzaria-teste-online`)    | `http://pizzaria-teste-online.localhost:3001` | `entregador@pizzariateste.com.br`                                                   | Lucas Oliveira       | `courier`      | KDS em Modo Expedição (`/kds` — coluna Pronto / Em Rota / Entregue).                                        |
| **Clientes (`customer`)**                       | Bloqueado no `:3001` (Uso em `:3000`)         | `cliente.lucas@gmail.com` / `cliente.mariana@gmail.com` / `cliente.teste@gmail.com` | Clientes Finais      | `customer`     | Acesso exclusivo às lojas de clientes (`:3000`). Bloqueados no portal operacional (`:3001`).                |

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
