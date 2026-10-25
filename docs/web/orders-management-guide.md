# 📋 Guia da Central de Pedidos e Histórico Operacional

> **Status:** Concluído e Validado em Produção  
> **Aplicação:** [`apps/web-pizzaria`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria) (Portal Operacional da Pizzaria)  
> **Rota:** `/pedidos`  
> **Perfis de Acesso:** `tenant_admin` (Gestor da Loja), `attendant` (Atendente / Caixa), `kitchen` (Cozinha), `courier` (Entregador com escopo reduzido) e `superadmin`

---

## 🏛️ 1. Visão Geral da Central de Pedidos

A **Central de Consulta e Histórico de Pedidos** (`/pedidos`) é o módulo do portal operacional [`apps/web-pizzaria`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria) projetado para gerenciar o pós-venda, auditoria, teleatendimento e suporte ao cliente da pizzaria em tempo real.

Enquanto o **KDS** ([`apps/web-pizzaria/src/app/(dashboard)/kds/page.tsx`](<file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/(dashboard)/kds/page.tsx>)) tem foco estritamente na esteira de produção da cozinha com visão Kanban, a **Central de Pedidos** concentra recursos de:

- **Busca Rápida e Filtros Multidimensionais**: Localização instantânea de qualquer pedido do estabelecimento por número, nome do cliente, telefone ou intervalo de datas.
- **Raio-X do Pedido**: Inspeção minuciosa dos itens, sabores fracionados (1/2, 1/3, 1/4), bordas, observações culinárias em destaque, botão de contato imediato via WhatsApp e mapa logístico da rota no Google Maps.
- **Reimpressão de Comanda Térmica**: Geração e reimpressão em bobinas de 80mm ou 58mm (1 via para cozinha ou 2 vias para expedição) sob comandos nativos de impressão ESC/POS e `@media print`.
- **Cancelamento Seguro com Auditoria**: Fluxo com justificativa obrigatória registrada em histórico de status (`order_status_history`) e trilha de auditoria corporativa (`audit_logs`).
- **Exportação Analítica em CSV**: Download de relatórios tabulares compatíveis nativamente com Microsoft Excel (UTF-8 com BOM e delimitador `;`).
- **Navegação por Teclado e Atalhos**: Foco na busca com <kbd>F8</kbd> e descarte de modais com <kbd>ESC</kbd>.

```mermaid
graph TD
    subgraph Frontend ["apps/web-pizzaria (/pedidos)"]
        FilterBar["OrderFilterBar<br>• Busca Debounce (350ms)<br>• Presets de Datas<br>• Status & Modalidade"]
        MetricsSummary["OrderMetricsSummary<br>• Faturamento Bruto<br>• Concluídos & Conversão<br>• Ticket Médio<br>• Taxa de Cancelamento"]
        OrderTable["OrderTable<br>• Listagem Tabular<br>• Badges de Status<br>• Ações Rápidas"]
        RayXModal["OrderDetailsModal<br>• Raio-X & Frações<br>• 1-Click WhatsApp<br>• Rota Google Maps"]
        ThermalModal["OrderThermalTicketModal<br>• Bobinas 80mm/58mm<br>• 1 ou 2 Vias<br>• @media print"]
        CancelModal["OrderCancelModal<br>• Motivo Obrigatório<br>• Justificativa Livre"]
    end

    subgraph BackendAPI ["API Route (/api/orders)"]
        OrdersRoute["GET & PATCH /api/orders<br>• Validação RBAC Multi-Tenant<br>• Filtros SQL Supabase<br>• Agregação de Métricas"]
    end

    subgraph Database ["Supabase PostgreSQL"]
        OrdersTable[("orders<br>status, total, delivery_address")]
        OrderItemsTable[("order_items<br>pizzas, frações, bordas")]
        StatusHistoryTable[("order_status_history<br>order_id, from, to, reason")]
        AuditLogsTable[("audit_logs<br>actor_id, action, details_json")]
    end

    FilterBar --> OrdersRoute
    OrderTable --> OrdersRoute
    OrdersRoute --> OrdersTable
    OrdersRoute --> OrderItemsTable
    CancelModal -->|PATCH /api/orders| OrdersRoute
    OrdersRoute --> StatusHistoryTable
    OrdersRoute --> AuditLogsTable
    OrdersRoute --> MetricsSummary
    OrderTable --> RayXModal
    OrderTable --> ThermalModal
    OrderTable --> CancelModal
```

---

## 🖥️ 2. Estrutura Visual da Interface (`/pedidos`)

A página [`PedidosPage`](<file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/(dashboard)/pedidos/page.tsx>) é estruturada em 4 blocos operacionais integrados:

### 2.1 Header Superior e Ações Globais

- **Badge de Contexto Operacional**: Exibe `📋 Gestão de Pedidos [F8]` indicando o atalho de teclado global e a pizzaria autenticada.
- **Botão "Exportar CSV"**: Gera imediatamente a planilha dos pedidos visíveis na tela.
- **Botão "Atualizar"**: Reconsulta a API com indicador giratório de carregamento sem perder os filtros selecionados.
- **Toast de Feedback**: Alertas dinâmicos com confirmação visual para exportações, cancelamentos e eventuais falhas de conexão.

### 2.2 Barra de Filtros Inteligentes (`OrderFilterBar.tsx`)

Implementada no componente [`OrderFilterBar`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderFilterBar.tsx):

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ 🔍 [ #1042, João Silva, 119999... ] [x]       [ Hoje ] [ Ontem ] [ 7 Dias ] [ Mês ] [📅]│
│                                                                                        │
│ Status:  [ Todos ] [ Aguardando ] [ Em Preparo ] [ Em Rota ] [ Concluído ] [ Cancelado ] │
│ Entrega: [ Todos ] [ 🛵 Delivery ] [ 🛍️ Balcão / Retirada ]             [ 🔄 Limpar ]   │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

1. **Busca Textual com Debounce (350ms)**:
   - Input com ID `order-search-input` acionável via atalho <kbd>F8</kbd>.
   - Sanitiza caracteres especiais e busca simultaneamente por número do pedido (`order_number`), nome do cliente (`customer_name`) ou telefone (`customer_phone`).
   - O temporizador de debounce previne disparos desnecessários de requisições enquanto o operador digita.
2. **Intervalos Rápidos de Data (Presets)**:
   - **Hoje (`today`)**: Das `00:00:00` às `23:59:59` da data corrente.
   - **Ontem (`yesterday`)**: Turno do dia anterior completo.
   - **Últimos 7 dias (`last7days`)**: Janela móvel da última semana.
   - **Este Mês (`thisMonth`)**: Do primeiro ao último dia do mês corrente.
   - **Período Customizado (`custom`)**: Revela seletores de data inicial e final (`customStart` e `customEnd`) com validação de consistência cronológica.
3. **Filtro de Status do Pedido**:
   - Chips de seleção para qualquer um dos 9 estados do ciclo de vida ou `Todos`.
4. **Filtro de Modalidade de Entrega**:
   - Alternância rápida entre `Todos`, `Delivery` (entrega em domicílio com motoboy) ou `Balcão / Retirada` (takeaway no balcão).
5. **Botão de Limpeza**:
   - Redefine todos os filtros para o padrão operacional e reinicia a paginação na página 1.

### 2.3 Cards de Indicadores de Desempenho — KPIs (`OrderMetricsSummary.tsx`)

O componente [`OrderMetricsSummary`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderMetricsSummary.tsx) sintetiza as principais métricas do conjunto de pedidos filtrados:

| Indicador                | Fonte de Dados           | Interpretação Operacional                                                                                                                          |
| :----------------------- | :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Faturamento Total**    | `metrics.grossRevenue`   | Somatório do valor bruto (`total_amount`) dos pedidos que atendem aos filtros vigentes.                                                            |
| **Pedidos Concluídos**   | `metrics.completedCount` | Quantidade e taxa percentual de pedidos finalizados com sucesso (`completed` ou `delivered`).                                                      |
| **Ticket Médio**         | `metrics.averageTicket`  | Razão `grossRevenue / totalOrders`, permitindo medir o valor médio das vendas no período selecionado.                                              |
| **Taxa de Cancelamento** | `metrics.canceledCount`  | Proporção de pedidos cancelados versus total. Exibe badge verde (`Saudável`) para taxas até 5% e badge âmbar (`Atenção`) caso ultrapasse o limite. |

### 2.4 Tabela Operacional de Pedidos (`OrderTable.tsx`)

O componente [`OrderTable`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderTable.tsx) organiza os registros com renderização responsiva:

- **Pedido / Data**: Número do pedido em destaque (`#1042`), data/hora de criação formatada (`DD/MM/YYYY às HH:mm`) e badge prioritário pulsante se `priority == true`.
- **Cliente / Telefone**: Nome do consumidor e contato formatado.
- **Modalidade**: Identificação visual clara entre `🛵 Delivery` e `🛍️ Balcão / Retirada`.
- **Status do Pedido**: Badges cromáticos temáticos baseados em [`getOrderStatusBadgeClass`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/orders-history-service.ts):
  - `pending_payment` / `received`: Âmbar / Céu
  - `confirmed` / `preparing`: Azul / Laranja
  - `ready_for_pickup` / `in_transit`: Púrpura / Índigo
  - `delivered` / `completed`: Esmeralda
  - `canceled`: Rosa / Vermelho
- **Pagamento**: Método (`Pix`, `Crédito`, `Débito`, `Dinheiro`) e status da liquidação financeira (`Pago`, `Pendente`, `Falhou`, `Estornado`).
- **Total**: Valor monetário final formatado em Real (`R$ 0,00`).
- **Ações Rápidas**:
  - `🔍 Raio-X`: Abre o modal de detalhamento integral do pedido.
  - `🖨️ Imprimir`: Dispara o modal de comanda térmica com escolha de bobina.
  - `🚫 Cancelar`: Abre o fluxo de cancelamento seguro com justificativa (desabilitado para pedidos já concluídos ou cancelados).

---

## 🔬 3. Detalhamento do Raio-X do Pedido (`OrderDetailsModal.tsx`)

O modal [`OrderDetailsModal`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderDetailsModal.tsx) é acionado pelo botão **"Raio-X"** da tabela e exibe uma visão radiográfica de 360° do pedido:

### 3.1 Linha do Tempo Visual (Timeline Stepper)

Adapta-se automaticamente à modalidade do pedido:

- **Fluxo de Delivery**:
  `📥 Recebido` &rarr; `✓ Confirmado` &rarr; `🔥 No Forno` &rarr; `📦 Pronto` &rarr; `🛵 Em Rota` &rarr; `✨ Entregue`
- **Fluxo de Balcão / Retirada**:
  `📥 Recebido` &rarr; `✓ Confirmado` &rarr; `🔥 No Forno` &rarr; `🛍️ Pronto p/ Retirada` &rarr; `✨ Entregue / Retirado`
- **Pedidos Cancelados**: Substitui os passos normais por um banner vermelho de interrupção, exibindo o motivo registrado e a data/hora do cancelamento.

### 3.2 Decomposição Gastronômica & Frações de Sabores

O parser [`parseOrderItems`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/orders-history-service.ts) lê os itens do banco e decompõe a estrutura visual de pizzas complexas:

1. **Sabores Fracionados**:
   - Pizzas divididas em múltiplos sabores são discriminadas com frações explícitas (ex: `1/2 Margherita`, `1/2 Calabresa`, ou `1/3 Quatro Queijos`, `1/3 Frango c/ Catupiry`, `1/3 Portuguesa`).
2. **Tamanhos e Fatias**:
   - Badges contendo o tamanho e número de fatias (ex: `Grande (8 fatias)`, `Média (6 fatias)`).
3. **Bordas Recheadas**:
   - Identificação com destaque visual de borda selecionada (ex: `🟡 Borda: Catupiry Original`, `🟡 Borda: Vulcão Cheddar`).
4. **Observações Específicas do Item**:
   - Exibidas em **card amarelo/âmbar de alta visibilidade** com ícone `⚠️`, assegurando que restrições alimentares (ex: _"SEM CEBOLA"_, _"MASSA BEM ASSADA"_, _"SEM ORÉGANO"_) não passem despercebidas pela equipe de montagem e forno.
5. **Observação Geral do Pedido**:
   - Box em destaque com instruções globais fornecidas pelo cliente no checkout (ex: _"Interfone quebrado, favor buzinar no portão"_).

### 3.3 Contato Imediato via WhatsApp (1-Click Support)

O botão **"💬 WhatsApp"** sanitiza o telefone (`sanitizePhoneForWhatsApp`) adicionando o DDI internacional `55` e monta um link direto para o protocolo `https://wa.me/` com a seguinte mensagem pré-configurada:

```text
Olá [Nome do Cliente], aqui é da equipe da [Nome da Pizzaria]! Referente ao seu pedido #[Número]: ...
```

Permite que a equipe de atendimento informe atrasos de rota, confirme pontos de referência ou esclareça dúvidas de pedidos sem redigitar contatos.

### 3.4 Integração Logística com Google Maps

Para pedidos na modalidade **Delivery**, o sistema compõe a URL de busca direta no Google Maps:

```text
https://www.google.com/maps/search/?api=1&query=[Rua]+[Número]+[Bairro]+[Cidade]
```

Permite ao despachante ou operador verificar a rota de entrega, trânsito no trajeto e instruir o entregador com 1 clique. Também exibe o nome e veículo do motoboy responsável quando atribuído.

---

## 🖨️ 4. Guia de Reimpressão de Comanda Térmica (`OrderThermalTicketModal.tsx`)

O modal [`OrderThermalTicketModal`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderThermalTicketModal.tsx) permite reimprimir comandas fiscais/não-fiscais em impressoras térmicas ESC/POS conectadas via USB, rede Ethernet, Wi-Fi ou Spooler do Windows/Linux.

### 4.1 Cenários Operacionais de Reimpressão

- Bobina de papel térmica acabou no meio da impressão da cozinha.
- Comanda física molhou, rasgou ou foi danificada na bancada de montagem.
- Motoboy solicita segunda via da rota para levar na bag de entrega.

### 4.2 Seleção de Largura da Bobina

O operador pode alternar dinamicamente entre duas larguras de bobina na pré-visualização:

- **80mm (Padrão de Cozinha)**:
  - Largura de visualização: `320px` (42 colunas de texto).
  - Divisores pontilhados e duplos formatados para 42 caracteres (`==========================================`).
  - Ideal para impressoras padrão de mercado (Epson TM-T20X, Bematech MP-4200 TH, Elgin i7/i9, Daruma).
- **58mm (Compacto de Balcão / POS Móvel)**:
  - Largura de visualização: `240px` (30 colunas de texto).
  - Divisores formatados para 30 caracteres (`==============================`).
  - Fonte reduzida (`10px`), ideal para impressoras portáteis Bluetooth e terminais inteligentes de cartão (POS).

### 4.3 Seleção de Vias

- **1 Via (Cozinha & Forno)**: Impressão simples contendo cabeçalho da loja, identificador do pedido, dados do cliente e lista dos itens com observações.
- **2 Vias (+ Expedição & Motoboy)**: Gera automaticamente duas seções consecutivas no papel:
  - `*** 1ª VIA - COZINHA & FORNO ***`
  - `*** 2ª VIA - EXPEDIÇÃO & MOTOBOY ***` (com destaque total ao endereço de entrega e telefone).

### 4.4 Formatação CSS `@media print` no [`globals.css`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/globals.css)

Para garantir impressão limpa, sem cabeçalhos do navegador, URLs de rodapé ou elementos da interface do sistema, o arquivo de estilos globais implementa as regras:

```css
@media print {
  @page {
    margin: 0;
    size: auto;
  }

  html,
  body {
    background-color: #ffffff !important;
    color: #000000 !important;
    margin: 0 !important;
    padding: 0 !important;
    font-family: 'Courier New', Courier, monospace !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Oculta navegação, barras laterais, botões e telas de fundo */
  header,
  nav,
  aside,
  button,
  main > *:not(#thermal-ticket-print-mount):not(#fechamento-print-mount),
  .print\:hidden {
    display: none !important;
  }

  /* Renderiza exclusivamente a comanda térmica centralizada */
  #thermal-ticket-print-mount,
  #fechamento-print-mount {
    display: block !important;
    position: relative !important;
    margin: 0 auto !important;
    padding: 12px !important;
    background: #ffffff !important;
    color: #000000 !important;
    max-width: 80mm !important;
  }
}
```

Ao acionar `window.print()`, o navegador isola a div de impressão e imprime o texto monoespaçado nítido em preto absoluto (`#000000`).

---

## 🚫 5. Fluxo de Cancelamento de Pedido com Auditoria

O cancelamento de pedidos é uma operação crítica que impacta a receita do restaurante, a fila de preparo da cozinha e a conciliação financeira do cliente.

```mermaid
flowchart TD
    UserClick[Operador clica em 'Cancelar Pedido'] --> CheckStatus{O pedido já foi finalizado ou cancelado?}
    CheckStatus -->|Sim: delivered, completed ou canceled| Block[🚫 Ação Desabilitada na Tabela]
    CheckStatus -->|Não: pending_payment, received, preparing, in_transit| OpenModal[Abre OrderCancelModal]
    OpenModal --> SelectReason[Operador seleciona motivo ou digita justificativa]
    SelectReason --> Validate{Justificativa válida? min 5 chars}
    Validate -->|Não| BlockSubmit[Botão Confirmar Cancelamento desabilitado]
    Validate -->|Sim| SubmitPatch[Envia PATCH /api/orders]

    subgraph BackendExecution ["Transação no Backend (api/orders/route.ts)"]
        SubmitPatch --> RBACCheck{Usuário possui perfil operacional?}
        RBACCheck -->|Não| HTTP403[Retorna HTTP 403 Forbidden]
        RBACCheck -->|Sim| UpdateOrder[UPDATE orders SET status = 'canceled', priority_reason = reason]
        UpdateOrder --> InsertHistory[INSERT into order_status_history<br>order_id, from_status, to_status, changed_by, reason]
        InsertHistory --> InsertAudit[INSERT into audit_logs<br>action: 'order_canceled', actor_id, details_json]
    end

    InsertAudit --> RefreshUI[Fecha modal, atualiza tabela e recalcula KPIs]
```

### 5.1 Regras de Validação (`canCancel`)

Um pedido só pode ser cancelado se seu status atual for diferente de `canceled`, `delivered` ou `completed`. Caso o pedido já tenha sido entregue, o botão de cancelamento é desabilitado para prevenir inconsistências fiscais retroativas.

### 5.2 Justificativas Pré-Configuradas (`PRESET_CANCEL_REASONS`)

O modal [`OrderCancelModal`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderCancelModal.tsx) disponibiliza 5 motivos padronizados:

1. **👤 Desistência do cliente**: Cliente entrou em contato solicitando o cancelamento do pedido.
2. **⏱️ Atraso excessivo**: Tempo de espera na fila do forno ultrapassou o limite operacional tolerável.
3. **📍 Endereço fora do raio**: Local de entrega excede o raio máximo atendido pela unidade.
4. **📦 Falta de insumos no estoque**: Ruptura ou indisponibilidade de ingredientes essenciais para os itens do pedido.
5. **📝 Outro motivo**: Exige preenchimento obrigatório de justificativa detalhada com pelo menos 5 caracteres.

### 5.3 Persistência em Duplo Nível de Auditoria

Ao submeter a requisição `PATCH /api/orders`, o backend executa:

1. **Atualização da Tabela `orders`**:
   - `status = 'canceled'`
   - `priority_reason = finalReason`
   - `updated_at = now()`
2. **Registro no Histórico de Status (`order_status_history`)**:
   - `order_id`: UUID do pedido.
   - `tenant_id`: UUID do restaurante.
   - `from_status`: Status anterior antes da anulação.
   - `to_status`: `'canceled'`.
   - `changed_by`: UUID do operador autenticado.
   - `reason`: Justificativa gravada em texto puro para relatórios de pós-venda.
3. **Registro no Log de Auditoria Corporativa (`audit_logs`)**:
   - `action = 'order_canceled'`
   - `actor_id = authCtx.userId`
   - `resource = 'order:<order_id>'`
   - `details_json`: Registro imutável contendo status anterior, novo status, operador e carimbo temporal ISO.

---

## ⌨️ 6. Tabela de Atalhos Operacionais do Sistema

O portal de gestão da pizzaria foi projetado para alta produtividade em balcões com fluxo intenso, minimizando o uso obrigatório do mouse:

|     Atalho     | Contexto / Escopo              | Ação Realizada                                                                                                                                                                                     |
| :------------: | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <kbd>F8</kbd>  | Global na Central de Pedidos   | **Foco Instantâneo na Busca**: Rola a tela suavemente e coloca o cursor no campo de pesquisa (`#order-search-input`), selecionando todo o texto existente para consulta imediata de nova comanda.  |
| <kbd>ESC</kbd> | Qualquer Modal Aberto          | **Fechar / Cancelar Janela**: Fecha com segurança o modal de Raio-X (`OrderDetailsModal`), Comanda Térmica (`OrderThermalTicketModal`) ou Cancelamento (`OrderCancelModal`) sem disparar mutações. |
| <kbd>F2</kbd>  | Frente de Caixa (`/caixa/pdv`) | **Novo Pedido**: Inicia imediatamente um novo carrinho no PDV Balcão.                                                                                                                              |
| <kbd>F3</kbd>  | Frente de Caixa (`/caixa/pdv`) | **Selecionar Cliente**: Abre o modal de busca de cliente por telefone.                                                                                                                             |
| <kbd>F4</kbd>  | Frente de Caixa (`/caixa/pdv`) | **Adicionar Pizza**: Atalho rápido para o catálogo de pizzas.                                                                                                                                      |
| <kbd>F7</kbd>  | Frente de Caixa (`/caixa/pdv`) | **Finalizar e Cobrar**: Conclui o pedido e abre a tela de recebimento.                                                                                                                             |

---

## 📊 7. Especificação Técnica da Exportação em CSV (`exportOrdersCsv`)

A exportação de pedidos é executada pelo utilitário [`exportOrdersCsv`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderFilterBar.tsx):

### 7.1 Formato e Compatibilidade Nativa com Microsoft Excel

- **Byte Order Mark (BOM) UTF-8 (`\uFEFF`)**: Injetado no primeiro byte do arquivo para forçar o Microsoft Excel (em Windows e macOS) a abrir o arquivo com codificação UTF-8 nativa, impedindo a corrupção de caracteres em português (ex: `ç`, `ã`, `é`, `ó`).
- **Separador Ponto e Vírgula (`;`)**: Adotado como delimitador padrão regional brasileiro, evitando que valores decimais em moeda (`R$ 89,90`) sejam confundidos com delimitadores de coluna.
- **Escaping Seguro de Aspas Duplas**: Campos contendo quebras de linha ou caracteres especiais são encapsulados em aspas duplas escapadas (`""`).
- **Nomenclatura do Arquivo**: `pedidos_<slug-da-pizzaria>_<YYYY-MM-DD>.csv` (ex: `pedidos_forneria-napoletana_2026-10-25.csv`).

### 7.2 Dicionário de Colunas do Arquivo CSV

| Nº  | Cabeçalho CSV          | Tipo    | Descrição e Exemplo de Conteúdo                                                                  |
| :-: | :--------------------- | :------ | :----------------------------------------------------------------------------------------------- |
|  1  | `Número do Pedido`     | String  | Código identificador amigável (ex: `#1042`).                                                     |
|  2  | `Data e Hora`          | String  | Data e horário de criação formatados (ex: `25/10/2026 às 21:15`).                                |
|  3  | `Cliente`              | String  | Nome completo do consumidor ou `Consumidor Balcão`.                                              |
|  4  | `Telefone`             | String  | Telefone formatado ou `-`.                                                                       |
|  5  | `Modalidade`           | String  | `Delivery` ou `Balcão / Retirada`.                                                               |
|  6  | `Status`               | String  | Chave de status (ex: `confirmed`, `in_transit`, `completed`, `canceled`).                        |
|  7  | `Método de Pagamento`  | String  | Meio utilizado (ex: `pix`, `credit_card`, `cash`).                                               |
|  8  | `Status do Pagamento`  | String  | Estado da transação (ex: `paid`, `pending`, `refunded`).                                         |
|  9  | `Total (R$)`           | Decimal | Valor total com duas casas decimais (ex: `98.50`).                                               |
| 10  | `Taxa de Entrega (R$)` | Decimal | Custo do frete atribuído (ex: `7.00`).                                                           |
| 11  | `Itens e Sabores`      | String  | Relação de itens e sabores (ex: `1x Pizza G (1/2 Margherita, 1/2 Calabresa) + 1x Coca-Cola 2L`). |
| 12  | `Endereço de Entrega`  | String  | Logradouro, número, complemento, bairro, cidade e CEP.                                           |

---

## 🔗 8. Componentes de Código e Arquivos Relacionados

- **Página Principal**: [`apps/web-pizzaria/src/app/(dashboard)/pedidos/page.tsx`](<file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/(dashboard)/pedidos/page.tsx>)
- **Barra de Filtros & Exportação CSV**: [`apps/web-pizzaria/src/components/orders/OrderFilterBar.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderFilterBar.tsx)
- **Cards de Métricas (KPIs)**: [`apps/web-pizzaria/src/components/orders/OrderMetricsSummary.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderMetricsSummary.tsx)
- **Tabela de Pedidos**: [`apps/web-pizzaria/src/components/orders/OrderTable.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderTable.tsx)
- **Modal de Raio-X**: [`apps/web-pizzaria/src/components/orders/OrderDetailsModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderDetailsModal.tsx)
- **Modal de Comanda Térmica**: [`apps/web-pizzaria/src/components/orders/OrderThermalTicketModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderThermalTicketModal.tsx)
- **Modal de Cancelamento com Justificativa**: [`apps/web-pizzaria/src/components/orders/OrderCancelModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/orders/OrderCancelModal.tsx)
- **Serviço de Dados & Parsers**: [`apps/web-pizzaria/src/lib/orders-history-service.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/orders-history-service.ts)
- **Endpoint de API**: [`apps/web-pizzaria/src/app/api/orders/route.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/api/orders/route.ts)
- **Estilos Globais de Impressão Térmica**: [`apps/web-pizzaria/src/app/globals.css`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/globals.css)
