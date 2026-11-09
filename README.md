# 🍕 Pizzaria Monorepo - Enterprise DevSecOps Architecture

> **Monorepo corporativo de alta escalabilidade para a plataforma de Pizzaria artesanal**, orquestrado com **Turborepo** e **pnpm Workspaces**, integrando aplicações Next.js, contratos de API com tipagem estrita Zod, banco de dados Supabase com RLS Zero-Trust, e sistema de segurança e design tokens multiplataforma (Web, Android Jetpack Compose e iOS SwiftUI).

---

## 🏛️ 1. Arquitetura do Monorepo

```mermaid
graph TD
    subgraph Apps ["Aplicações (apps/)"]
        BackendApi["backend-api (Port 3333)<br>Fastify v4, WebSockets & AI Hooks"]
        WebClient["web-client (Port 3000)<br>Portal Web do Consumidor (Next.js 15)"]
        WebPizzaria["web-pizzaria (Port 3001)<br>KDS Cozinha, PDV Caixa & Estoque"]
        Admin["backoffice-admin (Port 3002)<br>Superadmin SaaS & Franquias"]
        MobileAndroid["mobile-android<br>Kotlin Jetpack Compose & FCM"]
        MobileIOS["mobile-ios<br>Swift SwiftUI & APNs"]
    end

    subgraph Packages ["Pacotes Compartilhados (packages/)"]
        Tokens["@pizzaria/design-tokens<br>Tokens Visuais & Multiplatform Theme"]
        Contracts["@pizzaria/api-contracts<br>Esquemas Zod & DTOs Tipados"]
        Database["@pizzaria/database<br>Supabase Client, 9 Migrations & RLS"]
        Security["@pizzaria/security<br>Sanitização, CSP & Rate Limiting"]
        AiEngine["@pizzaria/ai-engine<br>Gemini OCR, WMA Stock, LangGraph & Agente Luigi"]
    end

    subgraph Infra ["Infraestrutura (infrastructure/) & CI/CD"]
        SupabaseLocal["Supabase (PostgreSQL 17 & pgvector)"]
        RedisLocal["Redis 7 (Cache, Rate Limit & Filas)"]
        EvolutionApi["Evolution API v2 (WhatsApp Multi-Tenant)"]
        Workflows[".github/workflows<br>CI, SAST & Self-Healing CI"]
    end

    BackendApi --> Contracts
    BackendApi --> Database
    BackendApi --> Security
    BackendApi --> AiEngine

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

    MobileAndroid --> Tokens
    MobileAndroid --> Contracts
    MobileIOS --> Tokens
    MobileIOS --> Contracts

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
│       ├── supabase-verify.yml    # Validação de migrações e auditoria RLS Zero-Trust
│       └── self-healing.yml       # Execução autônoma de correção de bugs em produção
├── .husky/
│   └── pre-commit                 # Git hook acionando lint-staged
├── apps/
│   ├── backend-api/               # API REST Fastify v4 (Catálogo, Pedidos, Split, Push, Canais WhatsApp/Telegram & IA)
│   ├── web-client/                # Portal Web do Consumidor (Next.js 15 App Router)
│   ├── web-pizzaria/              # Portal da Pizzaria: KDS, PDV Balcão, Caixa, Histórico & Cardápio (Next.js 15)
│   ├── backoffice-admin/          # Painel Superadmin, Franquias & Split BACEN (Next.js 15)
│   ├── mobile-android/            # App Android nativo (Kotlin, Jetpack Compose, FCM)
│   └── mobile-ios/                # App iOS nativo (Swift, SwiftUI, APNs)
├── packages/
│   ├── ai-engine/                 # Gemini 1.5 Flash OCR, algoritmo WMA de estoque, LangGraph e self-healing
│   ├── api-contracts/             # Esquemas Zod, DTOs e tipos unificados
│   ├── database/                  # Cliente Supabase, 19 migrações SQL e políticas RLS (pgvector & canais)
│   ├── design-tokens/             # Sistema de design tokens (Web, Compose e SwiftUI)
│   └── security/                  # Sanitização contra XSS/SQLi, headers OWASP e crypto
├── tests/
│   └── e2e/                       # Testes End-to-End integrados com Playwright
├── docs/
│   ├── ai/                        # Documentação Técnica da Camada de IA (Fase 5)
│   │   ├── README.md              # Índice mestre e visão geral de IA
│   │   ├── architecture-overview.md # Arquitetura, quotas, custos de token e latências
│   │   ├── menu-ocr-spec.md       # Visão computacional Gemini 1.5 Flash e pré-processamento
│   │   ├── predictive-algorithms.md # Algoritmo WMA, multiplicadores e matriz BOM de insumos
│   │   ├── dynamic-pricing-spec.md # Precificação dinâmica, ociosidade e sobretaxa de picos
│   │   └── self-healing-pipeline.md # Ciclo de vida de incidentes, triagem e autocorreção
│   ├── mobile/                    # Documentação Técnica do Ecossistema Mobile (Fase 4)
│   │   ├── architecture.md        # Arquitetura nativa Compose/SwiftUI e injeção de tokens
│   │   ├── push-notifications-setup.md # Guia de provisionamento FCM e certificados APNs
│   │   ├── store-submission-checklist.md # Checklist Google Play Console e Apple App Store
│   │   └── white-label-guide.md   # Guia de customização e compilação de novas marcas
│   ├── web/                       # Documentação técnica e operacional das interfaces Web (Fase 3)
│   │   ├── README.md              # Índice mestre e visão geral da arquitetura web
│   │   ├── client-architecture.md # Arquitetura do web-client, OAuth Google, Minha Conta e montador fracionado
│   │   ├── kds-operator-manual.md # Manual da Cozinha (KDS), Frente de Caixa (PDV) e Impressoras
│   │   ├── orders-management-guide.md # Central de Consulta e Histórico de Pedidos, Raio-X, Comanda Térmica e Auditoria
│   │   ├── customers-management.md # Manual de Gestão de Clientes, CRM, busca inteligente e 1-Click PDV
│   │   ├── users-and-rbac-management.md # Manual de Gestão de Usuários, Equipe, Matriz RBAC Granular (36 Permissões) e Auditoria LGPD
│   │   ├── channels-and-agent-guide.md # Manual de Canais de Atendimento, Live Chat, WhatsApp Evolution API e Transbordo
│   │   ├── cardapio-crud.md       # Gestão de Cardápio, exclusão condicional e fotos gastronômicas por IA
│   │   ├── backoffice-guide.md    # Guia administrativo do SaaS, split BACEN e assinaturas
│   │   └── e2e-testing-guide.md   # Guia da suite de testes E2E com Playwright
│   ├── backend/
│   │   ├── architecture.md        # Arquitetura modular, injeção de dependências e HTTP lifecycle
│   │   ├── order-state-machine.md # Diagrama de estados FSM, regras RBAC e SLA de pedidos
│   │   └── api-collection.json    # Coleção Postman/Insomnia/Bruno completa para testes
│   ├── payments/
│   │   └── split-payment-guide.md # Manual de Split Automático, onboarding OAuth e Webhooks
│   ├── openapi.yaml               # Especificação OpenAPI 3.1 completa e tipada
│   ├── api-guidelines.md          # Diretrizes de API e padrão RFC 7807
│   ├── security-architecture.md   # Arquitetura de segurança, RLS e conformidade
│   ├── database-dictionary.md     # Dicionário do banco de dados e modelos (20 tabelas)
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
├── pnpm-workspace.yaml            # Configuração do pnpm workspaces (10 workspaces)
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
- **Web Client (Portais de Clientes por Pizzaria — Porta 3000 / Vercel):**
  - Local: [http://pizzaria-teste-online.localhost:3000/](http://pizzaria-teste-online.localhost:3000/) | Produção: [https://pizzaria-teste-online.vercel.app/](https://pizzaria-teste-online.vercel.app/)
  - Local: [http://forneria-napoletana.localhost:3000/](http://forneria-napoletana.localhost:3000/) | Produção: [https://forneria-napoletana.vercel.app/](https://forneria-napoletana.vercel.app/)
  - Local: [http://don-corleone-pizzaria.localhost:3000/](http://don-corleone-pizzaria.localhost:3000/) | Produção: [https://don-corleone-pizzaria.vercel.app/](https://don-corleone-pizzaria.vercel.app/)
- **Web Pizzaria (Portais Operacionais Isolados por Pizzaria — Porta 3001 / Vercel):**
  - Local: [http://pizzaria-teste-online.localhost:3001/](http://pizzaria-teste-online.localhost:3001/) | Produção: [https://pizzaria-teste-online-gestao.vercel.app/](https://pizzaria-teste-online-gestao.vercel.app/)
  - Local: [http://forneria-napoletana.localhost:3001/](http://forneria-napoletana.localhost:3001/) | Produção: [https://forneria-napoletana-gestao.vercel.app/](https://forneria-napoletana-gestao.vercel.app/)
  - Local: [http://don-corleone-pizzaria.localhost:3001/](http://don-corleone-pizzaria.localhost:3001/) | Produção: [https://don-corleone-pizzaria-gestao.vercel.app/](https://don-corleone-pizzaria-gestao.vercel.app/)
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
6. **Segregação de Sessões & Storage por Portal (Cookie Sandboxing):**
   - Os cookies e chaves de sessão Supabase utilizam namespaces independentes (`sb-customer-auth-token` no web-client, `sb-tenant-auth-token` no web-pizzaria e `sb-admin-auth-token` no backoffice-admin), impedindo que acessos administrativos contaminem a vitrine do cliente.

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
   - Storefront multi-tenant com resolução automática de subdomínio Vercel (`pizzaria-teste-online.vercel.app`, `forneria-napoletana.vercel.app`, `don-corleone-pizzaria.vercel.app`), query param (`?tenant=pizzaria-teste-online`) e normalização de slugs legados (`normalizeTenantSlug`).
   - **Autenticação Google OAuth 2.0 (PKCE) & Área "Minha Conta" Isolada por Pizzaria:** Login social Google na vitrine e no checkout (`/auth/callback`), persistência automática de Nome, Celular/WhatsApp, E-mail e Endereço de Entrega no Supabase (`public.tenant_customers` isolado por `tenant_id, user_id`), edição cadastral e visualização de **Histórico de Compras** exclusivo da pizzaria com botão **"Pedir Novamente"**.
   - Montador fracionado de pizzas com divisão vetorial SVG (1 a 4 sabores) e precificação dinâmica (`highest` ou `weighted_average`).
   - Carrinho reativo com particionamento estrito por estabelecimento (`cartsByTenant`) prevenindo mistura de produtos entre pizzarias distintas.
   - Checkout com busca de CEP assíncrona, Pix padrão BACEN (BRCode TLV/CRC16), blindagem de transição pós-submissão (`redirectingOrder`) com recuperação rápida de QR Code Pix pendente ao reabrir `/checkout`, rastreamento reativo WebSocket, canal de WhatsApp dinâmico e retenção inteligente de identificação e endereço de entrega por tenant no Supabase (`public.tenant_customers`) e `localStorage` (`pizzaria_customer_profile_${tenantSlug}`) sem necessidade de redigitação conforme LGPD.
2. **`web-pizzaria` ([docs/web/kds-operator-manual.md](docs/web/kds-operator-manual.md), [docs/web/orders-management-guide.md](docs/web/orders-management-guide.md), [docs/web/customers-management.md](docs/web/customers-management.md) & [docs/web/users-and-rbac-management.md](docs/web/users-and-rbac-management.md)):**
   - **Isolamento Multi-Tenant por Subdomínio & RBAC Estrito:** Portais operacionais separados por pizzaria (`pizzaria-teste-online.localhost:3001`, `forneria-napoletana.localhost:3001`, `don-corleone-pizzaria.localhost:3001`), bloqueio de login cruzado entre unidades e controle granular de rotas por cargo (`tenant_admin`, `attendant`, `kitchen`, `courier`; bloqueio total de `customer`).
   - **KDS de Cozinha & Expedição:** Kanban de 3 estágios (`Novos Pedidos`, `Em Preparo`, `Pronto/Expedição`), modo exclusivo de expedição para entregadores (`courier`), cronômetro de SLA cromático e chime sonoro puro via Web Audio API.
   - **Consulta e Histórico de Pedidos com Raio-X e Reimpressão Térmica:** Central operacional de auditoria e pós-venda (`/pedidos`) com busca em tempo real com debounce, filtros de datas/status/modalidade, KPIs superiores agregados (faturamento, conversão, ticket médio e taxa de cancelamento), Raio-X detalhado de pizzas fracionadas (1/2, 1/3, 1/4) e bordas, observações destacadas em âmbar, atalho de WhatsApp e rota no Google Maps, reimpressão térmica ESC/POS em bobinas de 80mm e 58mm (1 ou 2 vias), fluxo de cancelamento com justificativa obrigatória registrada em `order_status_history` e `audit_logs`, atalhos de teclado (<kbd>F8</kbd>/<kbd>ESC</kbd>) e exportação tabular em CSV compatível nativamente com Excel (BOM UTF-8).
   - **Gestão de Clientes & CRM Integrado ([docs/web/customers-management.md](docs/web/customers-management.md)):** Módulo operacional completo (`/clientes`) com busca unificada em tempo real por WhatsApp (com ou sem máscara), nome e e-mail com debounce (300ms), filtros avançados por bairro e completude de endereço, inclusão com auto-preenchimento de CEP (ViaCEP com cache de 24h e timeout de 5s), provisionamento transparente de usuário em `auth.users` via Supabase Service Role sem operador, histórico dos últimos 10 pedidos com detalhamento de itens e cálculo de LTV, contato 1-click via WhatsApp Web e lançamento imediato de comandas no PDV Balcão (`/caixa/pdv`) com auto-preenchimento via `sessionStorage`.
   - **Gestão de Usuários & Controle de Acessos RBAC Granular ([docs/web/users-and-rbac-management.md](docs/web/users-and-rbac-management.md)):** Módulo de governança de equipe e segurança (`/usuarios`) com provisionamento direto em `auth.users` e `public.profiles`, geração/redefinição de senhas temporárias seguras, motor de permissões híbrido com matriz de **34 permissões granulares em 11 módulos operacionais**, customizações individuais de concessão (`+`) e revogação (`-`), restauração atômica do cargo padrão, bloqueio imediato de contas (`is_active = false`) com revogação instantânea de sessão no middleware e trilha auditável LGPD completa em `public.audit_logs`.
   - **Frente de Caixa (PDV Balcão):** Lançamento ágil de pedidos com atalhos (<kbd>F2</kbd> a <kbd>F8</kbd>), cálculo automático de troco e impressão térmica ESC/POS 80mm/58mm.
   - **Controle de Caixa:** Sangrias, suprimentos e Fechamento Cego de Turno com auditoria de quebra/sobra.
   - **Disponibilidade em 1 Clique:** Pausa instantânea de sabores ou insumos em falta com sincronização imediata no cliente.
3. **`backoffice-admin` ([docs/web/backoffice-guide.md](docs/web/backoffice-guide.md)):**
   - Torre de controle SaaS B2B para o Superadmin com gestão de tenants, planos, motor de split BACEN e resolução dinâmica de URLs multi-ambiente (`.vercel.app` em produção vs. `.localhost` em desenvolvimento).
4. **Suite de Testes E2E com Playwright ([docs/web/e2e-testing-guide.md](docs/web/e2e-testing-guide.md)):**
   - Cobertura integrada entre cliente e cozinha com simulação de webhooks de pagamento Pix e telemetria em tempo real.
   - Execute com `pnpm test:e2e` ou visualize no painel interativo com `pnpm test:e2e:ui`.

- Consulte o índice mestre da documentação em [`docs/web/README.md`](docs/web/README.md).

---

## 📱 9. Aplicativos Móveis Nativos & Push Notifications (Fase 4 — Paridade Total com `web-client`)

A **Fase 4** introduziu os aplicativos móveis nativos para consumidores finais com **paridade funcional 1:1 com o `apps/web-client`**, proporcionando experiência premium com 60/120 FPS e push notifications em tempo real:

1. **`mobile-android` ([docs/mobile/architecture.md](docs/mobile/architecture.md)):**
   - Construído em **Kotlin 1.9+** e **Jetpack Compose**, arquitetura Clean MVVM com Unidirectional Data Flow (`StateFlow`) e `BackHandler` nativo na jornada completa (`Menu` $\rightarrow$ `PizzaBuilder` $\rightarrow$ `Cart` $\rightarrow$ `Checkout` $\rightarrow$ `OrderTracking`).
   - **Motor de Precificação Dinâmica (`DynamicPricingEngine`)**: suporte completo a **Promoção Relâmpago (`FLASH_SALE_IDLE`)** com cronômetro regressivo ao vivo (`MM:SS`), **Modulação de Pico (`PEAK_MODULATION`)** com sobretaxa de entrega, normalização fonética de sabores e **Floor Price Guardrail** (`enforceFloorPrice`).
   - **Montador Fracionado e Sacola Multi-Tenant**: cálculo configurável por tenant (`HIGHEST` vs `WEIGHTED_AVERAGE`), descontos proporcionais em pizzas meio-a-meio, observações individuais por fração, carrinho particionado por estabelecimento (`cartsByTenant`), trava de pedido mínimo e cupons (`PIZZA10`, `PRIMEIRACOMPRA`, `FRETEGRATIS`).
   - **Área "Minha Conta", Checkout Antifraude & Rastreamento**: login Google OAuth 2.0 (PKCE), edição de dados/endereço isolados por pizzaria (`tenant_customers`) com busca ViaCEP, histórico de compras com **"Pedir Novamente"**, ocultação automática de pagamento presencial no modo **Retirar na Loja (`TAKEAWAY`)**, submenu de Maquininha vs Troco em Dinheiro, ícone vetorial `CardBrandIcon` (36×24dp), geração Pix EMV `CRC16-CCITT`, barra de recuperação de pedido ativo, suporte a **Firebase Cloud Messaging (FCM)** e canal de WhatsApp dinâmico.
2. **`mobile-ios` ([docs/mobile/architecture.md](docs/mobile/architecture.md)):**
   - Construído em **Swift 5.9+** e **SwiftUI** (iOS 17+), arquitetura Clean Architecture com macro `@Observable` e Swift Concurrency (`async/await`).
   - Espelha integralmente todas as regras de negócio do `web-client` e Android: `DynamicPricingEngine` (`enforceFloorPrice`), `PizzaPricingEngine` (`highest` e `weightedAverage`), observações por fração, `cartsByTenant` persistente, `CustomerAccountSheet` ("Minha Conta" com Google OAuth, endereço por tenant e "Pedir Novamente"), matriz antifraude Delivery vs Pickup, `CardBrandIconView` (36×24pt), Apple Pay (`PassKit`) + Pix EMV `CRC16-CCITT` e integração direta com **Apple Push Notification service (APNs)**.
3. **Motor de Compilação White-Label & Publicação em Lojas Separadas:**
   - **Multi-Target Nativo & Slugs Dinâmicos:** Suporte unificado a aplicativos dedicados por pizzaria (`forneria-napoletana`, `don-corleone-pizzaria`, `pizzaria-teste-online`) e container agregador global (`bella-napoli`).
   - **Android Product Flavors:** Dimensão `brand` em [`apps/android/app/build.gradle.kts`](file:///d:/IAProjects/Pizzaria/apps/android/app/build.gradle.kts) gerando `applicationId` exclusivo (`br.com.fornerianapoletana.app`, `br.com.doncorleonepizzaria.app`, `br.com.pizzariateste.app`), rótulo nativo `${appName}`, host de deep links `${deepLinkHost}` e flags `BuildConfig.DEFAULT_TENANT_SLUG` e `BuildConfig.IS_DEDICATED_APP`.
   - **iOS Build Configurations (`.xcconfig`):** Arquivos declarativos em [`apps/ios/Configurations/`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/) vinculados a Schemes do Xcode, parametrizando `PRODUCT_BUNDLE_IDENTIFIER`, `APP_DISPLAY_NAME`, `DEFAULT_TENANT_SLUG` e catálogo de ícones `ASSETCATALOG_COMPILER_APPICON_NAME`.
   - **Motor de Temas Dinâmico (Web $\leftrightarrow$ Mobile):** Paridade visual e cromática 1:1 com os portais Web, derivando dinamicamente paletas primárias, secundárias e superfícies via `PizzariaTheme` (Compose) e `TenantThemeManager` (SwiftUI). Ocultação inteligente de seletores de restaurantes quando `isDedicatedApp == true`.
   - **Automação Fastlane & GitHub Actions:** Pipelines de compilação parametrizados por tenant slug ([`apps/android/fastlane/Fastfile`](file:///d:/IAProjects/Pizzaria/apps/android/fastlane/Fastfile), [`apps/ios/fastlane/Fastfile`](file:///d:/IAProjects/Pizzaria/apps/ios/fastlane/Fastfile) e [`.github/workflows/mobile-whitelabel-build.yml`](file:///.github/workflows/mobile-whitelabel-build.yml)), com injeção segura de segredos de lojas por pizzaria (`PLAY_STORE_JSON_<SLUG>`, `ANDROID_KEYSTORE_BASE64_<SLUG>`, `APP_STORE_KEY_<SLUG>`).
   - **Integração Backoffice SaaS (1-Click Build):** Modal interativo [`StorePreviewModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/components/StorePreviewModal.tsx) no portal administrativo, com preview de ícone squircle, validador de nome na tela inicial (máximo de 12 caracteres), disparo de compilações via API (`POST /api/admin/whitelabel/build`), webhooks de progresso em tempo real e trilha de auditoria SIEM (`public.audit_logs`).
   - **Conformidade Regulatória (Guideline 4.3 Apple & Google Play):** Arquitetura desenhada para distribuição em contas de desenvolvedor corporativas separadas (CNPJ com D-U-N-S Number da pizzaria parceira), eliminando riscos de rejeição por templates duplicados.
4. **Documentações de Referência Mobile:**
   - Guia de White-Labeling, Flavors e Backoffice: [`docs/mobile/white-label-guide.md`](file:///d:/IAProjects/Pizzaria/docs/mobile/white-label-guide.md).
   - Checklist de Submissão, D-U-N-S e Matriz de Contas das Lojas: [`docs/mobile/store-submission-checklist.md`](file:///d:/IAProjects/Pizzaria/docs/mobile/store-submission-checklist.md).
   - Arquitetura Nativa Compose / SwiftUI: [`docs/mobile/architecture.md`](file:///d:/IAProjects/Pizzaria/docs/mobile/architecture.md).
   - Setup de Notificações Push FCM e APNs: [`docs/mobile/push-notifications-setup.md`](file:///d:/IAProjects/Pizzaria/docs/mobile/push-notifications-setup.md).

---

## 🧠 10. Camada Autônoma de Inteligência Artificial (Fase 5)

A **Fase 5** expandiu a plataforma com o motor unificado `@pizzaria/ai-engine` para automação operacional, previsão preditiva e resiliência autônoma:

1. **OCR Multimodal de Cardápios Físicos ([docs/ai/menu-ocr-spec.md](docs/ai/menu-ocr-spec.md)):**
   - Utiliza **Google Gemini 1.5 Flash** para converter fotos ou PDFs de cardápios físicos em catálogo estruturado.
   - Pipeline de pré-processamento de contraste (CLAHE/Sauvola) e matriz de confiança com flag `requires_review`.
2. **Motor de Estoque Preditivo ([docs/ai/predictive-algorithms.md](docs/ai/predictive-algorithms.md)):**
   - Algoritmo de **Média Móvel Ponderada (WMA)** de 4 semanas com decomposição por fatia de pizza (Bill of Materials - BOM).
   - Multiplicadores exógenos de contexto: chuva (+18%), futebol (+25%) e virada de mês (+12%).
   - Geração de relatório executivo semanal e envio automatizado via WhatsApp para o gestor.
3. **Precificação Dinâmica & Modulação de Picos ([docs/ai/dynamic-pricing-spec.md](docs/ai/dynamic-pricing-spec.md)):**
   - Monitoramento de capacidade da cozinha: ativa **Promoção Relâmpago** com cronômetro de 45 minutos em períodos ociosos (<30%).
   - Modulação de sobretaxa de entrega durante picos de forno (>95%) com garantia inegociável de piso de lucro (`min_cost_price` + 15%).
4. **Pipeline Autônomo de Self-Healing ([docs/ai/self-healing-pipeline.md](docs/ai/self-healing-pipeline.md)):**
   - Ingestão contínua de erros de produção via webhook Fastify (`POST /api/v1/system/error-webhook`).
   - Triagem inteligente com deduplicação por hash SHA-256 e janela de supressão de 1 hora.
   - Diagnóstico automatizado via LLM, geração de testes de regressão Vitest e abertura de Pull Request corretivo com validação completa no CI/CD.
5. **Geração Gastronômica de Fotos por IA e Gestão de Cardápio ([docs/web/cardapio-crud.md](docs/web/cardapio-crud.md)):**
   - Criação automatizada de fotos culinárias de pratos e pizzas artesanais via **Google Imagen 3** (`POST /api/v1/ai/generate-product-image`) com acervo de alta resolução de fallback.
   - CRUD completo de catálogo com validação estrita de exclusão (apenas para produtos nunca vendidos, protegendo o histórico fiscal e de pedidos), filtros avançados, visualização cards/tabela e paginação.

- Consulte o índice mestre de documentação de IA em [`docs/ai/README.md`](docs/ai/README.md).
