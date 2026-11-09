# Especificação Técnica: Agente de Pedidos Autônomo com LangGraph ("Luigi")

## 1. Visão Geral

O Agente de Pedidos Autônomo ("Luigi") é o motor agêntico conversacional do ecossistema SaaS White-Label de Pizzarias, desenvolvido com **LangGraph**, **LangChain Core** e **Google Gen AI (Gemini 1.5 Flash / Pro)** no pacote `@pizzaria/ai-engine`.

O agente é totalmente multi-tenant (`tenant_id`), operando em instâncias isoladas de **WhatsApp (via Evolution API v2)**, **Telegram (via Telegram Bot API)** e **Web Chat**.

---

## 2. Princípios de Arquitetura

### 2.1 Zero Alucinação (Grounded Deterministic Tools)

O modelo de linguagem **nunca inventa** preços, promoções, horários de funcionamento, bairros atendidos, valores de frete ou tempos de espera. Toda resposta que envolve cálculos financeiros, regras de cobrança de múltiplos sabores (ex: regra do maior sabor) ou fechamento de pedido é delegada obrigatoriamente para as ferramentas determinísticas (`tools`).

### 2.2 Garantia Estrita de Cadastro (`user_id NOT NULL`)

Conforme as regras do repositório, **nenhum cliente pode ter `user_id` nulo na tabela `tenant_customers`**.
Quando um cliente novo envia mensagem via WhatsApp ou Telegram:

1. O agente identifica a ausência de cadastro prévio.
2. Solicita o nome completo de forma amigável.
3. Invoca o serviço `CustomerProvisioningService`, que cria a conta oficial no `auth.users` do Supabase, cria o perfil em `public.profiles` com papel `customer`, e registra em `public.tenant_customers` com `user_id` preenchido.

### 2.3 Integração Instantânea com o KDS da Cozinha

- **Pagamento na Maquininha (Crédito/Débito) ou Dinheiro na Entrega**: O pedido nasce com status `received`. O backend dispara imediatamente via Supabase Realtime o evento `NEW_ORDER` para o canal `tenant:<tenant_id>:kds`. A tela da cozinha toca o alerta sonoro e exibe a comanda em tempo real.
- **Pagamento via PIX**: O pedido nasce com status `pending_payment` e gera o payload Copia e Cola / QR Code dinâmico. Assim que o gateway de pagamento aprova a transação via webhook, o status transiciona para `received` e a publicação no KDS é realizada instantaneamente.

---

## 3. Estado da Conversa no LangGraph (`PizzariaAgentState`)

Definido via `Annotation.Root` em `@pizzaria/ai-engine/src/order-agent/state.ts`:

- `messages`: Histórico de mensagens (`BaseMessage[]`) com reducer concatenativo.
- `threadId`: Identificador único da sessão (`${tenantId}:${channel}:${externalContactId}`).
- `tenantId`: Identificador UUID da pizzaria.
- `channel`: Canal de entrada (`whatsapp`, `telegram`, `web`).
- `externalContactId`: Telefone com DDD ou Telegram Chat ID.
- `customer`: Dados do cliente autenticado/provisionado (`id`, `userId NOT NULL`, `name`, `phone`, `savedAddresses`).
- `cart`: Carrinho com itens estruturados (`pizzas`, `items`, `subtotal`, `deliveryFee`, `totalAmount`).
- `delivery`: Endereço de entrega validado (`cep`, `street`, `number`, `neighborhood`, `city`, `estimatedMinutes`, `isValidCoverage`).
- `currentStage`: Estágio do atendimento (`greeting`, `browsing_menu`, `configuring_pizza`, `reviewing_cart`, `collecting_address`, `selecting_payment`, `awaiting_payment`, `tracking_order`, `human_handoff`).
- `orderId` / `orderNumber`: Dados do pedido oficial gerado.
- `isHumanHandoff`: Flag de transbordo humano imediato.
- `agentTone`: Tom de voz configurado (`cordial_e_agil`, `tradicional_italiano`, `descontraido`).

---

## 4. Ferramentas Determinísticas (Tools)

| Ferramenta                         | Entrada                                     | Saída                 | Descrição                                                                     |
| :--------------------------------- | :------------------------------------------ | :-------------------- | :---------------------------------------------------------------------------- |
| `identificar_ou_cadastrar_cliente` | `phone`, `name?`                            | `CustomerContext`     | Busca em `tenant_customers` ou cadastra no `auth.users` + `profiles`.         |
| `consultar_cardapio`               | `category?`, `query?`                       | Lista de produtos     | Retorna produtos ativos, fotos, descrições e preços base.                     |
| `consultar_tamanhos_e_bordas`      | `{}`                                        | Tamanhos e Bordas     | Retorna tamanhos (Broto, Grande...), fatias, máx. sabores e bordas recheadas. |
| `validar_e_cotar_pizza`            | `sizeId`, `flavorIds[]`, `crustId?`, `qty`  | Cotação exata         | Aplica regra do maior sabor + borda recheada.                                 |
| `consultar_status_loja`            | `{}`                                        | Status operacional    | Avalia `open_hours_json` para checar se loja está aberta.                     |
| `calcular_taxa_entrega`            | `cep?`, `street`, `number`, `neighborhood`  | Frete e Prazo         | Valida raio de cobertura e calcula taxa e tempo estimado em minutos.          |
| `adicionar_pizza_carrinho`         | Dados da pizza cotada                       | Carrinho atualizado   | Adiciona pizza e recalcula subtotal e total com frete.                        |
| `adicionar_produto_carrinho`       | Dados do produto avulso                     | Carrinho atualizado   | Adiciona bebidas/sobremesas e recalcula total.                                |
| `consultar_carrinho`               | `{}`                                        | Resumo do carrinho    | Retorna lista de itens, subtotal, taxa de entrega e total.                    |
| `limpar_carrinho`                  | `{}`                                        | Carrinho zerado       | Esvazia o carrinho da sessão atual.                                           |
| `fechar_pedido_oficial`            | `paymentMethod`, `cashChangeFor?`, `notes?` | `OfficialOrderResult` | Cria pedido oficial em `orders` / `order_items` e aciona o KDS.               |
| `consultar_status_pedido`          | `orderIdOrNumber`                           | `OrderStatusResult`   | Retorna status em tempo real (Recebido, No Forno, A Caminho).                 |
| `consultar_faq_rag`                | `query`                                     | Resposta oficial      | Busca semântica em `ai_knowledge_base` (alergênicos, massas).                 |
| `solicitar_transbordo_humano`      | `reason`, `summary`                         | Status de handoff     | Pausa o agente de IA e notifica operadores humanos no painel.                 |

---

## 5. Orquestração e Resiliência

O motor utiliza a `ResiliencePipeline` do `@pizzaria/ai-engine`:

- **Circuit Breaker**: Protege contra quedas temporárias de rede ou do Gemini.
- **Key Manager com Rotação Automática**: Rotaciona chaves de API caso ocorra erro 429 (quota excedida).
- **Prompt Injection Sanitizer**: Sanitiza comandos de jailbreak e encapsula textos de usuários em tags de contenção delimitadas.
