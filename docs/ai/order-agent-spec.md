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

| Ferramenta                         | Entrada                                     | Saída                 | Descrição                                                                       |
| :--------------------------------- | :------------------------------------------ | :-------------------- | :------------------------------------------------------------------------------ |
| `identificar_ou_cadastrar_cliente` | `phone`, `name?`                            | `CustomerContext`     | Busca em `tenant_customers` ou cadastra no `auth.users` + `profiles`.           |
| `consultar_cardapio`               | `category?`, `query?`                       | Lista de produtos     | Retorna produtos ativos, fotos, descrições e preços base.                       |
| `consultar_tamanhos_e_bordas`      | `{}`                                        | Tamanhos e Bordas     | Retorna tamanhos (Broto, Grande...), fatias, máx. sabores e bordas recheadas.   |
| `validar_e_cotar_pizza`            | `sizeId`, `flavorIds[]`, `crustId?`, `qty`  | Cotação exata         | Aplica regra do maior sabor + borda recheada.                                   |
| `consultar_status_loja`            | `{}`                                        | Status operacional    | Avalia `open_hours_json` para checar se loja está aberta.                       |
| `calcular_taxa_entrega`            | `cep?`, `street`, `number`, `neighborhood`  | Frete e Prazo         | Valida raio de cobertura e calcula taxa e tempo estimado em minutos.            |
| `adicionar_pizza_carrinho`         | Dados da pizza cotada                       | Carrinho atualizado   | Adiciona pizza e recalcula subtotal e total com frete.                          |
| `adicionar_produto_carrinho`       | Dados do produto avulso                     | Carrinho atualizado   | Adiciona bebidas/sobremesas e recalcula total.                                  |
| `consultar_carrinho`               | `{}`                                        | Resumo do carrinho    | Retorna lista de itens, subtotal, taxa de entrega e total.                      |
| `limpar_carrinho`                  | `{}`                                        | Carrinho zerado       | Esvazia o carrinho da sessão atual.                                             |
| `fechar_pedido_oficial`            | `paymentMethod`, `cashChangeFor?`, `notes?` | `OfficialOrderResult` | Cria pedido oficial em `orders` / `order_items` e aciona o KDS.                 |
| `consultar_status_pedido`          | `orderIdOrNumber`                           | `OrderStatusResult`   | Retorna status em tempo real (Recebido, No Forno, A Caminho).                   |
| `consultar_historico_pedidos`      | `{}`                                        | Histórico de pedidos  | Retorna últimos pedidos, sabores favoritos e detalhes para repetição.           |
| `repetir_ultimo_pedido`            | `{}`                                        | Carrinho preenchido   | Replica itens e pizzas do pedido anterior no carrinho atual e recalcula totais. |
| `consultar_faq_rag`                | `query`                                     | Resposta oficial      | Busca semântica em `ai_knowledge_base` (alergênicos, massas, receitas).         |
| `solicitar_transbordo_humano`      | `reason`, `summary`                         | Status de handoff     | Pausa o agente de IA e notifica operadores humanos no painel.                   |

---

## 5. Orquestração e Resiliência

O motor utiliza a `ResiliencePipeline` do `@pizzaria/ai-engine`:

- **Circuit Breaker**: Protege contra quedas temporárias de rede ou do Gemini.
- **Key Manager com Rotação Automática**: Rotaciona chaves de API caso ocorra erro 429 (quota excedida).
- **Prompt Injection Sanitizer**: Sanitiza comandos de jailbreak e encapsula textos de usuários em tags de contenção delimitadas.

---

## 6. Base de Conhecimento Semântica (RAG com pgvector)

Para responder dúvidas sobre ingredientes, fermentação da massa, opções sem glúten, políticas de cancelamento e perguntas frequentes:

1. **Geração de Embeddings**: O modelo `text-embedding-004` (768 dimensões) gera vetores densos para cada artigo cadastrado na tabela `ai_knowledge_base`.
2. **Índice HNSW no PostgreSQL**: O índice `idx_ai_knowledge_base_embedding` permite busca ultra-rápida por distância de cossenos (`<=>`).
3. **RPC `match_tenant_knowledge_base`**: Executa a busca vetorial estritamente restrita ao `tenant_id` da loja solicitante com limiar de similaridade (`match_threshold >= 0.50`).
4. **Fallback Textual**: Em ambientes offline ou quando a busca vetorial não retorna pontuação suficiente, o mecanismo executa fallback para busca de texto completo (`ILIKE` / Full-Text Search).

---

## 7. Memória Contextual e Repetição de Pedido ("Pedir o de Sempre")

A experiência de atendimento simula um atendente de balcão experiente que reconhece clientes habituais:

1. **Reconhecimento Imediato**: Na primeira mensagem recebida de um telefone já cadastrado, o agente identifica o cliente pelo nome, recupera a quantidade de pedidos anteriores e seus sabores favoritos.
2. **Sugestão de Repetição**: O agente pergunta de forma amigável: _"Olá Carlos! Que bom ter você de volta! Deseja repetir seu último pedido (Pizza Calabresa Especial + Coca-Cola 2L) ou quer ver o cardápio de hoje?"_.
3. **Ferramenta `repetir_ultimo_pedido`**: Quando o cliente confirma ("quero o de sempre", "sim, o mesmo"), a ferramenta clona automaticamente as pizzas (com seus sabores e bordas) e bebidas do pedido anterior para o carrinho atual, recalculando frete e subtotais sem exigir que o cliente selecione todos os itens novamente.

---

## 8. Notificações Proativas de Status do Pedido (Fase 7)

Conectadas ao ciclo de vida da `OrderStateMachine` e aos eventos do KDS (`apps/backend-api/src/modules/orders/services/order.service.ts`):

1. **Gatilho de Transição**: Toda alteração de status (`updateOrderStatus` e criação inicial com status `received`) aciona `channelsService.notifyOrderStatusChanged(...)`.
2. **Respeito às Configurações do Tenant**: Verifica se `tenant_channel_settings.proactive_order_updates` está ativo.
3. **Templates Personalizados com Tom do Agente**:
   - `received` / `confirmed`: Confirmação imediata com aviso de inserção na fila da cozinha.
   - `preparing`: Aviso de preparo pelo pizzaiolo.
   - `baking`: Alerta de pizza no forno a lenha.
   - `ready`: Notificação de embalagem e pronto para entrega.
   - `dispatched` / `out_for_delivery`: Motoboy a caminho com aviso para campainha.
   - `delivered`: Confirmação de entrega e disparo do convite para avaliação NPS.
   - `canceled`: Mensagem cordial informando cancelamento e motivo.
4. **Despacho Multicanal**: Roteia via Evolution API (WhatsApp) ou Telegram Bot API conforme o canal de origem da conversa.

---

## 9. Pesquisa de Satisfação Pós-Entrega (NPS)

1. **Ativação**: No momento em que o status avança para `delivered`, a conversa transiciona para o estágio `awaiting_nps`.
2. **Coleta Reativa**: Quando o cliente envia sua avaliação (ex: "5 estrelas", nota de 1 a 5), o webhook intercepta a resposta:
   - **Notas 4 ou 5**: Resposta calorosa de agradecimento.
   - **Notas 1 a 3**: Resposta empática com registro para aprimoramento gerencial.
3. **Persistência**: Grava o score no `raw_payload` da mensagem e transiciona o estágio para `nps_completed`.

---

## 10. Recuperação de Carrinhos Abandonados

1. **Detecção**: Varredura em conversas nos estágios `configuring_pizza` ou `reviewing_cart` inativas entre 20 minutos e 2 horas sem pedido fechado (`active_order_id IS NULL`).
2. **Endpoint de Disparo**: `POST /api/v1/channels/abandoned-carts/trigger` (protegido por RBAC).
3. **Follow-Up Amigável**: Envia mensagem personalizada chamando o cliente pelo nome e convidando-o a finalizar o pedido para que a pizza vá para o forno.
4. **Atualização de Estado**: Estágio atualizado para `abandoned_cart_reminder` evitando duplicidade de lembretes.
