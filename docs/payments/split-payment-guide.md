# 💳 Guia Completo de Split de Pagamentos e Webhooks

> **Classificação**: Manual Técnico e Guia de Integração Financeira  
> **Módulo**: `apps/backend-api/src/modules/payments`  
> **Gateways Suportados**: Mercado Pago (Marketplace / Application Fee) & Stripe Connect (Custom / Express)  
> **Versão**: 2.0 (Fase 2 - Motor Transacional de Pagamentos)  
> **Data de Atualização**: Outubro de 2026

---

## 📑 Sumário

1. [Visão Geral da Arquitetura de Split](#1-visão-geral-da-arquitetura-de-split)
2. [Modelos de Cobrança e Cálculo de Taxas (FeeCalculator)](#2-modelos-de-cobrança-e-cálculo-de-taxas-feecalculator)
3. [Onboarding do Lojista via OAuth 2.0](#3-onboarding-do-lojista-via-oauth-20)
   - 3.1 [Mercado Pago Marketplace](#31-mercado-pago-marketplace)
   - 3.2 [Stripe Connect](#32-stripe-connect)
4. [Processamento de Cobranças com Split](#4-processamento-de-cobranças-com-split)
   - 4.1 [Pix Dinâmico com Split](#41-pix-dinâmico-com-split)
   - 4.2 [Cartão de Crédito Online (Tokenização PCI-DSS)](#42-cartão-de-crédito-online-tokenização-pci-dss)
   - 4.3 [Pagamento em Dinheiro na Entrega (Fatura Postergada)](#43-pagamento-em-dinheiro-na-entrega-fatura-postergada)
5. [Especificação de Segurança dos Webhooks](#5-especificação-de-segurança-dos-webhooks)
   - 5.1 [Validação Criptográfica de Assinatura HMAC-SHA256](#51-validação-criptográfica-de-assinatura-hmac-sha256)
   - 5.2 [Defesa Contra Replay Attacks (Janela de 300s)](#52-defesa-contra-replay-attacks-janela-de-300s)
   - 5.3 [Idempotência por Hash na Tabela processed_events](#53-idempotência-por-hash-na-tabela-processed_events)
6. [Transição Automática e Notificação em Tempo Real](#6-transição-automática-e-notificação-em-tempo-real)
7. [Variáveis de Ambiente e Modo Sandbox](#7-variáveis-de-ambiente-e-modo-sandbox)

---

## 1. Visão Geral da Arquitetura de Split

No modelo tradicional de pagamentos para plataformas SaaS, todo o dinheiro dos pedidos é capturado pela holding central para posterior repasse manual aos lojistas parceiros. Esse modelo acarreta:

- **Bi-tributação**: A plataforma recolhe impostos sobre o volume transacionado total (GMV) ao invés de apenas sobre a sua comissão de serviço.
- **Risco Regulatório**: A plataforma atua indevidamente como instituição de pagamento (exigências de licença BACEN).
- **Fricção Operacional**: Conciliação bancária pesada e atrasos de repasses.

O ecossistema **Pizzaria White-Label** opera sob a arquitetura de **Split Automático no Gateway**:

```mermaid
flowchart LR
    Customer[Consumidor Final\nR$ 100,00] -->|Checkout Pix / Cartão| Gateway[Gateway de Pagamento\nMercado Pago / Stripe]

    subgraph SplitEngine [Split Automático Instantâneo]
        Gateway -->|Retenção Automática de Taxa SaaS: R$ 2,75| PlatformAccount[Conta Master da Plataforma SaaS\n(Receita Direta de Software)]
        Gateway -->|Liquidação Líquida Direta: R$ 97,25| MerchantAccount[Conta Conectada da Pizzaria\n(Receita do Restaurante)]
    end

    Gateway -.->|Webhook Assinado HMAC| Backend[Backend API\n/api/v1/payments/webhook/:gateway]
    Backend -->|Status 'paid'| Order[Avança Pedido para 'received']
    Backend -->|WebSocket| Kitchen[KDS Cozinha: Nova Comanda]
```

### Principais Benefícios:

1. **Segregação Financeira**: O restaurante recebe o valor líquido diretamente em sua própria conta jurídica.
2. **Receita Líquida do SaaS**: A plataforma monetiza cada pizza vendida retendo sua taxa de software (`application_fee`) no exato milissegundo em que o pagamento é autorizado.
3. **Imunidade Fiscal**: A plataforma emite nota fiscal exclusivamente sobre as taxas de intermediação retidas, eliminando risco de bi-tributação sobre insumos da pizzaria.

---

## 2. Modelos de Cobrança e Cálculo de Taxas (FeeCalculator)

O cálculo do split é executado pelo domínio isolado `FeeCalculator` (`apps/backend-api/src/modules/payments/domain/fee-calculator.ts`). A plataforma disponibiliza **quatro modalidades de tarifação**, configuráveis individualmente por pizzaria na tabela `tenant_payment_configs`:

### 2.1. Modalidades de Cobrança

1. **`fixed` (Taxa Fixa por Pedido)**:
   - Cobra um valor absoluto em reais por cada pedido concluído, independentemente do montante da comanda.
   - Fórmula: $\text{SaaS Fee} = \text{saasFeeFixed}$
   - Exemplo padrão: R$ 0,75 por pedido.

2. **`percentage` (Taxa Percentual)**:
   - Cobra uma fração percentual sobre o valor total do pedido.
   - Fórmula: $\text{SaaS Fee} = \text{round}(\text{totalAmount} \times \text{saasFeePercent})$
   - Exemplo padrão: 2,0% (0.02) do valor do pedido.

3. **`hybrid` (Modelo Híbrido: Fixo + Percentual)**:
   - Combina um custo fixo de transação com um percentual do volume.
   - Fórmula: $\text{SaaS Fee} = \text{round}(\text{saasFeeFixed} + (\text{totalAmount} \times \text{saasFeePercent}))$
   - Exemplo padrão: R$ 0,50 fixo + 1,5% do total.

4. **`deferred_invoice` (Fatura Postergada para Dinheiro / POS Presencial)**:
   - Aplicado automaticamente para pedidos com pagamento em **dinheiro na entrega** (`cash`) ou maquininha física na entrega.
   - Como o dinheiro físico é entregue diretamente ao motoboy da pizzaria, não há transação bancária online para realizar o split no ato.
   - O sistema calcula a comissão correspondente com base no plano do lojista e lança como débito na conta do lojista, gerando uma fatura mensal consolidada do SaaS.

### 2.2. Regra de Limite Máximo e Precisão de Arredondamento

- A taxa da plataforma SaaS nunca pode ultrapassar o valor total do pedido:
  $$\text{Final Saas Fee} = \min(\text{saasFee}, \text{totalAmount})$$
- O valor líquido do restaurante é garantido como:
  $$\text{Net Merchant} = \max(0, \text{round}(\text{totalAmount} - \text{Final Saas Fee}))$$
- Todo arredondamento é feito estritamente em **duas casas decimais (centavos)** utilizando `Math.round(val * 100) / 100`, eliminando discrepâncias de ponto flutuante em JavaScript.

### 2.3. Tabela Comparativa de Exemplos de Cálculo

| Valor do Pedido | Modelo Configurado | Parâmetros do Tenant | Taxa SaaS Retida | Líquido do Lojista |   Tipo de Split    |
| :-------------: | :----------------: | :------------------: | :--------------: | :----------------: | :----------------: |
|  **R$ 60,00**   |      `fixed`       |    Fixo: R$ 0,75     |   **R$ 0,75**    |      R$ 59,25      |      `fixed`       |
|  **R$ 120,00**  |    `percentage`    |   Percentual: 2,5%   |   **R$ 3,00**    |     R$ 117,00      |    `percentage`    |
|  **R$ 85,50**   |      `hybrid`      |    R$ 0,50 + 1,5%    |   **R$ 1,78**    |      R$ 83,72      |      `hybrid`      |
|  **R$ 45,00**   | Dinheiro (`cash`)  |    Fixo: R$ 0,75     |   **R$ 0,75**    |      R$ 44,25      | `deferred_invoice` |

### 2.4. Registro Automático de Split na Criação do Pedido (`public.payments`)

Sempre que um pedido é criado em `POST /api/orders` no `apps/web-client`, o servidor consulta `public.tenant_settings` (`saas_fee_fixed`, `saas_fee_percent`) e o plano contratado da pizzaria (`plan_type`), calcula o valor exato da comissão da plataforma (`saas_fee`) e insere automaticamente o registro financeiro em `public.payments` com `raw_webhook_json` contendo o detalhamento do split (`gross_amount`, `saas_fee_amount`, `net_merchant_amount`). Quando o pedido é liquidado na operação (`PATCH /api/orders` em `apps/web-pizzaria` com `payment_status = 'paid'`), o registro em `public.payments` é atualizado para `status = 'paid'`, alimentando em tempo real o painel executivo do Superadmin (`http://localhost:3002/dashboard`).

---

## 3. Onboarding do Lojista via OAuth 2.0

Para que o split funcione, cada pizzaria parceira deve autorizar a aplicação da plataforma SaaS a transacionar em seu nome.

### 3.1. Mercado Pago Marketplace

O Mercado Pago utiliza o protocolo **OAuth 2.0 Authorization Code Grant**.

```mermaid
sequenceDiagram
    autonumber
    actor Merchant as Gestor da Pizzaria (Admin)
    participant Front as Painel Backoffice (/settings/payments)
    participant Backend as Backend API (/api/v1/payments)
    participant MP as Servidor OAuth Mercado Pago

    Merchant->>Front: Clica em "Conectar Mercado Pago"
    Front->>Backend: Solicita URL de autorização
    Backend-->>Front: Retorna URL com client_id, state e redirect_uri
    Front->>MP: Redireciona o lojista para tela de permissão do MP
    Merchant->>MP: Faz login na conta MP da Pizzaria e autoriza a plataforma
    MP-->>Front: Redireciona para redirect_uri com ?code=TG-XXXXX&state=tenant_id
    Front->>Backend: POST /oauth/mercadopago/callback { code, state }
    Backend->>MP: POST https://api.mercadopago.com/oauth/token (code + client_secret)
    MP-->>Backend: Retorna access_token, public_key, refresh_token, user_id
    Backend->>Backend: Criptografa credenciais e grava em tenant_payment_configs
    Backend-->>Front: Conexão confirmada com sucesso!
```

#### Parâmetros da Tabela `tenant_payment_configs`:

- `mp_access_token`: Access token de produção da conta do lojista (armazenado de forma segura).
- `mp_public_key`: Chave pública para tokenização de cartão no frontend da pizzaria.
- `payment_gateway_preferred`: Definido como `'mercadopago'`.

### 3.2. Stripe Connect

Para operações internacionais ou clientes com preferência pela Stripe:

1. O backend gera um link de integração **Stripe Connect Express/Custom** via `stripe.accountLinks.create`.
2. O lojista preenche seus dados cadastrais e bancários diretamente no fluxo hospedado da Stripe.
3. Ao concluir o webhook `account.updated`, a conta `acct_xxxxxxxxxx` é associada ao `stripeAccountId` da pizzaria.

---

## 4. Processamento de Cobranças com Split

A chamada central para cobrança é executada em `POST /api/v1/payments/charge` com o cabeçalho obrigatório `X-Tenant-Slug`:

### 4.1. Pix Dinâmico com Split

#### Fluxo de Execução:

1. O backend consulta o pedido e calcula o split via `FeeCalculator`.
2. O adaptador do gateway (`MercadoPagoGateway` ou `StripeGateway`) envia a requisição criando a cobrança.
3. No payload da API do **Mercado Pago**, a taxa do SaaS é enviada no campo **`application_fee`**:
   ```json
   {
     "transaction_amount": 89.9,
     "description": "Pedido #ORD-7819",
     "payment_method_id": "pix",
     "payer": {
       "email": "cliente@email.com.br",
       "first_name": "Carlos",
       "last_name": "Silva",
       "identification": { "type": "CPF", "number": "12345678901" }
     },
     "date_of_expiration": "2026-10-02T19:15:00.000Z",
     "application_fee": 1.8,
     "external_reference": "b9e28f32-72dc-4687-9bb3-a3b04c8f5f12"
   }
   ```
4. Na **Stripe**, o equivalente é gerado via PaymentIntent com `application_fee_amount` (em centavos) e o destino da transferência:
   ```json
   {
     "amount": 8990,
     "currency": "brl",
     "payment_method_types": ["pix"],
     "application_fee_amount": 180,
     "transfer_data": {
       "destination": "acct_1MockPizzariaBella"
     }
   }
   ```
5. O gateway retorna a string **Copia-e-Cola do Pix** e a imagem do **QR Code em Base64**.
6. O status inicial é persistido como `pending` e expira em **15 minutos**.

### 4.2. Cartão de Crédito Online (Tokenização PCI-DSS)

> [!IMPORTANT]
> **Conformidade PCI-DSS Estrita**: O backend **NUNCA** recebe, processa ou armazena números de cartão completos (PAN) ou códigos de segurança (CVV). O número do cartão é digitado exclusivamente no componente SDK do gateway no navegador do cliente, que gera um token criptográfico temporário (`cardToken`).

- O frontend envia para a API:
  ```json
  {
    "orderId": "b9e28f32-72dc-4687-9bb3-a3b04c8f5f12",
    "paymentMethod": "credit_card",
    "cardToken": "tok_123456abcdef",
    "cardBrand": "mastercard",
    "cardLast4": "4242",
    "installments": 1
  }
  ```
- O backend repassa o `cardToken` junto com o `application_fee` para o gateway.
- Havendo aprovação imediata (`status: 'paid'`), o pedido é automaticamente avançado para `received` e a cozinha recebe a notificação instantânea.

### 4.3. Pagamento em Dinheiro na Entrega (Fatura Postergada)

Quando o cliente opta por pagar na entrega em dinheiro:

```json
{
  "orderId": "b9e28f32-72dc-4687-9bb3-a3b04c8f5f12",
  "paymentMethod": "cash",
  "changeFor": 100.0
}
```

- A transação é registrada com `status: 'pending'`, `split_type: 'deferred_invoice'`.
- O pedido avança imediatamente para `received` e a comanda impressa na cozinha/motoboy alerta:  
  **"Cobrar R$ 85,00 em dinheiro no destino. Levar troco de R$ 15,00 para R$ 100,00."**

---

## 5. Especificação de Segurança dos Webhooks

O endpoint público `POST /api/v1/payments/webhook/:gateway` recebe as notificações assíncronas enviadas pelos servidores do Mercado Pago e da Stripe. Por ser uma rota pública (gateways não trafegam headers de tenant), implementam-se **quatro camadas de blindagem**:

```
[Requisição Externa do Gateway]
              │
              ▼
    ┌────────────────────┐
    │ 1. HMAC Signature  │ ──► Falha: 401 Unauthorized
    └─────────┬──────────┘
              ▼
    ┌────────────────────┐
    │ 2. Replay Guard    │ ──► Diferença > 300s: 401 Unauthorized
    └─────────┬──────────┘
              ▼
    ┌────────────────────┐
    │ 3. Idempotency DB  │ ──► Já processado: 200 OK (Skip silencioso)
    └─────────┬──────────┘
              ▼
    ┌────────────────────┐
    │ 4. Order & KDS     │ ──► Transição de status e emissão WebSocket
    └────────────────────┘
```

### 5.1. Validação Criptográfica de Assinatura HMAC-SHA256

Implementada em `apps/backend-api/src/modules/payments/domain/signature-verifier.ts`, utiliza comparação em tempo constante (`safeEqual`) contra **Timing Attacks**:

#### Para o Mercado Pago:

- **Cabeçalhos recebidos**: `x-signature` (`ts=1710000000,v1=abcdef...`) e `x-request-id`.
- **Fórmula de Manifest**:
  $$\text{manifest} = \text{"id:"} + \text{dataId} + \text{";request-id:"} + \text{xRequestId} + \text{";ts:"} + \text{ts} + \text{";"}$$
- **Assinatura esperada**: $\text{HMAC-SHA256}(\text{manifest}, \text{MERCADO\_PAGO\_WEBHOOK\_SECRET})$
- Se a assinatura computada divergir do hash `v1`, o webhook é abortado com `401 Unauthorized (INVALID_MERCADOPAGO_SIGNATURE)`.

#### Para a Stripe:

- **Cabeçalho recebido**: `stripe-signature` (`t=1710000000,v1=abcdef...`).
- **Fórmula do Payload**: $\text{signedPayload} = \text{timestamp} + \text{"."} + \text{rawBody}$
- **Assinatura esperada**: $\text{HMAC-SHA256}(\text{signedPayload}, \text{STRIPE\_WEBHOOK\_SECRET})$

### 5.2. Defesa Contra Replay Attacks (Janela de 300s)

- O verificador extrai o timestamp presente na assinatura do gateway (`ts` ou `t`).
- Calcula a diferença absoluta entre o relógio do servidor e o timestamp da notificação:
  $$\Delta t = |t_{\text{servidor}} - t_{\text{webhook}}|$$
- Se $\Delta t > 300\text{ segundos (5 minutos)}$, a requisição é descartada com:
  ```json
  {
    "type": "https://api.pizzaria.com/errors/unauthorized",
    "title": "Unauthorized",
    "status": 401,
    "code": "WEBHOOK_REPLAY_ATTACK_DETECTED",
    "detail": "Replay attack detectado: o timestamp do webhook difere em 350 segundos do horário do servidor (limite: 300s)."
  }
  ```

### 5.3. Idempotência por Hash na Tabela `processed_events`

- Gateways efetuam tentativas repetidas (_retries_) em caso de lentidão temporária de resposta.
- O backend extrai o ID canônico do evento e computa o `payloadHash = sha256(rawBody)`.
- Consulta atômica na tabela `processed_events`:
  - Se o evento já existir, responde imediatamente **`200 OK` com status `already_processed`**, sem reprocessar o pedido nem reenviar notificações.
  - Se for inédito, insere o registro e prossegue para a transição do pedido.

---

## 6. Transição Automática e Notificação em Tempo Real

No recebimento de evento com status aprovado (`payment.approved` do Mercado Pago ou `checkout.session.completed` / `payment_intent.succeeded` da Stripe):

1. **Atualização do Registro em `payments`**: O status da transação passa de `pending` para `paid`, registrando o carimbo `paid_at` e os metadados do evento.
2. **Avanço Atômico do Pedido**: O pedido associado transiciona de `pending_payment` para `received`.
3. **Disparo de Evento WebSocket**: O `RealtimeEventsService` emite a mensagem `order.payment_approved` para o canal `kitchen:{tenantId}`:
   ```json
   {
     "event": "order.payment_approved",
     "tenantId": "b5993b47-3850-4ff6-8e10-c44bb6a3e144",
     "orderId": "b9e28f32-72dc-4687-9bb3-a3b04c8f5f12",
     "totalAmount": 89.9,
     "paymentMethod": "pix",
     "status": "received",
     "timestamp": "2026-10-02T19:02:15.000Z"
   }
   ```
4. O KDS da cozinha atualiza a esteira de produção e emite sinal sonoro para os pizzaiolos instantaneamente.

---

## 7. Variáveis de Ambiente e Modo Sandbox

Para operar em ambiente de desenvolvimento ou homologação:

```env
# Mercado Pago Sandbox / Produção
MERCADO_PAGO_ACCESS_TOKEN=TEST-APP-USR-xxxxxx-xxxxxx
MERCADO_PAGO_PUBLIC_KEY=TEST-xxxxxx-xxxxxx
MERCADO_PAGO_WEBHOOK_SECRET=sua_chave_secreta_webhook_mp_aqui

# Stripe Sandbox / Produção
STRIPE_SECRET_KEY=sk_test_51Mock...
STRIPE_PUBLIC_KEY=pk_test_51Mock...
STRIPE_WEBHOOK_SECRET=whsec_MockSecretKey...

# Chave Global de Fallback para Webhook
PAYMENT_WEBHOOK_SECRET=chave_padrao_para_assinatura_hmac
```

> [!TIP]
> Em ambientes de teste (`NODE_ENV === 'test'` ou chaves com prefixo `test`/`mock`), o backend ativa os simuladores seguros dos gateways (`simulatePixCreation`), gerando strings EMV BR Code válidas sem realizar chamadas de rede externas.
