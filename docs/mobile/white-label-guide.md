# 🏷️ Guia Prático de White-Labeling Mobile (Android & iOS)

> **Classificação**: Manual Prático de Engenharia Mobile  
> **Sistema**: Plataforma White-Label de Pizzarias — Geração de Apps Customizados  
> **Projetos Alvo**: [`apps/android`](file:///d:/IAProjects/Pizzaria/apps/android) e [`apps/ios`](file:///d:/IAProjects/Pizzaria/apps/ios)  
> **Versão**: 1.0 (Baseline de Produção)

---

## 📑 Sumário

1. [Visão Geral da Arquitetura White-Label](#1-visão-geral-da-arquitetura-white-label)
2. [Estratégia de Identificadores (ApplicationId & Bundle Identifier)](#2-estratégia-de-identificadores-applicationid--bundle-identifier)
   - 2.1 [Android: `applicationId` e Product Flavors](#21-android-applicationid-e-product-flavors)
   - 2.2 [iOS: `bundleId` e Xcode Targets/Schemes](#22-ios-bundleid-e-xcode-targetsschemes)
3. [Injeção do Slug do Tenant (`X-Tenant-Slug`)](#3-injeção-do-slug-do-tenant-x-tenant-slug)
   - 3.1 [Injeção no Android via `BuildConfig`](#31-injeção-no-android-via-buildconfig)
   - 3.2 [Injeção no iOS via `Info.plist` / `Build Settings`](#32-injeção-no-ios-via-infoplist--build-settings)
4. [Substituição de Assets Visuais (Ícones e Splash Screen)](#4-substituição-de-assets-visuais-ícones-e-splash-screen)
   - 4.1 [Ícones Adaptativos no Android (Adaptive Icons)](#41-ícones-adaptativos-no-android-adaptive-icons)
   - 4.2 [Ícone de App no iOS (`AppIcon.appiconset`)](#42-ícone-de-app-no-ios-appiconappiconset)
   - 4.3 [Splash Screen Nativa (Android 12+ e iOS UILaunchScreen)](#43-splash-screen-nativa-android-12-e-ios-uilaunchscreen)
5. [Customização do Tema e Design Tokens (Cores e Tipografia)](#5-customização-do-tema-e-design-tokens-cores-e-tipografia)
6. [Automação CI/CD, Fastlane e Backoffice SaaS para Compilações](#6-automação-cicd-fastlane-e-backoffice-saas-para-compilações)
   - 6.1 [Android Fastlane (`Fastfile`)](#61-android-fastlane-fastfile)
   - 6.2 [iOS Fastlane (`Fastfile`)](#62-ios-fastlane-fastfile)
   - 6.3 [Pipeline Automatizado no GitHub Actions](#63-pipeline-automatizado-no-github-actions)
   - 6.4 [Painel Backoffice SaaS & Acionamento 1-Click (`StorePreviewModal`)](#64-painel-backoffice-saas--acionamento-1-click-storepreviewmodal)
7. [Passo a Passo Prático: Caso de Uso "Pizzaria Forno Nobre"](#7-passo-a-passo-prático-caso-de-uso-pizzaria-forno-nobre)
8. [Checklist Pré-Build de Validação White-Label](#8-checklist-pré-build-de-validação-white-label)

---

## 1. Visão Geral da Arquitetura White-Label

A plataforma White-Label de Pizzarias suporta dois modelos operacionais complementares:

```mermaid
graph LR
    subgraph Multi_Tenant["Modelo A: Container Multi-Tenant"]
        App_A["App Global da Plataforma<br/>(Seletor dinâmico de pizzarias)"]
        App_A -->|"X-Tenant-Slug: bella-napoli"| Supabase
        App_A -->|"X-Tenant-Slug: forno-nobre"| Supabase
    end

    subgraph Dedicated_WhiteLabel["Modelo B: Aplicativo Dedicado White-Label"]
        App_Bella["App Bella Napoli<br/>br.com.bellanapoli.app"] -->|"X-Tenant-Slug: bella-napoli"| Supabase
        App_Forno["App Forno Nobre<br/>br.com.fornonobre.app"] -->|"X-Tenant-Slug: forno-nobre"| Supabase
    end
```

- **Modelo A (Container Multi-Tenant)**: Um único binário distribuído nas lojas onde o cliente escolhe a pizzaria favorita ou o tenant é definido via deep link / geolocalização.
- **Modelo B (Aplicativo Dedicado White-Label)**: Um binário customizado exclusivo para um restaurante ou franquia parceira, com identidade visual própria, ícone na Home do cliente e publicação sob conta de desenvolvedor própria ou da plataforma.

> [!IMPORTANT]
> **Isolamento de Estado, Slugs Dinâmicos e Suspensão em Sessões Multi-Tenant (Modelo A)**:
>
> - **Carrinho Particionado (`cartsByTenant`) e Slugs Dinâmicos**: Os itens da sacola são persistidos sob a chave `pizzaria_cart_storage_v2` indexados pelo slug canônico normalizado (`TenantResolver.normalizeTenantSlug`: `pizzaria-teste` $\rightarrow$ `pizzaria-teste-online`, `don-corleone` $\rightarrow$ `don-corleone-pizzaria`, `forneria-napoletana`, `bella-napoli`, além de preservar integralmente qualquer novo slug criado via Onboarding no Backoffice SaaS, como `pizzasxpto`). Ao alternar entre estabelecimentos, a sacola comuta instantaneamente para a partição daquele restaurante sem misturar produtos.
> - **Bloqueio de Segurança (`isSuspended`)**: O modelo `TenantBranding` em Android (`ClientModels.kt`) e iOS (`ClientModels.swift`) sincroniza a flag `isSuspended` (`!tenant.active`) e expõe `canAcceptOrders`, bloqueando a finalização de pedidos quando uma pizzaria está suspensa pelo Superadmin.
> - **Perfil e Endereço Isolados por Pizzaria (LGPD)**: Os dados cadastrais e endereço de entrega do consumidor são armazenados separadamente por estabelecimento (`pizzaria_customer_profile_${slug}`) e sincronizados com `public.tenant_customers` (`UNIQUE(tenant_id, user_id)`).

Este guia orienta a geração rápida e reproduzível de binários do **Modelo B** a partir da mesma base de código nativa.

---

## 2. Estratégia de Identificadores (ApplicationId & Bundle Identifier)

Cada aplicativo dedicado publicado nas lojas Google Play e Apple App Store precisa de um identificador global exclusivo em formato de domínio reverso (`reverse-domain notation`).

### 2.1 Android: `applicationId` e Product Flavors

No Android, a separação de marcas e compilação dedicada é gerenciada elegantemente por meio de **Product Flavors** no Gradle ([`apps/android/app/build.gradle.kts`](file:///d:/IAProjects/Pizzaria/apps/android/app/build.gradle.kts)):

```kotlin
android {
    namespace = "com.pizzaria.app"
    compileSdk = 34

    // Dimensão de marca para White-Label
    flavorDimensions += "brand"

    productFlavors {
        create("pizzariaGlobal") {
            dimension = "brand"
            applicationId = "com.pizzaria.app"
            manifestPlaceholders["appName"] = "Pizzaria"
            manifestPlaceholders["deepLinkHost"] = "app.pizzaria.com.br"
            buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"bella-napoli\"")
            buildConfigField("Boolean", "IS_DEDICATED_APP", "false")
        }

        create("forneriaNapoletana") {
            dimension = "brand"
            applicationId = "br.com.fornerianapoletana.app"
            manifestPlaceholders["appName"] = "Forneria Napoletana"
            manifestPlaceholders["deepLinkHost"] = "forneria-napoletana.vercel.app"
            buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"forneria-napoletana\"")
            buildConfigField("Boolean", "IS_DEDICATED_APP", "true")
        }

        create("donCorleone") {
            dimension = "brand"
            applicationId = "br.com.doncorleonepizzaria.app"
            manifestPlaceholders["appName"] = "Don Corleone"
            manifestPlaceholders["deepLinkHost"] = "don-corleone-pizzaria.vercel.app"
            buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"don-corleone-pizzaria\"")
            buildConfigField("Boolean", "IS_DEDICATED_APP", "true")
        }

        create("pizzariaTeste") {
            dimension = "brand"
            applicationId = "br.com.pizzariateste.app"
            manifestPlaceholders["appName"] = "Pizzaria Teste"
            manifestPlaceholders["deepLinkHost"] = "pizzaria-teste-online.vercel.app"
            buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"pizzaria-teste-online\"")
            buildConfigField("Boolean", "IS_DEDICATED_APP", "true")
        }
    }
}
```

> [!NOTE]
> O `namespace` interno permanece `com.pizzaria.app` (mantendo referências da classe `R` e imports de código intactos), enquanto o `applicationId` público muda conforme o flavor gerado.

No arquivo [`AndroidManifest.xml`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/AndroidManifest.xml), o rótulo da aplicação e os filtros de Universal Links / App Links são parametrizados:

```xml
<application
    android:name=".PizzariaApplication"
    android:label="${appName}"
    ...>

    <activity android:name=".MainActivity" ...>
        <!-- Deep Link dinâmico associado ao domínio da pizzaria -->
        <intent-filter android:autoVerify="true">
            <action android:name="android.intent.action.VIEW" />
            <category android:name="android.intent.category.DEFAULT" />
            <category android:name="android.intent.category.BROWSABLE" />
            <data android:scheme="https" android:host="${deepLinkHost}" />
        </intent-filter>
    </activity>
</application>
```

### 2.2 iOS: `bundleId` e Build Configurations (`.xcconfig`)

No iOS ([`apps/ios`](file:///d:/IAProjects/Pizzaria/apps/ios)), os identificadores e propriedades de marca são organizados em arquivos `.xcconfig` sob o diretório [`apps/ios/Configurations/`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/):

1. **Arquivos `.xcconfig` Disponíveis**:
   - [`ForneriaNapoletana.xcconfig`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/ForneriaNapoletana.xcconfig):
     ```xcconfig
     PRODUCT_BUNDLE_IDENTIFIER = br.com.fornerianapoletana.app
     PRODUCT_NAME = Forneria Napoletana
     APP_DISPLAY_NAME = Forneria
     DEFAULT_TENANT_SLUG = forneria-napoletana
     IS_DEDICATED_APP = YES
     ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon-ForneriaNapoletana
     DEEP_LINK_HOST = forneria-napoletana.vercel.app
     ```
   - [`DonCorleone.xcconfig`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/DonCorleone.xcconfig):
     ```xcconfig
     PRODUCT_BUNDLE_IDENTIFIER = br.com.doncorleonepizzaria.app
     PRODUCT_NAME = Don Corleone
     APP_DISPLAY_NAME = Don Corleone
     DEFAULT_TENANT_SLUG = don-corleone-pizzaria
     IS_DEDICATED_APP = YES
     ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon-DonCorleone
     DEEP_LINK_HOST = don-corleone-pizzaria.vercel.app
     ```
   - [`PizzariaTeste.xcconfig`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/PizzariaTeste.xcconfig):
     ```xcconfig
     PRODUCT_BUNDLE_IDENTIFIER = br.com.pizzariateste.app
     PRODUCT_NAME = Pizzaria Teste
     APP_DISPLAY_NAME = Pizzaria Teste
     DEFAULT_TENANT_SLUG = pizzaria-teste-online
     IS_DEDICATED_APP = YES
     ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon-PizzariaTeste
     DEEP_LINK_HOST = pizzaria-teste-online.vercel.app
     ```
   - [`PizzariaGlobal.xcconfig`](file:///d:/IAProjects/Pizzaria/apps/ios/Configurations/PizzariaGlobal.xcconfig):
     ```xcconfig
     PRODUCT_BUNDLE_IDENTIFIER = com.pizzaria.app
     PRODUCT_NAME = Pizzaria
     APP_DISPLAY_NAME = Pizzaria
     DEFAULT_TENANT_SLUG = bella-napoli
     IS_DEDICATED_APP = NO
     ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon
     DEEP_LINK_HOST = app.pizzaria.com.br
     ```

2. No arquivo [`Info.plist`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/App/Info.plist), as chaves dinâmicas referenciam diretamente as variáveis dos schemes:
   ```xml
   <key>CFBundleDisplayName</key>
   <string>$(APP_DISPLAY_NAME)</string>
   <key>CFBundleIdentifier</key>
   <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
   <key>CFBundleName</key>
   <string>$(PRODUCT_NAME)</string>
   <key>TenantSlug</key>
   <string>$(DEFAULT_TENANT_SLUG)</string>
   <key>IsDedicatedApp</key>
   <string>$(IS_DEDICATED_APP)</string>
   <key>DeepLinkHost</key>
   <string>$(DEEP_LINK_HOST)</string>
   ```

---

## 3. Injeção do Slug do Tenant (`X-Tenant-Slug`)

O slug do tenant instrui o backend sobre qual catálogo carregar, qual conta bancária Stripe Connect aplicar no split e qual webhook do Pix emitir.

### 3.1 Injeção no Android via `BuildConfig`

Habilite a geração de campos de build em [`apps/android/app/build.gradle.kts`](file:///d:/IAProjects/Pizzaria/apps/android/app/build.gradle.kts):

```kotlin
android {
    buildFeatures {
        compose = true
        buildConfig = true // Habilita a geração da classe BuildConfig
    }
}
```

No [`PizzariaApplication.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/PizzariaApplication.kt), inicialize o tenant padrão a partir do `BuildConfig`:

```kotlin
class PizzariaApplication : Application() {
    override fun onCreate() {
        super.onCreate()

        // Injeta o slug do tenant definido em tempo de compilação se nenhum estiver salvo
        val currentSaved = secureStorage.getTenantSlug()
        if (currentSaved.isBlank() || currentSaved == "default") {
            secureStorage.saveTenantSlug(BuildConfig.DEFAULT_TENANT_SLUG)
        }
    }
}
```

### 3.2 Injeção no iOS via `Info.plist` / `Build Settings`

No [`PizzariaApp.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/App/PizzariaApp.swift), faça a leitura segura do `Info.plist`:

```swift
@main
struct PizzariaApp: App {
    init() {
        if let configuredTenant = Bundle.main.object(forInfoDictionaryKey: "TenantSlug") as? String,
           !configuredTenant.isEmpty {
            SupabaseClientManager.shared.setTenantSlug(configuredTenant)
        }
    }

    var body: some Scene {
        WindowGroup {
            HomeView()
        }
    }
}
```

---

## 4. Substituição de Assets Visuais (Ícones e Splash Screen)

### 4.1 Ícones Adaptativos no Android (Adaptive Icons)

O Android utiliza o formato adaptativo para suportar máscaras de ícones circulares, esquilo, quadrado arredondado ou gota em diferentes fabricantes:

1. **Estrutura de Pastas do Flavor**:

   ```
   apps/android/app/src/
   ├── main/res/mipmap-* (Ícone padrão)
   └── fornoNobre/res/
       ├── mipmap-anydpi-v26/
       │   ├── ic_launcher.xml
       │   └── ic_launcher_round.xml
       ├── mipmap-hdpi/
       │   ├── ic_launcher_foreground.png (162x162 px)
       │   └── ic_launcher_background.png
       ├── mipmap-xhdpi/ (216x216 px)
       ├── mipmap-xxhdpi/ (324x324 px)
       └── mipmap-xxxhdpi/ (432x432 px)
   ```

2. **Definição XML (`ic_launcher.xml`)**:
   ```xml
   <?xml version="1.0" encoding="utf-8"?>
   <adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
       <background android:drawable="@color/brand_primary" />
       <foreground android:drawable="@mipmap/ic_launcher_foreground" />
   </adaptive-icon>
   ```

### 4.2 Ícone de App no iOS (`AppIcon.appiconset`)

No iOS, os ícones devem ser fornecidos em formato PNG quadrado sem transparência (canal alfa) e sem cantos arredondados (o iOS aplica a máscara automaticamente):

1. **Assets do Xcode**:
   - Crie um novo Asset Catalog ou conjunto de ícones: `apps/ios/Sources/PizzariaMobile/Resources/Assets.xcassets/AppIcon-FornoNobre.appiconset`
2. **Resoluções Necessárias**:
   - **Ícone Universal da App Store**: `1024x1024 px` (Obrigatório para submissão).
   - **iPhone App**: `120x120 px` (@2x) e `180x180 px` (@3x).
   - **Spotlight Search**: `80x80 px` (@2x) e `120x120 px` (@3x).
   - **Settings**: `58x58 px` (@2x) e `87x87 px` (@3x).
   - **Notificações**: `40x40 px` (@2x) e `60x60 px` (@3x).

### 4.3 Splash Screen Nativa (Android 12+ e iOS UILaunchScreen)

#### Android:

Utiliza a API de Splash Screen nativa do Android 12+ em `res/values/themes.xml`:

```xml
<style name="Theme.App.Starting" parent="Theme.SplashScreen">
    <item name="windowSplashScreenBackground">@color/brand_surface</item>
    <item name="windowSplashScreenAnimatedIcon">@drawable/ic_brand_logo</item>
    <item name="postSplashScreenTheme">@style/Theme.PizzariaMobile</item>
</style>
```

#### iOS:

Utiliza a chave `UILaunchScreen` declarada no [`Info.plist`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/App/Info.plist):

```xml
<key>UILaunchScreen</key>
<dict>
    <key>UIColorName</key>
    <string>BrandBackground</string>
    <key>UIImageName</key>
    <string>SplashLogo</string>
    <key>UIImageRespectsSafeAreaInsets</key>
    <true/>
</dict>
```

---

## 5. Customização do Tema e Design Tokens (Cores e Tipografia Dinâmicas)

Para que o aplicativo reflita fielmente a identidade visual da pizzaria ativa (com paridade total com o portal web em [`apps/web-client`](file:///d:/IAProjects/Pizzaria/apps/web-client)), os aplicativos mobile em Android e iOS utilizam um **Motor de Temas Dinâmico em Tempo de Execução e Compilação**.

### Paletas Canônicas Sincronizadas (Web $\leftrightarrow$ Mobile)

| Tenant Slug             | Nome Comercial                     | Cor Primária | Cor Secundária | Dedicated App |
| :---------------------- | :--------------------------------- | :----------- | :------------- | :------------ |
| `forneria-napoletana`   | Forneria Napoletana Artesanal      | `#C1121F`    | `#780000`      | `true`        |
| `don-corleone-pizzaria` | Don Corleone Pizzaria Gourmet      | `#1B4332`    | `#2D6A4F`      | `true`        |
| `pizzaria-teste-online` | Pizzaria Teste                     | `#D97706`    | `#92400E`      | `true`        |
| `bella-napoli`          | Bella Napoli Pizzaria Tradizionale | `#FA6F29`    | `#23160F`      | `false`       |

### 5.1 Android: Jetpack Compose ([`MobileTheme.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/presentation/theme/MobileTheme.kt))

O tema Android recebe dinamicamente o objeto `tenant: TenantBrand`, derivando os tokens de cores primárias, secundárias, variantes claras/escuras e superfícies:

```kotlin
@Composable
fun PizzariaTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    tenant: TenantBrand? = null,
    content: @Composable () -> Unit
) {
    val resolvedTenant = tenant ?: ClientMockData.defaultTenant
    val customPizzaColors = remember(resolvedTenant, darkTheme) {
        buildCustomPizzaColors(resolvedTenant, darkTheme)
    }
    val colorScheme = remember(resolvedTenant, darkTheme) {
        buildDynamicColorScheme(resolvedTenant, darkTheme)
    }

    CompositionLocalProvider(
        LocalCustomPizzaColors provides customPizzaColors
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = PizzariaTypography,
            content = content
        )
    }
}
```

Extensões utilitárias em [`ClientModels.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/br/com/pizzaria/client/ClientModels.kt):

```kotlin
fun TenantBrand.primaryColor(): Color = Color(android.graphics.Color.parseColor(primaryColorHex))
fun TenantBrand.secondaryColor(): Color = Color(android.graphics.Color.parseColor(secondaryColorHex ?: primaryColorHex))
fun TenantBrand.accentColor(): Color = secondaryColor()
```

### 5.2 iOS: SwiftUI ([`MobileTheme.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Presentation/Theme/MobileTheme.swift))

No iOS, o `TenantThemeManager` gerencia o estado da paleta de marca e publica atualizações reativas, enquanto `Color.Pizzaria.primary` opera como propriedade computada dinâmica:

```swift
public final class TenantThemeManager: ObservableObject {
    public static let shared = TenantThemeManager()

    @Published public private(set) var currentPalette: BrandThemePalette = BrandThemePalette()
    @Published public private(set) var currentTenantSlug: String = "bella-napoli"

    public func applyTheme(for tenant: TenantBrand) {
        self.currentTenantSlug = tenant.slug
        self.currentPalette = BrandThemePalette.fromTenant(
            primaryHex: tenant.primaryColorHex,
            secondaryHex: tenant.secondaryColorHex
        )
    }
}

public extension Color {
    struct Pizzaria {
        public static var primary: Color { TenantThemeManager.shared.currentPalette.primary }
        public static var primaryDark: Color { TenantThemeManager.shared.currentPalette.primaryDark }
        public static var primaryLight: Color { TenantThemeManager.shared.currentPalette.primaryLight }
        public static var primarySubtle: Color { TenantThemeManager.shared.currentPalette.primarySubtle }
        public static var primaryFiery: Color { TenantThemeManager.shared.currentPalette.primaryFiery }
        public static var secondary: Color { TenantThemeManager.shared.currentPalette.secondary }
        public static var accent: Color { TenantThemeManager.shared.currentPalette.accent }
    }
}
```

### 5.3 Comportamento do Modo White-Label Dedicado (`isDedicatedApp`)

Quando `tenant.isDedicatedApp == true` (aplicativo compilado para uma pizzaria específica):

1. **Ocultação do Seletor Multi-Tenant**: O carrossel de troca de restaurantes no topo de `MenuView`/`MenuScreen` é automaticamente omitido, mantendo apenas os botões de ação rápida ("Acompanhar Pedido" e "Minha Conta").
2. **Ocultação da Aba de Unidades**: No iOS, a aba "Unidades" em `ClientRootNavigationView` (`TabView`) não é exibida, oferecendo ao consumidor final uma experiência 100% dedicada e imersiva na marca da pizzaria.

---

## 6. Automação CI/CD e Fastlane para Geração de Builds Assinados

Os pipelines do Fastlane e GitHub Actions permitem compilar e publicar pacotes assinados informando dinamicamente o `tenant_slug` em linha de comando, no GitHub Actions (`workflow_dispatch`) ou via API de Webhook do Backoffice SaaS.

### 6.1 Android Fastlane ([`apps/android/fastlane/Fastfile`](file:///d:/IAProjects/Pizzaria/apps/android/fastlane/Fastfile))

```bash
# Compilação do AAB assinado para a Forneria Napoletana
cd apps/android
bundle exec fastlane build_whitelabel tenant_slug:forneria-napoletana build_type:Release format:aab

# Compilação de APK assinado para testes diretos (Don Corleone)
bundle exec fastlane build_whitelabel tenant_slug:don-corleone-pizzaria build_type:Release format:apk

# Publicação na trilha interna da Google Play da Forneria Napoletana
bundle exec fastlane publish_whitelabel tenant_slug:forneria-napoletana track:internal
```

### 6.2 iOS Fastlane ([`apps/ios/fastlane/Fastfile`](file:///d:/IAProjects/Pizzaria/apps/ios/fastlane/Fastfile))

```bash
# Compilação do .ipa assinado com o scheme da Forneria Napoletana
cd apps/ios
bundle exec fastlane build_whitelabel tenant_slug:forneria-napoletana configuration:Release

# Envio para o Apple TestFlight da conta dedicada
bundle exec fastlane publish_whitelabel tenant_slug:forneria-napoletana
```

### 6.3 Pipeline Automatizado no GitHub Actions ([`mobile-whitelabel-build.yml`](file:///.github/workflows/mobile-whitelabel-build.yml))

O workflow `.github/workflows/mobile-whitelabel-build.yml` orquestra a compilação paralela com matriz de segredos por tenant (`PLAY_STORE_JSON_<SLUG>`, `ANDROID_KEYSTORE_BASE64_<SLUG>`, `APP_STORE_KEY_<SLUG>`):

```bash
# Disparo via GitHub CLI informando o tenant
gh workflow run mobile-whitelabel-build.yml \
  -f tenant_slug=forneria-napoletana \
  -f platform=android \
  -f build_type=Release \
  -f package_format=aab \
  -f auto_publish=true
```

### 6.4 Painel Backoffice SaaS & Acionamento 1-Click (`StorePreviewModal`)

Para capacitar operadores de negócio e administradores do SaaS a gerarem e publicarem compilações sem necessidade de linha de comando ou acesso direto ao repositório Git, o módulo [`apps/backoffice-admin`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin) integra um fluxo visual e reativo completo:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Superadmin
    participant BO as Backoffice UI (StorePreviewModal)
    participant API as Backoffice API (/api/admin/whitelabel/build)
    participant SIEM as Trilha Audit SIEM (public.audit_logs)
    participant GH as GitHub Actions (repository_dispatch)
    participant Webhook as Webhook (/api/admin/whitelabel/build/status)

    Admin->>BO: Clica em "[🏷️ White-Label & App]"
    BO->>API: GET /api/admin/whitelabel/build?tenantSlug=forneria-napoletana
    API-->>BO: Retorna histórico de compilações
    Admin->>BO: Seleciona Plataforma, Formato e clica "[🚀 Gerar Compilação]"
    BO->>API: POST /api/admin/whitelabel/build { platform, packageFormat, autoPublish }
    API->>SIEM: logSecurityAudit("MOBILE_BUILD_TRIGGERED")
    API->>GH: Dispara dispatch "mobile-whitelabel-build"
    API-->>BO: Retorna ID da Build em status "QUEUED"
    Note over GH: Compilação Android (AAB/APK) e iOS (IPA)
    GH->>Webhook: POST status: "SUCCESS", artifactUrl
    Webhook->>SIEM: logSecurityAudit("MOBILE_BUILD_STATUS_UPDATED")
    Webhook-->>BO: Atualiza Badge e Link de Download
```

1. **Componentes da Interface**:
   - [`TenantListTable.tsx`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/components/TenantListTable.tsx): Adiciona a ação `[🏷️ White-Label & App]` para cada pizzaria cadastrada.
   - [`StorePreviewModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/components/StorePreviewModal.tsx):
     - **Preview do Ícone com Máscara Squircle**: Exibe o ícone de marca no formato nativo iOS/Android com cantos arredondados padronizados.
     - **Limitação de 12 Caracteres**: Validador preventivo que avisa o administrador se o nome do app ultrapassar 12 letras para evitar truncamento (`...`) na tela inicial do dispositivo.
     - **Configuração de Compilação**: Opção de gerar para Android, iOS ou Ambos, com formatos `.aab`, `.apk` ou `.ipa`, e flag de publicação automática nas lojas oficiais.
2. **Endpoints de Integração**:
   - `GET /api/admin/whitelabel/build?tenantSlug=<slug>`: Lista o histórico de builds persistido na base.
   - `POST /api/admin/whitelabel/build`: Recebe os parâmetros de compilação, valida permissões administrativas (`role: 'admin'`), registra evento no SIEM (`MOBILE_BUILD_TRIGGERED`) e dispara o evento `repository_dispatch` para o GitHub Actions.
   - `POST /api/admin/whitelabel/build/status`: Webhook que recebe callbacks da esteira de CI/CD, atualizando o status do build (`BUILDING`, `PUBLISHING`, `SUCCESS`, `FAILED`) e gravando a URL dos artefatos para download.

---

## 7. Passo a Passo Prático: Caso de Uso "Pizzaria Forno Nobre"

Vamos executar a criação completa de um aplicativo dedicado para a pizzaria parceira **"Forno Nobre"**:

| Parâmetro                  | Valor Configurado          |
| :------------------------- | :------------------------- |
| **Nome Comercial**         | Pizzaria Forno Nobre       |
| **Tenant Slug**            | `forno-nobre`              |
| **Android Application ID** | `br.com.fornonobre.app`    |
| **iOS Bundle Identifier**  | `br.com.fornonobre.app`    |
| **Cor Primária**           | `#C0392B` (Vermelho Bordô) |
| **Cor de Fundo Splash**    | `#1A100C`                  |

### Passo 1: Criar o Flavor no Android

1. No arquivo [`apps/android/app/build.gradle.kts`](file:///d:/IAProjects/Pizzaria/apps/android/app/build.gradle.kts), declare o flavor `fornoNobre`.
2. Crie o diretório `apps/android/app/src/fornoNobre/res/values/strings.xml`:
   ```xml
   <resources>
       <string name="app_name">Forno Nobre</string>
   </resources>
   ```
3. Coloque os ícones adaptativos em `apps/android/app/src/fornoNobre/res/mipmap-*/`.

### Passo 2: Configurar o Target no iOS

1. No Xcode, duplique o target `PizzariaMobile` e renomeie para `FornoNobre`.
2. Altere o `Bundle Identifier` para `br.com.fornonobre.app`.
3. Adicione o catálogo de ícones `AppIcon-FornoNobre` com o logo oficial da pizzaria.
4. Defina no `Info.plist` do target a chave `TenantSlug = forno-nobre`.

### Passo 3: Configurar os Serviços Push (FCM / APNs)

1. No Firebase Console da pizzaria ou no projeto unificado, registre o pacote `br.com.fornonobre.app` e baixe o novo `google-services.json` em `apps/android/app/src/fornoNobre/google-services.json`.
2. No Apple Developer Portal, habilite Push Notifications para o App ID `br.com.fornonobre.app`.

### Passo 4: Validar e Compilar

```bash
# Teste de compilação Android do flavor novo
./gradlew assembleFornoNobreRelease

# Teste de empacotamento iOS
xcodebuild -workspace Pizzaria.xcworkspace -scheme FornoNobre -configuration Release clean archive
```

---

## 8. Checklist Pré-Build de Validação White-Label

Antes de submeter o novo binário às lojas, execute esta verificação:

- [ ] **Identificador Exclusivo**: `applicationId` e `bundleId` validados contra conflitos nas lojas.
- [ ] **Slug do Tenant**: Confirmado que as chamadas de rede carregam o header `X-Tenant-Slug: <novo-slug>`.
- [ ] **Google Services**: O arquivo `google-services.json` contém exatamente o novo `package_name`.
- [ ] **Ícone e Splash**: O ícone do app na tela inicial do celular exibe o logotipo da pizzaria correta (sem artefatos de corte).
- [ ] **Nome de Exibição**: O nome abaixo do ícone não ultrapassa 12 caracteres para evitar truncamento (`Forno Nobre`).
- [ ] **Keystore & Provisioning Profile**: O binário foi assinado com a chave de produção correspondente ao novo identificador.
- [ ] **Deep Links / Universal Links**: O scheme customizado ou domínio associado aponta para a URL do novo tenant (ex: `https://fornonobre.pizzaria.app`).

---

> **Documentos Relacionados**:
>
> - [Arquitetura Técnica Mobile](file:///d:/IAProjects/Pizzaria/docs/mobile/architecture.md)
> - [Setup de Notificações Push FCM e APNs](file:///d:/IAProjects/Pizzaria/docs/mobile/push-notifications-setup.md)
> - [Checklist de Submissão para Lojas Google Play e App Store](file:///d:/IAProjects/Pizzaria/docs/mobile/store-submission-checklist.md)
