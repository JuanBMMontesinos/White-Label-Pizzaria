# 🏛️ Modelo C4 de Arquitetura — Plataforma White-Label Pizzaria

> **Classificação**: Documento Técnico e Arquitetural Estratégico  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Padrão de Modelagem**: C4 Model (Context, Containers, Components, Code/Flows)  
> **Versão**: 2.0 (Fases 1 a 5 - Ecossistema Completo com Mobile Nativo e Camada Autônoma de IA)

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
   - 5.3 [Fluxo de Registro de Dispositivo Móvel e Disparo de Push Notifications (FCM / APNs)](#53-fluxo-de-registro-de-dispositivo-móvel-e-disparo-de-push-notifications-fcm--apns)
   - 5.4 [Fluxo de Reconhecimento Óptico de Cardápios Físicos via IA Multimodal (Gemini 1.5 Flash)](#54-fluxo-de-reconhecimento-óptico-de-cardápios-físicos-via-ia-multimodal-gemini-15-flash)
   - 5.5 [Fluxo do Ciclo de Auto-Recuperação e Correção Autônoma de Incidentes (Self-Healing)](#55-fluxo-do-ciclo-de-auto-recuperação-e-correção-autônoma-de-incidentes-self-healing)
6. [Matriz de Decisões de Arquitetura (ADRs Relevantes)](#6-matriz-de-decisões-de-arquitetura-adrs-relevantes)

---

## 1. Visão Geral do Modelo C4

O modelo C4 organiza a arquitetura de software em quatro níveis hierárquicos de abstração crescente de detalhes: **Contexto**, **Contêineres**, **Componentes** e **Código/Fluxos**.

Este documento formaliza a arquitetura da plataforma **Pizzaria White-Label**, evidenciando:

- O isolamento estrito entre inquilinos (**Multi-Tenancy** com **Row Level Security - RLS**).
- A integração entre canais de consumo (**Web Client**, **Mobile Android**, **Mobile iOS**), gestão operacional (**Web Pizzaria / KDS**) e governança corporativa (**Backoffice Admin**).
- A cooperação com gateways externos de pagamento (Stripe Connect e Pix Banco Central) e infraestrutura de borda (Cloudflare Zero-Trust WAF).
- A camada de Inteligência Artificial autônoma (**@pizzaria/ai-engine**) abrangendo OCR de cardápios (Google Gemini 1.5 Flash), algoritmo preditivo de insumos (WMA), precificação dinâmica com modulação de picos e pipeline de autocorreção em produção (Self-Healing).

---

## 2. Nível 1: Diagrama de Contexto do Sistema (System Context)

O Diagrama de Contexto estabelece as fronteiras do sistema, destacando os atores humanos (usuários e operadores) e os sistemas externos integrados.

```mermaid
C4Context
    title Diagrama de Contexto de Sistema (Nível 1) - Plataforma White-Label Pizzaria

    Person(customer, "Consumidor Final", "Navega pelo cardápio da pizzaria, monta pedidos personalizados via Web ou Apps Nativos (Android/iOS) e realiza pagamento online.")
    Person(kitchen, "Equipe de Cozinha / Pizzaiolo", "Opera o Kitchen Display System (KDS), alterando status de montagem e forno.")
    Person(courier, "Entregador / Courier", "Recebe pedidos prontos para despacho e atualiza o rastreio da entrega.")
    Person(tenant_admin, "Gestor da Pizzaria (Tenant Admin)", "Configura cardápio, aprova promoções relâmpago, visualiza previsão de estoque e relatórios da loja.")
    Person(superadmin, "Superadministrador (SaaS)", "Provisiona novos tenants, gerencia planos, domínios e monitora métricas globais.")

    Enterprise_Boundary(b0, "Ecossistema White-Label Pizzaria") {
        System(pizzaria_system, "Plataforma Pizzaria White-Label", "Permite a operação de múltiplas marcas de pizzarias sob domínio customizado, com separação lógica total, split financeiro e automações de IA.")
    }

    System_Ext(cloudflare_edge, "Cloudflare Edge & WAF", "Fornece mitigação DDoS L3/L4/L7, SSL/TLS terminação, WAF gerenciado e cache global.")
    System_Ext(stripe_gateway, "Stripe Connect Gateway", "Processamento de cartão de crédito e split automatizado entre plataforma e pizzaria.")
    System_Ext(pix_psp, "PSP Pix / Banco Central", "Emissão e conciliação de QR Code Pix dinâmico via webhook bancário.")
    System_Ext(push_gateways, "Push Gateways (FCM & APNs)", "Entrega de notificações push de status do pedido e alertas de promoções relâmpago para Android e iOS.")
    System_Ext(gemini_ai, "Google Gemini 1.5 Flash API", "Processamento multimodal de visão computacional para OCR e extração estruturada de cardápios físicos.")
    System_Ext(sentry_err, "Sentry & Observabilidade", "Captura de exceções não tratadas e envio de eventos para o webhook de auto-recuperação da plataforma.")
    System_Ext(gh_actions, "GitHub Actions CI/CD", "Execução automatizada de testes de regressão e abertura de Pull Requests pelo agente de Self-Healing.")
    System_Ext(mail_service, "Serviço Transacional de E-mail", "Envio de comprovantes, confirmações de pedidos e links de recuperação de senha.")
    System_Ext(maps_api, "APIs de Geolocalização / CEP", "Cálculo de distância, roteirização de frete e validação de endereços.")

    Rel(customer, cloudflare_edge, "Acessa vitrine web ou apps móveis nativos", "HTTPS / TLS 1.3")
    Rel(kitchen, cloudflare_edge, "Acessa terminal KDS da cozinha", "HTTPS / WSS")
    Rel(courier, cloudflare_edge, "Acessa painel de despacho", "HTTPS")
    Rel(tenant_admin, cloudflare_edge, "Administra catálogo, estoque preditivo e promoções", "HTTPS")
    Rel(superadmin, cloudflare_edge, "Administra plataforma SaaS", "HTTPS")

    Rel(cloudflare_edge, pizzaria_system, "Encaminha requisições filtradas e autenticadas", "HTTP/2, Nonce CSP")
    Rel(pizzaria_system, stripe_gateway, "Tokeniza e liquida transações com split", "REST API / HTTPS")
    Rel(pizzaria_system, pix_psp, "Gera chaves Pix e recebe webhooks", "mTLS / Webhook")
    Rel(pizzaria_system, push_gateways, "Despacha push notifications (FCM & APNs)", "HTTP/2 / REST")
    Rel(pizzaria_system, gemini_ai, "Envia fotos de cardápios para digitalização", "REST API / HTTPS")
    Rel(sentry_err, pizzaria_system, "Dispara alerta de erro em produção para triagem", "Webhook HTTPS")
    Rel(pizzaria_system, gh_actions, "Dispara workflow de self-healing para correção de bug", "GitHub REST API")
    Rel(pizzaria_system, mail_service, "Dispara e-mails operacionais", "SMTP / REST")
    Rel(pizzaria_system, maps_api, "Consulta CEP e calcula rotas", "REST API")
```

---

## 3. Nível 2: Diagrama de Contêineres (Containers)

O Diagrama de Contêineres detalha as aplicações web, clientes móveis nativos, bibliotecas compartilhadas, bancos de dados, filas e serviços que compõem o ecossistema.

```mermaid
C4Container
    title Diagrama de Contêineres (Nível 2) - Plataforma White-Label Pizzaria

    Person(customer, "Consumidor Final", "Cliente de qualquer tenant via Web ou Mobile Nativo")
    Person(staff, "Operador de Loja", "Cozinha, Caixa ou Gestor")
    Person(superadmin, "Superadmin", "Administrador do SaaS")

    Container_Boundary(frontend_apps, "Aplicações de Borda (Monorepo Turborepo)") {
        Container(backend_api, "backend-api (Port 3333)", "Node.js 20, Fastify v4, TypeScript, Zod", "API REST transacional de alta performance para catálogo, motor FSM, split, push notifications, IA e self-healing.")
        Container(web_client, "web-client (Port 3000)", "Next.js 15, React 18, Tailwind CSS", "Storefront do consumidor final. Resolve o tenant por domínio/subdomínio e injeta design tokens específicos.")
        Container(web_pizzaria, "web-pizzaria (Port 3001)", "Next.js 15, React 18, Tailwind CSS", "Painel operacional para Cozinha (KDS), Balcão, Caixa (PDV), Estoque Preditivo e Gestor do restaurante.")
        Container(backoffice_admin, "backoffice-admin (Port 3002)", "Next.js 15, React 18, Tailwind CSS", "Painel Superadmin do SaaS: provisionamento de lojas, faturamento e governança de tenants.")
        Container(mobile_android, "mobile-android", "Android 8.0+, Jetpack Compose, Kotlin, Coil, Retrofit", "App móvel nativo Android com suporte a push FCM, offline caching e renderização orientada a tokens.")
        Container(mobile_ios, "mobile-ios", "iOS 17+, SwiftUI, Swift Concurrency, URLSession", "App móvel nativo iOS com suporte a push APNs e componentes SwiftUI adaptados a tokens.")
    }

    Container_Boundary(shared_pkgs, "Pacotes Compartilhados (pnpm Workspaces)") {
        Container(api_contracts, "@pizzaria/api-contracts", "TypeScript, Zod", "Validação estrita de contratos de API, DTOs, esquemas de dispositivos e tipos unificados.")
        Container(design_tokens, "@pizzaria/design-tokens", "CSS Tokens, Tailwind Preset", "Variáveis de design exportadas para Web, Android Compose e iOS SwiftUI.")
        Container(pkg_security, "@pizzaria/security", "TypeScript, Web Crypto API", "Middleware de segurança, sanitizador contra XSS/SQLi, Strict CSP e rate limiter.")
        Container(pkg_database, "@pizzaria/database", "TypeScript, Supabase JS", "Clientes tipados (TypedSupabaseClient) para contexto de navegador e admin com 8 migrações SQL.")
        Container(ai_engine, "@pizzaria/ai-engine", "TypeScript, Google GenAI SDK, WMA, AST", "Motor unificado de IA contendo parser de cardápio multimodal Gemini, WMA de estoque, precificação dinâmica e triagem de erros.")
    }

    Container_Boundary(infra_tier, "Camada de Dados & Infraestrutura") {
        ContainerDb(supabase_db, "Supabase PostgreSQL 15", "PostgreSQL, pg_crypto, RLS", "Armazena tenants, catálogo, pedidos, pagamentos, tokens de push, insumos e eventos de precificação com RLS Zero-Trust.")
        Container(supabase_auth, "Supabase GoTrue (Auth)", "Go / JWT", "Gerencia identidade, MFA, emissão de JWTs assinados e integração com tabela profiles.")
        Container(supabase_realtime, "Supabase Realtime Engine", "Elixir / WebSockets", "Propaga atualizações instantâneas de status de pedidos para o KDS e Web Client via Postgres CDC.")
        ContainerDb(redis_cache, "Redis 7 Local / Cloud", "In-Memory Key-Value", "Sliding window rate-limiting por IP/Tenant, locks de idempotência e cache de resolução de domínios.")
    }

    System_Ext(stripe, "Stripe Connect", "Split financeiro e adquirente")
    System_Ext(pix_service, "PSP Pix", "Liquidação instantânea")
    System_Ext(fcm, "Firebase Cloud Messaging", "Push delivery para Android")
    System_Ext(apns, "Apple Push Notification", "Push delivery para iOS")
    System_Ext(gemini, "Google Gemini 1.5 Flash", "Extração multimodal de cardápio")
    System_Ext(gh_runner, "GitHub Actions Runner", "Execução autônoma de Self-Healing")

    Rel(customer, web_client, "Faz pedidos e acompanha status", "HTTPS")
    Rel(customer, mobile_android, "Faz pedidos e recebe push", "HTTPS")
    Rel(customer, mobile_ios, "Faz pedidos e recebe push", "HTTPS")
    Rel(staff, web_pizzaria, "Gerencia KDS, caixa e promoções", "HTTPS / WSS")
    Rel(superadmin, backoffice_admin, "Administra SaaS", "HTTPS")

    Rel(web_client, backend_api, "Envia pedidos e consulta catálogo", "HTTPS / JSON")
    Rel(mobile_android, backend_api, "Envia pedidos e registra token FCM", "HTTPS / JSON")
    Rel(mobile_ios, backend_api, "Envia pedidos e registra token APNs", "HTTPS / JSON")
    Rel(web_pizzaria, backend_api, "Avança pedidos, consulta estoque preditivo", "HTTPS / JSON")
    Rel(backoffice_admin, backend_api, "Configura splits e parâmetros", "HTTPS / JSON")

    Rel(backend_api, pkg_security, "Validação de sanitização e HMAC", "In-Process")
    Rel(backend_api, api_contracts, "Valida contratos de entrada e saída", "In-Process")
    Rel(backend_api, pkg_database, "Persiste dados com RLS", "In-Process")
    Rel(backend_api, ai_engine, "Executa OCR, predição de estoque e triagem de erros", "In-Process")

    Rel(mobile_android, design_tokens, "Consome temas e cores", "In-Process / Export")
    Rel(mobile_ios, design_tokens, "Consome temas e cores", "In-Process / Export")

    Rel(backend_api, fcm, "Envia push para Android", "HTTP/2 REST")
    Rel(backend_api, apns, "Envia push para iOS", "HTTP/2 REST")
    Rel(ai_engine, gemini, "Processa fotos de cardápio com visão computacional", "HTTPS")
    Rel(backend_api, gh_runner, "Dispara workflow de autocorreção em caso de bug", "GitHub API")

    Rel(pkg_database, supabase_auth, "Autentica usuário e emite JWT", "HTTPS")
    Rel(pkg_database, supabase_db, "Persiste e consulta dados com RLS", "PostgreSQL Protocol / HTTPS")
    Rel(web_pizzaria, supabase_realtime, "Assina eventos de novos pedidos e KDS", "WSS")
    Rel(web_client, supabase_realtime, "Acompanha status do pedido em tempo real", "WSS")
    Rel(pkg_security, redis_cache, "Verifica rate-limit e idempotency locks", "TCP Redis Protocol")

    Rel(backend_api, stripe, "Liquida transações com split", "HTTPS SDK")
    Rel(backend_api, pix_service, "Gera cobrança e processa webhook", "HTTPS")
```

---

## 4. Nível 3: Diagramas de Componentes (Components)

### 4.1 Componentes do Core de Aplicação & Borda Next.js

O diagrama a seguir detalha a anatomia interna dos serviços de aplicação, controladores do backend e módulos de IA:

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
        DeviceController["DeviceController<br/>(Registro de Tokens FCM/APNs)"]
        AiController["AiController<br/>(Upload & OCR de Cardápios)"]
        StockController["StockController<br/>(Previsão WMA & Insumos)"]
        PricingController["PricingController<br/>(Congestionamento & Flash Sale)"]
        SystemController["ErrorWebhookController<br/>(Triagem & Self-Healing)"]
    end

    subgraph DomainServices ["Serviços de Domínio & IA"]
        IdempotencyService["IdempotencyManager<br/>(Lock Redis + SHA-256 Payload Hash)"]
        SanitizerService["InputSanitizer<br/>(Remoção XSS, SQLi/NoSQLi Detection)"]
        ContractValidator["ZodContractValidator<br/>(@pizzaria/api-contracts)"]
        PaymentSplitEngine["PaymentSplitEngine<br/>(Stripe Connect Transfers & Fees)"]
        PushNotificationService["PushNotificationService<br/>(FCM & APNs Dispatcher)"]
        MenuOcrService["MenuOcrService<br/>(Gemini 1.5 Flash Vision Engine)"]
        StockPredictionService["StockPredictionService<br/>(WMA 4 Semanas + Multiplicadores)"]
        DynamicPricingService["DynamicPricingService<br/>(Floor Price Guardrail & Flash Sales)"]
        SelfHealingPipeline["SelfHealingPipeline<br/>(Deduplicação SHA-256 & CI Dispatch)"]
    end

    subgraph DataAccess ["Camada de Dados & Clientes"]
        TypedClient["TypedSupabaseClient<br/>(Contexto do Usuário + RLS)"]
        AdminClient["ElevatedAdminClient<br/>(Service Role Key - Tarefas de Sistema)"]
    end

    Req["Requisição HTTP de Entrada"] --> MW_Entry
    MW_Entry --> TenantResolver
    MW_Entry --> SecurityMW
    MW_Entry --> RateLimiter

    RateLimiter -->|Permitido| OrderController
    RateLimiter -->|Permitido| MenuController
    RateLimiter -->|Permitido| TenantController
    RateLimiter -->|Permitido| WebhookController
    RateLimiter -->|Permitido| DeviceController
    RateLimiter -->|Permitido| AiController
    RateLimiter -->|Permitido| StockController
    RateLimiter -->|Permitido| PricingController
    RateLimiter -->|Permitido| SystemController

    OrderController --> IdempotencyService
    OrderController --> ContractValidator
    OrderController --> TypedClient
    OrderController --> PushNotificationService

    DeviceController --> ContractValidator
    DeviceController --> TypedClient
    DeviceController --> PushNotificationService

    AiController --> MenuOcrService
    AiController --> AdminClient

    StockController --> StockPredictionService
    StockController --> TypedClient

    PricingController --> DynamicPricingService
    PricingController --> TypedClient

    SystemController --> SelfHealingPipeline
    SystemController --> AdminClient

    WebhookController --> SanitizerService
    WebhookController --> AdminClient
```

### 4.2 Componentes do Backend Supabase / PostgreSQL

O banco de dados é um elemento ativo de computação e segurança com RLS Zero-Trust em todas as tabelas:

```mermaid
graph TD
    subgraph PgKernel ["PostgreSQL 15 Kernel Security"]
        RLS_Engine["Row Level Security (RLS) Engine"]
        ContextHelpers["Funções SECURITY DEFINER<br/>- current_user_tenant_id()<br/>- current_user_role()<br/>- is_superadmin()"]
    end

    subgraph CoreTables ["Tabelas do Sistema com RLS Mandatório"]
        T_Tenants["public.tenants"]
        T_Profiles["public.profiles"]
        T_Products["public.products (min_cost_price)"]
        T_Orders["public.orders"]
        T_Devices["public.user_devices (Fase 4)"]
        T_NotifLogs["public.notification_logs (Fase 4)"]
        T_Inventory["public.inventory_items (Fase 5)"]
        T_StockReports["public.stock_prediction_reports (Fase 5)"]
        T_PricingConfigs["public.dynamic_pricing_configs (Fase 5)"]
        T_PricingEvents["public.dynamic_pricing_events (Fase 5)"]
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
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Profiles
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Products
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Orders
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Devices
    ContextHelpers -.->|Aplica Filtro tenant_id| T_NotifLogs
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Inventory
    ContextHelpers -.->|Aplica Filtro tenant_id| T_StockReports
    ContextHelpers -.->|Aplica Filtro tenant_id| T_PricingConfigs
    ContextHelpers -.->|Aplica Filtro tenant_id| T_PricingEvents
    ContextHelpers -.->|Aplica Filtro tenant_id| T_Audit

    T_Orders --> Trg_History
    T_Audit --> Trg_ImmutableAudit
    T_Profiles --> Trg_Updated
```

---

## 5. Nível 4: Fluxos Operacionais e Dinâmica de Execução (Runtime Flows)

### 5.1 Fluxo de Checkout Transacional e Split de Pagamentos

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
    participant Push as PushNotificationService
    participant Mobile as Dispositivo Móvel do Cliente

    Pizzaiolo->>AppKDS: Clica em "Iniciar Preparo" (Pedido #1042)
    AppKDS->>SupaAPI: PATCH /rest/v1/orders?id=eq.1042 (status = 'preparing')
    Note over SupaAPI,DB: RLS valida se auth.uid() pertence à cozinha do mesmo tenant_id
    SupaAPI->>DB: UPDATE public.orders SET status = 'preparing' WHERE id = '1042'
    DB->>DB: Trigger trg_order_status_history grava registro:<br/>from_status='received', to_status='preparing'
    DB-->>Realtime: Emite evento WAL lógico (Logical Replication CDC)
    Realtime-->>AppKDS: Atualiza card na tela do KDS (Muda para coluna "No Forno")
    AppKDS->>Push: Dispara notificação push de avanço de status
    Push->>Mobile: "Sua pizza acabou de entrar no forno! 🍕🔥"
```

### 5.3 Fluxo de Registro de Dispositivo Móvel e Disparo de Push Notifications (FCM / APNs)

```mermaid
sequenceDiagram
    autonumber
    actor App as App Nativo (Android / iOS)
    participant API as backend-api (Port 3333)
    participant DB as Supabase DB (user_devices)
    participant FCM as Firebase Cloud Messaging
    participant APNs as Apple Push Notification service

    App->>App: Inicializa Firebase SDK / APNs Register
    App->>API: POST /api/v1/devices (token, platform, model, appVersion)
    API->>API: Valida RegisterDeviceSchema + Bearer JWT + Tenant
    API->>DB: UPSERT user_devices ON CONFLICT (tenant_id, user_id, platform, token)
    DB-->>API: Dispositivo registrado (id, is_active=true)
    API-->>App: HTTP 200 OK (Dispositivo ativado)

    Note over API,FCM: Quando status do pedido muda para 'out_for_delivery':
    API->>DB: SELECT token, platform FROM user_devices WHERE user_id = :userId AND is_active = true
    DB-->>API: Lista de tokens válidos
    alt Plataforma Android
        API->>FCM: Envia mensagem FCM com notification + data payload
        FCM-->>App: Push exibido na bandeja do sistema Android
    else Plataforma iOS
        API->>APNs: Envia payload APNs via HTTP/2 com aps.alert
        APNs-->>App: Notificação exibida no iOS
    end
    API->>DB: INSERT INTO notification_logs (status='delivered', latency_ms=45)
```

### 5.4 Fluxo de Reconhecimento Óptico de Cardápios Físicos via IA Multimodal (Gemini 1.5 Flash)

```mermaid
sequenceDiagram
    autonumber
    actor Gestor as Gestor da Pizzaria
    participant Front as web-pizzaria (Onboarding)
    participant API as backend-api (/api/v1/ai/parse-menu)
    participant AI as @pizzaria/ai-engine
    participant Gemini as Google Gemini 1.5 Flash API
    participant DB as Supabase DB (Catalog)

    Gestor->>Front: Faz upload de 2 fotos do cardápio físico (JPEG / PNG)
    Front->>API: POST /api/v1/ai/parse-menu (multipart/form-data)
    API->>AI: validateMenuMedia(files) & pré-processamento de contraste CLAHE
    AI->>Gemini: generateContent(contents, responseSchema=MenuImportSchema)
    Gemini-->>AI: JSON estruturado com categorias, pizzas, tamanhos e ingredientes
    AI->>AI: Avalia matriz de confiança (se confiança < 85%, marca requires_review=true)
    AI-->>API: MenuImportPayload validado
    API-->>Front: Retorna estrutura do cardápio para conferência
    Front->>Gestor: Exibe tela interativa de revisão com campos sinalizados
    Gestor->>Front: Confirma e clica em "Salvar no Catálogo"
    Front->>DB: Inserção em lote em categories, products e pizza_flavors
```

### 5.5 Fluxo do Ciclo de Auto-Recuperação e Correção Autônoma de Incidentes (Self-Healing)

```mermaid
sequenceDiagram
    autonumber
    actor Prod as Aplicação em Produção
    participant Webhook as backend-api (/api/v1/system/error-webhook)
    participant Triage as SelfHealingPipeline (Triage & Deduplication)
    participant Memory as Deduplication Memory / DB
    participant GitHub as GitHub Actions (self-healing.yml)
    participant AI as Agente de IA Reparador (Deep Reasoning)
    participant Repo as Repositório Git (Pull Request)

    Prod->>Webhook: Dispara evento de erro 500 com Stack Trace completo
    Webhook->>Triage: Normaliza caminho do arquivo e extrai linha de código
    Triage->>Triage: Avalia filtros de exclusão (ignora erro externo 502, timeout de gateway)
    Triage->>Memory: Calcula SHA-256 fingerprint do erro
    alt Erro já reportado na janela de 1 hora
        Memory-->>Triage: Duplicata detectada (incrementa contador de ocorrências)
        Triage-->>Webhook: 200 OK (DUPLICATE_SUPPRESSED)
    else Novo erro de lógica interna elegível
        Memory-->>Triage: Novo incidente registrado
        Triage->>GitHub: Dispara workflow via repository_dispatch (event_type: self-heal-trigger)
        Webhook-->>Prod: 200 OK (INCIDENT_TRIAGED_AND_TRIGGERED)
        GitHub->>AI: Executa script pnpm ai:self-heal com stack trace e código fonte
        AI->>AI: Analisa AST, gera correção determinística e escreve teste de regressão Vitest
        AI->>GitHub: Executa 'pnpm test' e 'turbo run build' para validação
        GitHub->>Repo: Cria branch fix/auto-heal-{fingerprint} e abre Pull Request com label 'self-healing'
    end
```

---

## 6. Matriz de Decisões de Arquitetura (ADRs Relevantes)

| ID          | Título da Decisão                                          |    Status    | Contexto & Justificativa                                                                                                        | Consequências                                                                                                             |
| :---------- | :--------------------------------------------------------- | :----------: | :------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------ |
| **ADR-001** | Single-Database Shared-Schema Multi-Tenancy                | **Aprovado** | Evitar explosão de custos e complexidade operacional de gerenciar milhares de bancos isolados para pequenas pizzarias.          | Exige **Row Level Security (RLS) mandatório** em 100% das tabelas com auditoria de CI/CD para impedir vazamento de dados. |
| **ADR-002** | Contratos Unificados com Zod e TypeScript Estrito          | **Aprovado** | Eliminar dessincronização entre backends, frontends e mobile, garantindo validação de tipos em tempo de compilação e execução.  | Dependência do pacote `@pizzaria/api-contracts` em todos os nós da aplicação. Builds orquestrados via Turborepo.          |
| **ADR-003** | Idempotência Mandatória no Checkout                        | **Aprovado** | Conexões móveis instáveis levam consumidores a clicar repetidamente no botão "Finalizar Pedido", gerando cobrança em dobro.     | Exigência do cabeçalho `X-Idempotency-Key` (UUID v4) gerenciado pelo Redis com retenção de 24 horas.                      |
| **ADR-004** | Imutabilidade Física de Logs de Auditoria LGPD             | **Aprovado** | A LGPD exige rastreabilidade íntegra e sem adulteração de incidentes ou acessos a dados pessoais.                               | Criação do trigger `trg_audit_logs_immutable` bloqueando comandos `UPDATE` e `DELETE` no PostgreSQL.                      |
| **ADR-005** | Split de Pagamento via Stripe Connect Destination Charges  | **Aprovado** | Isentar a plataforma SaaS de bitributação e transferir automaticamente a responsabilidade fiscal para a pizzaria parceira.      | Redução drástica do escopo financeiro da plataforma e provisionamento de conta conectada durante onboarding do tenant.    |
| **ADR-006** | Gemini 1.5 Flash para OCR Multimodal de Cardápios          | **Aprovado** | Modelos tradicionais de OCR perdem a estrutura tabular e descrições de pizzas artesanais, além de alto custo de treinamento.    | Extração estruturada direta via `responseSchema` com latência média de 1.8s e custo aproximado de $0.0003 por cardápio.   |
| **ADR-007** | Arquitetura Mobile Nativa com Design Tokens Compartilhados | **Aprovado** | Oferecer experiência de usuário fluida e de alto desempenho no Android (Compose) e iOS (SwiftUI) sem duplicar regras de estilo. | Pacote `@pizzaria/design-tokens` exporta paletas e tipografia compiladas para Kotlin e Swift.                             |
| **ADR-008** | Predição de Estoque com Média Móvel Ponderada (WMA)        | **Aprovado** | Reduzir perdas por desperdício de insumos perecíveis em fins de semana sem exigir infraestrutura pesada de MLOps.               | Algoritmo determinístico WMA com pesos decrescentes (40%, 30%, 20%, 10%) e multiplicadores climáticos e esportivos.       |
| **ADR-009** | Pipeline Autônomo de Self-Healing para Resolução de Bugs   | **Aprovado** | Reduzir o MTTR (Mean Time to Resolution) de falhas em produção em horários de pico sem intervenção humana imediata.             | Triagem com SHA-256, geração de testes de regressão Vitest e abertura de Pull Requests automáticos no GitHub.             |
