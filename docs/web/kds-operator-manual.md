# Manual Operacional do KDS (Kitchen Display System)

## 1. Apresentação do Sistema

O **KDS (Kitchen Display System)** da plataforma Pizzaria SaaS (`apps/web-pizzaria`) é a interface operacional desenhada exclusivamente para telas sensíveis ao toque (_touchscreen_ industrial), tablets e monitores suspensos de cozinhas e áreas de expedição.

Projetado sob a filosofia de **Fluxo Contínuo (Kanban Culinário)**, o KDS elimina comanda em papel perdida, erros de comunicação entre garçons/atendentes e pizzaiolos, e garante o cumprimento rigoroso dos tempos de preparo (SLA de forno).

---

## 2. As 3 Etapas do Fluxo Contínuo Kanban

A tela do KDS é dividida em três colunas verticais com identificação cromática e visual imediata:

```text
┌───────────────────────────┬───────────────────────────┬───────────────────────────┐
│     📥 NOVOS PEDIDOS      │   🔥 EM PREPARO / FORNO   │   🛵 PRONTOS / EXPEDIÇÃO  │
│  (Aguardando Confirmação) │ (Pizzas Montadas/Assando) │(Aguardando Balcão/Motoboy)│
├───────────────────────────┼───────────────────────────┼───────────────────────────┤
│ [Card #1042]              │ [Card #1041]              │ [Card #1040]              │
│ 1x Pizza Grande           │ 1x Pizza Família          │ 1x Pizza Média            │
│ 1/2 Margherita            │ 1/3 Quatro Queijos        │ 1/1 Nutella c/ Morango    │
│ 1/2 Diavola               │ 1/3 Frango c/ Catupiry    │ Borda Chocolate Branco    │
│ Borda Catupiry            │ 1/3 Calabresa             │                           │
│ OBS: *SEM CEBOLA*         │ OBS: *MASSA BEM ASSADA*   │                           │
│                           │                           │                           │
│ [🔥 Aceitar e Preparar]   │ [✅ Marcar como Pronto]   │ [🛵 Despachar Pedido]     │
└───────────────────────────┴───────────────────────────┴───────────────────────────┘
```

### 2.1 Coluna 1: Novos Pedidos (`new` - Borda Âmbar)

- **Status Abrangidos:** `pending_payment`, `received`, `confirmed`.
- **Significado:** Pedidos recém-chegados via cardápio digital (`web-client`), marketplace ou balcão de vendas.
- **Conciliação de Pagamento Pix (Webhook / Confirmação Administrativa):**
  - Quando o cliente gera um pedido via Pix no cardápio digital, o card surge imediatamente em **"Novos Pedidos"** com o badge âmbar pulsante **`⏳ AGUARDANDO PIX`**.
  - O operador ou caixa pode clicar em **"⚡ Confirmar Pagamento Pix"** (`[data-testid="simulate-pix-approval-btn"]`) diretamente no card do KDS (ou no painel `/caixa`) para confirmar o recebimento / simular o webhook bancário.
  - Ao confirmar, o badge muda para **`✅ PIX PAGO`** (`status: 'confirmed'`, `payment_status: 'paid'`) e a tela de QR Code do cliente é notificada em tempo real, redirecionando-o automaticamente para a tela de rastreamento ao vivo.
- **Ação Principal da Cozinha:** O pizzaiolo ou operador da bancada clica em **"🔥 Aceitar e Preparar"**.
- **Comportamento:** O pedido é movido instantaneamente para a coluna "Em Preparo / Forno", e o cliente visualiza a mudança no aplicativo em tempo real.

### 2.2 Coluna 2: Em Preparo / Forno (`preparing` - Borda Laranja)

- **Status Abrangidos:** `preparing`.
- **Significado:** A massa foi aberta, o molho San Marzano e os recheios foram dispostos, e a pizza está no forno a lenha/esteira.
- **Ação Principal:** Ao retirar a pizza do forno com a pá e fatiar na caixa, o operador clica em **"✅ Marcar como Pronto"**.
- **Comportamento:** O pedido é transferido para a expedição e o sistema atualiza a timeline do cliente.

### 2.3 Coluna 3: Prontos / Expedição e Em Rota (`ready` - Borda Esmeralda)

- **Status Abrangidos:** `ready_for_pickup`, `in_transit`.
- **Significado:** O pedido está embalado na caixa térmica com lacre inviolável, aguardando retirada pelo cliente, coleta pelo motoboy ou confirmação final de entrega em rota.
- **Ações em 2 Etapas (Despacho e Confirmação de Entrega):**
  1. **Despachar (`ready_for_pickup` &rarr; `in_transit`):** Ao entregar a bag térmica ao motoboy parceiro ou disponibilizar no balcão, clica-se em **"🛵 Despachar Pedido"**. O card permanece visível na coluna de expedição com o badge azul **`🛵 EM ROTA`**, e a tela do cliente passa a exibir os dados do entregador atribuído (nome, telefone e veículo/placa) na etapa _"A Caminho"_.
  2. **Confirmar Entrega (`in_transit` &rarr; `delivered`):** Assim que a entrega é concluída, o operador clica em **"🎉 Confirmar Entrega"**, concluindo a 4ª e última etapa (_"Pedido Entregue!"_) na tela de rastreamento do cliente e arquivando o pedido da fila ativa do KDS.

---

## 3. Sistema de Alertas Sonoros e Cronômetro de SLA

### 3.1 Chime Sonoro Sintetizado via Web Audio API (`kdsAudio`)

Diferente de sistemas legados que dependem de arquivos `.mp3` que podem falhar por bloqueios de autoplay do navegador ou perda de conexão, o KDS utiliza a **Web Audio API nativa** do HTML5 para gerar frequências acústicas puras:

- **Alerta de Novo Pedido (`playDing`):** Duplo acorde harmônico senoidal (587.33 Hz - D5 subindo para 880.00 Hz - A5) com decaimento exponencial de 1.2 segundos. O som penetra o ruído ambiente de fornos e coifas industriais sem distorção.
- **Alerta de Urgência (`playUrgent`):** Três bips pulsantes em onda quadrada (740 Hz) para pedidos com tempo excedido ou sinalizados como prioritários pela gerência.

### 3.2 Cronômetro de Produção Cromático (`KdsTimer`)

Cada comanda exibe um cronômetro com atualização em tempo real a cada segundo:

- 🟢 **Verde (0 a 14 minutos):** Pedido dentro do tempo ideal de preparo da massa e forneamento.
- 🟡 **Amarelo (15 a 24 minutos):** Pedido atingindo o tempo médio de atenção; priorizar no forno.
- 🔴 **Vermelho Pulsante (> 25 minutos):** Pedido com tempo crítico excedido! A borda do card e o cronômetro entram em animação pulsante para chamar a atenção imediata da brigada de cozinha.

### 3.3 Pedidos Urgentes e Notificações Flutuantes

- **Badge "⚡ URGENTE":** Ativado pelo gerente no painel administrativo ou caixa (ex: retrabalho de pedido, cliente VIP ou atraso de motoboy).
- **Banner Flutuante no Topo:** Exibe notificações instantâneas de novos pedidos, cancelamentos feitos pelo suporte com aviso de descarte seguro, e atualizações de entrega.

---

## 4. Atalhos de Teclado e Operação Touchscreen

Para cozinhas de alta demanda, a interface foi otimizada para operação rápida:

| Ação Operacional            | Toque em Tela                      | Tecla de Atalho                      | Descrição                                                 |
| :-------------------------- | :--------------------------------- | :----------------------------------- | :-------------------------------------------------------- |
| **Avançar Fase**            | Toque no botão grande (mín. 52px)  | <kbd>Enter</kbd> / <kbd>Espaço</kbd> | Move o pedido selecionado para a próxima etapa            |
| **Voltar Etapa (Rollback)** | Botão `↩` no rodapé da comanda     | <kbd>Backspace</kbd>                 | Retorna o pedido caso tenha sido clicado por engano       |
| **Imprimir Cupom**          | Botão `🖨️ Imprimir` no card        | <kbd>P</kbd>                         | Abre o visualizador de comanda térmica 80mm/58mm          |
| **Simular Pedido de Teste** | Botão `+ Simular Pedido` no header | <kbd>T</kbd>                         | Gera pedido de demonstração para testar áudio e impressão |
| **Pausar Item (86)**        | Botão `⏸️ Pausar 86` no header     | —                                    | Abre o painel de pausa instantânea de itens da unidade    |
| **Encerrar Sessão**         | Botão `Sair` no header             | —                                    | Encerra a sessão do operador logado no subdomínio         |

### 4.1 Isolamento Multi-Tenant por Subdomínio e Controle de Acesso (RBAC)

Cada pizzaria opera em seu próprio subdomínio isolado (sem seletor global de outras pizzarias), tanto em ambiente local (`*.localhost:3001`) quanto em produção na Vercel (`*-gestao.vercel.app` / `*-admin.vercel.app`):

| Estabelecimento                        | URL Local (`:3001`)                            | URL Produção (Vercel)                              | Slug Resolvido (`normalizeOperationalSlug`) |
| :------------------------------------- | :--------------------------------------------- | :------------------------------------------------- | :------------------------------------------ |
| **Pizzaria Teste**                     | `http://pizzaria-teste-online.localhost:3001/` | `https://pizzaria-teste-online-gestao.vercel.app/` | `pizzaria-teste-online`                     |
| **Forneria Napoletana Artesanal LTDA** | `http://forneria-napoletana.localhost:3001/`   | `https://forneria-napoletana-gestao.vercel.app/`   | `forneria-napoletana`                       |
| **Don Corleone Pizzaria Gourmet ME**   | `http://don-corleone-pizzaria.localhost:3001/` | `https://don-corleone-pizzaria-gestao.vercel.app/` | `don-corleone-pizzaria`                     |

O middleware ([middleware.ts](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/middleware.ts)), o resolvedor de permissões ([rbac.ts](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/rbac.ts)) e os componentes operacionais validam que `profile.tenant_id` corresponde ao subdomínio ativo e restringem as telas e ações por cargo (`role`):

- **`tenant_admin` (Gestor / Admin):** Acesso completo a Painel (`/`), KDS (`/kds`), PDV & Fechamento de Caixa (`/caixa/*`), Cardápio e Importador IA (`/cardapio/*`), Estoque IA (`/estoque`) e Precificação Dinâmica (`/precificacao`).
- **`attendant` (Atendimento / Caixa):** Acesso ao Painel (`/`), PDV Balcão (`/caixa/pdv`), Fechamento de Caixa (`/caixa/fechamento`), KDS (`/kds`) e Pausa/Consulta de Cardápio (`/cardapio`, `/cardapio/disponibilidade`).
- **`kitchen` (Cozinha / Pizzaiolo):** Acesso exclusivo ao KDS (`/kds`) e à Pausa Rápida de Cardápio (`/cardapio/disponibilidade`).
- **`courier` (Entregador / Expedição):** Acesso exclusivo ao `/kds` em **Modo Expedição**, visualizando apenas pedidos prontos para coleta e em rota de entrega.

---

## 5. Impressão Térmica de Comandas (ESC/POS 80mm / 58mm)

O KDS inclui um módulo avançado de impressão térmica ([ThermalTicketModal.tsx](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/kds/ThermalTicketModal.tsx)) compatível com bobinas térmicas de **80mm** (padrão 48 colunas) e **58mm** (padrão 32 colunas).

### 5.1 Compatibilidade de Hardware

- **Marcas Suportadas:** Epson TM-T20X, Bematech MP-4200 TH, Elgin i7 / i9, Daruma DR800, Control iD e impressoras genéricas ESC/POS via USB, Ethernet ou Spooler do Windows/Linux.
- **CSS Especial `@media print`:** Aplica tipografia monoespaçada compacta (`font-mono`), suprime margens de cabeçalho do navegador e ajusta o contraste em preto puro (`#000000`) para legibilidade térmica impecável.

### 5.2 Layout Padrão da Comanda de Cozinha (80mm)

```text
================================================
          FORNERIA NAPOLETANA ARTESANAL
================================================
PEDIDO: #1042           TIPO: DELIVERY 🛵
HORA: 20:45:12          CLIENTE: Guilherme S.
TEL: (11) 98765-4321
ENDEREÇO: Al. dos Anapurus, 450 - Moema
------------------------------------------------
QTD  ITEM / TAMANHO                 FATIAS
------------------------------------------------
1x   PIZZA GRANDE (8 Fatias)        8F
     > 1/2 MARGHERITA VERACE D.O.C.
     > 1/2 DIAVOLA CALABRESE PICCANTE
     BORDA: CATUPIRY ORIGINAL
     -------------------------------------------
     *** OBS: SEM CEBOLA NA PARTE CALABRESA ***
     -------------------------------------------

1x   COCA-COLA ORIGINAL 2L
     OBS: MUITO GELADA
------------------------------------------------
OBS GERAL: Interfone quebrado, chamar no WhatsApp
================================================
       [ QR CODE DE CONFERÊNCIA DO PEDIDO ]
================================================
Corte de papel automático (ESC/POS GS V 0)
```

### 5.3 Regras de Formatação Cruciais

1. **Destaque de Observações:** Quaisquer restrições alimentares ou pedidos de clientes (ex: alergias, _sem queijo_, _sem cebola_) são impressos entre linhas destacadas com asteriscos e fonte aumentada.
2. **Frações Explícitas:** Pizzas fracionadas sempre destacam a proporção exata (`1/2`, `1/3`, `1/4`) antes do nome de cada sabor.
3. **QR Code de Rastreabilidade:** Código escaneável pelo leitor de código de barras do empacotador para confirmar a expedição rápida.

---

## 6. Operação de Frente de Caixa e Ponto de Venda (PDV Balcão & Telefone)

O módulo de **Ponto de Venda (PDV)** em `apps/web-pizzaria/src/app/caixa/pdv` foi concebido para atendentes de balcão e operadores de teleatendimento. A interface prioriza digitação ultrarrápida, eliminando a dependência do mouse.

```text
┌─────────────────────────────────────────────────────────────┬─────────────────────────────────┐
│ [F2] Buscar Produtos | [F3] Buscar Cliente | Categoria: [▼] │ 🛒 RESUMO DO PEDIDO BALCÃO      │
├─────────────────────────────────────────────────────────────┼─────────────────────────────────┤
│ [Cardápio de Pizzas, Bebidas e Sobremesas com Fotos/Preços] │ 1x Pizza Grande (1/2 Cal/4Queij)│
│                                                             │    + Borda Catupiry    R$ 69,00 │
│ [🍕 Calabresa]    [🍕 Quatro Queijos]  [🍕 Margherita]     │ 1x Coca-Cola 2L        R$ 14,00 │
│ [🍕 Portuguesa]   [🍕 Frango Catupiry] [🍕 Pepperoni]       │ ------------------------------- │
│ [🥤 Coca-Cola 2L] [🥤 Guaraná 2L]      [🍺 Heineken 330ml]  │ Subtotal:              R$ 83,00 │
│                                                             │ Taxa Entrega:           R$ 0,00 │
│ Tipo: [🔘 Balcão]  [🔘 Retirada]  [🔘 Delivery (+R$ 8,00)]  │ TOTAL:                 R$ 83,00 │
│                                                             │ [F4] FINALIZAR PAGAMENTO        │
└─────────────────────────────────────────────────────────────┴─────────────────────────────────┘
```

### 6.1 Atalhos de Teclado de Alta Velocidade no PDV

| Tecla de Atalho | Função Operacional                | Comportamento no Sistema                                                                 |
| :-------------- | :-------------------------------- | :--------------------------------------------------------------------------------------- |
| <kbd>F2</kbd>   | **Buscar Produto no Catálogo**    | Posiciona e seleciona o texto na barra de busca de produtos instantaneamente.            |
| <kbd>F3</kbd>   | **Localizar Cliente / Telefone**  | Foca no campo de telefone; busca clientes cadastrados e preenche endereço para delivery. |
| <kbd>F4</kbd>   | **Abrir Modal de Pagamento**      | Abre a tela de recebimento (Dinheiro, Cartão, Pix) caso haja itens no carrinho.          |
| <kbd>F8</kbd>   | **Limpar / Resetar Pedido**       | Descarta o carrinho atual e zera os campos para um novo atendimento.                     |
| <kbd>Esc</kbd>  | **Fechar Modais / Cancelar Ação** | Fecha modais de fatiamento, pagamento ou impressão sem perder os itens digitados.        |

### 6.2 Montagem de Pedidos e Fracionamento no Caixa

1. **Seleção Rápida de Produto:** Ao clicar em um sabor de pizza ou teclar <kbd>Enter</kbd> na busca, o modal de montagem de pizza abre instantaneamente.
2. **Definição de Tamanho:** Escolha entre Broto (4F), Média (6F), Grande (8F) ou Família (12F).
3. **Divisão Meio a Meio:** Selecione a opção "Meio a Meio (2 Sabores)" e escolha o segundo sabor na lista suspensa com cálculo automático da regra do estabelecimento (`highest` ou `weighted_average`).
4. **Bordas Recheadas e Observações:** Inclusão de borda Catupiry/Cheddar/Chocolate e digitação de observações específicas que serão impressas na comanda da cozinha.
5. **Tipos de Atendimento:**
   - **Balcão:** Consumo no local ou retirada imediata (sem taxa de entrega).
   - **Retirada (Takeaway):** Cliente retira embalado no balcão no horário agendado.
   - **Delivery:** Exige preenchimento de endereço e adiciona automaticamente a taxa de entrega calculada.

### 6.3 Recebimento e Modalidades de Pagamento

Ao acionar <kbd>F4</kbd>, o operador define a modalidade de liquidação da venda:

- 💵 **Dinheiro:** O operador digita o valor recebido (`cashGiven`). O sistema calcula automaticamente o **Troco para o Cliente** em tempo real e exibe em tipografia verde de alto contraste.
- 💳 **Cartão de Débito / Crédito:** Seleção da maquineta física correspondente (ex: _"Stone Balcão 1"_, _"PagBank Balcão 2"_ ou _"Cielo Móvel 3"_).
- 📱 **Pix Balcão:** Apresentação do QR Code dinâmico na tela ou chave de transferência rápida para conferência no extrato.
- **Conclusão:** Ao clicar em **"Finalizar Pedido"**, o pedido é gravado no banco de dados, a comanda é transmitida instantaneamente via WebSocket para a tela do KDS da cozinha e o cupom de conferência do cliente é enviado para a impressora térmica.

---

## 7. Gestão Financeira de Caixa: Sangria, Suprimento e Fechamento Cego

A rotina de controle de caixa (`apps/web-pizzaria/src/app/caixa/fechamento`) protege o estabelecimento contra desvios, quebras de troco e discrepâncias financeiras entre turnos.

### 7.1 Abertura de Caixa e Fundo de Troco

No início de cada turno operacional (ex: 17h00 para o turno da noite), o operador inicia a sessão com o **Fundo Fixo de Troco** (ex: R\$ 200,00 em moedas e notas miúdas).

### 7.2 Movimentações de Turno (Sangria e Suprimento)

Durante a operação, o operador pode registrar movimentações com auditoria completa:

- **Sangria (Retirada de Segurança):** Retirada periódica do excesso de dinheiro em espécie da gaveta para o cofre da gerência.
  - _Campos Obrigatórios:_ Valor em R\$, Motivo detalhado (ex: _"Excesso de notas de R$ 50/100 para o cofre"_) e Nome do Operador Responsável.
- **Suprimento (Aporte de Troco):** Entrada emergencial de dinheiro na gaveta para atender à demanda de troco.
  - _Campos Obrigatórios:_ Valor em R\$, Justificativa (ex: _"Troca de cédulas no banco por R$ 100 em moedas de R$ 1 e R$ 0,50"_).

### 7.3 Fechamento Cego de Turno (_Blind Cash Count_)

Para evitar que operadores manipulem a contagem para maquiar faltas ou sobras, o sistema aplica o método de **Conferência Cega**:

1. O sistema **não revela** o total esperado em dinheiro antes da contagem física.
2. O operador retira as notas e moedas da gaveta, realiza a contagem física e digita o valor no campo **"Total Físico Contado na Gaveta (R$)"**.
3. Ao submeter, o sistema compara a contagem física com o total calculado pelo motor financeiro:
   $$\text{Saldo Esperado} = \text{Fundo Inicial} + \sum(\text{Vendas em Dinheiro}) + \sum(\text{Suprimentos}) - \sum(\text{Sangrias})$$
4. **Apuração de Divergência:**
   - 🟢 **Caixa Batido (Divergência = R\$ 0,00):** Contagem física idêntica ao saldo teórico.
   - 🟡 **Sobra de Caixa (Divergência Positiva):** Dinheiro em gaveta maior que as vendas registradas.
   - 🔴 **Quebra de Caixa (Divergência Negativa):** Dinheiro em gaveta menor que as vendas registradas.
5. **Reconciliação Multimodal:** O relatório final consolida:
   - Total em Dinheiro
   - Total em Cartão de Débito (conferido pelo lote do POS)
   - Total em Cartão de Crédito (conferido pelo lote do POS)
   - Total em Pix Instantâneo
   - Total de Pedidos Faturados e Ticket Médio do Turno

### 7.4 Conciliação Pix & Simulador de Webhook Bancário no Caixa (`/caixa`)

No painel principal de Gestão de Caixa ([apps/web-pizzaria/src/app/caixa/page.tsx](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/caixa/page.tsx)), a seção **"⚡ Conciliação Pix & Simulador de Webhook Bancário (Pedidos Online)"** (`data-testid="caixa-pending-pix-panel"`) monitora em tempo real todos os pedidos oriundos do cardápio digital que estão com status `pending_payment`:

- Permite que o operador de caixa valide ou simule a confirmação bancária clicando em **"⚡ Confirmar Pix (Webhook)"** (`data-testid="caixa-approve-pix-btn"`).
- Ao confirmar, o pedido é atualizado via BFF ([apps/web-pizzaria/src/app/api/orders/route.ts](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/api/orders/route.ts)) para `status = 'confirmed'` e `payment_status = 'paid'`, liberando a produção na cozinha e notificando instantaneamente a tela do consumidor.

---

## 8. Gestão de Cardápio e Disponibilidade em Tempo Real

A página `/cardapio/disponibilidade` permite à gerência e ao chefe de cozinha desativar itens do cardápio em **um clique** (_1-Click Pause_):

### 8.1 Cenários de Uso Crítico

- **Ruptura de Estoque:** Acabou a rúcula hidropônica fresca, a alcachofra ou o Catupiry original no meio do expediente de sábado à noite.
- **Sobrecarga de Forno:** Forno a lenha com fila excessiva de pizzas doces; pausa temporária na categoria de sobremesas.
- **Problema de Fornecedor:** Indisponibilidade de cerveja artesanal ou refrigerante em embalagem de 2 litros.

### 8.2 Propagação Reativa Imediata

Ao desativar um produto no interruptor (_toggle switch_) de disponibilidade:

1. O status `active = false` é persistido no banco de dados Supabase.
2. O canal WebSocket transmite a alteração instantaneamente.
3. O item fica **automaticamente indisponível** para seleção tanto no **PDV do Balcão** quanto na **Vitrine Online do Consumidor** (`web-client`).
4. Evita-se o cancelamento constrangedor de pedidos e o retrabalho do suporte ao cliente.
5. No início do dia seguinte, o operador pode clicar em **"Reativar Todos os Itens"** para restaurar o catálogo completo com um único toque.
