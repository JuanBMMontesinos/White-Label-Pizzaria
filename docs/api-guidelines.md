# Diretrizes de API, Contratos de Software e Padrão RFC 7807

## Plataforma White-Label Multi-Tenant — Pizzaria Platform

Este documento é a especificação técnica oficial das diretrizes de engenharia de APIs da plataforma Pizzaria White-Label. Ele define as convenções arquiteturais, contratos de interface, políticas de resolução multi-tenant, ciclo de vida de pedidos, padrões de idempotência e convenções rigorosas de tratamento de erros baseadas na **RFC 7807 (Problem Details for HTTP APIs)**.

---

## 1. Princípios Gerais de Design de API

A API foi projetada segundo os princípios de RESTful APIs de alta maturidade (Richardson Maturity Model Nível 3), orientada por contratos tipados e esquemas declarativos OpenAPI 3.1 e Zod:

1. **Segurança de Tipos Ponta a Ponta**: Toda a comunicação entre Web Client, Aplicativo Mobile, KDS de Cozinha, Caixa e Backoffice SaaS é governada pelo pacote compartilhado `@pizzaria/api-contracts`.
2. **Isolamento Multi-Tenant por Padrão**: Nenhum endpoint de cliente ou loja acessa dados sem a identificação explícita da organização contratante (`tenant_id`).
3. **Idempotência Mandatória**: Operações que realizam cobrança financeira ou criação de pedidos exigem obrigatoriamente a chave de idempotência `X-Idempotency-Key`.
4. **Respostas Semânticas**: Uso correto e estrito dos códigos de status HTTP (200, 201, 204, 400, 401, 403, 404, 409, 422, 500).
5. **Erros Padronizados**: Todas as respostas de erro (4xx e 5xx) utilizam o formato unificado da RFC 7807 (`application/problem+json`).

---

## 2. Resolução de Contexto Multi-Tenant

Para garantir que o cliente Web ou Mobile acerte a loja correta sem misturar dados, o gateway de API resolve o tenant através das seguintes camadas em ordem de precedência:

```mermaid
flowchart TD
    Req[Requisição HTTP Chegando] --> CheckHeader{Possui cabeçalho<br/>X-Tenant-Slug?}
    CheckHeader -- Sim --> ResolveSlug[Busca Tenant por Slug no Banco/Cache]
    CheckHeader -- Não --> CheckHost{Host possui<br/>Subdomínio?}
    CheckHost -- Sim --> ExtractSubdomain[Extrai subdomínio ex: 'fornalha']
    CheckHost -- Não --> CheckQuery{Possui parâmetro<br/>?tenant_slug=...?}
    CheckQuery -- Sim --> QuerySlug[Resolve Tenant via Query String]
    CheckQuery -- Não --> Err[Retorna 400 Bad Request<br/>TENANT_IDENTIFICATION_MISSING]

    ExtractSubdomain --> ResolveSlug
    QuerySlug --> ResolveSlug

    ResolveSlug --> CheckActive{Tenant existe<br/>e active == true?}
    CheckActive -- Não / Inativo --> LockErr[Retorna 403 Forbidden<br/>TENANT_INACTIVE_OR_NOT_FOUND]
    CheckActive -- Sim --> SetContext[Injeta tenant_id no Contexto e RLS]
    SetContext --> ProcessRoute[Executa Controller com RLS Garantido]
```

### Cabeçalhos Padrão de Tenant:

- `X-Tenant-Slug`: Ex: `pizzaria-fornalha`
- `X-Tenant-ID`: UUID opcional quando originado de sessões administrativas internas.

---

## 3. Autenticação e Autorização (Supabase JWT & RBAC)

A plataforma utiliza tokens JWT emitidos pelo **Supabase Auth**. Toda requisição privada deve enviar o cabeçalho:

```http
Authorization: Bearer <supabase_access_token>
```

### 3.1 Claims do JWT

O token contém as seguintes informações essenciais decodificadas:

- `sub`: UUID do usuário (`profiles.id`).
- `email`: E-mail autenticado.
- `role`: Papel de acesso no sistema (`user_role`).
- `tenant_id`: UUID do tenant ao qual o colaborador pertence (nulo apenas para `superadmin`).

### 3.2 Matriz de Controle de Acesso (RBAC)

| Papel (`user_role`) | Cardápio Público |        Fazer Pedido        | Fila Cozinha (KDS) | Despacho / Caixa | Gestão da Loja | Backoffice SaaS |
| :------------------ | :--------------: | :------------------------: | :----------------: | :--------------: | :------------: | :-------------: |
| `customer`          |     Leitura      | Criação / Leitura próprios |     Bloqueado      |    Bloqueado     |   Bloqueado    |    Bloqueado    |
| `kitchen`           |     Leitura      |         Bloqueado          |  Leitura / Status  |    Bloqueado     | Pausar Sabores |    Bloqueado    |
| `attendant`         |     Leitura      |       Criação balcão       |      Leitura       | Gestão de Caixa  |    Leitura     |    Bloqueado    |
| `courier`           |     Leitura      |         Bloqueado          |     Bloqueado      | Pedidos em rota  |   Bloqueado    |    Bloqueado    |
| `tenant_admin`      |      Total       |       Total próprio        |     Total loja     |    Total loja    |   Total loja   |    Bloqueado    |
| `superadmin`        |      Total       |           Total            |       Total        |      Total       |     Total      |  Total Global   |

---

## 4. Idempotência em Mutações Críticas (`X-Idempotency-Key`)

Para prevenir cobranças duplicadas ou pedidos duplicados decorrentes de timeouts de rede, cliques repetidos ou instabilidades no mobile, o endpoint `POST /api/v1/orders` exige o envio obrigatório do cabeçalho:

```http
X-Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d
```

### 4.1 Regras de Funcionamento da Idempotência:

1. **Formato**: Deve ser um UUID v4 gerado no cliente imediatamente antes da submissão.
2. **Janela de Retenção**: A chave permanece registrada por **24 horas**.
3. **Comportamento em Retentativas**:
   - Se o backend receber uma requisição idêntica com a mesma `X-Idempotency-Key` após a criação bem-sucedida, ele **não cria um novo pedido**; em vez disso, retorna a mesma resposta HTTP 201/200 original em cache.
   - Se a requisição anterior com aquela chave ainda estiver em processamento ("in-flight"), a API retorna status `409 Conflict` com código `OPERATION_IN_PROGRESS`.
   - Se a mesma chave for utilizada com um payload diferente (corpo alterado), a API retorna status `422 Unprocessable Entity` com código `IDEMPOTENCY_KEY_REUSE_PAYLOAD_MISMATCH`.

---

## 5. Padrão RFC 7807 (Problem Details for HTTP APIs)

Todas as respostas de erro da plataforma (códigos 4xx e 5xx) retornam obrigatoriamente o Content-Type `application/problem+json` e seguem o esquema formal da **RFC 7807**, estendido com metadados para consumo seguro pelo front-end e mobile:

### 5.1 Campos do Objeto Problem Details

| Propriedade     |      Tipo      | Obrigatório | Descrição                                                                                  |
| :-------------- | :------------: | :---------: | :----------------------------------------------------------------------------------------- |
| `type`          | `string (URI)` |     Sim     | URI que identifica a categoria do erro (ex: `https://api.pizzaria.com/errors/validation`). |
| `title`         |    `string`    |     Sim     | Resumo legível, curto e estático sobre o tipo de problema em português.                    |
| `status`        |   `integer`    |     Sim     | Código de status HTTP (ex: 400, 401, 403, 404, 409, 422, 500).                             |
| `detail`        |    `string`    |     Sim     | Explicação humana minuciosa contextualizada àquela ocorrência específica.                  |
| `instance`      |    `string`    |     Sim     | Caminho/URI do endpoint onde a falha ocorreu (ex: `/api/v1/orders`).                       |
| `code`          |    `string`    |     Sim     | Identificador único da regra de negócio em `UPPER_SNAKE_CASE` para lógica no cliente.      |
| `invalidParams` |    `array`     |     Não     | Lista detalhada de violações em campos de entrada (`name` e `reason`).                     |
| `timestamp`     |    `string`    |     Sim     | Timestamp UTC ISO-8601 do instante da ocorrência.                                          |

### 5.2 Catálogo Oficial de Códigos de Erro da Plataforma

| Código de Erro (`code`)          | HTTP Status | Significado e Ação do Cliente                                                     |
| :------------------------------- | :---------: | :-------------------------------------------------------------------------------- |
| `INVALID_INPUT_PARAMETERS`       |     400     | Payload malformado ou JSON corrompido. Corrigir formato da requisição.            |
| `AUTH_CREDENTIALS_INVALID`       |     401     | E-mail ou senha incorretos. Solicitar nova digitação.                             |
| `AUTH_TOKEN_EXPIRED`             |     401     | Token JWT expirou. Executar refresh token imediatamente.                          |
| `FORBIDDEN_INSUFFICIENT_ROLE`    |     403     | Usuário autenticado não tem permissão para a ação (ex: KDS acessado por cliente). |
| `TENANT_INACTIVE`                |     403     | Loja bloqueada por inadimplência ou manutenção administrativa.                    |
| `RESOURCE_NOT_FOUND`             |     404     | Produto, tamanho, sabor ou pedido não localizado no tenant.                       |
| `ORDER_IDEMPOTENCY_CONFLICT`     |     409     | Requisição com mesma idempotency key já em processamento.                         |
| `TENANT_SLUG_ALREADY_EXISTS`     |     409     | Tentativa de cadastro de tenant com slug ou CNPJ já utilizado.                    |
| `ORDER_VALIDATION_FAILED`        |     422     | Violação de regras de validação (Zod), com lista em `invalidParams`.              |
| `ORDER_INVALID_STATE_TRANSITION` |     422     | Tentativa de transição de status ilegal (ex: `completed` para `received`).        |
| `ITEM_OUT_OF_STOCK`              |     422     | Item ou sabor selecionado encontra-se pausado no momento do pedido.               |
| `RATE_LIMIT_EXCEEDED`            |     429     | Excesso de requisições por segundo. Aguardar header `Retry-After`.                |
| `INTERNAL_SERVER_ERROR`          |     500     | Erro inesperado no servidor. Tentar novamente mais tarde.                         |

---

## 6. Exemplos Reais de Respostas de Erro (RFC 7807)

### Exemplo 1: Erro de Validação de Pedido (422 Unprocessable Entity)

Ocorre quando o Zod detecta campos inválidos (ex: CEP incorreto, quantidade zero ou tentativa de injeção XSS nas observações):

```http
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/problem+json; charset=utf-8

{
  "type": "https://api.pizzaria.com/errors/validation",
  "title": "Erro de Validação de Dados",
  "status": 422,
  "detail": "Foram encontradas inconsistências nos dados fornecidos para submissão do pedido.",
  "instance": "/api/v1/orders",
  "code": "ORDER_VALIDATION_FAILED",
  "invalidParams": [
    {
      "name": "deliveryAddress.zipCode",
      "reason": "CEP deve estar no formato 00000-000 ou 00000000"
    },
    {
      "name": "items[0].quantity",
      "reason": "Quantidade mínima é 1 item"
    },
    {
      "name": "customerNotes",
      "reason": "Não é permitido o uso de tags HTML, scripts ou manipuladores de eventos."
    }
  ],
  "timestamp": "2026-09-30T22:30:15.124Z"
}
```

### Exemplo 2: Idempotência em Conflito (409 Conflict)

Ocorre quando o cliente clica duas vezes rapidamente no botão "Finalizar Pedido" e a primeira transação ainda está em processamento:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json; charset=utf-8

{
  "type": "https://api.pizzaria.com/errors/idempotency-conflict",
  "title": "Conflito de Idempotência",
  "status": 409,
  "detail": "Uma requisição com a chave '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' já está em processamento no momento. Aguarde a finalização.",
  "instance": "/api/v1/orders",
  "code": "ORDER_IDEMPOTENCY_CONFLICT",
  "timestamp": "2026-09-30T22:31:02.871Z"
}
```

### Exemplo 3: Autenticação Expirada ou Inválida (401 Unauthorized)

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/problem+json; charset=utf-8

{
  "type": "https://api.pizzaria.com/errors/unauthorized",
  "title": "Não Autorizado",
  "status": 401,
  "detail": "O token de acesso JWT expirou ou a assinatura é inválida. Renove suas credenciais através de /auth/refresh.",
  "instance": "/api/v1/orders/a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  "code": "AUTH_TOKEN_EXPIRED",
  "timestamp": "2026-09-30T22:32:44.002Z"
}
```

### Exemplo 4: Tenant Bloqueado por Inadimplência (403 Forbidden)

```http
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json; charset=utf-8

{
  "type": "https://api.pizzaria.com/errors/tenant-inactive",
  "title": "Acesso Suspenso",
  "status": 403,
  "detail": "As atividades da pizzaria 'pizzaria-fornalha' encontram-se temporariamente suspensas pela administração da plataforma.",
  "instance": "/api/v1/menu",
  "code": "TENANT_INACTIVE",
  "timestamp": "2026-09-30T22:33:10.510Z"
}
```

### Exemplo 5: Transição Ilegal de Status do Pedido (422 Unprocessable Entity)

```http
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/problem+json; charset=utf-8

{
  "type": "https://api.pizzaria.com/errors/illegal-state-transition",
  "title": "Transição de Status Não Permitida",
  "status": 422,
  "detail": "Não é possível alterar o status do pedido de 'completed' para 'preparing'. O pedido já foi finalizado.",
  "instance": "/api/v1/kds/orders/c4b8e21a-4f99-4d62-811c-164998be7711/status",
  "code": "ORDER_INVALID_STATE_TRANSITION",
  "timestamp": "2026-09-30T22:34:01.320Z"
}
```

---

## 7. Ciclo de Vida e Máquina de Estados do Pedido

O ciclo de vida do pedido é estritamente controlado para evitar incoerências operacionais entre a tela do cliente, a cozinha e a entrega:

```mermaid
stateDiagram-v2
    [*] --> received: Cliente submete pedido (POST /orders)

    received --> preparing: Cozinha inicia preparo (KDS)
    received --> canceled: Cancelamento (Cliente / Loja)

    preparing --> in_transit: Despachado para entrega
    preparing --> completed: Retirada balcão / Entrega mesa
    preparing --> canceled: Cancelamento motivado

    in_transit --> completed: Motoboy confirma entrega no destino
    in_transit --> canceled: Insucesso na entrega

    completed --> [*]: Pedido finalizado com sucesso
    canceled --> [*]: Pedido cancelado (estorno se pago)
```

### 7.1 Regras de Transição de Estado

| Estado Atual | Próximo Estado Permitido | Perfis Autorizados                                                | Requisitos Obrigatórios                        |
| :----------- | :----------------------- | :---------------------------------------------------------------- | :--------------------------------------------- |
| `received`   | `preparing`              | `kitchen`, `tenant_admin`, `attendant`                            | Mudança voluntária na tela do KDS.             |
| `received`   | `canceled`               | `customer` (se ainda não em preparo), `tenant_admin`, `attendant` | Campo `reason` obrigatório no payload.         |
| `preparing`  | `in_transit`             | `attendant`, `tenant_admin`                                       | Pedido embalado e entregador despachado.       |
| `preparing`  | `completed`              | `attendant`, `tenant_admin`                                       | Aplicável para pedidos com retirada no balcão. |
| `preparing`  | `canceled`               | `tenant_admin`, `attendant`                                       | Campo `reason` obrigatório no payload.         |
| `in_transit` | `completed`              | `courier`, `tenant_admin`, `attendant`                            | Confirmação de recebimento pelo cliente.       |
| `in_transit` | `canceled`               | `tenant_admin`                                                    | Insucesso de localização ou recusa.            |
| `completed`  | _Nenhum_                 | _Bloqueado_                                                       | Estado final imutável.                         |
| `canceled`   | _Nenhum_                 | _Bloqueado_                                                       | Estado final imutável.                         |

---

## 8. Validação e Sanitização Estrita (Zod)

O pacote `@pizzaria/api-contracts` implementa proteções ativas na borda da aplicação:

1. **Prevenção contra XSS e HTML Injection**: O utilitário `sanitizedString` inspeciona todo campo de texto livre (observações, logradouro, nomes, descrições) e rejeita tags HTML `<...>`, URLs de pseudoprotocolos `javascript:` ou `data:` e eventos como `onload=` ou `onerror=`.
2. **Validação Matemática de Documentos**: O `CnpjSchema` executa a checagem oficial de módulo 11 para impedir a inclusão de empresas fictícias no SaaS.
3. **Normalização de CEP**: O `CepSchema` aceita tanto `01310-100` quanto `01310100`, higienizando e entregando sempre apenas os 8 dígitos numéricos para a camada de frete e banco.
4. **Validação Condicional**: O `CreateOrderSchema` garante que se a forma de pagamento não for dinheiro (`cash`), o campo `changeFor` (troco) não seja aceito.

---

## 9. Paginação e Ordenação

Todos os endpoints de listagem que retornam coleções de dados suportam paginação padronizada através da querystring:

- `page`: Número da página (inteiro >= 1, padrão 1).
- `limit`: Quantidade de registros por página (inteiro entre 1 e 100, padrão 20).
- `sortBy`: Coluna de ordenação.
- `sortOrder`: Direção (`asc` ou `desc`, padrão `desc`).

O envelope de resposta paginado segue a estrutura:

```json
{
  "data": [/* registros */],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalCount": 85,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

---

## 10. Como Utilizar no Frontend (Web & Mobile)

```typescript
import {
  CreateOrderSchema,
  type CreateOrderRequest,
  type ProblemDetails,
} from '@pizzaria/api-contracts';

async function submitOrder(orderData: CreateOrderRequest, idempotencyKey: string) {
  // 1. Validação local antes do envio
  const validatedPayload = CreateOrderSchema.parse(orderData);

  // 2. Envio com cabeçalhos de contexto
  const response = await fetch('https://api.pizzaria.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Tenant-Slug': 'pizzaria-fornalha',
      'X-Idempotency-Key': idempotencyKey,
      Authorization: `Bearer ${supabaseAccessToken}`,
    },
    body: JSON.stringify(validatedPayload),
  });

  if (!response.ok) {
    const errorProblem: ProblemDetails = await response.json();
    console.error(`Erro [${errorProblem.code}]: ${errorProblem.detail}`);
    if (errorProblem.invalidParams) {
      errorProblem.invalidParams.forEach((param) => {
        console.warn(`Campo '${param.name}': ${param.reason}`);
      });
    }
    throw new Error(errorProblem.detail);
  }

  return await response.json();
}
```
