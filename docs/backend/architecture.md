# 🏗️ Arquitetura do Backend — Plataforma White-Label Pizzaria

> **Classificação**: Documento Técnico e Arquitetural de Engenharia  
> **Serviço**: `apps/backend-api`  
> **Framework Base**: Node.js 20+ LTS, Fastify v4, TypeScript 5 (Strict), Supabase / PostgreSQL 15+  
> **Versão da API**: v1 (Prefixos `/api/v1`)  
> **Data de Atualização**: Outubro de 2026

---

## 📑 Sumário

1. [Visão Geral e Princípios Arquiteturais](#1-visão-geral-e-princípios-arquiteturais)
2. [Diagrama de Arquitetura de Módulos](#2-diagrama-de-arquitetura-de-módulos)
3. [Composição Modular e Responsabilidades](#3-composição-modular-e-responsabilidades)
4. [Injeção de Dependências e Camadas de Abstração](#4-injeção-de-dependências-e-camadas-de-abstração)
5. [Ciclo de Vida da Requisição HTTP (Request Lifecycle)](#5-ciclo-de-vida-da-requisição-http-request-lifecycle)
6. [Segurança em Camadas e Isolamento Multi-Tenant](#6-segurança-em-camadas-e-isolamento-multi-tenant)
7. [Padronização de Respostas e Tratamento de Erros RFC 7807](#7-padronização-de-respostas-e-tratamento-de-erros-rfc-7807)

---

## 1. Visão Geral e Princípios Arquiteturais

A **Backend API** do ecossistema White-Label Pizzaria foi concebida sob os princípios da **Arquitetura Limpa (Clean Architecture)** e **Domain-Driven Design (DDD)** modular, estruturada como um **Monólito Modular de Alta Performance**.

A escolha do **Fastify** em detrimento de frameworks legados (como Express) fundamenta-se em:

- **Throughput Extremo**: Baixo overhead de abstração, atingindo até 3x mais requisições por segundo em picos de alta demanda (sextas e sábados à noite).
- **Tipagem Estrita Ponta a Ponta**: Integração nativa de schemas com **Zod** e o pacote compartilhado `@pizzaria/api-contracts`.
- **Pipeline de Hooks Determinístico**: Ciclo de vida previsível com interceptores dedicados para segurança, resolução multi-tenant e validação.
- **Isolamento de Domínio**: Cada módulo (`catalog`, `orders`, `payments`, etc.) possui limites bem delineados, encapsulando controllers, serviços, regras de negócio e repositórios.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        HTTP / JSON & WebSockets                        │
└───────────────────────────────────┬────────────────────────────────────┘
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   Fastify Engine & Pipeline Hooks                      │
│     (Helmet, CORS, Rate Limit, Tenant Resolver, Auth/Role Guards)      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     Modules Controllers Layer                          │
│     (CatalogController, OrderController, PaymentController, etc.)      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                       Domain & Services Layer                          │
│  (OrderStateMachine, DeliveryCalc, FeeCalc, GatewayFactory, Realtime)  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     Repositories & Data Access                         │
│         (Supabase Client, Service Role Admin, PostgreSQL 15+)          │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Diagrama de Arquitetura de Módulos

O backend organiza-se em módulos coesos que cooperam via contratos tipados e emissão de eventos em tempo real:

```mermaid
flowchart TB
    subgraph ClientLayer [Clientes e Canais de Acesso]
        WebStore[Web Storefront / Cardápio Digital]
        MobileApp[Mobile App do Cliente]
        KDSApp[Painel Operacional / KDS Cozinha]
        BackofficeApp[Painel Gestor / Admin Tenant]
        PaymentWebhooks[Webhooks Gateways: Mercado Pago & Stripe]
    end

    subgraph FastifyCore [Fastify Application Core - apps/backend-api]
        subgraph MiddlewaresPipeline [Pipeline de Segurança & Contexto]
            CorsHelmet[CORS & Helmet Security Headers]
            RateLimiter[Rate Limiting - 300 req/min]
            TenantResolver[Tenant Resolver - Header X-Tenant-Slug / Host]
            AuthGuard[Auth Guard - JWT Bearer Supabase]
            RoleGuard[RBAC Role Guard - Attendant/Kitchen/Admin/Courier]
        end

        subgraph Modules [Módulos Funcionais]
            subgraph ModCatalog [Módulo Catálogo]
                CatalogCtrl[Catalog Controller]
                CatalogSvc[Catalog Service]
                PizzaCalc[Pizza Pricing Calculator]
                StockSvc[Stock Availability Service]
            end

            subgraph ModOrders [Módulo de Pedidos - Order Engine]
                OrderCtrl[Order Controller]
                OrderSvc[Order Service]
                OrderFSM[Order State Machine]
                DeliveryCalc[Freight & Distance Calculator]
                OperatingHours[Operating Hours Engine]
                OrderRepo[Order Repository]
            end

            subgraph ModPayments [Módulo de Pagamentos & Split]
                PaymentCtrl[Payment Controller]
                PaymentSvc[Payment Service]
                WebhookSvc[Resilient Webhook Service]
                FeeCalc[Split Fee Calculator]
                SigVerifier[HMAC Signature Verifier]
                GatewayFactory[Payment Gateway Factory]
                MPGateway[Mercado Pago Adapter]
                StripeGateway[Stripe Connect Adapter]
                OfflineGateway[Offline Cash Adapter]
                PaymentRepo[Payment Repository]
            end

            subgraph ModAuth [Módulo Auth & Tenant]
                AuthCtrl[Auth Controller]
                AuthSvc[Auth Service]
                TenantCtrl[Tenant Controller]
                TenantSvc[Tenant Service]
            subgraph ModNotifications [Módulo de Notificações & Mobile Push]
                DeviceCtrl[Device Controller]
                PushSvc[Push Notification Service]
                DeviceRepo[Device Repository]
            end

            subgraph ModAi [Módulo de IA & Visão Computacional]
                AiCtrl[AI Controller]
                MenuParser[AI Engine Menu Parser]
            end

            subgraph ModStock [Módulo de Estoque Preditivo]
                StockCtrl[Stock Controller]
                StockPredSvc[Stock Prediction Service]
                StockJob[Weekly Stock Prediction Job]
            end

            subgraph ModPricing [Módulo de Precificação Dinâmica]
                PricingCtrl[Pricing Controller]
                PricingSvc[Dynamic Pricing Service]
            end

            subgraph ModSystem [Módulo de Sistema & Self-Healing]
                SystemCtrl[Error Webhook Controller]
                SelfHealingSvc[Incident Triage & Deduplication]
            end
        end

        subgraph RealtimeBroker [Serviço de Eventos em Tempo Real]
            RealtimeSvc[Realtime Events Service]
        end
    end

    subgraph Persistence [Infraestrutura & Persistência Externa]
        Postgres[(PostgreSQL 15+ / Supabase DB)]
        SupabaseAuth[Supabase Auth Engine]
        StorageBucket[Supabase Storage: catalog-images]
        SupabaseRealtime[Supabase Realtime Engine / WebSockets]
        MPApi[API Mercado Pago v1]
        StripeApi[API Stripe Connect v1]
        FCMService[Firebase Cloud Messaging - FCM]
        APNsService[Apple Push Notification - APNs]
        GeminiApi[Google Gemini 1.5 Flash API]
        GitHubActions[GitHub Actions Self-Healing CI]
    end

    %% Ligações de Clientes
    WebStore --> CorsHelmet
    MobileApp --> CorsHelmet
    KDSApp --> CorsHelmet
    BackofficeApp --> CorsHelmet
    PaymentWebhooks --> CorsHelmet

    %% Pipeline de Entrada
    CorsHelmet --> RateLimiter --> TenantResolver --> AuthGuard --> RoleGuard

    %% Roteamento para Módulos
    RoleGuard --> CatalogCtrl
    RoleGuard --> OrderCtrl
    RoleGuard --> PaymentCtrl
    RoleGuard --> AuthCtrl
    RoleGuard --> TenantCtrl
    RoleGuard --> DeviceCtrl
    RoleGuard --> AiCtrl
    RoleGuard --> StockCtrl
    RoleGuard --> PricingCtrl
    RoleGuard --> SystemCtrl

    %% Catálogo
    CatalogCtrl --> CatalogSvc
    CatalogSvc --> PizzaCalc
    CatalogSvc --> StockSvc
    CatalogSvc --> StorageBucket
    CatalogSvc --> Postgres

    %% Pedidos
    OrderCtrl --> OrderSvc
    OrderSvc --> OrderFSM
    OrderSvc --> DeliveryCalc
    OrderSvc --> OperatingHours
    OrderSvc --> OrderRepo
    OrderRepo --> Postgres
    OrderSvc --> RealtimeSvc
    OrderSvc --> PushSvc

    %% Notificações & Dispositivos
    DeviceCtrl --> DeviceRepo --> Postgres
    DeviceCtrl --> PushSvc
    PushSvc --> FCMService
    PushSvc --> APNsService
    PushSvc --> Postgres

    %% IA & Cardápio OCR
    AiCtrl --> MenuParser --> GeminiApi

    %% Estoque Preditivo
    StockCtrl --> StockPredSvc --> Postgres
    StockJob --> StockPredSvc

    %% Precificação Dinâmica
    PricingCtrl --> PricingSvc --> Postgres

    %% Sistema & Self-Healing
    SystemCtrl --> SelfHealingSvc --> GitHubActions

    %% Pagamentos
    PaymentCtrl --> PaymentSvc
    PaymentCtrl --> WebhookSvc
    PaymentSvc --> FeeCalc
    PaymentSvc --> GatewayFactory
    WebhookSvc --> SigVerifier
    WebhookSvc --> PaymentRepo
    GatewayFactory --> MPGateway
    GatewayFactory --> StripeGateway
    GatewayFactory --> OfflineGateway
    MPGateway --> MPApi
    StripeGateway --> StripeApi
    PaymentSvc --> PaymentRepo
    PaymentRepo --> Postgres
    WebhookSvc --> OrderFSM
    WebhookSvc --> RealtimeSvc

    %% Realtime
    RealtimeSvc --> SupabaseRealtime
    SupabaseRealtime -.-> KDSApp
    SupabaseRealtime -.-> WebStore

    %% Auth & Tenant
    AuthCtrl --> AuthSvc --> SupabaseAuth
    TenantCtrl --> TenantSvc --> Postgres
```

---

## 3. Composição Modular e Responsabilidades

Cada módulo do backend é autocontido no diretório `src/modules/<modulo>/`:

### 3.1. `modules/orders` (Motor Transacional de Pedidos)

- **`OrderController`**: Recebe requisições HTTP, validação de payload via Zod, extração obrigatória de `X-Idempotency-Key` (UUIDv4) para mutações financeiras/pedidos.
- **`OrderService`**: Orquestra verificação de expediente da loja (`TenantOperatingHours`), cálculo de frete georreferenciado, validação de itens e sabores de pizza fracionada, gravação atômica e publicação de notificações.
- **`OrderStateMachine`**: Máquina de estados finitos que valida se uma transição de status (ex: `received` -> `preparing`) é legal segundo o fluxo da pizzaria e se o papel do usuário autenticado (`UserRole`) possui autorização para efetuá-la.
- **`DeliveryCalculator`**: Validação de CEP, conferência de raio de entrega (Haversine formula / km) e cálculo da taxa dinâmica de entrega.
- **`OrderRepository`**: Interface com o PostgreSQL para persistência do pedido, itens, sabores, histórico de status e transações.

### 3.2. `modules/payments` (Split Automático & Webhooks)

- **`PaymentController`**: Criação de cobranças (Pix dinâmico, Cartão de Crédito com tokenização de segurança, Dinheiro na Entrega), recepção de webhooks públicos e consulta de transações.
- **`PaymentService`**: Aplicação das regras de negócio do SaaS, invocação do gateway correto via `PaymentGatewayFactory` e persistência do split.
- **`FeeCalculator`**: Cálculo matemático com precisão monetária (centavos) da comissão do SaaS (`fixed`, `percentage`, `hybrid` ou fatura postergada para dinheiro `deferred_invoice`).
- **`WebhookService`**: Receptor resiliente com verificação de assinatura HMAC-SHA256, barreira anti-replay por carimbo de data/hora (tolerância máxima de 300 segundos) e idempotência por hash na tabela `processed_events`.
- **`SignatureVerifier`**: Validador criptográfico seguro (mitigando Timing Attacks com `safeEqual`) para Mercado Pago e Stripe Connect.
- **`RealtimeEventsService`**: Despacho de mensagens em tempo real para os canais de cozinha (`kitchen:{tenantId}`) e acompanhamento do consumidor (`order:{orderId}`).

### 3.3. `modules/catalog` (Cardápio e Montagem de Pizzas)

- **`CatalogController`**: Exposição do cardápio público categorizado, administração de produtos e alternância rápida de disponibilidade de ingredientes na cozinha.
- **`PizzaCalculator`**: Motor aritmético de fracionamento de pizzas (1 a 4 sabores) com suporte a precificação por _maior valor_, _média aritmética_ ou _proporcional_.
- **Upload Seguro**: Validação de _Magic Bytes_ (assinatura binária de JPEG, PNG e WebP) para envio de imagens ao Supabase Storage.

### 3.4. `modules/tenants` & `modules/auth`

- **`tenantResolver`**: Middleware que identifica dinamicamente o inquilino a partir do cabeçalho `X-Tenant-Slug` ou subdomínio do Host.
- **`authGuard` & `roleGuard`**: Mecanismo de controle de acesso baseado em papéis (**RBAC**), validando tokens JWT e associando os perfis (`customer`, `attendant`, `kitchen`, `courier`, `tenant_admin`, `superadmin`).

### 3.5. `modules/notifications` (Dispositivos Móveis e Push FCM/APNs)

- **`DeviceController`**: Registro e desativação de tokens de dispositivos (`POST /api/v1/devices`, `DELETE /api/v1/devices`) e testes manuais de disparo (`POST /api/v1/notifications/test`).
- **`PushNotificationService`**: Serviço de despacho de notificações push multiplataforma, integrando com **Firebase Cloud Messaging (FCM)** para Android e **Apple Push Notification service (APNs)** para iOS. Suporta desativação automática de tokens inválidos e persistência de auditoria em `notification_logs`.
- **`DeviceRepository`**: Acesso à tabela `user_devices`, registrando identificadores únicos, plataformas (`android` / `ios`), modelo de dispositivo e último momento ativo.

### 3.6. `modules/ai` (Processamento Multimodal de Cardápio com IA)

- **`AiController`**: Endpoint `POST /api/v1/ai/parse-menu` aceitando de 1 a 5 fotos ou PDF (via `multipart/form-data` ou payload JSON com base64).
- **`@pizzaria/ai-engine`**: Motor de visão computacional alimentado pelo modelo **Google Gemini 1.5 Flash**, aplicando pré-processamento de contraste (CLAHE/Sauvola), validação de tipos MIME, extração estruturada de categorias, sabores, tamanhos e ingredientes com cálculo de confiança e flag `requires_review`.

### 3.7. `modules/stock` (Motor de Estoque Preditivo e Sazonalidade WMA)

- **`StockController`**: Endpoints de cálculo de demanda (`POST /api/v1/stock/prediction`, `GET /api/v1/stock/prediction`), relatório executivo (`POST /api/v1/stock/prediction/trigger-report`) e gestão de insumos (`GET /api/v1/stock/inventory`, `PUT /api/v1/stock/inventory`).
- **`StockPredictionService`**: Implementa o algoritmo de **Média Móvel Ponderada (WMA)** com janela de 4 semanas, matriz de decomposição de insumos por fatia (Bill of Materials - BOM), multiplicadores exógenos (chuva +18%, jogos de futebol +25%, quinto dia útil +12%) e margem de segurança configurável.
- **`StockPredictionJob`**: Rotina cron semanal que roda às quintas-feiras às 02:00 AM para consolidar as previsões e despachar relatórios gerenciais via WhatsApp.

### 3.8. `modules/pricing` (Motor de Precificação Dinâmica e Modulação de Picos)

- **`PricingController`**: Endpoints de avaliação da cozinha (`POST /api/v1/pricing/evaluate`), consulta de estado ativo (`GET /api/v1/pricing/state`), aprovação de promoção relâmpago (`POST /api/v1/pricing/flash-sale/approve`) e configurações de tenant (`GET / PUT /api/v1/pricing/config`).
- **`DynamicPricingService`**: Avalia o estado operacional da cozinha em tempo real (`NORMAL`, `IDLE`, `PEAK`, `CONGESTED`). Quando detecta ociosidade (<30% de capacidade por 20 minutos), sugere promoções relâmpago de 45 minutos. Em gargalos de forno (>95% de capacidade ou espera >50 min), aplica modulação de taxa de entrega para desacelerar a entrada de novos pedidos sem nunca violar o piso financeiro de segurança (`min_cost_price` + 15%).

### 3.9. `modules/system` (Webhook de Incidentes e Self-Healing Autônomo)

- **`handleErrorWebhook`**: Endpoint `POST /api/v1/system/error-webhook` que ingere erros em produção originários do Sentry, logs estruturados Pino ou exceções diretas da aplicação.
- **`SelfHealingPipeline`**: Triagem inteligente com descarte de falhas externas ou de infraestrutura (timeout de provedor de pagamento, 502 de CDN), normalização de stack traces para caminhos relativos do monorepo, cálculo de assinatura SHA-256 para deduplicação em janela de 1 hora e disparo assíncrono do workflow do GitHub Actions (`.github/workflows/self-healing.yml`) para diagnóstico, geração de testes de regressão e Pull Request corretivo.

---

## 4. Injeção de Dependências e Camadas de Abstração

O backend adota o princípio de **Inversão de Dependências (DIP)**. Os controladores não instanciam repositórios ou gateways diretamente; operam sobre abstrações e instâncias desacopladas:

```mermaid
classDiagram
    class PaymentController {
        +createCharge(req, reply)
        +handleWebhook(req, reply)
        +simulateFee(req, reply)
    }

    class PaymentService {
        -IPaymentRepository repository
        -IRealtimeEventsService realtimeEvents
        +createCharge(input)
        +simulateFee(tenantId, amount)
    }

    class IPaymentRepository {
        <<interface>>
        +findOrderForPayment(tenantId, orderId)
        +createPayment(data)
        +updatePaymentStatus(id, status, paidAt, metadata)
        +isEventProcessed(gateway, eventId)
        +recordProcessedEvent(data)
        +transitionOrderToReceived(tenantId, orderId, reason)
    }

    class PaymentGatewayFactory {
        +resolveForMethod(method, config, requestedGateway) IPaymentGateway
    }

    class IPaymentGateway {
        <<interface>>
        +gatewayName: string
        +createPixCharge(params) PixChargeResult
        +createCardCharge(params) CardChargeResult
        +getPaymentStatus(params) PaymentDetails
    }

    class MercadoPagoGateway {
        +createPixCharge(params)
        +createCardCharge(params)
    }

    class StripeGateway {
        +createPixCharge(params)
        +createCardCharge(params)
    }

    class OfflineGateway {
        +createOfflineCharge(params)
    }

    PaymentController --> PaymentService : invoca
    PaymentService --> IPaymentRepository : consome abstração
    PaymentService --> PaymentGatewayFactory : consulta
    PaymentGatewayFactory --> IPaymentGateway : retorna instância
    IPaymentGateway <|.. MercadoPagoGateway : implementa
    IPaymentGateway <|.. StripeGateway : implementa
    IPaymentGateway <|.. OfflineGateway : implementa
```

### Vantagens na Arquitetura:

1. **Testabilidade Absoluta**: Nos testes unitários e de integração (com `vitest`), qualquer dependência externa (gateway HTTP, banco de dados, emissor de WebSocket) pode ser facilmente substituída por implementações em memória sem necessidade de mocks frágeis de módulos.
2. **Multi-Gateway Plug-and-Play**: A adição de novos gateways (ex: Pagar.me, Asaas) requer apenas a criação de uma classe implementando `IPaymentGateway` e o registro na `PaymentGatewayFactory`.

---

## 5. Ciclo de Vida da Requisição HTTP (Request Lifecycle)

Todas as requisições HTTP trafegam por uma esteira determinística de interceptores configurados no Fastify (`app.ts`):

```mermaid
sequenceDiagram
    autonumber
    actor Client as Cliente / Gateway Webhook
    participant Edge as Fastify Core (Helmet, CORS, RateLimit)
    participant HookOnReq as onRequest Hook (Timestamp & Supabase)
    participant HookPreHandler as preHandler (tenantResolver)
    participant RoutePreHandler as Route Guards (requireTenant, authGuard, roleGuard)
    participant PreValidation as preValidation Hook (rawBody for Webhooks)
    participant ZodSchema as Zod Validation Schema
    participant Controller as Module Controller
    participant Service as Domain Service & State Machine
    participant Repo as Repository / Postgres DB
    participant Realtime as Realtime Events / WebSockets

    Client->>Edge: Requisição HTTP (ex: POST /api/v1/orders)
    Edge->>Edge: Valida Rate Limit (ex: máx 300 req/min) & Aplica Helmet/CORS
    alt Rate Limit Excedido
        Edge-->>Client: 429 Too Many Requests (RFC 7807)
    end

    Edge->>HookOnReq: Executa onRequest
    HookOnReq->>HookOnReq: Marca req.startTime = performance.now()
    HookOnReq->>HookOnReq: Instancia clientes req.supabase & req.supabaseAdmin

    HookOnReq->>HookPreHandler: Executa tenantResolver
    HookPreHandler->>Repo: Busca tenant por X-Tenant-Slug ou subdomínio
    Repo-->>HookPreHandler: Retorna Tenant ativo
    HookPreHandler->>HookPreHandler: Injeta req.tenant

    HookPreHandler->>RoutePreHandler: Executa Route Guards
    alt Rota requer Tenant e req.tenant ausente
        RoutePreHandler-->>Client: 400 Bad Request (TENANT_REQUIRED)
    end
    alt Rota requer Autenticação (authGuard)
        RoutePreHandler->>RoutePreHandler: Valida Bearer JWT
        alt Token ausente ou inválido
            RoutePreHandler-->>Client: 401 Unauthorized (RFC 7807)
        end
        RoutePreHandler->>RoutePreHandler: Injeta req.user
    end
    alt Rota requer Papel Específico (roleGuard)
        RoutePreHandler->>RoutePreHandler: Valida se req.user.role pertence à lista permitida
        alt Papel não autorizado
            RoutePreHandler-->>Client: 403 Forbidden (ROLE_UNAUTHORIZED)
        end
    end

    RoutePreHandler->>PreValidation: Executa preValidation
    Note over PreValidation: Se rota de webhook, preserva rawBody intacto para cálculo HMAC

    PreValidation->>ZodSchema: Validação de Payload com Zod
    alt Falha de Esquema Zod
        ZodSchema-->>Client: 422 Unprocessable Entity (RFC 7807 invalidParams)
    end

    ZodSchema->>Controller: Invoca método do Controller com DTO validado
    Controller->>Service: Chama lógica de negócio
    Service->>Service: Valida regras de negócio (OrderStateMachine / FeeCalculator)
    Service->>Repo: Operação no Banco (SQL com escopo de tenant_id)
    Repo-->>Service: Dados persistidos com sucesso

    opt Mudança relevante de estado (ex: Pedido Criado / Pago)
        Service->>Realtime: Emite evento WebSocket (ex: 'order.payment_approved')
        Realtime-->>Client: Broadcast para Cozinha (KDS) & Cliente
    end

    Service-->>Controller: Retorna DTO de Resposta
    Controller-->>Client: 200 OK / 201 Created com payload JSON padronizado
```

---

## 6. Segurança em Camadas e Isolamento Multi-Tenant

### 6.1. Identificação e Propagação de Contexto do Tenant

A plataforma é estritamente **multi-tenant com separação lógica em banco único**. O inquilino é resolvido via:

1. **Cabeçalho Explícito**: `X-Tenant-Slug: pizzaria-bella` (prioritário para SPAs e integrações de API).
2. **Subdomínio do Host**: `pizzaria-bella.delivery.pizzaria.com.br` (extração automática do primeiro segmento não reservado).

### 6.2. Proteção contra Vazamento de Dados (Tenant Leaks)

- **Escopo Obrigatório**: Toda e qualquer query de negócio executada pelos repositórios inclui a cláusula `WHERE tenant_id = :tenantId`.
- **Prevenção por Testes Automatizados**: A suíte de testes de integração (`multi-tenant-leak.test.ts`) verifica ativamente se um token de um tenant consegue visualizar ou modificar pedidos, clientes ou catálogo de outro tenant, garantindo retorno estrito de `404 Not Found` ou `403 Forbidden`.

### 6.3. Idempotência Financeira

- Mutações de criação de pedidos e cobranças exigem o cabeçalho `X-Idempotency-Key` (UUIDv4).
- O envio repetido da mesma chave resulta no retorno imediato da resposta previamente computada, impedindo cobranças duplicadas em caso de instabilidade na conexão do cliente.

---

## 7. Padronização de Respostas e Tratamento de Erros RFC 7807

O backend adota o padrão internacional **RFC 7807 (Problem Details for HTTP APIs)** com o cabeçalho de resposta `Content-Type: application/problem+json`.

### 7.1. Estrutura do Objeto Problem Details

```json
{
  "type": "https://api.pizzaria.com/errors/invalid-status-transition",
  "title": "Bad Request",
  "status": 400,
  "detail": "Transição de status inválida: Não é permitido avançar o pedido de 'preparing' diretamente para 'delivered'.",
  "code": "INVALID_STATUS_TRANSITION",
  "instance": "/api/v1/orders/b9e28f32-72dc-4687-9bb3-a3b04c8f5f12/status",
  "timestamp": "2026-10-02T18:30:00.000Z"
}
```

### 7.2. Erro de Validação de Campos (Status 422)

```json
{
  "type": "https://api.pizzaria.com/errors/validation-error",
  "title": "Validation Error",
  "status": 422,
  "detail": "Um ou mais campos da requisição falharam na validação de formato e regras de negócio.",
  "code": "VALIDATION_FAILED",
  "instance": "/api/v1/orders",
  "invalidParams": [
    {
      "name": "deliveryAddress.zipCode",
      "reason": "CEP deve conter exatamente 8 dígitos numéricos.",
      "code": "invalid_string"
    },
    {
      "name": "items.0.quantity",
      "reason": "Quantidade mínima é 1 item.",
      "code": "too_small"
    }
  ],
  "timestamp": "2026-10-02T18:30:00.000Z"
}
```

---

## 8. Considerações de Performance e Escalabilidade

1. **Keep-Alive & Fastify JIT**: Compilação rápida de rotas e serialização veloz de payloads com `fast-json-stringify`.
2. **Conexões Supabase / PgBouncer**: Suporte a pooler de conexões transacionais para sustentar centenas de requisições concorrentes sem exaustão de descritores de banco de dados.
3. **Logs Estruturados**: Logger assíncrono via `pino`, gerando saída JSON limpa e agregável em plataformas de observabilidade (Datadog, Grafana Loki, CloudWatch).
