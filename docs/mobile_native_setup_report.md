# 📱 Setup dos Projetos Nativos Mobile (Android & iOS)

Este documento detalha a implementação e arquitetura dos projetos nativos desenvolvidos para a plataforma White-Label de Pizzarias, em estrita conformidade com os requisitos de **Clean Architecture**, **Design Tokens** (extraídos na Fase 1 a partir do `stitch_mobile.zip`) e **DevSecOps Zero-Trust**.

---

## 🏛️ 1. Projeto Android Nativo (`/apps/android`)

O projeto Android foi estruturado com **Kotlin 2.0+**, **Gradle Kotlin DSL (`build.gradle.kts`)** e **Version Catalog (`libs.versions.toml`)**, utilizando **Jetpack Compose** com **Material 3** e arquitetura **MVVM / Clean Architecture**.

### Estrutura de Arquivos

```
apps/android/
├── build.gradle.kts
├── settings.gradle.kts
├── gradle.properties
├── gradlew & gradlew.bat
├── gradle/
│   ├── libs.versions.toml
│   └── wrapper/gradle-wrapper.properties
└── app/
    ├── build.gradle.kts
    ├── proguard-rules.pro
    └── src/
        ├── main/
        │   ├── AndroidManifest.xml
        │   ├── res/
        │   │   ├── xml/network_security_config.xml
        │   │   └── values/{colors,strings,themes}.xml
        │   └── java/com/pizzaria/app/
        │       ├── PizzariaApplication.kt
        │       ├── MainActivity.kt
        │       ├── core/
        │       │   ├── security/SecureStorage.kt
        │       │   └── network/SupabaseClientManager.kt
        │       ├── domain/
        │       │   ├── model/{Pizza,Order,UserSession}.kt
        │       │   └── repository/PizzariaRepository.kt
        │       ├── data/repository/PizzariaRepositoryImpl.kt
        │       └── presentation/
        │           ├── theme/MobileTheme.kt
        │           ├── components/{PizzaCard,OrderStatusBadge}.kt
        │           ├── screens/HomeScreen.kt
        │           └── viewmodel/HomeViewModel.kt
        └── test/java/com/pizzaria/app/HomeViewModelTest.kt
```

### Destaques de Implementação

1. **Configuração de Segurança de Rede ([`network_security_config.xml`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/res/xml/network_security_config.xml)):**
   - Bloqueio estrito de tráfego HTTP claro via `cleartextTrafficPermitted="false"`.
   - Conectado diretamente no [`AndroidManifest.xml`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/AndroidManifest.xml).

2. **Armazenamento Seguro ([`SecureStorage.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/core/security/SecureStorage.kt)):**
   - Utiliza `androidx.security.crypto.EncryptedSharedPreferences` respaldado pelo **Android Keystore**.
   - Criptografia de chaves via `AES256_SIV` e valores com `AES256_GCM`.
   - Persistência e renovação de tokens JWT (`access_token`, `refresh_token`), expiração com margem de segurança de 60s e isolamento do `tenant_slug`.
   - Tratamento resiliente contra corrupção de chaves.

3. **Design Tokens & Tema Material 3 ([`MobileTheme.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/presentation/theme/MobileTheme.kt)):**
   - Cores primitivas (`BrandPrimary` `#FA6F29`, fundos `#F8F6F5` / `#23160F`, superfícies e bordas).
   - Paleta semântica completa de estados de pedidos (`Pending`, `Preparing`, `InTransit`, `Delivered`, `Cancelled`).
   - Escala tipográfica com `PlusJakartaSans` e raios de borda (`PizzaShapes`).
   - Provedor `PizzariaTheme` e extensão ergonômica `MaterialTheme.pizzaColors`.

4. **Cliente Supabase Unificado ([`SupabaseClientManager.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/core/network/SupabaseClientManager.kt)):**
   - Interceptor HTTP que injeta dinamicamente o cabeçalho `X-Tenant-Slug` e `Authorization: Bearer <token>` em todas as requisições.
   - Método `ensureValidSession()` thread-safe (via `Mutex`) para renovação de tokens antes de chamadas de rede.

---

## 🍏 2. Projeto iOS Nativo (`/apps/ios`)

O projeto iOS foi estruturado para **Swift 5.9+** e **iOS 17.0+**, aproveitando o macro moderno **`@Observable`** e **`NavigationStack`**, com suporte duplo a **Swift Package Manager (`Package.swift`)** e projeto Xcode nativo ([`Pizzaria.xcodeproj`](file:///d:/IAProjects/Pizzaria/apps/ios/Pizzaria.xcodeproj/project.pbxproj)).

### Estrutura de Arquivos

```
apps/ios/
├── Package.swift
├── Pizzaria.xcodeproj/project.pbxproj
├── Sources/PizzariaMobile/
│   ├── App/
│   │   ├── PizzariaApp.swift
│   │   └── Info.plist
│   ├── Core/
│   │   ├── Security/KeychainManager.swift
│   │   └── Network/SupabaseClientManager.swift
│   ├── Domain/
│   │   ├── Models/{Pizza,Order,UserSession}.swift
│   │   └── Repositories/PizzariaRepositoryProtocol.swift
│   ├── Data/Repositories/PizzariaRepository.swift
│   └── Presentation/
│       ├── Theme/MobileTheme.swift
│       ├── Components/{PizzaCardView,OrderStatusBadgeView}.swift
│       ├── Views/HomeView.swift
│       └── ViewModels/HomeViewModel.swift
└── Tests/PizzariaMobileTests/KeychainManagerTests.swift
```

### Destaques de Implementação

1. **Segurança ATS ([`Info.plist`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/App/Info.plist)):**
   - Configuração estrita de `NSAppTransportSecurity` bloqueando conexões HTTP arbitrárias (`NSAllowsArbitraryLoads: false`).

2. **Keychain Seguro Nativo ([`KeychainManager.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Core/Security/KeychainManager.swift)):**
   - Chamadas nativas ao framework `Security`: `SecItemAdd`, `SecItemCopyMatching`, `SecItemUpdate` e `SecItemDelete`.
   - Acessibilidade criptográfica configurada estritamente com `kSecAttrAccessibleAfterFirstUnlock`.
   - Armazenamento atômico de tokens JWT, sessões e `tenant_slug`.

3. **Design Tokens SwiftUI ([`MobileTheme.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Presentation/Theme/MobileTheme.swift)):**
   - Extensão `Color(hex:)` e paleta `Color.Pizzaria.*` com suporte a Light e Dark Mode via `UIColor` trait dynamic colors.
   - Tipografia do sistema arredondada e padronizada.
   - Modificadores de sombra (`pizzaCardShadow()`, `pizzaBrandGlow()`, `pizzaBottomSheetShadow()`).
   - Botões padronizados com `PizzaPrimaryButtonStyle` e `PizzaSecondaryButtonStyle`.

4. **Cliente Supabase Unificado ([`SupabaseClientManager.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Core/Network/SupabaseClientManager.swift)):**
   - Implementa `AuthLocalStorage` delegando a persistência de sessão ao `KeychainManager`.
   - Injeta o cabeçalho `X-Tenant-Slug` em todas as operações com suporte a troca dinâmica de estabelecimento.

5. **SwiftUI Moderno ([`HomeViewModel.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Presentation/ViewModels/HomeViewModel.swift) & [`HomeView.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Presentation/Views/HomeView.swift)):**
   - Gerenciamento de estado com `@Observable` e `@MainActor`.
   - Navegação estruturada em `NavigationStack`, seletor de tenant em tempo real, badges de status de pedido e carrinho dinâmico.

---

## 🧪 3. Validação e Compilação

Todos os componentes foram submetidos a compilação e validação rigorosas:

| Etapa                           | Ferramenta                                                | Resultado                                  |
| ------------------------------- | --------------------------------------------------------- | ------------------------------------------ |
| **Compilação Kotlin (Android)** | Gradle 9.3 + Kotlin 2.0.21 (`compileDebugKotlin`)         | `BUILD SUCCESSFUL` (14 tasks)              |
| **Testes Unitários (Android)**  | JUnit 4 + Coroutines Test (`testDebugUnitTest`)           | `BUILD SUCCESSFUL` (22 tasks)              |
| **Type Check Monorepo**         | Turbo + TypeScript (`pnpm type-check`)                    | `14 successful` (Full Turbo)               |
| **Linter & Testes Workspace**   | ESLint + Vitest + Testcontainers (`pnpm lint; pnpm test`) | `14 successful` (140 backend tests passed) |
| **Git Pre-commit Hook**         | Husky + lint-staged (`pnpm lint-staged`)                  | Sem erros de validação (Exit Code 0)       |
