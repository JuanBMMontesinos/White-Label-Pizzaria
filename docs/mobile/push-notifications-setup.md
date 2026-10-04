# 🔔 Guia de Configuração de Notificações Push (FCM & APNs)

> **Classificação**: Manual de Infraestrutura e Integração Mobile  
> **Sistema**: Plataforma White-Label de Pizzarias — Notificações Transacionais  
> **Provedores Suportados**: Firebase Cloud Messaging (FCM v1) e Apple Push Notification service (APNs HTTP/2)  
> **Versão**: 1.0 (Baseline de Produção)

---

## 📑 Sumário

1. [Visão Geral da Arquitetura de Notificações Push](#1-visão-geral-da-arquitetura-de-notificações-push)
2. [Configuração do Firebase Cloud Messaging (FCM) para Android](#2-configuração-do-firebase-cloud-messaging-fcm-para-android)
   - 2.1 [Criação do Projeto e Registro do Aplicativo](#21-criação-do-projeto-e-registro-do-aplicativo)
   - 2.2 [Download e Alocação do `google-services.json`](#22-download-e-alocação-do-google-servicesjson)
   - 2.3 [Geração da Chave de Conta de Serviço (FCM HTTP v1)](#23-geração-da-chave-de-conta-de-serviço-fcm-http-v1)
   - 2.4 [Configuração dos Canais de Notificação no Android](#24-configuração-dos-canais-de-notificação-no-android)
3. [Configuração do Apple Push Notification service (APNs) para iOS](#3-configuração-do-apple-push-notification-service-apns-para-ios)
   - 3.1 [Criação da Chave de Autenticação `.p8` no Apple Developer](#31-criação-da-chave-de-autenticação-p8-no-apple-developer)
   - 3.2 [Extração do Key ID e Team ID](#32-extração-do-key-id-e-team-id)
   - 3.3 [Habilitação de Capabilities no Xcode](#33-habilitação-de-capabilities-no-xcode)
   - 3.4 [Gestão de Permissões e Badges no iOS](#34-gestão-de-permissões-e-badges-no-ios)
4. [Sincronização de Dispositivos e Banco de Dados (`user_devices`)](#4-sincronização-de-dispositivos-e-banco-de-dados-user_devices)
5. [Configuração das Variáveis de Ambiente no Backend](#5-configuração-das-variáveis-de-ambiente-no-backend)
6. [Templates de Mensagens por Status de Pedido](#6-templates-de-mensagens-por-status-de-pedido)
7. [Scripts de Teste e Validação Ponta a Ponta](#7-scripts-de-teste-e-validação-ponta-a-ponta)
   - 7.1 [Teste Manual FCM HTTP v1 via cURL](#71-teste-manual-fcm-http-v1-via-curl)
   - 7.2 [Teste Manual APNs via cURL (HTTP/2 + JWT)](#72-teste-manual-apns-via-curl-http2--jwt)
8. [Troubleshooting e Diagnóstico de Falhas Comuns](#8-troubleshooting-e-diagnóstico-de-falhas-comuns)

---

## 1. Visão Geral da Arquitetura de Notificações Push

A plataforma White-Label utiliza uma estratégia unificada de push para garantir que o consumidor seja notificado instantaneamente a cada mudança de estado da sua pizza (confirmação, forno, saída para entrega e chegada do entregador).

```mermaid
flowchart LR
    subgraph Triggers["Disparadores de Notificação"]
        KDS["Kitchen Display System (KDS)"]
        Courier["App do Entregador"]
        Admin["Painel Web Pizzaria"]
    end

    subgraph Backend_Core["Backend API Fastify"]
        PushService["PushNotificationService.ts"]
        DeviceRepo["DeviceRepository.ts"]
        Queue["Fila de Notificações"]
    end

    subgraph Gateways["Serviços de Envio"]
        FCM["Firebase Cloud Messaging<br/>(HTTP v1 API)"]
        APNS["Apple APNs<br/>(HTTP/2 Token Auth)"]
    end

    subgraph Devices["Aparelhos dos Clientes"]
        AndroidApp["📱 Android Nativo<br/>PizzariaFirebaseService"]
        iOSApp["🍏 iOS Nativo<br/>PushNotificationManager"]
    end

    Triggers -->|PATCH /orders/:id/status| PushService
    PushService --> DeviceRepo
    DeviceRepo -->|Consulta tokens ativos| PushService
    PushService --> Queue
    Queue -->|Payload Android| FCM
    Queue -->|Payload iOS| APNS
    FCM -->|Push Remoto| AndroidApp
    APNS -->|Push Remoto| iOSApp
```

---

## 2. Configuração do Firebase Cloud Messaging (FCM) para Android

### 2.1 Criação do Projeto e Registro do Aplicativo

1. Acesse o [Firebase Console](https://console.firebase.google.com/).
2. Crie um novo projeto (ex: `pizzaria-white-label-prod`) ou selecione o projeto existente vinculado ao Google Cloud.
3. Clique em **Adicionar App** e selecione o ícone **Android**.
4. No campo **Nome do pacote Android**, informe o identificador da aplicação configurado no Gradle:
   - App Padrão: `com.pizzaria.app`
   - App White-Label Dedicado: ex. `br.com.fornonobre.app`
5. _(Opcional, mas recomendado)_ Insira a impressão digital SHA-1 do certificado de assinatura de debug/release para suporte a Play Integrity e links dinâmicos.

### 2.2 Download e Alocação do `google-services.json`

1. Baixe o arquivo de configuração [`google-services.json`](file:///d:/IAProjects/Pizzaria/apps/android/app/google-services.json) fornecido pelo Firebase.
2. Posicione o arquivo no diretório raiz do módulo do aplicativo:
   ```
   apps/android/app/google-services.json
   ```
3. Caso utilize **Product Flavors** para múltiplos tenants white-label, posicione o arquivo na pasta correspondente a cada flavor:
   ```
   apps/android/app/src/pizzariaDefault/google-services.json
   apps/android/app/src/fornoNobre/google-services.json
   ```

### 2.3 Geração da Chave de Conta de Serviço (FCM HTTP v1)

A API legada do FCM foi descontinuada pelo Google. A plataforma utiliza obrigatoriamente a moderna **FCM HTTP v1 API**, que requer autenticação OAuth2 via Conta de Serviço:

1. No Firebase Console, acesse **Configurações do Projeto** (ícone de engrenagem) -> aba **Contas de Serviço**.
2. Clique em **Gerar nova chave privada** e confirme o download do arquivo JSON (ex: `pizzaria-firebase-adminsdk-xyz.json`).
3. O arquivo contém a chave privada no formato:
   ```json
   {
     "type": "service_account",
     "project_id": "pizzaria-prod",
     "private_key_id": "a1b2c3d4...",
     "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC7...\n-----END PRIVATE KEY-----\n",
     "client_email": "firebase-adminsdk-f123@pizzaria-prod.iam.gserviceaccount.com",
     "client_id": "109876543210987654321",
     "auth_uri": "https://accounts.google.com/o/oauth2/auth",
     "token_uri": "https://oauth2.googleapis.com/token"
   }
   ```
4. **Armazenamento Seguro no Servidor**:
   - Salve o arquivo em `apps/backend-api/secrets/firebase-service-account.json`.
   - Adicione o caminho ao arquivo `.gitignore` para nunca comitar a chave privada.
   - No ambiente de produção, configure a variável `GOOGLE_APPLICATION_CREDENTIALS` apontando para o arquivo ou injete o conteúdo JSON codificado em Base64 na variável `FCM_SERVICE_ACCOUNT_JSON`.

### 2.4 Configuração dos Canais de Notificação no Android

O Android 8.0+ (API 26+) exige que toda notificação seja atribuída a um canal específico. Os canais são gerenciados pelo [`NotificationChannelManager.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/core/notification/NotificationChannelManager.kt):

| Canal ID                | Nome de Exibição   | Importância          | Som / Vibração                            | Finalidade                                       |
| :---------------------- | :----------------- | :------------------- | :---------------------------------------- | :----------------------------------------------- |
| `pizzaria_order_status` | Status do Pedido   | `IMPORTANCE_HIGH`    | Sim (Som padrão / customizado + Heads-up) | Notificar avanço de preparação, forno e entrega. |
| `pizzaria_promotions`   | Promoções e Cupons | `IMPORTANCE_DEFAULT` | Discreto (Sem heads-up intrusivo)         | Ofertas, descontos especiais e novidades.        |

No [`PizzariaFirebaseService.kt`](file:///d:/IAProjects/Pizzaria/apps/android/app/src/main/java/com/pizzaria/app/core/notification/PizzariaFirebaseService.kt), quando o método `onMessageReceived(remoteMessage)` é executado:

- Se `data["type"] == "order_update"`, direciona para `pizzaria_order_status` com som de alta prioridade.
- Se o usuário clica no alerta, um `PendingIntent` imutável abre a `MainActivity` navegando diretamente para a tela de rastreamento do pedido (`order_id`).

---

## 3. Configuração do Apple Push Notification service (APNs) para iOS

A Apple recomenda o uso de **chaves de autenticação de provedor baseadas em token (`.p8`)**, que não expiram anualmente (ao contrário dos antigos certificados `.p12`) e podem ser utilizadas para todos os aplicativos da sua conta de desenvolvedor.

### 3.1 Criação da Chave de Autenticação `.p8` no Apple Developer

1. Acesse o portal [Apple Developer](https://developer.apple.com/account/) com a conta da equipe da organização.
2. No menu lateral, selecione **Certificates, Identifiers & Profiles**.
3. Navegue até a seção **Keys** e clique no botão **(+)** para criar uma nova chave.
4. Preencha os dados:
   - **Key Name**: `Pizzaria Push Notification Key`
   - Marque a caixa de seleção: **Apple Push Notifications service (APNs)**
5. Clique em **Continue** e em seguida em **Register**.
6. Clique em **Download** para baixar o arquivo `AuthKey_<KEY_ID>.p8`.

> [!CAUTION]
> O arquivo `.p8` só pode ser baixado **uma única vez**. Guarde-o imediatamente em um cofre seguro (ex: 1Password, Vault ou AWS Secrets Manager). Se for perdido, a chave precisará ser revogada e recriada.

### 3.2 Extração do Key ID e Team ID

Ao finalizar a criação no portal da Apple, colete os três identificadores fundamentais:

| Parâmetro     | Onde Encontrar                                      | Exemplo                                       |
| :------------ | :-------------------------------------------------- | :-------------------------------------------- |
| **Key ID**    | Na página de detalhes da chave recém-criada         | `9UC797356W` (10 caracteres)                  |
| **Team ID**   | Canto superior direito da conta ou aba "Membership" | `DEF1234567` (10 caracteres)                  |
| **Bundle ID** | No App ID registrado (ou no `Info.plist`)           | `com.pizzaria.app` ou `br.com.fornonobre.app` |

### 3.3 Habilitação de Capabilities no Xcode

Para que o aplicativo iOS consiga se comunicar com o APNs e receber pushes remotos em segundo plano:

1. Abra o projeto no Xcode: `apps/ios/Pizzaria.xcodeproj`.
2. Selecione o target principal do aplicativo (`PizzariaMobile`).
3. Acesse a aba **Signing & Capabilities**.
4. Clique em **+ Capability** e adicione:
   - **Push Notifications**
   - **Background Modes**: selecione a opção **Remote notifications**.
5. No arquivo [`Info.plist`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/App/Info.plist), confirme a presença da entrada:
   ```xml
   <key>UIBackgroundModes</key>
   <array>
       <string>remote-notification</string>
   </array>
   ```

### 3.4 Gestão de Permissões e Badges no iOS

O gerenciamento de notificações no cliente iOS é centralizado na classe [`PushNotificationManager.swift`](file:///d:/IAProjects/Pizzaria/apps/ios/Sources/PizzariaMobile/Core/Push/PushNotificationManager.swift):

```swift
// Solicitação explícita de permissão ao usuário
let center = UNUserNotificationCenter.current()
let options: UNAuthorizationOptions = [.alert, .badge, .sound, .provisional]
let granted = try await center.requestAuthorization(options: options)

if granted {
    UIApplication.shared.registerForRemoteNotifications()
}
```

- **Captura do Device Token**:
  Quando a Apple devolve o token binário no método `application(_:didRegisterForRemoteNotificationsWithDeviceToken:)`, ele é convertido em string hexadecimal de 64 caracteres e salvo no Keychain local:
  ```swift
  let token = deviceTokenData.map { String(format: "%02.2hhx", $0) }.joined()
  ```
- **Reset de Badges**: Ao abrir o aplicativo ou interagir com o pedido, o badge é zerado através de `UNUserNotificationCenter.current().setBadgeCount(0)`.

---

## 4. Sincronização de Dispositivos e Banco de Dados (`user_devices`)

Assim que um token push (FCM ou APNs) é obtido pelo cliente nativo, ele é sincronizado com a tabela [`public.user_devices`](file:///d:/IAProjects/Pizzaria/packages/database/supabase/migrations/00006_user_devices_and_push_notifications.sql) via chamada REST ao backend:

```http
POST /api/v1/devices
Host: api.pizzaria.com
Authorization: Bearer <JWT_DO_CLIENTE>
x-tenant-id: <TENANT_UUID>
Content-Type: application/json

{
  "platform": "android",
  "fcmToken": "c_dE123fG4:APA91bF...",
  "deviceName": "Samsung Galaxy S23",
  "deviceModel": "SM-S911B",
  "osVersion": "Android 14",
  "appVersion": "1.0.0"
}
```

### Esquema Relacional de Dispositivos:

```sql
CREATE TABLE public.user_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
    fcm_token TEXT,
    apns_token TEXT,
    device_name TEXT,
    device_model TEXT,
    os_version TEXT,
    app_version TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

> [!NOTE]
> Índices parciais garantem a unicidade dos tokens por inquilino (`idx_user_devices_fcm_token` e `idx_user_devices_apns_token`), evitando envio duplicado quando o mesmo aparelho é reutilizado.

---

## 5. Configuração das Variáveis de Ambiente no Backend

No arquivo de ambiente do backend Fastify ([`.env.local`](file:///d:/IAProjects/Pizzaria/.env.local) ou cofre de produção), declare os parâmetros de autenticação dos provedores push:

```bash
# ------------------------------------------------------------------------------
# Configurações do Firebase Cloud Messaging (FCM v1)
# ------------------------------------------------------------------------------
FCM_PROJECT_ID="pizzaria-white-label-prod"
GOOGLE_APPLICATION_CREDENTIALS="/etc/secrets/firebase-service-account.json"
# Ou conteúdo em base64 da chave JSON (ideal para containers Kubernetes / Cloud Run):
# FCM_SERVICE_ACCOUNT_BASE64="eyJ0eXBlIjoic2VydmljZV9hY2NvdW50Ii..."

# ------------------------------------------------------------------------------
# Configurações do Apple Push Notification service (APNs)
# ------------------------------------------------------------------------------
APNS_KEY_ID="9UC797356W"
APNS_TEAM_ID="DEF1234567"
APNS_BUNDLE_ID="com.pizzaria.app"
APNS_P8_PATH="/etc/secrets/AuthKey_9UC797356W.p8"
# Modo de operação: 'production' para App Store/TestFlight ou 'development' para testes no Xcode
APNS_ENVIRONMENT="production"
```

---

## 6. Templates de Mensagens por Status de Pedido

O serviço centralizador [`PushNotificationService.ts`](file:///d:/IAProjects/Pizzaria/apps/backend-api/src/modules/notifications/services/push-notification.service.ts) mapeia cada transição da máquina de estados do pedido para um template personalizado:

| Status do Pedido  | Título da Notificação           | Mensagem (Body)                                                               | Canal Android           | Prioridade      |
| :---------------- | :------------------------------ | :---------------------------------------------------------------------------- | :---------------------- | :-------------- |
| `pending_payment` | Aguardando Pagamento ⏳         | Pedido #{num}: Conclua o pagamento para liberarmos sua pizza para a cozinha!  | `pizzaria_order_status` | Normal          |
| `received`        | Pedido Recebido! 🍕             | Seu pedido #{num} foi recebido pela pizzaria com sucesso!                     | `pizzaria_order_status` | Alta            |
| `confirmed`       | Pedido Confirmado! 👨‍🍳           | Pedido #{num} confirmado e na fila de preparo da cozinha!                     | `pizzaria_order_status` | Alta            |
| `preparing`       | No Forno! 🔥🍕                  | Pedido #{num}: Sua pizza está assando no forno! O cheirinho já está incrível. | `pizzaria_order_status` | Alta            |
| `in_transit`      | Saiu para Entrega! 🛵💨         | O entregador acabou de retirar seu pedido #{num} e está a caminho!            | `pizzaria_order_status` | Alta (Heads-Up) |
| `delivered`       | Pedido Entregue! Bom Apetite 😋 | Seu pedido #{num} foi entregue. Conte-nos como foi sua experiência!           | `pizzaria_order_status` | Alta            |
| `cancelled`       | Pedido Cancelado ⚠️             | Seu pedido #{num} foi cancelado. Clique para ver os detalhes.                 | `pizzaria_order_status` | Alta            |

---

## 7. Scripts de Teste e Validação Ponta a Ponta

### 7.1 Teste Manual FCM HTTP v1 via cURL

Para validar se o token FCM de um aparelho Android está ativo e recebendo notificações:

1. Obtenha um Bearer Token temporário do Google OAuth2 com o escopo `https://www.googleapis.com/auth/firebase.messaging`:
   ```bash
   gcloud auth application-default print-access-token
   ```
2. Execute o disparo HTTP v1 via `curl`:
   ```bash
   ACCESS_TOKEN="ya29.c.b0..."
   PROJECT_ID="pizzaria-white-label-prod"
   DEVICE_TOKEN="c_dE123fG4:APA91bF..."

   curl -X POST \
     "https://fcm.googleapis.com/v1/projects/${PROJECT_ID}/messages:send" \
     -H "Authorization: Bearer ${ACCESS_TOKEN}" \
     -H "Content-Type: application/json; UTF-8" \
     -d '{
       "message": {
         "token": "'"${DEVICE_TOKEN}"'",
         "notification": {
           "title": "No Forno! 🔥🍕",
           "body": "Sua pizza acabou de entrar no forno a lenha!"
         },
         "data": {
           "order_id": "ord-101",
           "status": "preparing",
           "channel_id": "pizzaria_order_status",
           "type": "order_update"
         },
         "android": {
           "priority": "HIGH",
           "notification": {
             "channel_id": "pizzaria_order_status",
             "sound": "default",
             "default_vibrate_timings": true
           }
         }
       }
     }'
   ```

### 7.2 Teste Manual APNs via cURL (HTTP/2 + JWT)

Para testar o envio para um iPhone com a chave `.p8` usando cURL nativo com suporte a HTTP/2:

1. Gere o JWT de autenticação assinado com a chave privada `.p8` (utilizando biblioteca como `node-jsonwebtoken` ou script shell):
   - **Header**: `{"alg": "ES256", "kid": "9UC797356W"}`
   - **Payload**: `{"iss": "DEF1234567", "iat": 1728000000}`
2. Dispare a requisição para o gateway da Apple:
   ```bash
   AUTH_TOKEN="eyJhbGciOiJFUzI1NiIsIntpZCI..."
   DEVICE_TOKEN="fe587c67678a1a3..."
   BUNDLE_ID="com.pizzaria.app"

   curl -v --http2 \
     --header "authorization: bearer ${AUTH_TOKEN}" \
     --header "apns-topic: ${BUNDLE_ID}" \
     --header "apns-push-type: alert" \
     --header "apns-priority: 10" \
     --data '{
       "aps": {
         "alert": {
           "title": "Saiu para Entrega! 🛵💨",
           "body": "Seu pedido #1042 está a caminho do seu endereço."
         },
         "sound": "default",
         "badge": 1
       },
       "order_id": "ord-101",
       "status": "in_transit"
     }' \
     "https://api.push.apple.com/3/device/${DEVICE_TOKEN}"
   ```
   _(Para ambiente Sandbox do TestFlight/Xcode, use `https://api.sandbox.push.apple.com/3/device/${DEVICE_TOKEN}`)_

---

## 8. Troubleshooting e Diagnóstico de Falhas Comuns

| Sintoma                                                 | Causa Mais Provável                                                                            | Ação de Resolução                                                                                                                                              |
| :------------------------------------------------------ | :--------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Android: Notificação não aparece em background**      | Ausência da permissão `POST_NOTIFICATIONS` no Android 13+.                                     | Verificar se a Activity solicita `requestPermissions` e se o usuário não revogou no menu de configurações do SO.                                               |
| **Android: Som/Vibração não tocam**                     | Canal criado inicialmente com importância baixa ou em modo Silencioso.                         | O Android não altera a importância de um canal já registrado. Desinstale o app ou altere o `channel_id` no código para forçar recriação com `IMPORTANCE_HIGH`. |
| **FCM: `404 Not Found / UNREGISTERED`**                 | O token expirou após reinstalação do aplicativo ou desinstalação.                              | Atualizar a coluna `is_active = false` na tabela `user_devices` para cessar novos envios e aguardar o novo token emitido no `onNewToken`.                      |
| **iOS: `BadDeviceToken` (APNs 400)**                    | Tentativa de envio para o gateway de Produção usando token gerado no ambiente Sandbox (Debug). | Ajustar o endpoint no backend para Sandbox durante testes com builds conectadas ao Xcode.                                                                      |
| **iOS: `DeviceTokenNotForTopic`**                       | Incompatibilidade entre o `bundleId` do token e o `apns-topic` enviado.                        | Verificar se o App ID coincide exatamente com o `CFBundleIdentifier` do `.ipa`.                                                                                |
| **Push recebido mas app abre na Home em vez do Pedido** | `order_id` ausente ou formato incorreto no payload `data`.                                     | Garantir que o payload inclua sempre `"order_id": "<uuid>"` e que a `MainActivity` / `NavigationStack` escute o extra da Intent / Notificação.                 |

---

> **Documentos Relacionados**:
>
> - [Arquitetura Técnica Mobile](file:///d:/IAProjects/Pizzaria/docs/mobile/architecture.md)
> - [Guia Prático de White-Labeling Mobile](file:///d:/IAProjects/Pizzaria/docs/mobile/white-label-guide.md)
> - [Checklist de Submissão para Lojas Google Play e App Store](file:///d:/IAProjects/Pizzaria/docs/mobile/store-submission-checklist.md)
