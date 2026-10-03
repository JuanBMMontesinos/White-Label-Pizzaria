# 🏛️ Modelo C4 de Arquitetura — Plataforma White-Label Pizzaria

> **Classificação**: Documento Técnico e Arquitetural Estratégico  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Padrão de Modelagem**: C4 Model (Context, Containers, Components, Code/Flows)  
> **Versão**: 1.0 (Fase 1 - Baseline de Produção)

---

## 📑 Sumário

1. [Visão Geral do Modelo C4](#1-visão-geral-do-modelo-c4)
2. [Nível 1: Diagrama de Contexto do Sistema (System Context)](#2-nível-1-diagrama-de-contexto-do-sistema-system-context)
3. [Nível 2: Diagrama de Contêineres (Containers)](#3-nível-2-diagrama-de-contêineres-containers)
4. [Nível 3: Diagramas de Componentes (Components)](#4-nível-3-diagramas-de-componentes-components)
   - 4.1 [Componentes do Core de Aplicação & Borda Next.js](#41-componentes-do-core-de-aplicação--borda-nextjs)
   - 4.2 [Componentes do Backend Supabase / PostgreSQL](#42-componentes-do-backend-supabase--postgresql)
5. [Nível 4: Fluxos Operacionais e Dinâmica de Execução (Runtime Flows)](#5-nível-4-fluxos-operacionais-e-dinâmica-de-execução-runtime-flows)
   - 5.1 [Fluxo de Checkout Transacional e Split de Pagamentos](#51-fluxo-de-checkout-transacional-e-split-de-pagamentos)
   - 5.2 [Fluxo de Atualização de Pedidos em Tempo Real (KDS & Realtime)](#52-fluxo-de-atualização-de-pedidos-em-tempo-real-kds--realtime)
6. [Matriz de Decisões de Arquitetura (ADRs Relevantes)](#6-matriz-de-decisões-de-arquitetura-adrs-relevantes)

---

## 1. Visão Geral do Modelo C4

O modelo C4 organiza a arquitetura de software em quatro níveis hierárquicos de abstração crescente de detalhes: **Contexto**, **Contêineres**, **Componentes** e **Código/Fluxos**.

Este documento formaliza a arquitetura da plataforma **Pizzaria White-Label**, evidenciando:

- O isolamento estrito entre inquilinos (**Multi-Tenancy** com **Row Level Security - RLS**).
- A integração entre canais de consumo (**Web Client**, **Mobile**), gestão operacional (**Web Pizzaria / KDS**) e governança corporativa (**Backoffice Admin**).
- A cooperação com gateways externos de pagamento (Stripe Connect e Pix Banco Central) e infraestrutura de borda (Cloudflare Zero-Trust WAF).

---

## 2. Nível 1: Diagrama de Contexto do Sistema (System Context)

O Diagrama de Contexto estabelece as fronteiras do sistema, destacando os atores humanos (usuários e operadores) e os sistemas externos integrados.

```mermaid
C4Context
    title Diagrama de Contexto de Sistema (Nível 1) - Plataforma White-Label Pizzaria

    Person(customer, "Consumidor Final", "Navega pelo cardápio da pizzaria, monta pedidos personalizados e realiza pagamento online.")
    Person(kitchen, "Equipe de Cozinha / Pizzaiolo", "Opera o Kitchen Display System (KDS), alterando status de montagem e forno.")
    Person(courier, "Entregador / Courier", "Recebe pedidos prontos para despacho e atualiza o rastreio da entrega.")
    Person(tenant_admin, "Gestor da Pizzaria (Tenant Admin)", "Configura cardápio, horários, taxas de entrega e consulta relatórios da loja.")
    Person(superadmin, "Superadministrador (SaaS)", "Provisiona novos tenants, gerencia planos, domínios e monitora métricas globais.")

    Enterprise_Boundary(b0, "Ecossistema White-Label Pizzaria") {
        System(pizzaria_system, "Plataforma Pizzaria White-Label", "Permite a operação de múltiplas marcas de pizzarias sob domínio customizado, com separação lógica total e split financeiro.")
    }

    System_Ext(cloudflare_edge, "Cloudflare Edge & WAF", "Fornece mitigação DDoS L3/L4/L7, SSL/TLS terminação, WAF gerenciado e cache global.")
    System_Ext(stripe_gateway, "Stripe Connect Gateway", "Processamento de cartão de crédito e split automatizado entre plataforma e pizzaria.")
    System_Ext(pix_psp, "PSP Pix / Banco Central", "Emissão e conciliação de QR Code Pix dinâmico via webhook bancário.")
    System_Ext(mail_service, "Serviço Transacional de E-mail", "Envio de comprovantes, confirmações de pedidos e links de recuperação de senha.")
    System_Ext(maps_api, "APIs de Geolocalização / CEP", "Cálculo de distância, roteirização de frete e validação de endereços.")

    Rel(customer, cloudflare_edge, "Acessa vitrine web ou app móvel", "HTTPS / TLS 1.3")
    Rel(kitchen, cloudflare_edge, "Acessa terminal KDS da cozinha", "HTTPS / WSS")
    Rel(courier, cloudflare_edge, "Acessa painel de despacho", "HTTPS")
    Rel(tenant_admin, cloudflare_edge, "Administra catálogo e pedidos", "HTTPS")
    Rel(superadmin, cloudflare_edge, "Administra plataforma SaaS", "HTTPS")

    Rel(cloudflare_edge, pizzaria_system, "Encaminha requisições filtradas e autenticadas", "HTTP/2, Nonce CSP")
    Rel(pizzaria_system, stripe_gateway, "Tokeniza e liquida transações com split", "REST API / HTTPS")
    Rel(pizzaria_system, pix_psp, "Gera chaves Pix e recebe webhooks", "mTLS / Webhook")
    Rel(pizzaria_system, mail_service, "Dispara e-mails operacionais", "SMTP / REST")
    Rel(pizzaria_system, maps_api, "Consulta CEP e calcula rotas", "REST API")
```

---

## 3. Nível 2: Diagrama de Contêineres (Containers)

O Diagrama de Contêineres detalha as aplicações web, clientes móveis, bancos de dados, filas e serviços que compõem o ecossistema.

```mermaid
C4Container
    title Diagrama de Contêineres (Nível 2) - Plataforma White-Label Pizzaria

    Person(customer, "Consumidor Final", "Cliente de qualquer tenant")
    Person(staff, "Operador de Loja", "Cozinha, Caixa ou Gestor")
    Person(superadmin, "Superadmin", "Administrador do SaaS")

    Container_Boundary(frontend_apps, "Aplicações de Borda (Monorepo Turborepo)") {
        Container(backend_api, "backend-api (Port 3333)", "Node.js 20, Fastify v4, TypeScript, Zod", "API REST transacional de alta performance para catálogo, motor de pedidos FSM, split de pagamentos e webhooks.")
        Container(web_client, "web-client (Port 3000)", "Next.js 15, React 18, Tailwind CSS", "Storefront do consumidor final. Resolve o tenant por domínio/subdomínio e injeta design tokens específicos.")
        Container(web_pizzaria, "web-pizzaria (Port 3001)", "Next.js 15, React 18, Tailwind CSS", "Painel operacional para Cozinha (KDS), Balcão, Caixa (PDV) e Gestor do restaurante.")
        Container(backoffice_admin, "backoffice-admin (Port 3002)", "Next.js 15, React 18, Tailwind CSS", "Painel Superadmin do SaaS: provisionamento de lojas, faturamento e governança de tenants.")
        Container(mobile_app, "Mobile App (Consumidor)", "React Native / Kotlin Compose / Swift", "App nativo para consumidores finais consumindo a mesma API tipada.")
    }

    Container_Boundary(shared_pkgs, "Pacotes Compartilhados (pnpm Workspaces)") {
        Container(api_contracts, "@pizzaria/api-contracts", "TypeScript, Zod", "Validação estrita de contratos de API, DTOs e tipos unificados.")
        Container(design_tokens, "@pizzaria/design-tokens", "CSS Tokens, Tailwind Preset", "Variáveis de design exportadas para Web, Android Compose e iOS SwiftUI.")
        Container(pkg_security, "@pizzaria/security", "TypeScript, Web Crypto API", "Middleware de segurança, sanitizador contra XSS/SQLi, Strict CSP e rate limiter.")
        Container(pkg_database, "@pizzaria/database", "TypeScript, Supabase JS", "Clientes tipados (TypedSupabaseClient) para contexto de navegador e admin.")
    }

    Container_Boundary(infra_tier, "Camada de Dados & Infraestrutura") {
        ContainerDb(supabase_db, "Supabase PostgreSQL 15", "PostgreSQL, pg_crypto, RLS", "Armazena tenants, usuários, catálogo, pedidos, pagamentos e audit logs imutáveis com RLS Zero-Trust.")
        Container(supabase_auth, "Supabase GoTrue (Auth)", "Go / JWT", "Gerencia identidade, MFA, emissão de JWTs assinados e integração com tabela profiles.")
        Container(supabase_realtime, "Supabase Realtime Engine", "Elixir / WebSockets", "Propaga atualizações instantâneas de status de pedidos para o KDS e Web Client via Postgres CDC.")
        ContainerDb(redis_cache, "Redis 7 Local / Cloud", "In-Memory Key-Value", "Sliding window rate-limiting por IP/Tenant, locks de idempotência e cache de resolução de domínios.")
    }

    System_Ext(stripe, "Stripe Connect", "Split financeiro e adquirente")
    System_Ext(pix_service, "PSP Pix", "Liquidação instantânea")

    Rel(customer, web_client, "Faz pedidos e acompanha status", "HTTPS")
    Rel(customer, mobile_app, "Faz pedidos no smartphone", "HTTPS")
    Rel(staff, web_pizzaria, "Gerencia KDS e caixa", "HTTPS / WSS")
    Rel(superadmin, backoffice_admin, "Administra SaaS", "HTTPS")

    Rel(web_client, backend_api, "Envia pedidos e consulta catálogo", "HTTPS / JSON")
    Rel(web_pizzaria, backend_api, "Avança pedidos na FSM e operações de PDV", "HTTPS / JSON")
    Rel(backoffice_admin, backend_api, "Configura splits e parâmetros", "HTTPS / JSON")

    Rel(backend_api, pkg_security, "Validação de sanitização e HMAC", "In-Process")
    Rel(backend_api, api_contracts, "Valida contratos de entrada e saída", "In-Process")
    Rel(backend_api, pkg_database, "Persiste dados com RLS", "In-Process")

    Rel(web_client, pkg_security, "Aplica headers e rate limiting", "In-Process")
    Rel(web_client, api_contracts, "Valida payloads de formulário", "In-Process")
    Rel(web_client, pkg_database, "Executa queries com RLS", "In-Process")

    Rel(web_pizzaria, pkg_database, "Consome dados filtrados por tenant_id", "In-Process")
    Rel(backoffice_admin, pkg_database, "Usa createAdminClient para tarefas elevadas", "In-Process")

    Rel(pkg_database, supabase_auth, "Autentica usuário e emite JWT", "HTTPS")
    Rel(pkg_database, supabase_db, "Persiste e consulta dados com RLS", "PostgreSQL Protocol / HTTPS PostgREST")
    Rel(web_pizzaria, supabase_realtime, "Assina eventos de novos pedidos e KDS", "WSS")
    Rel(web_client, supabase_realtime, "Acompanha status do pedido em tempo real", "WSS")
    Rel(pkg_security, redis_cache, "Verifica rate-limit e idempotency locks", "TCP Redis Protocol")

    Rel(backend_api, stripe, "Liquida transações com split", "HTTPS SDK")
    Rel(backend_api, pix_service, "Gera cobrança e processa webhook", "HTTPS")
```

---

## 4. Nível 3: Diagramas de Componentes (Components)

### 4.1 Componentes do Core de Aplicação & Borda Next.js

O diagrama a seguir detalha a anatomia interna dos serviços de aplicação (Next.js App Router e Middlewares), demonstrando como as requisições são higienizadas, roteadas e validadas:

```mermaid
graph TD
    subgraph EdgeMiddleware ["Borda & Next.js Middleware Layer"]
        MW_Entry["Next.js Middleware Handler"]
        TenantResolver["TenantResolver<br/>(Subdomínio, Header X-Tenant-Slug, Custom Domain)"]
        SecurityMW["SecurityMiddleware<br/>(Nonce Generator, Strict CSP, Anti-Clickjacking)"]
        RateLimiter["RateLimiter (Sliding Window)<br/>(Redis Key: rl:{tenant}:{ip}:{route})"]
    end

    subgraph Controllers ["API Route Handlers (/api/v1)"]
        OrderController["OrderController<br/>(Checkout, Simulação, Status)"]
        MenuController["MenuController<br/>(Produtos, Categorias, Tamanhos)"]
        TenantController["TenantController<br/>(Configurações, Branding, Onboarding)"]
        WebhookController["PaymentWebhookController<br/>(Stripe & Pix Listener)"]
    end

    subgraph DomainServices ["Serviços de Domínio & Segurança"]
        IdempotencyService["IdempotencyManager<br/>(Lock Redis + SHA-256 Payload Hash)"]
        SanitizerService["InputSanitizer<br/>(Remoção XSS, SQLi/NoSQLi Detection)"]
        ContractValidator["ZodContractValidator<br/>(@pizzaria/api-contracts)"]
        PaymentSplitEngine["PaymentSplitEngine<br/>(Stripe Connect Transfers & Fees)"]
        MaskingService["PiiMasker<br/>(Blind Indexing HMAC & Mascaramento de Logs)"]
    end

    subgraph DataAccess ["Camada de Dados & Clientes"]
        TypedClient["TypedSupabaseClient<br/>(Contexto do Usuário + RLS)"]
        AdminClient["ElevatedAdminClient<br/>(Service Role Key - Webhooks / Onboarding)"]
    end

    Req["Requisição HTTP de Entrada"] --> MW_Entry
    MW_Entry --> TenantResolver
    MW_Entry --> SecurityMW
    MW_Entry --> RateLimiter

    RateLimiter -->|Permitido| OrderController
    RateLimiter -->|Permitido| MenuController
    RateLimiter -->|Permitido| TenantController
    RateLimiter -->|Permitido| WebhookController

    OrderController --> IdempotencyService
    OrderController --> SanitizerService
    OrderController --> ContractValidator
    OrderController --> PaymentSplitEngine
    OrderController --> TypedClient

    MenuController --> ContractValidator
    MenuController --> TypedClient

    TenantController --> ContractValidator
    TenantController --> AdminClient

    WebhookController --> SanitizerService
    WebhookController --> MaskingService
    WebhookController --> AdminClient
```

### 4.2 Componentes do Backend Supabase / PostgreSQL

O banco de dados é um elemento ativo de computação e segurança, empregando isolamento no kernel:

```mermaid
graph TD
    subgraph PgKernel ["PostgreSQL 15 Kernel Security"]
        RLS_Engine["Row Level Security (RLS) Engine"]
        ContextHelpers["Funções SECURITY DEFINER<br/>- current_user_tenant_id()<br/>- current_user_role()<br/>- is_superadmin()"]
    end

    subgraph CoreTables ["Tabelas com RLS Mandatório"]
        T_Tenants["public.tenants"]
        T_Settings["public.tenant_settings"]
        T_Profiles["public.profiles"]
        T_Categories["public.categories"]
        T_Products["public.products"]
        T_PizzaSizes["public.pizza_sizes"]
        T_PizzaFlavors["public.pizza_flavors"]
        T_Orders["public.orders"]
        T_OrderItems["public.order_items"]
        T_History["public.order_status_history"]
        T_Audit["public.audit_logs (Imutável)"]
    end

    subgraph AutomatedTriggers ["Triggers de Integridade & Auditoria"]
        Trg_AuthUser["on_auth_user_created<br/>(handle_new_user)"]
        Trg_Updated["handle_updated_at<br/>(Atualização automática de timestamp)"]
        Trg_History["trg_order_status_history<br/>(handle_order_status_change)"]
        Trg_ImmutableAudit["trg_audit_logs_immutable<br/>(prevent_audit_log_modification)"]
    end

    RLS_Engine --> ContextHelpers
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Tenants
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Settings
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Profiles
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Categories
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Products
    ContextHelpers -.->|Aplica Filtro tenant_id| T_PizzaSizes
    ContextHelpers -.->|Aplica Filtro tenant_id| T_PizzaFlavors
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Orders
    ContextHelpers -.->|Aplica Filtro tenant_id| T_OrderItems
    ContextHelpers -.->|Aplica Filtro tenant_id| T_History
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Audit

    T_Orders --> Trg_History
    T_History --> T_History
    T_Audit --> Trg_ImmutableAudit
    T_Profiles --> Trg_Updated
```

---

## 5. Nível 4: Fluxos Operacionais e Dinâmica de Execução (Runtime Flows)

### 5.1 Fluxo de Checkout Transacional e Split de Pagamentos

A sequência a seguir demonstra o caminho percorrido desde o fechamento do carrinho até a notificação bancária com divisão de receita entre a plataforma SaaS e a pizzaria parceira:

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Consumidor Final
    participant Web as Next.js Web Client (Borda)
    participant Sec as @pizzaria/security
    participant Redis as Redis Cache
    participant Stripe as Stripe Connect Gateway
    participant Supa as Supabase PostgreSQL (RLS)
    participant KDS as Web Pizzaria (KDS)

    Cliente->>Web: Submete Pedido (Itens, Endereço, Cartão Tokenizado)
    Web->>Sec: Valida X-Idempotency-Key + Contrato Zod (CreateOrderSchema)
    Sec->>Redis: Tenta adquirir lock atômico (SET key NX EX 30)
    alt Chave já existente em processamento
        Redis-->>Sec: Lock falhou (conflito)
        Sec-->>Web: HTTP 409 Conflict (OPERATION_IN_PROGRESS)
        Web-->>Cliente: Exibe aviso de processamento
    else Lock adquirido com sucesso
        Redis-->>Sec: OK
        Sec->>Stripe: Cria PaymentIntent com Destination Charge<br/>- Amount: R$ 100,00<br/>- Application Fee (SaaS 4%): R$ 4,00<br/>- Destination (Tenant Stripe Account): R$ 96,00
        Stripe-->>Sec: Transação Aprovada (payment_intent_id)
        Sec->>Supa: Inicia Transação DB (INSERT orders + order_items)
        Note over Supa: RLS assegura gravação vinculada ao tenant_id do pedido
        Supa-->>Sec: Pedido Criado (Status: received, Payment: paid)
        Sec->>Redis: Grava resposta cacheada para Idempotency-Key (TTL: 24h)
        Sec->>Redis: Libera Lock de processamento
        Sec-->>Web: Retorna Pedido Criado (HTTP 201 Created)
        Web-->>Cliente: Exibe tela de confirmação e rastreamento
        Supa--)KDS: CDC Realtime dispara alerta sonoro de novo pedido
    end
```

### 5.2 Fluxo de Atualização de Pedidos em Tempo Real (KDS & Realtime)

```mermaid
sequenceDiagram
    autonumber
    actor Pizzaiolo as Operador de Cozinha (KDS)
    participant AppKDS as web-pizzaria (Port 3001)
    participant SupaAPI as Supabase PostgREST
    participant DB as PostgreSQL
    participant Realtime as Supabase Realtime Engine
    participant WebClient as web-client (Consumidor)

    Pizzaiolo->>AppKDS: Clica em "Iniciar Preparo" (Pedido #1042)
    AppKDS->>SupaAPI: PATCH /rest/v1/orders?id=eq.1042 (status = 'preparing')
    Note over SupaAPI,DB: RLS valida se auth.uid() pertence à cozinha do mesmo tenant_id
    SupaAPI->>DB: UPDATE public.orders SET status = 'preparing' WHERE id = '1042'
    DB->>DB: Trigger trg_order_status_history grava registro:<br/>from_status='received', to_status='preparing'
    DB-->>Realtime: Emite evento WAL lógico (Logical Replication CDC)
    Realtime-->>AppKDS: Atualiza card na tela do KDS (Muda para coluna "No Forno")
    Realtime-->>WebClient: Notifica navegador do consumidor ("Sua pizza foi para o forno!")
```

---

## 6. Matriz de Decisões de Arquitetura (ADRs Relevantes)

| ID          | Título da Decisão                                         |    Status    | Contexto & Justificativa                                                                                                       | Consequências                                                                                                             |
| :---------- | :-------------------------------------------------------- | :----------: | :----------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| **ADR-001** | Single-Database Shared-Schema Multi-Tenancy               | **Aprovado** | Evitar explosão de custos e complexidade operacional de gerenciar milhares de bancos isolados para pequenas pizzarias.         | Exige **Row Level Security (RLS) mandatório** em 100% das tabelas com auditoria de CI/CD para impedir vazamento de dados. |
| **ADR-002** | Contratos Unificados com Zod e TypeScript Estrito         | **Aprovado** | Eliminar dessincronização entre backends, frontends e mobile, garantindo validação de tipos em tempo de compilação e execução. | Dependência do pacote `@pizzaria/api-contracts` em todos os nós da aplicação. Builds orquestrados via Turborepo.          |
| **ADR-003** | Idempotência Mandatória no Checkout                       | **Aprovado** | Conexões móveis instáveis levam consumidores a clicar repetidamente no botão "Finalizar Pedido", gerando cobrança em dobro.    | Exigência do cabeçalho `X-Idempotency-Key` (UUID v4) gerenciado pelo Redis com retenção de 24 horas.                      |
| **ADR-004** | Imutabilidade Física de Logs de Auditoria LGPD            | **Aprovado** | A LGPD exige rastreabilidade íntegra e sem adulteração de incidentes ou acessos a dados pessoais.                              | Criação do trigger `trg_audit_logs_immutable` bloqueando comandos `UPDATE` e `DELETE` no PostgreSQL.                      |
| **ADR-005** | Split de Pagamento via Stripe Connect Destination Charges | **Aprovado** | Isentar a plataforma SaaS de bitributação e transferir automaticamente a responsabilidade fiscal para a pizzaria parceira.     | Redução drástica do escopo financeiro da plataforma e provisionamento de conta conectada durante onboarding do tenant.    |
