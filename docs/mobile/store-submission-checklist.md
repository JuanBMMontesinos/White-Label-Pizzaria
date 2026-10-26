# 🚀 Checklist de Submissão para Lojas Mobile (Google Play & Apple App Store)

> **Classificação**: Manual de Conformidade Regulatória e Publicação em Lojas  
> **Sistema**: Plataforma White-Label de Pizzarias — Ecossistema Mobile  
> **Lojas Alvo**: Google Play Console e Apple App Store (App Store Connect)  
> **Versão**: 1.0 (Baseline de Produção)

---

## 📑 Sumário

1. [Visão Geral de Governança e Publicação](#1-visão-geral-de-governança-e-publicação)
2. [Conformidade com a Apple App Store (App Store Review Guidelines)](#2-conformidade-com-a-apple-app-store-app-store-review-guidelines)
   - 2.1 [Diretriz 5.1.1(v): Exclusão de Conta Obrigatória e LGPD](#21-diretriz-511v-exclusão-de-conta-obrigatória-e-lgpd)
   - 2.2 [Diretriz 4.3 (Spam) e Estratégia de White-Labeling](#22-diretriz-43-spam-e-estratégia-de-white-labeling)
   - 2.3 [Diretriz 2.1: Credenciais e Preparação para a Equipe de Revisão](#23-diretriz-21-credenciais-e-preparação-para-a-equipe-de-revisão)
   - 2.4 [Diretriz 3.1.1: Bens Físicos vs. In-App Purchase (IAP)](#24-diretriz-311-bens-físicos-vs-in-app-purchase-iap)
   - 2.5 [App Tracking Transparency (ATT) e App Privacy Nutrition Labels](#25-app-tracking-transparency-att-e-app-privacy-nutrition-labels)
3. [Conformidade com a Google Play Store (Políticas para Desenvolvedores)](#3-conformidade-com-a-google-play-store-políticas-para-desenvolvedores)
   - 3.1 [Seção de Segurança dos Dados (Data Safety Section)](#31-seção-de-segurança-dos-dados-data-safety-section)
   - 3.2 [Política de Exclusão de Conta e Dados do Usuário](#32-política-de-exclusão-de-conta-e-dados-do-usuário)
   - 3.3 [Permissões Estritas e Runtime Permissions (Android 13+)](#33-permissões-estritas-e-runtime-permissions-android-13)
   - 3.4 [Requisitos Técnicos de Compilação (Target SDK 34+ e AAB)](#34-requisitos-técnicos-de-compilação-target-sdk-34-e-aab)
4. [Matriz de Publicação em Contas Separadas por Pizzaria (Google Play & Apple Developer)](#4-matriz-de-publicação-em-contas-separadas-por-pizzaria-google-play--apple-developer)
   - 4.1 [Por que Publicar em Contas Separadas? (Guideline 4.3 da Apple)](#41-por-que-publicar-em-contas-separadas-guideline-43-da-apple)
   - 4.2 [Requisitos Prévios: D-U-N-S Number e Inscrição de Organização](#42-requisitos-prévios-d-u-n-s-number-e-inscrição-de-organização)
   - 4.3 [Matriz de Credenciais e Nomenclatura de Segredos CI/CD](#43-matriz-de-credenciais-e-nomenclatura-de-segredos-cicd)
   - 4.4 [Integração e Disparo via Backoffice SaaS (`StorePreviewModal`)](#44-integração-e-disparo-via-backoffice-saas-storepreviewmodal)
5. [Tabela Mestra: Checklist Pré-Submissão](#5-tabela-mestra-checklist-pré-submissão)
6. [Plano de Contingência: Como Resolver Rejeições Comuns](#6-plano-de-contingência-como-resolver-rejeições-comuns)

---

## 1. Visão Geral de Governança e Publicação

A submissão de aplicativos nativos de entrega e e-commerce de alimentos exige estrita conformidade tanto técnica quanto jurídica com os regulamentos globais da Apple e do Google, combinados com as leis de privacidade locais (**LGPD - Lei nº 13.709/2018** e Marco Civil da Internet).

```mermaid
graph TD
    classDef store fill:#E3F2FD,stroke:#1565C0,stroke-width:2px;
    classDef check fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px;

    App["📦 Pacote Mobile Compilado (AAB / IPA)"]

    subgraph Google_Play["Google Play Console"]
        GP_Tech["Target SDK 34+ & 64-bit"]:::store
        GP_Data["Data Safety Declaration"]:::store
        GP_Delete["Web & App Account Deletion"]:::store
    end

    subgraph Apple_Store["Apple App Store Connect"]
        AP_Review["Credenciais de Teste Ativas"]:::store
        AP_Delete["Guideline 5.1.1(v) In-App Deletion"]:::store
        AP_White["Guideline 4.3 (White-Label Strategy)"]:::store
        AP_Privacy["Privacy Nutrition Labels"]:::store
    end

    App --> Google_Play
    App --> Apple_Store
```

---

## 2. Conformidade com a Apple App Store (App Store Review Guidelines)

### 2.1 Diretriz 5.1.1(v): Exclusão de Conta Obrigatória e LGPD

A Apple estabelece de forma categórica: **qualquer aplicativo que permita ao usuário criar uma conta DEVE obrigatoriamente permitir que o usuário inicie e conclua a exclusão de sua conta dentro do aplicativo**.

#### Requisitos Técnicos no App iOS ([`apps/ios`](file:///d:/IAProjects/Pizzaria/apps/ios)):

1. **Acessibilidade no Fluxo**:
   - A opção deve estar claramente visível nas configurações de perfil do usuário (ex: `Perfil > Meus Dados > Excluir Minha Conta`).
   - Não é permitido forçar o usuário a enviar um e-mail de suporte, abrir um ticket ou telefonar para a pizzaria.
2. **Ciclo de Exclusão de Dados**:
   - Ao confirmar a exclusão com reautenticação (senha ou biometria), o app invoca o endpoint `DELETE /api/v1/auth/account`.
   - **Exclusão de Dados Cadastrais**: O perfil do usuário (`profiles`), dispositivos vinculados (`user_devices`) e endereços salvos são excluídos ou anonimizados irreversivelmente.
   - **Guarda Fiscal vs. LGPD**: Em cumprimento ao Artigo 16, I da LGPD c/c Código Tributário Nacional (CTN Art. 173), os registros de notas fiscais e transações financeiras na tabela `orders` permanecem guardados por 5 anos, porém desvinculados dos dados pessoais do usuário através do procedimento de pseudonimização (`pseudonymize()`).
   - **Revogação de Tokens**: A sessão ativa é encerrada imediatamente e os tokens do Keychain são expurgados via [`KeychainManager.shared.clearSession()`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Core/Security/KeychainManager.swift).

---

### 2.2 Diretriz 4.3 (Spam) e Estratégia de White-Labeling

A Diretriz 4.3 proíbe a publicação de aplicativos repetitivos ou duplicados ("spam de catálogo"). Para plataformas White-Label de franquias e restaurantes, a Apple possui regras estritas:

> _"Não crie vários aplicativos similares. Em vez disso, agrupe-os em um único aplicativo ou publique cada aplicativo na conta de desenvolvedor do próprio parceiro comercial."_

#### Como Manter Conformidade na Plataforma:

1. **Abordagem Recomendada pela Apple (Conta Própria do Estabelecimento)**:
   - Se a pizzaria parceira desejar um aplicativo dedicado com o seu nome próprio na App Store (ex: "Forno Nobre Pizzaria"), a conta no Apple Developer Program deve pertencer à pessoa jurídica daquela pizzaria (CNPJ da empresa com D-U-N-S Number). A equipe da plataforma atua apenas como administradora técnica adicionada ao time do cliente.
2. **Abordagem sob a Conta da Plataforma (Container Multi-Tenant)**:
   - Caso os clientes utilizem o aplicativo padrão da plataforma ([`com.pizzaria.app`](file:///d:/IAProjects/Pizzaria/apps/ios/fastlane/Appfile)), o aplicativo é publicado como um agregador/guia gastronômico ou com seletor dinâmico de estabelecimentos parceiros via geolocalização ou código da loja.
3. **Diferenciação Visual e Funcional Significativa**:
   - Se múltiplos aplicativos forem distribuídos, cada um deve possuir identidade visual completamente customizada (paleta de cores, tipografia, banners de marca, imagens de cardápio exclusivas e programas de fidelidade diferenciados), evitando que pareça uma casca genérica copiada.

---

### 2.3 Diretriz 2.1: Credenciais e Preparação para a Equipe de Revisão

Uma das causas mais frequentes de rejeição preliminar na Apple é a impossibilidade do revisor navegar e testar todas as funcionalidades do aplicativo.

#### Protocolo de Informações de Revisão (App Review Information):

1. **Conta de Demonstração Totalmente Funcional**:
   - Forneça no campo _Sign-in required_ do App Store Connect:
     - **Usuário / E-mail**: `apple-review@pizzaria.app`
     - **Senha**: `ReviewDemo2026!#`
2. **Dados Pré-Carregados no Ambiente de Produção**:
   - O usuário de teste deve possuir endereço pré-cadastrado no Brasil (para cálculo de frete e teste do fluxo de checkout).
   - O estabelecimento associado ao tenant de teste deve estar configurado como **"Aberto"** durante o período de avaliação, com cardápio completo, sabores de pizza ativos e promoções disponíveis.
3. **Pagamento em Modo Demonstração**:
   - A equipe de revisão da Apple **não realiza pagamentos reais** nem possui contas Pix bancárias no Brasil.
   - Forneça um método de pagamento mock ativado exclusivamente para essa conta ou disponibilize a opção de pagamento "Pagar na Entrega (Dinheiro/Cartão)" para que o revisor consiga concluir o pedido e verificar a tela de **Acompanhamento em Tempo Real** e as **Notificações Push**.
4. **Instruções para o Revisor (Notes / Review Notes)**:
   ```text
   Instruções para o Revisor da Apple:
   1. O aplicativo é voltado para pedidos de pizza em restaurantes parceiros no Brasil.
   2. Para testar o fluxo de autenticação e pedidos, utilize as credenciais fornecidas acima.
   3. O usuário já possui um endereço cadastrado.
   4. No momento do checkout, selecione a opção "Pagar na Entrega" para finalizar o pedido sem cobrança financeira.
   5. O pedido transitará automaticamente pela esteira da cozinha para demonstração do rastreamento em tempo real.
   ```

---

### 2.4 Diretriz 3.1.1: Bens Físicos vs. In-App Purchase (IAP)

- Alimentos prontos para consumo, bebidas e taxas de entrega são classificados pela Apple como **"Bens e serviços físicos consumidos fora do aplicativo" (Physical goods and services)**.
- **Conclusão Regulatória**: O uso de In-App Purchase (IAP) com taxa de 30% da Apple **NÃO se aplica** e é expressamente proibido para compra de pizzas. A utilização de gateways de pagamento externos (Stripe Connect, Pix Banco Central e cartão de crédito na entrega) é 100% legal e compatível com as regras da App Store.

---

### 2.5 App Tracking Transparency (ATT) e App Privacy Nutrition Labels

1. **Rastreamento de Usuários (Tracking)**:
   - A plataforma **NÃO compartilha identificadores de publicidade (IDFA)** com redes de anúncios de terceiros nem cruza dados com corretores de dados (data brokers).
   - Portanto, a declaração no App Store Connect deve ser configurada como **"Não utilizamos dados para fins de rastreamento"**, dispensando a necessidade de exibir o pop-up intrusivo do framework `AppTrackingTransparency`.
2. **Categorias de Dados Declaradas nos Rótulos de Privacidade**:
   - **Informações de Contato**: Nome, e-mail, telefone (usados para funcionalidade do app e entrega).
   - **Localização**: Localização aproximada ou endereço digitado (usado para cálculo de frete e entrega do pedido).
   - **Identificadores**: ID de usuário e ID de dispositivo (usados para push notifications e prevenção de fraudes).
   - **Dados Financeiros**: Forma de pagamento selecionada (dados sensíveis de cartão são tokenizados diretamente no Stripe e não são armazenados no servidor da pizzaria).

---

## 3. Conformidade com a Google Play Store (Políticas para Desenvolvedores)

### 3.1 Seção de Segurança dos Dados (Data Safety Section)

O Google Play exige que os desenvolvedores declarem minuciosamente como os dados dos usuários são tratados, criptografados e compartilhados.

| Categoria do Dado            | Tipo de Dado Coletado          | Finalidade da Coleta                           | Compartilhado com Terceiros?               | Criptografia em Trânsito? | Usuário Pode Excluir?     |
| :--------------------------- | :----------------------------- | :--------------------------------------------- | :----------------------------------------- | :------------------------ | :------------------------ |
| **Localização**              | Endereço físico de entrega     | Entrega física de pedidos                      | Sim (com o entregador responsável)         | Sim (HTTPS / TLS 1.3)     | Sim                       |
| **Dados Pessoais**           | Nome, E-mail, Telefone         | Autenticação, atendimento e status do pedido   | Não                                        | Sim (HTTPS / TLS 1.3)     | Sim                       |
| **Informações Financeiras**  | Histórico de compras           | Gestão de pedidos e conciliação                | Não (dados de cartão vão direto ao Stripe) | Sim (HTTPS / TLS 1.3)     | Retenção fiscal de 5 anos |
| **Dispositivo e Outros IDs** | Token FCM e modelo do aparelho | Envio de notificações push e telemetria básica | Não                                        | Sim (HTTPS / TLS 1.3)     | Sim (ao excluir a conta)  |

> [!IMPORTANT]
> **Criptografia em Trânsito Comprovada**:
> Todos os dados em trânsito são protegidos por TLS 1.3. O arquivo [`network_security_config.xml`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/res/xml/network_security_config.xml) implementa `cleartextTrafficPermitted="false"`, bloqueando rigorosamente qualquer conexão HTTP sem criptografia.

---

### 3.2 Política de Exclusão de Conta e Dados do Usuário

A Google Play exige que:

1. O aplicativo forneça uma opção direta de exclusão de conta dentro do próprio app.
2. O desenvolvedor informe uma **URL pública na Web** onde o usuário pode solicitar a exclusão de sua conta e dos dados vinculados sem necessidade de reinstalar o aplicativo.
   - **URL de Exclusão da Plataforma**: `https://pizzaria.app/privacidade/excluir-conta`
   - O link deve orientar os prazos de exclusão e quais dados são descartados imediatamente versus arquivados por dever legal (LGPD Art. 16 / Marco Civil).

---

### 3.3 Permissões Estritas e Runtime Permissions (Android 13+)

O aplicativo Android ([`apps/android/app/src/main/AndroidManifest.xml`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/AndroidManifest.xml)) adere ao princípio de menor privilégio:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.VIBRATE" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
```

- **Permissão de Notificação em Runtime (`POST_NOTIFICATIONS`)**:
  - No Android 13+ (API 33+), a permissão não pode ser exigida logo na abertura fria do app sem contexto.
  - A solicitação ocorre em momento oportuno (ex: após a confirmação do primeiro pedido ou ao salvar as preferências do perfil), explicando ao usuário que ela serve para avisar quando a pizza estiver a caminho.
- **Ausência de Permissões Intrusivas**:
  - O aplicativo **não** solicita permissões sensíveis como `ACCESS_FINE_LOCATION` em background, `READ_CONTACTS`, `CAMERA` ou `READ_EXTERNAL_STORAGE`, evitando flags de risco no Google Play Protect.

---

### 3.4 Requisitos Técnicos de Compilação (Target SDK 34+ e AAB)

- **Target SDK**: Configurado para `targetSdk = 34` (Android 14) em [`app/build.gradle.kts`](file:///d:/IAProjects/Pizzaria/apps/android/app/build.gradle.kts).
- **Formato de Distribuição**: Obrigatório o uso de **Android App Bundle (.aab)** gerado via `fastlane build_signed_aab` ou `./gradlew bundleRelease`.
- **Play App Signing**: Assinatura gerenciada pelo Google Play com upload da chave privada de upload.
- **Arquitetura 64-bit**: Suporte completo a bibliotecas nativas de 64 bits (`arm64-v8a` e `x86_64`).

---

## 4. Matriz de Publicação em Contas Separadas por Pizzaria (Google Play & Apple Developer)

A distribuição de múltiplos aplicativos para pizzarias parceiras distintas (White-Label) exige segregação jurídica e operacional nas lojas de aplicativos. Esta seção detalha o fluxo completo para configurar contas dedicadas no Google Play Console e Apple Developer Program, prevenindo sanções e automatizando a publicação através do Backoffice e pipelines CI/CD.

### 4.1 Por que Publicar em Contas Separadas? (Guideline 4.3 da Apple)

Tanto a Apple quanto a Google impõem restrições contra a publicação de aplicativos duplicados ou gerados por modelos ("template apps"):

- **Apple App Store Review Guidelines — Diretriz 4.3 (Spam)**: Estabelece explicitamente que aplicativos gerados a partir de um serviço comercializado ou modelo padronizado devem ser submetidos diretamente sob a conta de desenvolvedor da empresa/restaurante proprietário da marca, e não pela conta da agência ou plataforma de software. Submeter múltiplos apps similares sob a mesma conta resulta em **Rejeição Automática 4.3 (Design Duplicado)** e risco de banimento da conta da plataforma.
- **Google Play Developer Program Policies**: A publicação sob a conta jurídica do parceiro garante conformidade com a política de representação de marca, evita penalidades de "aplicativos repetitivos" e preserva a propriedade legal da base de clientes e avaliações.

```mermaid
flowchart TD
    classDef tenant fill:#FFF3E0,stroke:#E65100,stroke-width:2px;
    classDef store fill:#E3F2FD,stroke:#1565C0,stroke-width:2px;
    classDef pipeline fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px;

    subgraph Tenants["Pizzarias Clientes (Pessoas Jurídicas)"]
        T1["🍕 Forneria Napoletana LTDA<br/>CNPJ + D-U-N-S"]:::tenant
        T2["🍕 Don Corleone Gourmet ME<br/>CNPJ + D-U-N-S"]:::tenant
        T3["🍕 Pizzaria Teste EIRELI<br/>CNPJ + D-U-N-S"]:::tenant
    end

    subgraph Store_Accounts["Contas Dedicadas nas Lojas"]
        AP_1["Apple Developer: Forneria<br/>App Store Connect API Key"]:::store
        GP_1["Google Play: Forneria<br/>Service Account JSON"]:::store
        AP_2["Apple Developer: Don Corleone<br/>App Store Connect API Key"]:::store
        GP_2["Google Play: Don Corleone<br/>Service Account JSON"]:::store
    end

    subgraph Engine["Backoffice & CI/CD Fastlane"]
        BO["Backoffice Admin SaaS<br/>(StorePreviewModal)"]:::pipeline
        GH["GitHub Actions<br/>mobile-whitelabel-build.yml"]:::pipeline
        FL["Fastlane Engine<br/>Android & iOS"]:::pipeline
    end

    T1 --> AP_1 & GP_1
    T2 --> AP_2 & GP_2
    BO -->|"Disparo via Webhook / Dispatch"| GH
    GH -->|"Injeção de Segredos por Slug"| FL
    FL --> AP_1 & GP_1 & AP_2 & GP_2
```

---

### 4.2 Requisitos Prévios: D-U-N-S Number e Inscrição de Organização

Para criar as contas corporativas, cada pizzaria parceira deve cumprir os seguintes passos obrigatórios:

1. **Obtenção do Número D-U-N-S (Dun & Bradstreet)**:
   - O D-U-N-S (Data Universal Numbering System) é um identificador numérico global de 9 dígitos atribuído a pessoas jurídicas.
   - Tanto a Apple quanto a Google exigem o D-U-N-S para verificar a existência legal e o endereço físico da empresa.
   - **Como solicitar**: Acesse o portal da [Dun & Bradstreet Brasil](https://www.dnb.com) ou a página oficial de [D-U-N-S Lookup da Apple](https://developer.apple.com/enroll/duns-lookup/).
   - **Documentos Necessários**: Cartão CNPJ ativo na Receita Federal, Contrato Social consolidado e comprovante de endereço no mesmo nome empresarial.
   - **Custo e Prazo**: A emissão padrão é gratuita e leva de 2 a 14 dias úteis.

2. **Inscrição no Apple Developer Program (Organização)**:
   - **Custo**: US$ 99 / ano (faturamento corporativo).
   - **Requisitos**: Apple ID com e-mail corporativo (`@fornerianapoletana.com.br`), autoridade legal de representação da empresa, D-U-N-S verificado e website institucional ativo com HTTPS.
   - **Papel da Plataforma**: A pizzaria adiciona a equipe de engenharia da plataforma como membro da equipe no App Store Connect com a função de **App Manager** ou **Admin**, permitindo a gestão técnica sem acesso às informações fiscais ou bancárias.

3. **Inscrição no Google Play Console (Organização)**:
   - **Custo**: Taxa única de US$ 25.
   - **Requisitos**: Conta Google corporativa (Google Workspace), D-U-N-S Number, documento de identidade do representante legal e comprovante de endereço.
   - **Vinculação**: A pizzaria adiciona a conta de serviço (`Service Account`) da plataforma no Google Cloud / Google Play Console com permissão de "Gerenciar versões de produção e testes".

---

### 4.3 Matriz de Credenciais e Nomenclatura de Segredos CI/CD

Para permitir a compilação e publicação automática no GitHub Actions ([`.github/workflows/mobile-whitelabel-build.yml`](file:///.github/workflows/mobile-whitelabel-build.yml)) e Fastlane ([`apps/android/fastlane/Fastfile`](file:///d:/IAProjects/Pizzaria/apps/android/fastlane/Fastfile) e [`apps/ios/fastlane/Fastfile`](file:///d:/IAProjects/Pizzaria/apps/ios/fastlane/Fastfile)), os segredos de cada tenant são provisionados nos **Secrets do Repositório GitHub** seguindo o padrão canonizado em caixa alta com o slug da pizzaria:

#### 1. Credenciais Android (Google Play & Keystore)

| Nome do Segredo GitHub             | Descrição / Conteúdo                            | Exemplo de Valor / Origem                                                         |
| :--------------------------------- | :---------------------------------------------- | :-------------------------------------------------------------------------------- |
| `PLAY_STORE_JSON_<SLUG>`           | Conteúdo JSON da Service Account do Google Play | JSON gerado no Google Cloud Console com chave de API da Google Play Developer API |
| `ANDROID_KEYSTORE_BASE64_<SLUG>`   | Keystore JKS de produção codificada em Base64   | `cat release.jks \| base64 -w 0`                                                  |
| `ANDROID_KEYSTORE_PASSWORD_<SLUG>` | Senha mestra do arquivo Keystore JKS            | Senha gerada com alta entropia no cofre da organização                            |
| `ANDROID_KEY_ALIAS_<SLUG>`         | Alias da chave privada de assinatura            | Ex: `forneria_release_key`                                                        |
| `ANDROID_KEY_PASSWORD_<SLUG>`      | Senha da chave privada específica               | Senha do alias no Keystore                                                        |

#### 2. Credenciais iOS (App Store Connect & Signing)

| Nome do Segredo GitHub       | Descrição / Conteúdo                                    | Exemplo de Valor / Origem                            |
| :--------------------------- | :------------------------------------------------------ | :--------------------------------------------------- |
| `APP_STORE_KEY_<SLUG>`       | Conteúdo da chave privada `.p8`                         | `AuthKey_ABCD123456.p8` baixada do App Store Connect |
| `APP_STORE_KEY_ID_<SLUG>`    | ID de 10 caracteres da chave API                        | Ex: `ABCD123456`                                     |
| `APP_STORE_ISSUER_ID_<SLUG>` | UUID do Emissor (Issuer ID)                             | Ex: `57246542-96fe-1a63-e053-0824d011072a`           |
| `MATCH_PASSWORD_<SLUG>`      | Senha para decriptografia do repositório Fastlane Match | Senha do cofre de certificados iOS                   |
| `MATCH_GIT_URL`              | Repositório privado Git de certificados iOS             | Ex: `git@github.com:pizzaria/ios-certificates.git`   |

#### Matriz de Slugs Canônicos e Identificadores das Lojas:

| Tenant Slug             | Slug em Segredos        | Android ApplicationId            | iOS Bundle Identifier            | Status de Conformidade            |
| :---------------------- | :---------------------- | :------------------------------- | :------------------------------- | :-------------------------------- |
| `forneria-napoletana`   | `FORNERIA_NAPOLETANA`   | `br.com.fornerianapoletana.app`  | `br.com.fornerianapoletana.app`  | ✅ Conta Dedicada Configurada     |
| `don-corleone-pizzaria` | `DON_CORLEONE_PIZZARIA` | `br.com.doncorleonepizzaria.app` | `br.com.doncorleonepizzaria.app` | ✅ Conta Dedicada Configurada     |
| `pizzaria-teste-online` | `PIZZARIA_TESTE_ONLINE` | `br.com.pizzariateste.app`       | `br.com.pizzariateste.app`       | ✅ Conta de Homologação / Staging |
| `bella-napoli`          | `BELLA_NAPOLI`          | `com.pizzaria.app`               | `com.pizzaria.app`               | ✅ Container Padrão da Plataforma |

---

### 4.4 Integração e Disparo via Backoffice SaaS (`StorePreviewModal`)

O Superadmin da plataforma possui autonomia total para gerar novas versões dos aplicativos e acionar a publicação nas lojas diretamente pelo painel administrativo ([`apps/backoffice-admin`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin)):

1. **Acesso pela Lista de Tenants**:
   - Na listagem de restaurantes ([`TenantListTable.tsx`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/components/TenantListTable.tsx)), clique no botão **`[🏷️ White-Label & App]`**.
2. **Navegação na Aba "Aplicativos Mobile Nativos"**:
   - O modal ([`StorePreviewModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/components/StorePreviewModal.tsx)) renderiza a prévia visual em tempo real:
     - **Squircle App Icon**: Exibe o ícone com cantos arredondados nativos iOS/Android (máscara CSS squircle).
     - **Nome na Tela Inicial (Home)**: Validador em tempo real limitando o nome a no máximo 12 caracteres (ex: `Forneria`), prevenindo que o sistema operacional trunque o título na tela inicial do celular com reticências.
     - **Seletor de Plataforma**: Android, iOS ou Ambas (compilação paralela).
     - **Formato do Pacote**: Android App Bundle (`.aab`) para a loja oficial ou `.apk` para instalação direta/sideload; `.ipa` para iOS.
     - **Tipo de Build**: `Release` (produção com otimização ProGuard/R8) ou `Debug` (testes internos).
     - **Auto-Publicação**: Checkbox para upload automático na Google Play e TestFlight se os segredos da pizzaria estiverem configurados.
3. **Disparo e Auditoria**:
   - Ao acionar **`[🚀 Gerar Compilação dos Aplicativos]`**, o backend do Backoffice invoca `POST /api/admin/whitelabel/build`.
   - Se configurado com `GITHUB_TOKEN`, o endpoint envia um evento `repository_dispatch` para a esteira do GitHub Actions. Em ambiente de desenvolvimento local, o sistema simula o ciclo completo registrando eventos de auditoria com conformidade SIEM em `public.audit_logs`.
   - As execuções são reportadas na tabela de **Histórico de Compilações Recentes** com link direto para download dos binários e badges de status atualizados em tempo real via Webhook (`POST /api/admin/whitelabel/build/status`).

---

## 5. Tabela Mestra: Checklist Pré-Submissão

Utilize esta matriz como portão de qualidade (Quality Gate) antes de promover qualquer build para homologação ou produção:

|   #    | Item de Verificação                     |  Plataforma   | Status Obrigatório | Evidência / Arquivo de Referência                                                                                                                                                                                                                   |
| :----: | :-------------------------------------- | :-----------: | :----------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01** | **Exclusão de Conta In-App**            | iOS / Android |     `CONFORME`     | Botão funcional em Perfil com reautenticação e chamada à API.                                                                                                                                                                                       |
| **02** | **URL Pública de Exclusão Web**         |  Google Play  |     `CONFORME`     | Página institucional `https://pizzaria.app/privacidade/excluir-conta`.                                                                                                                                                                              |
| **03** | **Credenciais de Teste Ativas**         |  Apple Store  |     `CONFORME`     | `apple-review@pizzaria.app` cadastrado no Supabase com loja aberta.                                                                                                                                                                                 |
| **04** | **Tráfego Seguro (ATS / Cleartext)**    | iOS / Android |     `CONFORME`     | [`network_security_config.xml`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/res/xml/network_security_config.xml) e [`Info.plist`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/App/Info.plist) bloqueiam HTTP claro. |
| **05** | **Política de Privacidade Ativa**       | iOS / Android |     `CONFORME`     | URL pública válida e alinhada às regras da LGPD (ROPA disponível).                                                                                                                                                                                  |
| **06** | **Target SDK 34+**                      |    Android    |     `CONFORME`     | `compileSdk = 34`, `targetSdk = 34` no [`build.gradle.kts`](file:///d:/IAProjects/Pizzaria/apps/android/app/build.gradle.kts).                                                                                                                      |
| **07** | **Formato do Pacote Android**           |    Android    |     `CONFORME`     | Android App Bundle (.aab) assinado com keystore de produção.                                                                                                                                                                                        |
| **08** | **Formato do Pacote iOS**               |      iOS      |     `CONFORME`     | Pacote .ipa assinado com certificado Apple Distribution e perfil App Store.                                                                                                                                                                         |
| **09** | **Ícone em Alta Resolução (1024x1024)** | iOS / Android |     `CONFORME`     | PNG opaco de 1024x1024 px sem canal alfa nos assets.                                                                                                                                                                                                |
| **10** | **Screenshots Obrigatórias**            | iOS / Android |     `CONFORME`     | 6.7" e 5.5" (iOS); 1080x1920 (Android) exibindo cardápio e rastreamento.                                                                                                                                                                            |
| **11** | **Classificação Indicativa (IARC)**     | iOS / Android |     `CONFORME`     | Questionário respondido: Comércio eletrônico de alimentos (Livre / 4+).                                                                                                                                                                             |
| **12** | **Declaração de ATT / Rastreamento**    |      iOS      |     `CONFORME`     | Declarado que o aplicativo não executa rastreamento entre apps de terceiros.                                                                                                                                                                        |

---

## 6. Plano de Contingência: Como Resolver Rejeições Comuns

### Cenário 1: Rejeição Apple por Diretriz 2.1 (Não foi possível fazer login)

- **Motivo**: O revisor da Apple tentou entrar e recebeu erro de rede ou senha inválida.
- **Ação**:
  1. Verifique se o backend está bloqueando IPs internacionais (EUA) no WAF Cloudflare. Crie uma regra de bypass temporária no WAF para a rota `/api/v1/auth/*` caso o tráfego venha dos blocos de IP da Apple (Cupertino, CA).
  2. Teste o login da conta `apple-review@pizzaria.app` localmente e resete a senha se necessário.
  3. Responda na central de resolução da Apple (_App Review Resolution Center_) anexando um vídeo curto mostrando o login e o fluxo do pedido sendo executado com sucesso.

### Cenário 2: Rejeição Apple por Diretriz 4.3 (Spam / Design Duplicado)

- **Motivo**: A Apple alegou que o aplicativo possui funcionalidades semelhantes a outro app da mesma desenvolvedora.
- **Ação**:
  1. Submeta o aplicativo sob a conta Apple Developer corporativa da própria pizzaria parceira (utilizando o D-U-N-S Number dela).
  2. Caso submetido na conta da plataforma, destaque na contestação que o app representa uma marca exclusiva com cardápio exclusivo, programa de fidelidade proprietário e endereço físico distinto no Brasil.

### Cenário 3: Rejeição Google Play por Permissão de Notificação

- **Motivo**: Solicitação de `POST_NOTIFICATIONS` sem prévio esclarecimento ao usuário.
- **Ação**:
  1. Inclua uma tela intermediária explicativa (Rationale Sheet) antes de disparar o pop-up nativo do sistema operacional, informando: _"Precisamos de sua autorização para avisar quando sua pizza for para o forno e sair para entrega"_.

### Cenário 4: Rejeição por Ausência de Link de Exclusão de Conta Web

- **Motivo**: O formulário do Google Play Console não encontrou uma página web para solicitar exclusão.
- **Ação**:
  1. Forneça o link direto para o formulário de atendimento do Encarregado de Dados (DPO) em conformidade com o Artigo 18 da LGPD.

---

> **Documentos Relacionados**:
>
> - [Arquitetura Técnica Mobile](file:///d:/IAProjects/Pizzaria/docs/mobile/architecture.md)
> - [Guia Prático de White-Labeling Mobile](file:///d:/IAProjects/Pizzaria/docs/mobile/white-label-guide.md)
> - [Setup de Notificações Push FCM e APNs](file:///d:/IAProjects/Pizzaria/docs/mobile/push-notifications-setup.md)
> - [Guia de Conformidade LGPD e Ciclo de Vida](file:///d:/IAProjects/Pizzaria/docs/security/compliance-lgpd.md)
