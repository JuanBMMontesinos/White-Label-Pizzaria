# 📱 Arquitetura Técnica dos Aplicativos Mobile Nativos (Android & iOS)

> **Classificação**: Documento Técnico e Arquitetural Oficial  
> **Sistema**: Plataforma White-Label de Pizzarias — Ecossistema Mobile Nativo  
> **Aplicações**: Android ([`apps/android`](file:///d:/IAProjects/Pizzaria/apps/android)) e iOS ([`apps/ios`](file:///d:/IAProjects/Pizzaria/apps/ios))  
> **Padrão de Arquitetura**: Clean Architecture + MVVM Reativo + Zero-Trust Multi-Tenancy + Paridade Total com `apps/web-client`  
> **Versão**: 2.0 (Paridade Multiplataforma Completa)

---

## 📑 Sumário

1. [Visão Geral e Princípios Fundamentais](#1-visão-geral-e-princípios-fundamentais)
2. [Diagrama Unificado de Arquitetura dos Aplicativos Nativos](#2-diagrama-unificado-de-arquitetura-dos-aplicativos-nativos)
3. [Camada de Apresentação e UI Reativa](#3-camada-de-apresentação-e-ui-reativa)
   - 3.1 [Android: Jetpack Compose e StateFlow](#31-android-jetpack-compose-e-stateflow)
   - 3.2 [iOS: SwiftUI 5.9+ e Macro @Observable](#32-ios-swiftui-59-e-macro-observable)
4. [Camada de Domínio (Business Logic & Entities)](#4-camada-de-domínio-business-logic--entities)
5. [Camada de Dados, Repositórios e Cache Local](#5-camada-de-dados-repositórios-e-cache-local)
   - 5.1 [Estratégia de Cache e Resiliência Offline](#51-estratégia-de-cache-e-resiliência-offline)
   - 5.2 [Segurança de Dados em Repouso (Android Keystore e Apple Keychain)](#52-segurança-de-dados-em-repouso-android-keystore-e-apple-keychain)
6. [Integração com Supabase SDK e Topologia de Rede](#6-integração-com-supabase-sdk-e-topologia-de-rede)
   - 6.1 [Injeção Dinâmica do Header Multi-Tenant (`X-Tenant-Slug`)](#61-injeção-dinâmica-do-header-multi-tenant-x-tenant-slug)
   - 6.2 [Renovação Automática e Atômica de Tokens JWT](#62-renovação-automática-e-atômica-de-tokens-jwt)
   - 6.3 [Sincronização em Tempo Real (Supabase Realtime WebSockets)](#63-sincronização-em-tempo-real-supabase-realtime-websockets)
7. [Subssistema de Notificações Push Nativas (FCM e APNs)](#7-subssistema-de-notificações-push-nativas-fcm-e-apns)
8. [Fluxo Transacional de Ponta a Ponta: Acompanhamento de Pedido](#8-fluxo-transacional-de-ponta-a-ponta-acompanhamento-de-pedido)
9. [Matriz de Decisões de Arquitetura Mobile (ADRs)](#9-matriz-de-decisões-de-arquitetura-mobile-adrs)
10. [Paridade Funcional Completa com o Portal do Cliente (`apps/web-client`)](#10-paridade-funcional-completa-com-o-portal-do-cliente-appsweb-client)

---

## 1. Visão Geral e Princípios Fundamentais

Os aplicativos nativos da plataforma White-Label de Pizzarias foram projetados para oferecer alta performance, fidelidade visual de design tokens (extraídos da especificação de alta fidelidade) e isolamento multi-inquilino robusto.

```mermaid
graph TD
    classDef client fill:#FFF3E0,stroke:#E65100,stroke-width:2px;
    classDef edge fill:#E1F5FE,stroke:#0277BD,stroke-width:2px;
    classDef backend fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px;

    Android["📱 Android Nativo (Kotlin 2.0 / Compose)"]:::client
    iOS["🍏 iOS Nativo (Swift 5.9 / SwiftUI)"]:::client
    Edge["🌐 Borda & API Gateway (Cloudflare / Fastify)"]:::edge
    Supabase["⚡ Supabase BaaS (Auth / PostgREST / Realtime)"]:::backend
    Postgres[("🐘 PostgreSQL Multi-Tenant (RLS)")]:::backend

    Android -->|"HTTPS (X-Tenant-Slug + Bearer JWT)"| Edge
    iOS -->|"HTTPS (X-Tenant-Slug + Bearer JWT)"| Edge
    Android -.->|"WSS (Realtime CDC)"| Supabase
    iOS -.->|"WSS (Realtime CDC)"| Supabase
    Edge --> Supabase
    Supabase --> Postgres
```

### Princípios Norteadores:

1. **Clean Architecture e Unidirectional Data Flow (UDF)**:
   - A camada de UI emite **Intents/Ações** do usuário.
   - O **ViewModel** processa as ações e expõe estados imutáveis (**UI State**).
   - A camada de **Domínio** encapsula regras de negócio puras (cálculo de preço por tamanho, montagem de múltiplos sabores, regras de frete e taxas).
   - A camada de **Dados** gerencia fontes remotas e persistência local segura.

2. **Zero-Trust Multi-Tenancy**:
   - Cada requisição de rede carrega obrigatoriamente o cabeçalho `X-Tenant-Slug`.
   - As sessões JWT identificam o usuário autenticado, e o banco de dados aplica **Row Level Security (RLS)** para impedir qualquer cruzamento de dados entre pizzarias distintas.

3. **Criptografia Hardware-Backed**:
   - Chaves criptográficas e tokens sensíveis de autenticação nunca são mantidos em texto puro em SharedPreferences ou UserDefaults. Utiliza-se **Android Keystore (AES-256-GCM)** e **Apple Keychain Services**.

4. **Resiliência Offline e Sincronização em Tempo Real**:
   - Visualização offline de catálogos cacheados e estados transitórios de pedidos com fallbacks graciosos.
   - Conexão duplex persistente via WebSocket com reconexão exponencial para atualização instantânea dos status da cozinha (KDS).

---

## 2. Diagrama Unificado de Arquitetura dos Aplicativos Nativos

Abaixo está o diagrama arquitetural comparativo ilustrando como as camadas se alinham entre **Android** e **iOS**:

```mermaid
flowchart TB
    subgraph UI_Layer["🎨 Camada de Apresentação (UI Reativa)"]
        subgraph Android_UI["Android (Jetpack Compose & Material 3)"]
            A_Screens["Telas: MenuScreen, PizzaBuilderScreen,<br/>CartScreen, CheckoutScreen, OrderTrackingScreen"]
            A_Components["Componentes: PizzaCard, OrderStatusBadge,<br/>PizzaFlavorsSelector, CartSummarySheet"]
            A_Theme["Design Tokens: MobileTheme.kt,<br/>PizzaColors, PizzaTypography, PizzaShapes"]
        end

        subgraph iOS_UI["iOS (SwiftUI & NavigationStack)"]
            I_Views["Views: MenuView, PizzaBuilderView,<br/>CartView, CheckoutView, OrderTrackingView"]
            I_Components["Componentes: PizzaCardView, OrderStatusBadgeView,<br/>FlavorPickerRow, PixPaymentSheet"]
            I_Theme["Design Tokens: MobileTheme.swift,<br/>Color.Pizzaria, PizzaButtonStyles, CardShadows"]
        end
    end

    subgraph VM_Layer["🧠 Camada de Gerenciamento de Estado (ViewModels)"]
        subgraph Android_VM["Android Architecture Components"]
            A_VM["ViewModels: HomeViewModel, CheckoutViewModel,<br/>OrderTrackingRealtimeManager"]
            A_State["StateFlow & SharedFlow (CoroutineScope + Dispatchers.Main)"]
        end

        subgraph iOS_VM["iOS Modern Swift Concurrency"]
            I_VM["ViewModels: HomeViewModel, CheckoutViewModel,<br/>OrderTrackingRealtimeManager"]
            I_State["@Observable & @MainActor (Swift Async/Await)"]
        end
    end

    subgraph Domain_Layer["📐 Camada de Domínio (Business Models & Contracts)"]
        D_Models["Entidades de Domínio:<br/>Pizza, Order, OrderItem, UserSession, PaymentOption, PixCharge"]
        D_Protocols["Contratos de Repositório:<br/>PizzariaRepository (Kotlin) / PizzariaRepositoryProtocol (Swift)"]
    end

    subgraph Data_Layer["💾 Camada de Dados, Segurança e Rede"]
        subgraph Android_Data["Android Data Subsystem"]
            A_Repo["PizzariaRepositoryImpl"]
            A_Secure["SecureStorage.kt<br/>(EncryptedSharedPreferences + Keystore)"]
            A_Net["SupabaseClientManager.kt<br/>(Ktor Client + X-Tenant-Slug Interceptor)"]
            A_Push["PizzariaFirebaseService.kt<br/>(FCM Handler + NotificationManager)"]
        end

        subgraph iOS_Data["iOS Data Subsystem"]
            I_Repo["PizzariaRepository"]
            I_Secure["KeychainManager.swift<br/>(Security.framework kSecAttrAccessible)"]
            I_Net["SupabaseClientManager.swift<br/>(KeychainAuthLocalStorage + Supabase SDK)"]
            I_Push["PushNotificationManager.swift<br/>(APNs Token Handler + UNUserNotificationCenter)"]
        end
    end

    subgraph Backend_Cloud["☁️ Supabase Cloud & Backend API"]
        SB_Auth["Supabase Auth (JWT & Refresh Token)"]
        SB_Postgrest["PostgREST API (CRUD com RLS por tenant_id)"]
        SB_Realtime["Supabase Realtime (WebSocket CDC em public.orders)"]
        Push_Relay["Serviço de Push (FCM HTTP v1 / Apple APNs HTTP/2)"]
    end

    %% Ligações Android
    A_Screens --> A_VM
    A_Components --> A_Screens
    A_Theme --> A_Screens
    A_VM --> A_State
    A_State --> A_Screens
    A_VM --> D_Protocols
    A_Repo -.->|Implementa| D_Protocols
    A_Repo --> A_Secure
    A_Repo --> A_Net
    A_Net --> SB_Auth
    A_Net --> SB_Postgrest
    A_Net --> SB_Realtime
    A_Push --> A_Secure
    Push_Relay -.->|Push Payload| A_Push

    %% Ligações iOS
    I_Views --> I_VM
    I_Components --> I_Views
    I_Theme --> I_Views
    I_VM --> I_State
    I_State --> I_Views
    I_VM --> D_Protocols
    I_Repo -.->|Implementa| D_Protocols
    I_Repo --> I_Secure
    I_Repo --> I_Net
    I_Net --> SB_Auth
    I_Net --> SB_Postgrest
    I_Net --> SB_Realtime
    I_Push --> I_Secure
    Push_Relay -.->|APNs Payload| I_Push
```

---

## 3. Camada de Apresentação e UI Reativa

### 3.1 Android: Jetpack Compose e StateFlow

No Android ([`apps/android`](file:///d:/IAProjects/Pizzaria/apps/android)), a interface é 100% declarativa com **Jetpack Compose** e **Material 3**.

- **Gerenciamento de Estado**: Os ViewModels expõem fluxos tipados imutáveis através de `StateFlow<T>`. As telas utilizam `collectAsStateWithLifecycle()` para se registrar no ciclo de vida da Activity, prevenindo vazamentos de memória quando o app entra em segundo plano.
- **Design Tokens**: Centralizados em [`MobileTheme.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/presentation/theme/MobileTheme.kt). Incluem:
  - Cores primitivas de marca (`BrandPrimary` `#FA6F29`, fundos escuros `#23160F`, superfícies `#FFFFFF`).
  - Paleta semântica de pedidos: `OrderStatusPending` (`#EAB308`), `OrderStatusPreparing` (`#F97316`), `OrderStatusInTransit` (`#3B82F6`), `OrderStatusDelivered` (`#22C55E`), `OrderStatusCancelled` (`#EF4444`).
  - Tipografia: Escala estruturada com **Plus Jakarta Sans**.
  - Formas: `PizzaShapes` com cantos suaves arredondados (12dp, 16dp, 24dp).
- **Montador de Pizza Multi-Sabores ([`PizzaBuilderScreen.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/br/com/pizzaria/client/PizzaBuilderScreen.kt))**:
  - Suporta seleção dinâmica de tamanhos (Brotinho 1 sabor, Média 2 sabores, Grande 3 sabores, Família 4 sabores).
  - Cálculo de preço inteligente (regra do maior valor ou média ponderada de sabores selecionados) + bordas recheadas.
- **Navegação ([`ClientNavigation.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/br/com/pizzaria/client/ClientNavigation.kt))**:
  - Baseada no `NavHost` do Jetpack Navigation Compose, com passagem segura de argumentos tipados (ex: `order_id`, `tenant_slug`).

### 3.2 iOS: SwiftUI 5.9+ e Macro `@Observable`

No iOS ([`apps/ios`](file:///d:/IAProjects/Pizzaria/apps/ios)), utiliza-se o framework **SwiftUI** moderno no ecossistema iOS 17+.

- **Gerenciamento de Estado**: Utiliza a macro padrão do Swift 5.9 `@Observable` com anotação `@MainActor`. Elimina o overhead de `@Published` e `ObservableObject`, garantindo re-renderizações atômicas apenas nos nós de UI que leem propriedades alteradas.
- **Design Tokens ([`MobileTheme.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Presentation/Theme/MobileTheme.swift))**:
  - Paleta com suporte dinâmico a Light/Dark Mode via traits de `UIColor`.
  - Estilos de botões personalizados: `PizzaPrimaryButtonStyle` (laranja vibrante com efeito de compressão ao toque) e `PizzaSecondaryButtonStyle`.
  - Modificadores de elevação: `.pizzaCardShadow()`, `.pizzaBrandGlow()` e `.pizzaBottomSheetShadow()`.
- **Navegação Estruturada**: Baseada em `NavigationStack` com `navigationDestination(for:)`, suportando deep-links disparados por notificações push (abertura direta na tela de rastreamento do pedido).

---

## 4. Camada de Domínio (Business Logic & Entities)

A camada de domínio é isolada de frameworks de interface ou de bibliotecas de terceiros:

| Entidade                                                                                                                    | Propriedades Principais                                                          | Papel no Domínio                                                        |
| :-------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- | :---------------------------------------------------------------------- |
| [`Pizza`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/domain/model/Pizza.kt)             | `id`, `name`, `description`, `price`, `imageUrl`, `category`, `tenantSlug`       | Representa o item do cardápio ofertado pelo estabelecimento ativo.      |
| [`Order`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/domain/model/Order.kt)             | `id`, `orderNumber`, `status`, `totalAmount`, `items`, `createdAt`, `tenantSlug` | Entidade transacional do pedido do cliente com ciclo de vida rastreado. |
| [`OrderItem`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/domain/model/Order.kt)         | `pizzaId`, `pizzaName`, `quantity`, `unitPrice`                                  | Item específico contido no pedido com preço histórico congelado.        |
| [`UserSession`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/domain/model/UserSession.kt) | `userId`, `email`, `name`, `role`, `tenantSlug`, `accessToken`, `expiresAt`      | Sessão autenticada do usuário com escopo de tenant e tokens.            |
| [`PixCharge`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/br/com/pizzaria/client/ClientPaymentModels.kt)  | `qrCode`, `qrCodeText`, `paymentId`, `expiresAt`, `amount`                       | Dados dinâmicos de cobrança Pix padrão EMV/Banco Central.               |

### Contratos de Repositório (Ports & Adapters)

- **Android**: [`PizzariaRepository.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/domain/repository/PizzariaRepository.kt)
- **iOS**: [`PizzariaRepositoryProtocol.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Domain/Repositories/PizzariaRepositoryProtocol.swift)

```kotlin
// Contrato Android (Kotlin)
interface PizzariaRepository {
    fun observeUserSession(): StateFlow<UserSession?>
    fun observeTenantSlug(): StateFlow<String>
    fun setTenantSlug(slug: String)
    suspend fun getMenu(tenantSlug: String? = null): Result<List<Pizza>>
    suspend fun getActiveOrders(tenantSlug: String? = null): Result<List<Order>>
    suspend fun signIn(email: String, password: String): Result<UserSession>
    suspend fun signOut(): Result<Unit>
}
```

```swift
// Contrato iOS (Swift)
public protocol PizzariaRepositoryProtocol: Sendable {
    func getTenantSlug() -> String
    func setTenantSlug(_ slug: String)
    func getMenu(tenantSlug: String?) async throws -> [Pizza]
    func getActiveOrders(tenantSlug: String?) async throws -> [Order]
    func signIn(email: String, password: String) async throws -> UserSession
    func signOut() async throws
}
```

---

## 5. Camada de Dados, Repositórios e Cache Local

### 5.1 Estratégia de Cache e Resiliência Offline

A estratégia de dados combina **busca remota com fallback gracioso** e persistência local:

1. **Cardápio e Itens**:
   - Requisições ao catálogo são efetuadas com timeout estrito.
   - Caso o dispositivo esteja sem conexão de rede ou o servidor Supabase esteja temporariamente indisponível, o repositório ([`PizzariaRepositoryImpl.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/data/repository/PizzariaRepositoryImpl.kt) e [`PizzariaRepository.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Data/Repositories/PizzariaRepository.swift)) entrega uma versão cacheada em memória/armazenamento local, evitando que a tela exiba estado de quebra ou erro fatal.
2. **Carrinho de Compras**:
   - O carrinho é mantido no estado reativo do cliente durante a navegação.
3. **Sessão do Usuário**:
   - Persistida de forma atômica e criptografada, permitindo que o cliente reabra o aplicativo e permaneça autenticado sem necessidade de reintrodução de credenciais.

### 5.2 Segurança de Dados em Repouso (Android Keystore e Apple Keychain)

Os dados confidenciais (tokens JWT de acesso, refresh tokens, chaves biométricas e identificador de tenant) são protegidos por mecanismos criptográficos em nível de hardware:

#### Android: [`SecureStorage.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/core/security/SecureStorage.kt)

- Utiliza a biblioteca oficial `androidx.security.crypto.EncryptedSharedPreferences`.
- Chave mestre gerenciada pelo **Android Keystore Provider** (`MasterKey.Builder`).
- Esquema de Criptografia de Chaves: `AES256_SIV`.
- Esquema de Criptografia de Valores: `AES256_GCM`.
- Margem de segurança de expiração de token: 60 segundos antes do término real para acionar a rotação.

#### iOS: [`KeychainManager.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Core/Security/KeychainManager.swift)

- Utiliza a API nativa do sistema operacional (`Security.framework`).
- Nível de acessibilidade configurado com `kSecAttrAccessibleAfterFirstUnlock`.
- Assegura que as credenciais estejam disponíveis para background fetch/notificações push apenas após o primeiro desbloqueio de tela pelo usuário.
- Limpeza atômica via `SecItemDelete` na invocação do `signOut()`.

---

## 6. Integração com Supabase SDK e Topologia de Rede

### 6.1 Injeção Dinâmica do Header Multi-Tenant (`X-Tenant-Slug`)

A plataforma multi-tenant depende do isolamento estrito de dados por inquilino. Os clientes nativos injetam dinamicamente o cabeçalho HTTP `X-Tenant-Slug` em todas as operações de rede.

#### Implementação no Android ([`SupabaseClientManager.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/core/network/SupabaseClientManager.kt)):

```kotlin
install(DefaultRequest) {
    val currentTenant = secureStorage.getTenantSlug()
    header("X-Tenant-Slug", currentTenant)

    val token = secureStorage.getAccessToken()
    if (!token.isNullOrBlank() && !headers.contains("Authorization")) {
        header("Authorization", "Bearer $token")
    }
}
```

#### Implementação no iOS ([`SupabaseClientManager.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Core/Network/SupabaseClientManager.swift)):

```swift
let currentTenant = keychain.getTenantSlug()
let newClient = SupabaseClient(
    supabaseURL: Self.defaultURL,
    supabaseKey: Self.defaultKey,
    options: SupabaseClientOptions(
        headers: ["X-Tenant-Slug": currentTenant],
        auth: SupabaseClientOptions.AuthOptions(
            storage: storage,
            autoRefreshToken: true
        )
    )
)
```

#### 6.1.1 Isolamento de Estado do Carrinho ao Alternar Tenants (`switchTenant`)

No modelo de aplicativo container multi-tenant (onde o usuário pode alternar dinamicamente entre estabelecimentos parceiros ou franquias), a troca de tenant ativo via `switchTenant(newSlug)` aciona a limpeza atômica dos estados de carrinho no ViewModel da Home:

- **Android (`HomeViewModel.kt`)**: Redefine `_cartItemCount.value = 0` e `_cartTotal.value = 0.0` antes de recarregar o cardápio do novo estabelecimento.
- **iOS (`HomeViewModel.swift`)**: Redefine `cartItemCount = 0` e `cartTotal = 0.0` sincronamente com a persistência do novo slug no Keychain.

Essa regra arquitetural garante paridade total com o `apps/web-client`, impedindo que itens de uma pizzaria (ex: `pizzaria-teste`) sejam mantidos ou cobrados indevidamente no carrinho de outra pizzaria (ex: `forneria-napoletana`).

### 6.2 Renovação Automática e Atômica de Tokens JWT

Para evitar concorrência em requisições paralelas quando o token expira, a renovação de sessão é protegida por primitivas de sincronização mútua:

- **Android**: `kotlinx.coroutines.sync.Mutex` com `refreshMutex.withLock { ... }`.
- **iOS**: `NSLock` protegendo a reinicialização do cliente e a leitura do Keychain.
- **Margem de Expiração**: Verifica se `System.currentTimeMillis() >= (expiresAt - 60_000)` para solicitar novo par de tokens de forma preventiva antes que chamadas ativas recebam `HTTP 401 Unauthorized`.

### 6.3 Sincronização em Tempo Real (Supabase Realtime WebSockets)

Para a experiência de rastreamento de pedidos em tempo real (KDS -> Cliente), os aplicativos nativos utilizam a funcionalidade de Change Data Capture (CDC) do **Supabase Realtime**:

- Gerenciador Android: [`OrderTrackingRealtimeManager.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/br/com/pizzaria/client/OrderTrackingRealtimeManager.kt)
- Tópico do Canal: `orders:tenant_id=eq.{tenantId}:order_id=eq.{orderId}`
- Evento escutado: `postgres_changes` no esquema `public`, tabela `orders`, tipo `UPDATE`.
- Quando a cozinha altera o status de `preparing` para `in_transit`, o payload é decodificado e o estado reativo da tela avança automaticamente na interface do cliente sem necessidade de polling HTTP.

---

## 7. Subssistema de Notificações Push Nativas (FCM e APNs)

Os aplicativos implementam listeners nativos para recepção de notificações de alta prioridade mesmo com a aplicação fechada ou em background:

```mermaid
sequenceDiagram
    autonumber
    participant KDS as Cozinha / KDS
    participant API as Backend API Fastify
    participant DB as PostgreSQL (user_devices)
    participant FCM as Firebase FCM
    participant APNS as Apple APNs
    participant Android as App Android (FCM Service)
    participant iOS as App iOS (UNUserNotification)

    KDS->>API: PATCH /api/v1/orders/:id/status (novo status: "in_transit")
    API->>DB: Consulta dispositivos ativos do cliente para o tenant
    DB-->>API: Retorna tokens (FCM Token / APNs Token)

    par Despacho Android
        API->>FCM: Envia mensagem HTTP v1 (channel_id: pizzaria_order_status)
        FCM->>Android: Entrega Push Remoto
        Android->>Android: PizzariaFirebaseService.onMessageReceived()
        Android->>Android: Dispara Heads-up Notification com som e vibração
    and Despacho iOS
        API->>APNS: Envia Payload APNs HTTP/2 (.p8 Auth Token)
        APNS->>iOS: Entrega Push Remoto
        iOS->>iOS: PushNotificationManager.handleNotificationPayload()
        iOS->>iOS: Exibe Banner + Atualiza Badge
    end
```

### Detalhes de Implementação:

1. **Android ([`PizzariaFirebaseService.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/core/notification/PizzariaFirebaseService.kt))**:
   - Tratamento conjunto de **Notification Payload** e **Data Payload**.
   - Canais de Notificação gerenciados pelo [`NotificationChannelManager.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/core/notification/NotificationChannelManager.kt):
     - `pizzaria_order_status`: Importância Máxima (`IMPORTANCE_HIGH`), som ativo, vibração dupla e exibição em formato heads-up.
     - `pizzaria_promotions`: Importância Padrão (`IMPORTANCE_DEFAULT`), sem alerta sonoro intrusivo.
   - Construção de `PendingIntent` imutável com flags `FLAG_UPDATE_CURRENT or FLAG_IMMUTABLE` e extração de `order_id` para deep link.

2. **iOS ([`PushNotificationManager.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Core/Push/PushNotificationManager.swift))**:
   - Solicitação assíncrona de permissões através de `UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound, .provisional])`.
   - Conversão do token binário do APNs para representação hexadecimal no `didRegisterForRemoteNotifications(deviceTokenData:)`.
   - Sincronização via REST com o endpoint `/api/v1/devices` do backend.
   - Gerenciamento de badges com reset no clique através de `clearBadgeCount()`.

---

## 8. Fluxo Transacional de Ponta a Ponta: Acompanhamento de Pedido

O ciclo de vida de um pedido no aplicativo mobile segue um pipeline estrito de sincronização e transição de estados:

```mermaid
stateDiagram-v2
    [*] --> PendentePagamento: Checkout Confirmado
    PendentePagamento --> Recebido: Pagamento Pix / Cartão Confirmado
    Recebido --> EmPreparo: Cozinha aceita pedido
    EmPreparo --> Pronto: Forno finalizado
    Pronto --> EmTransito: Entregador retirou para entrega
    EmTransito --> Entregue: Confirmado pelo cliente / courier
    Entregue --> [*]

    PendentePagamento --> Cancelado: Timeout de pagamento
    Recebido --> Cancelado: Rejeitado pela pizzaria
    Cancelado --> [*]
```

### Etapas Operacionais no App:

1. **Seleção e Customização**:
   - Cliente navega pelo cardápio, seleciona sabores e bordas no montador interativo.
2. **Checkout e Pagamento**:
   - Endereço validado, opção de entrega ou retirada, seleção de pagamento (Pix dinâmico ou Cartão).
   - Tela de Pix exibe QR Code, chave Copia e Cola e contador de expiração.
3. **Rastreamento Dinâmico**:
   - Tela de Rastreamento exibe stepper visual com animação do status atual.
   - O WebSocket do Supabase Realtime atualiza o indicador na tela em menos de 100ms após a transição na cozinha.
   - Notificações push chegam simultaneamente notificando o avanço mesmo que o cliente minimize o app.

---

## 9. Matriz de Decisões de Arquitetura Mobile (ADRs)

| ID          | Tópico                   | Decisão Adotada                                 | Racional Técnico                                                                                                                                                                         |
| :---------- | :----------------------- | :---------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ADR-M01** | Stack Android            | **Jetpack Compose + Kotlin 2.0**                | Produtividade superior, alinhamento aos Design Tokens da Fase 1, eliminação de layouts XML legados e suporte reativo nativo a StateFlow.                                                 |
| **ADR-M02** | Stack iOS                | **SwiftUI 5.9+ com `@Observable`**              | Padrão moderno da Apple (iOS 17+), dispensando dependências externas como RxSwift ou Combine boilerplate, com performance de renderização otimizada.                                     |
| **ADR-M03** | Multi-Tenancy            | **Injeção de Header `X-Tenant-Slug`**           | Desacopla a aplicação do banco de dados, permitindo que a mesma base de código nativa opere tanto como app multi-loja quanto como white-label mono-loja.                                 |
| **ADR-M04** | Armazenamento Seguro     | **Android Keystore + iOS Keychain**             | Proteção contra extração de tokens em dispositivos rooted/jailbroken; conformidade com requisitos bancários PCI e LGPD.                                                                  |
| **ADR-M05** | Notificações Push        | **Híbrido FCM v1 + APNs Direto**                | O Android utiliza o SDK oficial do Firebase; o iOS oferece suporte nativo tanto a tokens diretos do APNs quanto via FCM relay, garantindo entrega confiável.                             |
| **ADR-M06** | Automação de CI/CD       | **Fastlane (`Fastfile`)**                       | Automação completa e reproduzível para geração de builds assinados (`.aab` e `.ipa`) e distribuição para Google Play Console e Apple TestFlight.                                         |
| **ADR-M07** | Paridade Multiplataforma | **Sincronização Estrita `web-client` ↔ Mobile** | Toda regra de negócio, motor de precificação dinâmica, validação de pagamento, carrinho particionado e conta do cliente em `apps/web-client` é espelhada em `apps/android` e `apps/ios`. |

---

## 10. Paridade Funcional Completa com o Portal do Cliente (`apps/web-client`)

Em conformidade com a diretriz corporativa definida em [`GEMINI.md`](file:///d:/IAProjects/Pizzaria/GEMINI.md), os aplicativos nativos [`apps/android`](file:///d:/IAProjects/Pizzaria/apps/android) e [`apps/ios`](file:///d:/IAProjects/Pizzaria/apps/ios) mantêm paridade 1:1 com todas as funcionalidades do portal web [`apps/web-client`](file:///d:/IAProjects/Pizzaria/apps/web-client):

### 10.1 Resolução Canônica de Tenant (`TenantResolver`) e Catálogo Híbrido

- **Normalização de Slugs (`normalizeTenantSlug`)**:
  - Converte automaticamente aliases legados para os slugs canônicos do Supabase:
    - `pizzaria-teste` $\rightarrow$ `pizzaria-teste-online`
    - `don-corleone` $\rightarrow$ `don-corleone-pizzaria`
    - `forneria-napoletana` $\rightarrow$ `forneria-napoletana`
    - Fallback padrão: `bella-napoli`
- **Cabeçalho Rico do Estabelecimento**:
  - Exibe na vitrine (`MenuScreen.kt` e `MenuView.swift`) o status de funcionamento em tempo real (`Aberto Agora` / `Fechado`), estimativa de tempo de entrega, taxa base, pedido mínimo (`minimumOrder`) e badge explicativo da regra de cobrança de pizzas fracionadas (`Maior Sabor` vs `Média Ponderada`).
- **Tamanhos e Bordas Dinâmicas com Fallback Resiliente**:
  - Suporte a tamanhos dinâmicos (`PizzaSizeOption` / `PizzaSize`) e bordas recheadas (`PizzaCrustOption` / `CrustOption` com flag `isDefault` para a massa tradicional gratuita), mantendo `ClientMockData` como fallback offline.

### 10.2 Motor de Precificação Dinâmica e Floor Price Guardrail (`DynamicPricingEngine`)

Implementado nativamente em [`ClientModels.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/br/com/pizzaria/client/ClientModels.kt) e [`ClientModels.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Domain/Models/ClientModels.swift):

- **Normalização Fonética e Ortográfica (`normalizeFlavorToken` & `isItemTargetedByPromotion`)**:
  - Remove diacríticos e unifica variações ortográficas (`marguerita` / `margarita` $\rightarrow$ `margherita`; `muzzarela` / `mozarella` $\rightarrow$ `mussarela`) para identificar sabores contemplados em promoções relâmpago.
- **Floor Price Guardrail (`enforceFloorPrice`)**:
  - Garante que o preço promocional nunca fique abaixo do piso de custo (`minCostPrice`, padrão R\$ 32,00):
    $$\text{Preço Final} = \max\left(\text{minCostPrice}, \text{round}\left(\text{basePrice} \times \left(1 - \frac{\text{discountPercent}}{100}\right)\right)\right)$$
- **Banners Reativos na Vitrine (`FLASH_SALE_IDLE` & `PEAK_MODULATION`)**:
  - **Oferta Relâmpago (`FLASH_SALE_IDLE`)**: Banner vibrante com cronômetro regressivo `MM:SS` atualizado a cada segundo, chips de sabores em oferta e badges `⚡ -X% OFF` nos cards de pizza e no montador.
  - **Modulação de Pico (`PEAK_MODULATION`)**: Banner informativo de alta demanda nos fornos com transparência sobre a sobretaxa de entrega (`deliverySurcharge`) e acréscimo de tempo estimado.

### 10.3 Montador de Pizza Fracionada com Dupla Regra de Preço e Observações por Fração

- **Modelos Matemáticos Configuráveis por Tenant (`PricingRuleType`)**:
  - `HIGHEST` (**Preço pelo Sabor de Maior Valor**): cobra o maior valor entre as frações selecionadas.
  - `WEIGHTED_AVERAGE` (**Média Ponderada Proporcional**): calcula a média aritmética ponderada das frações selecionadas.
- **Desconto Fracionário Proporcional em Flash Sale**:
  - Calcula a economia proporcional apenas para as fatias que contêm sabores em promoção relâmpago (`calculateProportionalFlashSaleSavings`).
- **Observações Individuais por Fração (`fractionObservations` / `FractionSlot.observation`)**:
  - Permite especificar instruções exclusivas para cada fatia (ex.: _"1/2 Calabresa: sem cebola"_) além da observação geral da massa/forno.

### 10.4 Carrinho Particionado por Tenant (`cartsByTenant`), Cupons e Trava de Pedido Mínimo

- **Particionamento e Persistência (`pizzaria_cart_storage_v2`)**:
  - Os itens são isolados por `tenantSlug` e deduplicados por assinatura de customização (`customSignature`).
- **Barra de Progresso de Pedido Mínimo (`minimumOrder`)**:
  - Na sacola (`CartScreen.kt` e `CartView.swift`), exibe quanto falta para atingir o valor mínimo do estabelecimento e bloqueia o avanço ao checkout enquanto `subtotal < tenant.minimumOrder`.
- **Cupons Promocionais**:
  - Suporte integrado aos cupons `PIZZA10` (10%), `PRIMEIRACOMPRA` (10%) e `FRETEGRATIS` (5%).

### 10.5 Autenticação Google OAuth 2.0 (PKCE) e Área "Minha Conta" Isolada por Pizzaria

- **Modal/Sheet "Minha Conta" (`CustomerAccountDialog` no Android / `CustomerAccountSheet` no iOS)**:
  - Acessível diretamente no cabeçalho da vitrine.
  - Suporta login com Google OAuth 2.0 (PKCE) e logout com isolamento por pizzaria.
  - **Aba 1 — "Meus Dados & Endereço"**: Edição de Nome Completo, WhatsApp/Telefone, E-mail e Endereço completo com busca automática ViaCEP ao digitar 8 dígitos, persistido sob chave isolada por tenant (`pizzaria_customer_profile_${slug}`) e sincronizado com `public.tenant_customers`.
  - **Aba 2 — "Histórico de Compras"**: Lista os pedidos do cliente no estabelecimento com atalhos diretos para **"Abrir QR Code Pix"**, **"Rastrear ao Vivo"** e **"Pedir Novamente"** (reconstruindo automaticamente os itens na sacola).

### 10.6 Checkout: Matriz Antifraude (`Delivery` vs `Takeaway`), ViaCEP, `CardBrandIcon` e Pix EMV `CRC16-CCITT`

- **Restrição Antifraude na Retirada (`TAKEAWAY` / `.pickup`)**:
  - Ao selecionar **Retirar na Loja**, o frete é zerado, os campos de endereço são dispensados e a opção presencial **"Na Entrega"** (`CASH_ON_DELIVERY` / `.cashOnDelivery`) é ocultada e bloqueada, revertendo automaticamente para `PIX` e exibindo aviso explicativo.
- **Submenu de Pagamento na Entrega (Exclusivo para `DELIVERY`)**:
  - Permite escolher entre **Maquininha de Cartão** (Débito, Crédito ou Vale-Refeição) e **Dinheiro em Espécie** (com cálculo de troco e validação `changeFor >= total`).
- **Busca Real de CEP (ViaCEP) e Cálculo de Frete (`calculateDeliveryFreight`)**:
  - Consulta `/api/cep` e `https://viacep.com.br/ws/{cep}/json/` com fallback offline resiliente, aplicando frete base grátis para `subtotal >= R$ 120,00` e somando `peakSurcharge` quando aplicável.
- **Componente Vetorial `CardBrandIcon` (36×24) e Validações de Cartão**:
  - Detecta bandeiras com precedência para **Elo** e **Hipercard** (`606282`, `3841`) antes de **Amex**, **Visa** e **Mastercard**.
  - Valida algoritmo de Luhn (rejeitando sequências repetidas/zeros), validade `MM/AA`, CVV contextual (4 dígitos para Amex, 3 para demais) e parcelamento em até 3x sem juros.
- **Geração Pix EMV BACEN Real (`CRC16-CCITT`)**:
  - Monta o payload TLV completo com normalização de acentos e cálculo real do checksum `CRC16-CCITT` (polinômio `0x1021`).

### 10.7 Recuperação de Pedido Ativo, Rastreamento Sem Simulação e Suporte WhatsApp Dinâmico

- **Barra Superior de Recuperação de Pedido na Vitrine**:
  - Exibe banner âmbar (**"📱 Abrir QR Code Pix"**) para pedidos `pending_payment` ou banner esmeralda (**"🛵 Acompanhar Pedido ao Vivo"**) para pedidos em andamento.
- **Busca Rápida de Pedido (`"📦 Acompanhar Pedido"`)**:
  - Permite localizar pedidos por número de WhatsApp/Telefone ou número do pedido (`#1045`).
- **Rastreamento em Tempo Real Limpo e Canal WhatsApp Dinâmico**:
  - As telas de rastreamento mobile (`OrderTrackingScreen.kt` e `OrderTrackingView.swift`) não expõem botões de simulação de KDS ao consumidor final, adaptam o rótulo da Etapa 3 para **"Pronto para Retirada"** quando em modo `TAKEAWAY`/`.pickup` e geram link direto `https://wa.me/...` com o telefone e nome oficial do tenant e o número do pedido.

### 10.8 Motor de Temas Dinâmicos e Identidade White-Label (Web $\leftrightarrow$ Mobile)

- **Paridade Visual e Sincronização de Paletas de Marca**:
  - Total sincronização de cores canônicas entre o portal do cliente (`apps/web-client`), o painel de administração (`apps/backoffice-admin`) e os clientes mobile nativos (`apps/android` e `apps/ios`).
  - Paletas alinhadas:
    - `forneria-napoletana`: Primária `#C1121F` (Bordô Napolitano), Secundária `#780000`
    - `don-corleone-pizzaria`: Primária `#1B4332` (Verde Esmeralda Gourmet), Secundária `#2D6A4F`
    - `pizzaria-teste-online`: Primária `#D97706` (Âmbar Vibrante), Secundária `#92400E`
    - `bella-napoli`: Primária `#FA6F29` (Laranja Tradicional), Secundária `#23160F`
- **Arquitetura de Temas no Android (Jetpack Compose)**:
  - O tema `PizzariaTheme(tenant: TenantBrand)` calcula dinamicamente variantes (`darkenColor`, `lightenColor`) e provê instâncias contextualizadas de `CustomPizzaColors` e `ColorScheme` para todas as telas.
  - Eliminação de cores fixas em `MenuScreen.kt`, `PizzaBuilderScreen.kt`, `CartScreen.kt`, `CheckoutScreen.kt`, `OrderTrackingScreen.kt` e `SplashScreen.kt`.
- **Arquitetura de Temas no iOS (SwiftUI)**:
  - `TenantThemeManager` gerencia a publicação reativa do tema ativo (`applyTheme(for:)`).
  - Design tokens em `Color.Pizzaria` (`primary`, `secondary`, `primaryDark`, `primaryLight`, etc.) operam como variáveis computadas dinâmicas, mantendo compatibilidade de código com chamadas existentes.
- **Isolamento de Compilação Dedicada (`isDedicatedApp`)**:
  - Quando compilado para uma marca parceira dedicada (`isDedicatedApp == true`), o carrossel seletor de estabelecimentos em `MenuScreen`/`MenuView` e a aba "Unidades" no iOS são automaticamente ocultados.

### 10.9 Estrutura de Compilação Multi-Target (Android Flavors & iOS Schemes/xcconfig)

- **Android (`apps/android/app/build.gradle.kts`)**:
  - Dimensão de flavor `brand` configurada com geração automática de `BuildConfig`:
    - `pizzariaGlobal`: `applicationId = "com.pizzaria.app"`, `DEFAULT_TENANT_SLUG = "bella-napoli"`, `IS_DEDICATED_APP = false`
    - `forneriaNapoletana`: `applicationId = "br.com.fornerianapoletana.app"`, `DEFAULT_TENANT_SLUG = "forneria-napoletana"`, `IS_DEDICATED_APP = true`
    - `donCorleone`: `applicationId = "br.com.doncorleonepizzaria.app"`, `DEFAULT_TENANT_SLUG = "don-corleone-pizzaria"`, `IS_DEDICATED_APP = true`
    - `pizzariaTeste`: `applicationId = "br.com.pizzariateste.app"`, `DEFAULT_TENANT_SLUG = "pizzaria-teste-online"`, `IS_DEDICATED_APP = true`
  - Injeção em tempo de execução via `PizzariaApplication.kt` e `MainActivity.kt` inicializando o `tenant_slug` canônico e os deep links associados.
- **iOS (`apps/ios/Configurations/`)**:
  - Arquivos `.xcconfig` modulares parametrizando `PRODUCT_BUNDLE_IDENTIFIER`, `APP_DISPLAY_NAME`, `DEFAULT_TENANT_SLUG`, `IS_DEDICATED_APP` e `DEEP_LINK_HOST`:
    - [`ForneriaNapoletana.xcconfig`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/ForneriaNapoletana.xcconfig)
    - [`DonCorleone.xcconfig`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/DonCorleone.xcconfig)
    - [`PizzariaTeste.xcconfig`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/PizzariaTeste.xcconfig)
    - [`PizzariaGlobal.xcconfig`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/PizzariaGlobal.xcconfig)
  - Resolução no `Info.plist` e inicialização dinâmica no `PizzariaApp.swift` (`ClientRootNavigationView`).

### 10.10 Atendimento Omnichannel e Pedidos via IA (WhatsApp & Telegram)

- **Modelo Unificado de Canais (`TenantChannels`)**:
  - Definido com paridade absoluta entre Kotlin (`ClientModels.kt`) e Swift (`ClientModels.swift`).
  - Carrega as parametrizações da pizzaria: status de ativação do WhatsApp e Telegram, números higienizados, `@username` do bot, nome do agente ("Luigi"), mensagem de boas-vindas e autorização de pedidos por IA.
- **Menu Flutuante Retrátil (`ChannelsFloatingActionMenu` no Android / `ChannelsFloatingMenu` no iOS)**:
  - Botão de Ação Flutuante (FAB) posicionado no canto inferior direito das telas de cardápio (`MenuScreen.kt` e `MenuView.swift`).
  - Animação retrátil ao toque (spring/vertical-expand) exibindo:
    - Identidade do robô com badge verde pulsante indicando disponibilidade contínua (Online 24h).
    - Opção _"Pedir pelo WhatsApp"_ com direcionamento para a conversa do estabelecimento.
    - Opção _"Pedir pelo Telegram"_ com abertura direta do bot do estabelecimento.
    - Ajuste automático de elevação na tela quando a barra flutuante da sacola/carrinho estiver visível.
- **Deep Linking Nativo com Fallback Web Transparente**:
  - **Android (`ChannelsIntentHelper`)**:
    - Dispara `whatsapp://send?phone=...` via `Intent.ACTION_VIEW`. Em dispositivos sem o app nativo instalado, redireciona suavemente para `https://wa.me/...` no navegador padrão.
    - Dispara `tg://resolve?domain=...` via `Intent.ACTION_VIEW` com fallback para `https://t.me/...`.
  - **iOS (`ChannelsUrlHelper`)**:
    - Executa `canOpenURL` e `open` com o schema `whatsapp://send?phone=...`, aplicando fallback para `https://wa.me/...`.
    - Executa `tg://resolve?domain=...` com fallback para `https://t.me/...`.
- **Card de Contato no Rodapé da Vitrine (`ChannelsContactCard`)**:
  - Seção integrada no final da listagem do cardápio convidando o cliente a interagir com o agente virtual Luigi e fazer pedidos de forma conversacional.

---

> **Documento Relacionado**:
>
> - [Guia Prático de White-Labeling Mobile](file:///d:/IAProjects/Pizzaria/docs/mobile/white-label-guide.md)
> - [Setup de Notificações Push FCM e APNs](file:///d:/IAProjects/Pizzaria/docs/mobile/push-notifications-setup.md)
> - [Checklist de Submissão para Lojas Google Play e App Store](file:///d:/IAProjects/Pizzaria/docs/mobile/store-submission-checklist.md)
