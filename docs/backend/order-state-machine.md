# 🔄 Máquina de Estados de Pedidos (Order State Machine)

> **Classificação**: Documentação de Regras de Negócio e Engenharia de Domínio  
> **Componente**: `OrderStateMachine` (`apps/backend-api/src/modules/orders/domain/order-state-machine.ts`)  
> **Versão da Especificação**: 2.0 (Fase 2 - Motor Transacional de Pedidos)  
> **Status**: Em Produção

---

## 📑 Sumário

1. [Visão Geral e Objetivos](#1-visão-geral-e-objetivos)
2. [Definição dos Estados Canônicos](#2-definição-dos-estados-canônicos)
3. [Diagrama de Estados em Mermaid](#3-diagrama-de-estados-em-mermaid)
4. [Matriz Completa de Transições e Permissões (RBAC)](#4-matriz-completa-de-transições-e-permissões-rbac)
5. [Políticas Estritas de Cancelamento](#5-políticas-estritas-de-cancelamento)
6. [Gatilhos Temporais e Automações (SLA & Time Triggers)](#6-gatilhos-temporais-e-automações-sla--time-triggers)
7. [Disparo de Eventos em Tempo Real (KDS & Tracking)](#7-disparo-de-eventos-em-tempo-real-kds--tracking)
8. [Erros e Exceções RFC 7807 Mapeados](#8-erros-e-exceções-rfc-7807-mapeados)

---

## 1. Visão Geral e Objetivos

O ciclo de vida de um pedido em uma pizzaria delivery exige sincronia impecável entre atendimento, cozinha, expedição, logística de entrega e o consumidor final. Para evitar estados inconsistentes (como pizzas assadas após cancelamento, entregas fantasmas ou pedidos reativados indevidamente), a plataforma implementa uma **Máquina de Estados Finitos Canônica e Determinística (`OrderStateMachine`)**.

### Princípios Norteadores:

- **Imutabilidade de Estados Terminais**: Um pedido que atinge `delivered` (concluído) ou `canceled` (cancelado) nunca mais pode transicionar para qualquer outro estado.
- **Autorização Baseada em Papéis (RBAC)**: Cada transição exige um perfil de usuário credenciado (`customer`, `attendant`, `kitchen`, `courier`, `tenant_admin` ou `superadmin`).
- **Validação de Pré-requisitos**: Transições críticas (ex: cancelamento) exigem justificativa formal e auditoria de autoria.
- **Zero Inconsistência**: Transições ilegais ou redundantes são rejeitadas imediatamente no domínio com código de erro RFC 7807 explícito.

---

## 2. Definição dos Estados Canônicos

| Status Canônico    | Descrição Operacional                                                                             |          Relevância no KDS / Cozinha           | Visão do Cliente                                    |
| :----------------- | :------------------------------------------------------------------------------------------------ | :--------------------------------------------: | :-------------------------------------------------- |
| `pending_payment`  | Pedido registrado, aguardando pagamento online (Pix ou Cartão).                                   |          Oculto da esteira de preparo          | "Aguardando pagamento..." (com QR Code Pix / timer) |
| `received`         | Pagamento aprovado ou pedido feito com pagamento em dinheiro na entrega. Entrada oficial na loja. |         Entra na fila de novos pedidos         | "Pedido recebido pela pizzaria"                     |
| `confirmed`        | Pedido revisado e confirmado pelo atendente ou sistema automático.                                |     Na fila de produção (aguardando forno)     | "Pedido confirmado! Indo para a cozinha"            |
| `preparing`        | Massa aberta, recheio aplicado e pizza assando no forno.                                          | Em preparo ativo (cronômetro de forno rodando) | "Sua pizza está no forno!"                          |
| `ready_for_pickup` | Pizza assada, inspecionada, fatiada e embalada com lacre de segurança.                            |    Aguardando retirada no balcão ou motoboy    | "Pedido pronto! Aguardando entregador"              |
| `in_transit`       | Pedido despachado e em rota com o entregador (motoboy).                                           |       Fora da cozinha (baixa na esteira)       | "Saiu para entrega! Acompanhe o entregador"         |
| `delivered`        | **Terminal**: Pedido entregue ao cliente com sucesso.                                             |             Arquivado / Histórico              | "Pedido entregue. Bom apetite!"                     |
| `canceled`         | **Terminal**: Pedido abortado com motivo registrado no histórico.                                 |       Removido / Alerta de cancelamento        | "Pedido cancelado" (com motivo informado)           |

> [!NOTE]
> O status legado `completed` é automaticamente normalizado para `delivered` pela função `normalizeStatus()` no domínio, mantendo total retrocompatibilidade com contratos da API.

---

## 3. Diagrama de Estados em Mermaid

O diagrama abaixo detalha todos os caminhos válidos, ramificações de cancelamento e os papéis habilitados para acionar cada transição:

```mermaid
stateDiagram-v2
    [*] --> pending_payment: Pedido criado com Pix / Cartão
    [*] --> received: Pedido criado com Dinheiro na entrega

    pending_payment --> received: Webhook Gateway: Pagamento Aprovado\n[Sistema / Customer]
    pending_payment --> canceled: Expirou TTL 15 min ou Desistência\n[Customer / Attendant / Admin]

    received --> confirmed: Atendente confirma pedido\n[Attendant / Kitchen / Admin]
    received --> preparing: Cozinha inicia preparo direto (Fast Kitchen)\n[Kitchen / Attendant / Admin]
    received --> canceled: Cancelamento antes do forno\n[Customer / Attendant / Admin]

    confirmed --> preparing: Pizzaiolo inicia abertura de massa e forno\n[Kitchen / Attendant / Admin]
    confirmed --> ready_for_pickup: Pedido de balcão pronto direto\n[Kitchen / Attendant / Admin]
    confirmed --> canceled: Cancelamento com motivo obrigatório\n[Attendant / Admin]

    preparing --> ready_for_pickup: Pizza sai do forno e é embalada\n[Kitchen / Attendant / Admin]
    preparing --> in_transit: Despacho direto para motoboy parceiro\n[Courier / Attendant / Admin]
    preparing --> delivered: Entrega imediata no balcão / salão\n[Attendant / Admin]
    preparing --> canceled: Perda de massa/ingrediente ou força maior\n[Attendant / Admin]

    ready_for_pickup --> in_transit: Motoboy retira bag e inicia rota\n[Courier / Attendant / Admin]
    ready_for_pickup --> delivered: Cliente retira no balcão (Takeaway)\n[Attendant / Admin]
    ready_for_pickup --> canceled: Desistência no balcão ou erro de preparo\n[Attendant / Admin]

    in_transit --> delivered: Motoboy confirma entrega no endereço\n[Courier / Attendant / Admin]
    in_transit --> canceled: Exceção crítica: Endereço inexistente / Roubo\n[ESTRITAMENTE: Tenant Admin / Superadmin]

    delivered --> [*]: Estado terminal imutável
    canceled --> [*]: Estado terminal imutável
```

---

## 4. Matriz Completa de Transições e Permissões (RBAC)

A tabela abaixo espelha com exatidão a tabela `OrderStateMachine.TRANSITIONS`:

| De (Status Atual)  | Para (Novo Status) | Perfis Autorizados (`UserRole`)                       | Regras de Negócio e Pré-Requisitos                                                                                                                |
| :----------------- | :----------------- | :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pending_payment`  | `received`         | `customer`, `attendant`, `tenant_admin`, `superadmin` | Ocorre automaticamente via Webhook de pagamento ou confirmação manual do caixa.                                                                   |
| `pending_payment`  | `canceled`         | `customer`, `attendant`, `tenant_admin`, `superadmin` | Exige motivo de cancelamento (ex: "Expirou tempo limite de pagamento Pix").                                                                       |
| `received`         | `confirmed`        | `kitchen`, `attendant`, `tenant_admin`, `superadmin`  | Confirmação formal da fila de pedidos.                                                                                                            |
| `received`         | `preparing`        | `kitchen`, `attendant`, `tenant_admin`, `superadmin`  | Atalho para cozinhas ágeis que dispensam triagem de confirmação.                                                                                  |
| `received`         | `canceled`         | `customer`, `attendant`, `tenant_admin`, `superadmin` | Cliente pode cancelar livremente antes da comida entrar no forno. Motivo obrigatório.                                                             |
| `confirmed`        | `preparing`        | `kitchen`, `attendant`, `tenant_admin`, `superadmin`  | Pedido assume status ativo no KDS da cozinha.                                                                                                     |
| `confirmed`        | `ready_for_pickup` | `kitchen`, `attendant`, `tenant_admin`, `superadmin`  | Aplicável para bebidas ou itens prontos sem processo de cocção.                                                                                   |
| `confirmed`        | `canceled`         | `attendant`, `tenant_admin`, `superadmin`             | **Cliente NÃO pode mais cancelar diretamente**. Requer contato com atendente.                                                                     |
| `preparing`        | `ready_for_pickup` | `kitchen`, `attendant`, `tenant_admin`, `superadmin`  | Fim do ciclo de forno. Notifica despacho ou balcão de retirada.                                                                                   |
| `preparing`        | `in_transit`       | `courier`, `attendant`, `tenant_admin`, `superadmin`  | Cozinha despacha direto para o motoboy.                                                                                                           |
| `preparing`        | `delivered`        | `attendant`, `tenant_admin`, `superadmin`             | Consumo presencial imediato.                                                                                                                      |
| `preparing`        | `canceled`         | `attendant`, `tenant_admin`, `superadmin`             | Requer motivo (ex: "Acidente com o forno", "Falta de gás").                                                                                       |
| `ready_for_pickup` | `in_transit`       | `courier`, `attendant`, `tenant_admin`, `superadmin`  | Atribuição de motoboy e início de deslocamento.                                                                                                   |
| `ready_for_pickup` | `delivered`        | `attendant`, `tenant_admin`, `superadmin`             | Cliente retira pizza no balcão da pizzaria.                                                                                                       |
| `ready_for_pickup` | `canceled`         | `attendant`, `tenant_admin`, `superadmin`             | Desistência no balcão. Motivo obrigatório.                                                                                                        |
| `in_transit`       | `delivered`        | `courier`, `attendant`, `tenant_admin`, `superadmin`  | Entrega com sucesso comprovada pelo motoboy ou atendente.                                                                                         |
| `in_transit`       | `canceled`         | **`tenant_admin`, `superadmin`**                      | **Restrição Crítica**: Motoboy ou atendente NÃO podem cancelar em rota. Somente o gerente da loja pode aprovar cancelamento com o produto na rua. |
| `delivered`        | _Qualquer_         | _Nenhum_                                              | **Imutável**: Rejeita qualquer tentativa com `400 ORDER_ALREADY_DELIVERED`.                                                                       |
| `canceled`         | _Qualquer_         | _Nenhum_                                              | **Imutável**: Rejeita qualquer tentativa com `400 ORDER_ALREADY_CANCELED`.                                                                        |

---

## 5. Políticas Estritas de Cancelamento

O cancelamento de pedidos possui impactos operacionais diretos (desperdício de insumos, custo de frete do motoboy e estorno financeiro). Por esse motivo, aplicam-se regras rigorosas:

### 5.1. Obrigatoriedade de Motivo de Cancelamento

- Qualquer transição para `toStatus: 'canceled'` exige impreterivelmente o campo `reason` com no mínimo **3 caracteres**.
- Caso omitido, o domínio rejeita a operação com erro de validação:
  ```json
  {
    "type": "https://api.pizzaria.com/errors/validation-error",
    "title": "Validation Error",
    "status": 422,
    "code": "CANCELLATION_REASON_REQUIRED",
    "detail": "É obrigatório fornecer um motivo detalhado (mínimo de 3 caracteres) para cancelar o pedido."
  }
  ```

### 5.2. Cancelamento em Rota (`in_transit -> canceled`)

- Quando a pizza já está em posse do entregador na rua, atendentes comuns, cozinheiros e o próprio motoboy **não têm autorização** para cancelar o pedido.
- Essa restrição previne fraudes, desvios de mercadoria e perdas financeiras injustificadas.
- Caso um atendente tente cancelar nessa etapa, a API responde:
  ```json
  {
    "type": "https://api.pizzaria.com/errors/forbidden",
    "title": "Forbidden",
    "status": 403,
    "code": "MANAGER_APPROVAL_REQUIRED_FOR_IN_TRANSIT_CANCEL",
    "detail": "Cancelamento proibido: Pedido já em rota de entrega só pode ser cancelado com autorização expressa do gerente (tenant_admin)."
  }
  ```

### 5.3. Cancelamento pelo Consumidor Final (`customer`)

- O cliente pode cancelar seu pedido através do aplicativo ou cardápio digital **exclusivamente** enquanto o pedido estiver em `pending_payment` ou `received`.
- A partir do momento em que o pedido é `confirmed` ou entra em `preparing`, o cliente é instruído a contatar a central de atendimento da pizzaria via telefone ou WhatsApp.

---

## 6. Gatilhos Temporais e Automações (SLA & Time Triggers)

A máquina de estados interage com agendadores e cronômetros de tempo real para manter o fluxo operacional em dia:

### 6.1. TTL de Pagamento Pix (15 Minutos)

- Ao gerar uma cobrança Pix no Mercado Pago ou Stripe, o campo `date_of_expiration` é cravado em **15 minutos à frente (`now + 15min`)**.
- A tela do cliente exibe um cronômetro regressivo em tempo real.
- Caso o webhook de pagamento não chegue dentro de 15 minutos, um job de expiração automática transiciona o pedido de `pending_payment` para `canceled` com a razão: `"Expirou o tempo limite de 15 minutos para pagamento via Pix"`.

### 6.2. Indicadores Visuais de SLA no KDS (Kitchen Display System)

No painel da cozinha (`GET /api/v1/orders/kitchen-queue`), cada comanda de pedido monitora o tempo transcorrido desde a entrada em `preparing`:

- 🟢 **Faixa Normal**: 0 a 14 minutos (produção regular dentro do prazo padrão de forno).
- 🟡 **Alerta Amarelo**: 15 a 24 minutos (atenção: pedido próximo ao limite de tempo de forno).
- 🔴 **Alerta Crítico / Vermelho Piscante**: 25 minutos ou superior (SLA violado; comanda sobe automaticamente para o topo com prioridade visual para os pizzaiolos).

### 6.3. Atualização de Tempo Estimado de Entrega

- Quando a cozinha identifica sobrecarga (ex: chuva torrencial, múltiplos pedidos simultâneos), o gerente pode emitir `PATCH /api/v1/orders/:id/estimated-time`:
  ```json
  {
    "estimatedMinutes": 60
  }
  ```
- O backend sincroniza o novo horário e dispara um evento WebSocket em tempo real para o cardápio do cliente, ajustando o horário previsto de chegada da pizza e prevenindo reclamações no suporte.

---

## 7. Disparo de Eventos em Tempo Real (KDS & Tracking)

Qualquer transição de estado bem-sucedida dispara eventos no barramento de tempo real (`RealtimeEventsService`), propagando instantaneamente as atualizações via WebSockets / Supabase Realtime:

```mermaid
flowchart LR
    FSM[OrderStateMachine\nTransição Validada] --> Service[OrderService / WebhookService]
    Service --> Realtime[RealtimeEventsService]

    Realtime --> ChannelKitchen["Canal Cozinha: kitchen:{tenantId}"]
    Realtime --> ChannelCustomer["Canal Cliente: order:{orderId}"]

    ChannelKitchen --> KDS["Tela do KDS\n(Inserção, Alerta Sonoro, Mudança de Coluna)"]
    ChannelCustomer --> TrackingUI["Tela de Rastreio do Cliente\n(Atualização da Barra de Progresso)"]
```

### Principais Eventos Emitidos:

1. **`order.created_cash`**: Emitido imediatamente quando um cliente fecha um pedido com dinheiro na entrega. Toca alerta sonoro no KDS da cozinha.
2. **`order.payment_approved`**: Emitido no instante do recebimento do webhook do Mercado Pago ou Stripe. Move o pedido de `pending_payment` para `received` e injeta a comanda na esteira de produção.
3. **`order.status_changed`**: Emitido a cada avanço manual (`preparing`, `ready_for_pickup`, `in_transit`, `delivered`, `canceled`), mantendo o cliente sincronizado sem necessidade de refresh manual na página.
4. **`order.courier_assigned`**: Informa o nome e telefone do entregador encarregado do despacho.

---

## 8. Erros e Exceções RFC 7807 Mapeados

A tabela abaixo resume os códigos de erro padronizados retornados pela máquina de estados:

| Código de Erro (`code`)                           | HTTP Status | Causa Raiz                                           | Exemplo de Mensagem                                                                                                     |
| :------------------------------------------------ | :---------: | :--------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| `ORDER_STATUS_UNCHANGED`                          |    `400`    | Novo status é idêntico ao atual.                     | _"O pedido já se encontra no status 'preparing'."_                                                                      |
| `ORDER_ALREADY_DELIVERED`                         |    `400`    | Tentativa de alterar pedido já entregue.             | _"Transição ilegal: O pedido já foi entregue ('delivered') e seu estado é imutável."_                                   |
| `ORDER_ALREADY_CANCELED`                          |    `400`    | Tentativa de reativar pedido cancelado.              | _"Transição ilegal: O pedido está cancelado ('canceled') e não pode ser reativado."_                                    |
| `INVALID_STATUS_TRANSITION`                       |    `400`    | Transição de status proibida na matriz.              | _"Transição de status inválida: Não é permitido avançar o pedido de 'received' diretamente para 'in_transit'."_         |
| `UNAUTHORIZED_STATUS_TRANSITION`                  |    `403`    | Papel do usuário sem permissão para a transição.     | _"Permissão insuficiente: Usuários com papel 'courier' não podem transicionar pedidos de 'received' para 'preparing'."_ |
| `MANAGER_APPROVAL_REQUIRED_FOR_IN_TRANSIT_CANCEL` |    `403`    | Cancelamento em rota tentado por perfil não gerente. | _"Cancelamento proibido: Pedido já em rota de entrega só pode ser cancelado com autorização expressa do gerente."_      |
| `CANCELLATION_REASON_REQUIRED`                    |    `422`    | Cancelamento sem motivo justificativo.               | _"É obrigatório fornecer um motivo detalhado (mínimo de 3 caracteres) para cancelar o pedido."_                         |
