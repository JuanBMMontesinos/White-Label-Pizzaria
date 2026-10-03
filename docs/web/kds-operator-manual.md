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

- **Status Abrangidos:** `received`, `confirmed`, `pending_payment`.
- **Significado:** Pedidos recém-chegados via aplicativo do cliente, marketplace ou balcão de vendas.
- **Ação Principal:** O pizzaiolo ou operador da bancada clica em **"🔥 Aceitar e Preparar"**.
- **Comportamento:** O pedido é movido instantaneamente para a coluna "Em Preparo / Forno", e o cliente visualiza a mudança no aplicativo em tempo real.

### 2.2 Coluna 2: Em Preparo / Forno (`preparing` - Borda Laranja)

- **Status Abrangidos:** `preparing`.
- **Significado:** A massa foi aberta, o molho San Marzano e os recheios foram dispostos, e a pizza está no forno a lenha/esteira.
- **Ação Principal:** Ao retirar a pizza do forno com a pá e fatiar na caixa, o operador clica em **"✅ Marcar como Pronto"**.
- **Comportamento:** O pedido é transferido para a expedição e o sistema pode acionar a notificação ao motoboy ou chamada de painel no balcão.

### 2.3 Coluna 3: Prontos / Expedição (`ready` - Borda Esmeralda)

- **Status Abrangidos:** `ready_for_pickup`.
- **Significado:** O pedido está embalado na caixa térmica com lacre inviolável, conferido com as bebidas e aguardando retirada pelo cliente ou entrega ao motoboy.
- **Ação Principal:** Ao entregar a bag térmica ao motoboy parceiro ou ao cliente no balcão, clica-se em **"🛵 Despachar Pedido"**.
- **Comportamento:** O pedido sai da fila ativa de produção da cozinha, registrando a métrica de tempo total de produção no dashboard executivo.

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

| Ação Operacional            | Toque em Tela                     | Tecla de Atalho                      | Descrição                                                 |
| :-------------------------- | :-------------------------------- | :----------------------------------- | :-------------------------------------------------------- |
| **Avançar Fase**            | Toque no botão grande (mín. 52px) | <kbd>Enter</kbd> / <kbd>Espaço</kbd> | Move o pedido selecionado para a próxima etapa            |
| **Voltar Etapa (Rollback)** | Botão `↩` no rodapé da comanda    | <kbd>Backspace</kbd>                 | Retorna o pedido caso tenha sido clicado por engano       |
| **Imprimir Cupom**          | Botão `🖨️ Imprimir` no card       | <kbd>P</kbd>                         | Abre o visualizador de comanda térmica 80mm/58mm          |
| **Simular Pedido de Teste** | Botão `+ Teste` no header         | <kbd>T</kbd>                         | Gera pedido de demonstração para testar áudio e impressão |
| **Alternar Unidade/Tenant** | Seletor de Tenant no topo         | <kbd>1</kbd> a <kbd>9</kbd>          | Alterna a visualização entre filiais da franquia          |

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
