# 🍕 Pizzaria Monorepo - Enterprise DevSecOps Architecture

> **Monorepo corporativo de alta escalabilidade para a plataforma de Pizzaria artesanal**, orquestrado com **Turborepo** e **pnpm Workspaces**, integrando aplicações Next.js, contratos de API com tipagem estrita Zod, banco de dados Supabase com RLS Zero-Trust, e sistema de segurança e design tokens multiplataforma (Web, Android Jetpack Compose e iOS SwiftUI).

---

## 🏛️ 1. Arquitetura do Monorepo

```mermaid
graph TD
    subgraph Apps ["Aplicações (apps/)"]
        BackendApi["backend-api (Port 3333)<br>API REST Fastify v4 & WebSockets"]
        WebClient["web-client (Port 3000)<br>Portal Web do Consumidor"]
        WebPizzaria["web-pizzaria (Port 3001)<br>Portal Operacional (KDS, PDV & Caixa)"]
        Admin["backoffice-admin (Port 3002)<br>Superadmin SaaS & Franquias"]
    end

    subgraph Packages ["Pacotes Compartilhados (packages/)"]
        Tokens["@pizzaria/design-tokens<br>Tokens Visuais & Tailwind Preset"]
        Contracts["@pizzaria/api-contracts<br>Esquemas Zod & DTOs Tipados"]
        Database["@pizzaria/database<br>Supabase Client, Migrations & RLS"]
        Security["@pizzaria/security<br>Sanitização, Headers & Rate Limiting"]
    end

    subgraph Infra ["Infraestrutura (infrastructure/) & CI/CD"]
        SupabaseLocal["Supabase Local (PostgreSQL 15)"]
        RedisLocal["Redis 7 (Cache & Rate Limit)"]
        Workflows[".github/workflows<br>CI, SAST & Supabase Verify"]
    end

    BackendApi --> Contracts
    BackendApi --> Database
    BackendApi --> Security

    WebClient --> Tokens
    WebClient --> Contracts
    WebClient --> Database
    WebClient --> Security

    WebPizzaria --> Tokens
    WebPizzaria --> Contracts
    WebPizzaria --> Database
    WebPizzaria --> Security

    Admin --> Tokens
    Admin --> Contracts
    Admin --> Database
    Admin --> Security

    Database --> SupabaseLocal
```

---

## 📁 2. Estrutura de Diretórios

```plaintext
.
├── .github/
│   └── workflows/
│       ├── ci.yml                 # Matriz de lint, type-check, testes e builds
│       ├── security-scan.yml      # SAST: Gitleaks, pnpm audit, Trivy e CodeQL
│       └── supabase-verify.yml    # Validação de migrações e auditoria RLS Zero-Trust
├── .husky/
│   └── pre-commit                 # Git hook acionando lint-staged
├── apps/
│   ├── backend-api/               # API REST Fastify v4 (Catálogo, Pedidos, Split, Webhooks)
│   ├── web-client/                # Portal Web do Consumidor (Next.js 15 App Router)
│   ├── web-pizzaria/              # Portal da Pizzaria: KDS, PDV Balcão & Caixa (Next.js 15)
│   └── backoffice-admin/          # Painel Superadmin, Franquias & Split BACEN (Next.js 15)
├── packages/
│   ├── api-contracts/             # Esquemas Zod, DTOs e tipos unificados
│   ├── database/                  # Cliente Supabase, migrações SQL e políticas RLS
│   ├── design-tokens/             # Sistema de design tokens (Web, Compose e SwiftUI)
│   └── security/                  # Sanitização contra XSS/SQLi, headers OWASP e crypto
├── tests/
│   └── e2e/                       # Testes End-to-End integrados com Playwright
├── docs/
│   ├── web/                       # Documentação técnica e operacional das interfaces Web (Fase 3)
│   │   ├── README.md              # Índice mestre e visão geral da arquitetura web
│   │   ├── client-architecture.md # Arquitetura do web-client, SEO e montador fracionado
│   │   ├── kds-operator-manual.md # Manual da Cozinha (KDS), Frente de Caixa (PDV) e Impressoras
│   │   ├── backoffice-guide.md    # Guia administrativo do SaaS, split BACEN e assinaturas
│   │   └── e2e-testing-guide.md   # Guia da suite de testes E2E com Playwright
│   ├── backend/
│   │   ├── architecture.md        # Arquitetura modular, injeção de dependências e HTTP lifecycle
│   │   ├── order-state-machine.md # Diagrama de estados FSM, regras RBAC e SLA de pedidos
│   │   └── api-collection.json    # Coleção Postman/Insomnia/Bruno completa para testes
│   ├── payments/
│   │   └── split-payment-guide.md # Manual de Split Automático, onboarding OAuth e Webhooks
│   ├── api-guidelines.md          # Diretrizes de API e padrão RFC 7807
│   ├── security-architecture.md   # Arquitetura de segurança, RLS e conformidade
│   ├── database-dictionary.md     # Dicionário do banco de dados e modelos
│   └── design-system.md           # Especificação completa da identidade visual
├── infrastructure/
│   ├── docker-compose.yml         # Serviços auxiliares locais (Redis 7, Mailpit)
│   └── terraform/                 # IaC para provisionamento de nuvem
├── .env.example                   # Variáveis de ambiente centralizadas e documentadas
├── .gitignore                     # Regras abrangentes para Node, Next, Mobile e Secrets
├── .lintstagedrc.json             # Regras para validação pré-commit
├── .prettierrc.json               # Configurações de formatação de código
├── eslint.config.mjs              # Linter estrito com eslint-plugin-security
├── playwright.config.ts           # Configuração da suite de testes E2E Playwright
├── pnpm-workspace.yaml            # Configuração do pnpm workspaces
├── tsconfig.base.json             # Configuração estrita do TypeScript 5+
├── turbo.json                     # Pipeline otimizado do Turborepo
└── package.json                   # Raiz do projeto e scripts orquestrados
```

---

## 🛠️ 3. Pré-requisitos

Antes de iniciar, certifique-se de ter instalado em seu ambiente:

- **Node.js**: `v20.x` ou `v22.x` (LTS recomendado)
- **pnpm**: `v9.x` ou superior (`npm install -g pnpm`)
- **Docker & Docker Compose**: Para execução dos contêineres locais (Redis, Supabase)
- **Supabase CLI** _(opcional para migrações locais)_: `brew install supabase/tap/supabase` ou `scoop bucket add supabase https://github.com/supabase/scoop-bucket.git && scoop install supabase`

---

## 🚀 4. Instalação e Inicialização

### Passo 1: Clonar e instalar dependências

```bash
# Instalar todas as dependências do monorepo
pnpm install
```

### Passo 2: Configurar variáveis de ambiente

```bash
# Copiar o modelo base de variáveis de ambiente
cp .env.example .env.local

# Copiar para as aplicações conforme necessário
cp .env.example apps/web-client/.env.local
cp .env.example apps/web-pizzaria/.env.local
cp .env.example apps/backoffice-admin/.env.local
```

### Passo 3: Iniciar infraestrutura local (Docker)

```bash
# Iniciar serviços auxiliares (Redis e Mailpit)
docker compose -f infrastructure/docker-compose.yml up -d
```

### Passo 4: Executar o ambiente de desenvolvimento

```bash
# Inicia todos os apps em paralelo com Turborepo
pnpm dev
```

Aplicações disponíveis:

- **Backend API (REST Fastify v4 & WebSockets):** [http://localhost:3333](http://localhost:3333)
- **Web Client (Consumidor):** [http://localhost:3000](http://localhost:3000)
- **Web Pizzaria (Cozinha, PDV & Caixa):** [http://localhost:3001](http://localhost:3001)
- **Backoffice Admin (Superadmin & Franquias):** [http://localhost:3002](http://localhost:3002)
- **Mailpit Web UI (E-mails locais):** [http://localhost:8025](http://localhost:8025)
- **Supabase Studio (Banco, Auth & RLS):** [http://localhost:54323](http://localhost:54323)

---

## ⚡ 5. Comandos e Scripts do Monorepo

| Comando               | Descrição                                                             |
| :-------------------- | :-------------------------------------------------------------------- |
| `pnpm dev`            | Executa todas as aplicações em modo de desenvolvimento em tempo real  |
| `pnpm build`          | Compila todos os pacotes e gera os bundles de produção com Turborepo  |
| `pnpm type-check`     | Executa a verificação estrita de tipos TypeScript (`tsc --noEmit`)    |
| `pnpm lint`           | Analisa todos os arquivos com ESLint e regras de cibersegurança       |
| `pnpm lint:fix`       | Corrige problemas automáticos de linting em todo o monorepo           |
| `pnpm test`           | Executa a suíte de testes unitários e de integração                   |
| `pnpm test:e2e`       | Executa a suíte completa de testes E2E com Playwright (modo headless) |
| `pnpm test:e2e:ui`    | Executa os testes E2E com interface gráfica interativa do Playwright  |
| `pnpm format`         | Formata todo o código-fonte de acordo com o padrão Prettier           |
| `pnpm format:check`   | Valida se todos os arquivos estão em conformidade com o Prettier      |
| `pnpm security:audit` | Executa auditoria de vulnerabilidades de dependências (`pnpm audit`)  |

---

## 🔒 6. Padrões de Cyber Segurança & DevSecOps

O monorepo adota a estratégia **Zero-Trust** e práticas **Shift-Left Security**:

1. **TypeScript Estrito (`tsconfig.base.json`):**
   - Flags `strict: true`, `noImplicitAny: true`, `noUncheckedIndexedAccess: true` ativadas para eliminar erros de runtime e acessos inseguros à memória/índices.
2. **ESLint com Plugins de Segurança (`eslint-plugin-security`):**
   - Detecção automatizada de injeção de propriedades (`detect-object-injection`), execução não literal de funções e regex inseguros (ReDoS).
3. **Pre-commit Hooks (Husky & lint-staged):**
   - Nenhum commit é aceito se contiver código fora do padrão de formatação ou com erros no linter/segurança.
4. **Row Level Security (RLS) no Supabase:**
   - Todas as tabelas públicas (`profiles`, `restaurants`, `orders`, etc.) possuem RLS obrigatório.
   - O pipeline `supabase-verify.yml` bloqueia PRs se qualquer tabela for criada sem RLS.
5. **Workflows Automatizados de SAST (GitHub Actions):**
   - **Gitleaks:** Impede o vazamento de chaves privadas, tokens de API e senhas.
   - **Trivy Scanner:** Mapeia vulnerabilidades conhecidas (CVEs) no sistema de arquivos e configurações.
   - **CodeQL (GitHub):** Análise estática profunda de vulnerabilidades de código (CWE/OWASP).

---

## 🎨 7. Design Tokens Multiplataforma

O pacote `@pizzaria/design-tokens` centraliza todas as definições visuais extraídas dos protótipos de alta fidelidade:

- **Web:** Exportado via CSS Custom Properties (`theme.css`) e preset Tailwind (`tailwind.preset.js`).
- **Android:** Exportado em Jetpack Compose (`MobileTheme.kt`).
- **iOS:** Exportado em SwiftUI (`MobileTheme.swift`).
- Consulte a documentação completa em [`docs/design-system.md`](docs/design-system.md).

---

## 🌐 8. Interfaces Web & Automação E2E (Fase 3)

A **Fase 3** concluiu o ecossistema completo de frontends Next.js 15 e validação de ponta a ponta:

1. **`web-client` ([docs/web/client-architecture.md](docs/web/client-architecture.md)):**
   - Storefront multi-tenant por subdomínio/query param (`?tenant=pizzaria-teste`).
   - Montador fracionado de pizzas com divisão vetorial SVG (1 a 4 sabores) e precificação dinâmica (`highest` ou `weighted_average`).
   - Checkout com busca de CEP assíncrona, Pix padrão BACEN (BRCode TLV/CRC16) e rastreamento reativo WebSocket.
2. **`web-pizzaria` ([docs/web/kds-operator-manual.md](docs/web/kds-operator-manual.md)):**
   - **KDS de Cozinha:** Kanban de 3 estágios (`Novos Pedidos`, `Em Preparo`, `Pronto/Expedição`), cronômetro de SLA cromático e chime sonoro puro via Web Audio API.
   - **Frente de Caixa (PDV Balcão):** Lançamento ágil de pedidos com atalhos (<kbd>F2</kbd> a <kbd>F8</kbd>), cálculo automático de troco e impressão térmica ESC/POS 80mm/58mm.
   - **Controle de Caixa:** Sangrias, suprimentos e Fechamento Cego de Turno com auditoria de quebra/sobra.
   - **Disponibilidade em 1 Clique:** Pausa instantânea de sabores ou insumos em falta com sincronização imediata no cliente.
3. **`backoffice-admin` ([docs/web/backoffice-guide.md](docs/web/backoffice-guide.md)):**
   - Torre de controle SaaS B2B para o Superadmin com gestão de tenants, planos e motor de split BACEN.
4. **Suite de Testes E2E com Playwright ([docs/web/e2e-testing-guide.md](docs/web/e2e-testing-guide.md)):**
   - Cobertura integrada entre cliente e cozinha com simulação de webhooks de pagamento Pix e telemetria em tempo real.
   - Execute com `pnpm test:e2e` ou visualize no painel interativo com `pnpm test:e2e:ui`.

- Consulte o índice mestre da documentação em [`docs/web/README.md`](docs/web/README.md).
