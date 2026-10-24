# 📊 Formulação Matemática dos Algoritmos Preditivos de Estoque e Demanda

> **Classificação**: Especificação Matemática e Algorítmica  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Módulo**: `@pizzaria/ai-engine/stock-prediction`  
> **Versão**: 1.0 (Baseline de Produção)  
> **Última Atualização**: Outubro de 2026

---

## 📑 Sumário

1. [Visão Geral do Motor Preditivo de Estoque](#1-visão-geral-do-motor-preditivo-de-estoque)
2. [Formulação Matemática da Previsão de Demanda](#2-formulação-matemática-da-previsão-de-demanda)
   - 2.1 [Janela Histórica e Decaimento Temporal Ponderado (WMA)](#21-janela-histórica-e-decaimento-temporal-ponderado-wma)
   - 2.2 [Descontaminação de Fatores Exógenos Históricos](#22-descontaminação-de-fatores-exógenos-históricos)
   - 2.3 [Cálculo da Demanda Basal Normalizada](#23-cálculo-da-demanda-basal-normalizada)
   - 2.4 [Projeção Futura e Combinação de Multiplicadores](#24-projeção-futura-e-combinação-de-multiplicadores)
3. [Tratamento de Sazonalidade, Feriados e Condições Exógenas](#3-tratamento-de-sazonalidade-feriados-e-condições-exógenas)
   - 3.1 [Multiplicadores Canônicos por Dia da Semana](#31-multiplicadores-canônicos-por-dia-da-semana)
   - 3.2 [Fatores Climáticos e Eventos Esportivos](#32-fatores-climáticos-e-eventos-esportivos)
   - 3.3 [Tratamento de Feriados Nacionais e Datas Gastronômicas](#33-tratamento-de-feriados-nacionais-e-datas-gastronômicas)
4. [Bill of Materials (BOM) e Matriz de Consumo por Fatia de Pizza](#4-bill-of-materials-bom-e-matriz-de-consumo-por-fatia-de-pizza)
   - 4.1 [Constantes Físico-Químicas da Massa e Molho](#41-constantes-físico-químicas-da-massa-e-molho)
   - 4.2 [Matriz de Consumo por Tamanho e por Fatia](#42-matriz-de-consumo-por-tamanho-e-por-fatia)
   - 4.3 [Matriz de Recheios e Coberturas por Sabor](#43-matriz-de-recheios-e-coberturas-por-sabor)
5. [Reconciliação de Estoque, Margem de Segurança e Ponto de Reposição](#5-reconciliação-de-estoque-margem-de-segurança-e-ponto-de-reposição)
   - 5.1 [Fórmula do Estoque Alvo e Compra Recomendada](#51-fórmula-do-estoque-alvo-e-compra-recomendada)
   - 5.2 [Matriz de Classificação de Urgência](#52-matriz-de-classificação-de-urgência)
6. [Automação Operacional e Notificações WhatsApp](#6-automação-operacional-e-notificações-whatsapp)

---

## 1. Visão Geral do Motor Preditivo de Estoque

O motor preditivo de estoque implementado em [`packages/ai-engine/src/stock-prediction`](file:///d:/IAProjects/Pizzaria/packages/ai-engine/src/stock-prediction) resolve dois problemas críticos de qualquer operação gastronômica:

1. **Ruptura de Estoque (_Stockout_)**: Falta de farinha, queijo muçarela ou caixas durante o pico de vendas de sábado à noite, resultando em perda direta de faturamento e frustração do cliente.
2. **Desperdício e Custo de Carregamento (_Overstock_)**: Compra excessiva de ingredientes perecíveis (laticínios e embutidos frescos) que estragam ao longo da semana ou imobilizam capital de giro.

O motor analisa o histórico real de transações dos últimos 60 dias, isola distorções temporais e sazonais, projeta a curva de pedidos para o fim de semana subsequente e decompõe essa demanda em **quilos de farinha**, **quilos de muçarela**, **litros de molho** e **unidades de caixas de pizza**, gerando ordens de compra precisas.

---

## 2. Formulação Matemática da Previsão de Demanda

### 2.1. Janela Histórica e Decaimento Temporal Ponderado (WMA)

Seja $H = \{d_0, d_1, \dots, d_{N-1}\}$ o conjunto cronológico de vendas diárias dos últimos $N = 60$ dias da pizzaria (onde $d_{N-1}$ representa o dia mais recente).

Para dar maior relevância a tendências recentes de crescimento ou queda da loja sem ignorar a estabilidade histórica, cada dia $t \in [0, N-1]$ recebe um peso temporal $w(t)$ calculado por uma função afim de decaimento:

$$w(t) = 0.5 + 0.5 \times \left(\frac{t + 1}{N}\right)$$

Dessa forma:

- Para o dia mais antigo ($t = 0$): $w(0) = 0.5 + 0.5 \times \frac{1}{60} \approx 0.508$
- Para o dia mais recente ($t = N-1$): $w(N-1) = 0.5 + 0.5 \times \frac{60}{60} = 1.000$

> Os dias recentes possuem peso relativo **duas vezes superior** aos dias no início da janela de 60 dias.

### 2.2. Descontaminação de Fatores Exógenos Históricos

Se um sábado no passado teve vendas excepcionais devido a uma tempestade torrencial somada à final da Copa Libertadores, essa anomalia não pode distorcer a linha de base dos sábados comuns.

Para cada dia histórico $t$, a demanda bruta de pizzas $\text{totalPizzas}_t$ é descontaminada para isolar a sua **Demanda Basal Equivalente** ($\text{Base}_t$):

$$\text{Base}_t = \frac{\text{totalPizzas}_t}{M_{\text{dow}}(\text{dow}_t) \times M_{\text{rain}}(\text{isRainy}_t) \times M_{\text{soccer}}(\text{isSoccer}_t)}$$

Onde:

- $\text{dow}_t \in \{0, 1, \dots, 6\}$ é o dia da semana do registro histórico.
- $M_{\text{dow}}$ é o multiplicador intrínseco do dia da semana.
- $M_{\text{rain}} = 1.25$ se o registro histórico ocorreu sob chuva forte, caso contrário $1.00$.
- $M_{\text{soccer}} = 1.30$ se o registro coincidiu com jogo decisivo de futebol, caso contrário $1.00$.

### 2.3. Cálculo da Demanda Basal Normalizada

A **Demanda Basal Média Diária** da pizzaria ($\overline{D}$) é dada pela média móvel ponderada das demandas basais descontaminadas:

$$\overline{D} = \frac{\sum_{t=0}^{N-1} \text{Base}_t \cdot w(t)}{\sum_{t=0}^{N-1} w(t)}$$

Caso uma loja recém-inaugurada possua histórico insuficiente, o algoritmo adota como _cold start_ seguro $\overline{D} = 35.0$ pizzas/dia.

### 2.4. Projeção Futura e Combinação de Multiplicadores

Para cada dia futuro $d$ do horizonte de projeção (iniciando na próxima sexta-feira até o domingo subsequente, totalizando 7 dias no ciclo semanal), a demanda projetada de pizzas ($P_d$) é dada por:

$$M_{\text{combinado}}(d) = M_{\text{dow}}(d) \times M_{\text{weather}}(d) \times M_{\text{event}}(d)$$

$$P_d = \max\left(5, \; \text{round}\left(\overline{D} \times M_{\text{combinado}}(d)\right)\right)$$

A demanda total agregada para o fim de semana (Sexta, Sábado e Domingo) é dada por:

$$D_{\text{weekend}} = P_{\text{sexta}} + P_{\text{sábado}} + P_{\text{domingo}}$$

---

## 3. Tratamento de Sazonalidade, Feriados e Condições Exógenas

### 3.1. Multiplicadores Canônicos por Dia da Semana

A calibração do vetor $M_{\text{dow}}$ reflete o comportamento típico do consumidor de pizza brasileiro, onde o fim de semana concentra a maior fatia do faturamento semanal:

```mermaid
xychart-beta
    title "Curva de Sazonalidade Semanal da Pizzaria (Multiplicadores M_dow)"
    x-axis ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]
    y-axis "Multiplicador de Demanda" 0.0 --> 2.0
    bar [0.65, 0.70, 0.75, 0.85, 1.40, 1.80, 1.70]
```

| Dia da Semana     | Índice (`dow`) | Multiplicador $M_{\text{dow}}$ | Variação sobre a Média | Comportamento Operacional                                                  |
| :---------------- | :------------: | :----------------------------: | :--------------------: | :------------------------------------------------------------------------- |
| **Segunda-feira** |       1        |            **0,65**            |          -35%          | Dia de menor movimento; muitas lojas fecham para folga da equipe.          |
| **Terça-feira**   |       2        |            **0,70**            |          -30%          | Demanda lenta; ideal para promoções de pizzas tradicionais.                |
| **Quarta-feira**  |       3        |            **0,75**            |          -25%          | Leve aquecimento com transmissões do Campeonato Brasileiro.                |
| **Quinta-feira**  |       4        |            **0,85**            |          -15%          | Transição para o fim de semana; dia ideal para compras de insumos.         |
| **Sexta-feira**   |       5        |            **1,40**            |        **+40%**        | Início do pico semanal; grande fluxo de pedidos delivery a partir das 19h. |
| **Sábado**        |       6        |            **1,80**            |        **+80%**        | **Ápice operacional absoluto**; máxima capacidade de fornos e motoboys.    |
| **Domingo**       |       0        |            **1,70**            |        **+70%**        | Segundo maior dia; forte demanda familiar no início da noite (18h-21h).    |

### 3.2. Fatores Climáticos e Eventos Esportivos

O delivery de pizzaria é altamente sensível a fatores externos que incentivam o consumidor a permanecer em casa:

1. **Previsão de Chuva Forte / Clima Frio ($M\_{\text{rain}} = 1.25$)**:
   - Gera um incremento médio de **+25%** nos pedidos de delivery.
   - Compensado operacionalmente pelo aumento do tempo médio de entrega dos entregadores.
2. **Noites de Futebol Decisivo / Clássicos ($M\_{\text{soccer}} = 1.30$)**:
   - Finais de campeonato (Copa do Brasil, Libertadores) geram um salto de **+30%**, concentrado nos 45 minutos pré-jogo e no intervalo das partidas.
3. **Efeito Combinado Multiplicativo**:
   - Em um sábado chuvoso com final de campeonato:
     $$M_{\text{combinado}} = 1.80 \times 1.25 \times 1.30 = 2.925$$
   - Isso projeta quase o **triplo (+192.5%)** da demanda basal da loja, alertando o gestor a dobrar o estoque de segurança.

### 3.3. Tratamento de Feriados Nacionais e Datas Gastronômicas

| Data / Feriado                 | Regra de Substituição Algorítmica                 | Multiplicador Aplicado |
| :----------------------------- | :------------------------------------------------ | :--------------------: |
| **10 de Julho — Dia da Pizza** | Trata como o maior evento do ano na gastronomia   | **$M = 2.20$ (+120%)** |
| **Vésperas de Feriados**       | Adota o multiplicador de Sexta-feira ($M = 1.40$) |     **$M = 1.40$**     |
| **Feriados em Dias Úteis**     | Adota o multiplicador de Domingo ($M = 1.70$)     |     **$M = 1.70$**     |
| **Dia dos Namorados (12/Jun)** | Trata como sábado se cair em dia útil             |     **$M = 1.80$**     |
| **Dia das Mães (2º Dom/Maio)** | Incrementa o domingo tradicional em +20%          |     **$M = 2.04$**     |

---

## 4. Bill of Materials (BOM) e Matriz de Consumo por Fatia de Pizza

A conversão da demanda projetada em matéria-prima bruta segue a lista técnica de materiais (_Bill of Materials - BOM_), calibrada conforme as formulações gastronômicas em [`packages/ai-engine/src/stock-prediction/bom.ts`](file:///d:/IAProjects/Pizzaria/packages/ai-engine/src/stock-prediction/bom.ts).

### 4.1. Constantes Físico-Químicas da Massa e Molho

- **Taxa de Hidratação da Massa ($H$)**: 60% a 65%.
- **Razão de Farinha na Massa Crua (`DEFAULT_FLOUR_RATIO_IN_DOUGH`)**: **0,65 (65%)**.
  - 100g de farinha + 60ml de água + 5ml de azeite/sal $\approx$ 165g de massa fresca bruta.
  - Logo, a farinha representa exatamente $65\%$ da massa final boleada.
- **Densidade do Molho de Tomate Temperado (`DEFAULT_SAUCE_DENSITY_KG_PER_LITER`)**: **$1,0 \text{ kg/L}$**.
  - $100\text{g de molho} \equiv 0,10\text{ litros}$.

### 4.2. Matriz de Consumo por Tamanho e por Fatia

A tabela a seguir estabelece as quantidades canônicas consumidas por pizza inteira e a derivada exata consumida **por cada fatia**:

| Tamanho da Pizza      | Fatias | Massa Total (g) | Farinha de Trigo (g) | **Farinha / Fatia (g)** | Molho Total (g / L) | **Molho / Fatia (g)** | Muçarela Total (g) | **Muçarela / Fatia (g)** | Tipo de Caixa    |
| :-------------------- | :----: | :-------------: | :------------------: | :---------------------: | :-----------------: | :-------------------: | :----------------: | :----------------------: | :--------------- |
| **Broto**             |   4    |      175 g      |       113,75 g       |       **28,44 g**       |    50 g (0,05 L)    |      **12,50 g**      |       150 g        |       **37,50 g**        | 1x Caixa Broto   |
| **Média**             |   6    |      260 g      |       169,00 g       |       **28,17 g**       |   75 g (0,075 L)    |      **12,50 g**      |       225 g        |       **37,50 g**        | 1x Caixa Média   |
| **Grande**            |   8    |      350 g      |       227,50 g       |       **28,44 g**       |   100 g (0,10 L)    |      **12,50 g**      |       300 g        |       **37,50 g**        | 1x Caixa Grande  |
| **Gigante / Família** |   12   |      525 g      |       341,25 g       |       **28,44 g**       |   150 g (0,15 L)    |      **12,50 g**      |       450 g        |       **37,50 g**        | 1x Caixa Gigante |

> [!IMPORTANT]
> **Constância Métrica por Fatia**:  
> Independentemente do diâmetro da pizza, cada fatia consumida demanda exatamente:
>
> - **$\approx 28,4\text{ g}$ de Farinha de Trigo Especial**
> - **$12,5\text{ g}$ ($0,0125\text{ L}$) de Molho de Tomate San Marzano**
> - **$37,5\text{ g}$ de Queijo Muçarela Ralado** (respeitando a janela regulatória de 250g a 350g por pizza de 8 fatias).

### 4.3. Matriz de Recheios e Coberturas por Sabor

Para uma pizza padrão Grande (8 fatias), a cobertura específica de ingredientes nobres é computada conforme a distribuição de vendas:

| Sabor da Pizza             | Insumo Principal Mapeado                    | Gramas / Pizza Grande Inteira | **Gramas / Fatia** |
| :------------------------- | :------------------------------------------ | :---------------------------: | :----------------: |
| **Calabresa Especial**     | Linguiça Calabresa Defumada Fatiada         |             180 g             |    **22,50 g**     |
| **Bacon Crocante**         | Bacon Curado em Cubos                       |             100 g             |    **12,50 g**     |
| **Frango com Catupiry**    | Peito de Frango Desfiado Temperado          |             160 g             |    **20,00 g**     |
|                            | Requeijão Cremoso Original Catupiry         |             150 g             |    **18,75 g**     |
| **Margherita Verace**      | Tomates Frescos Fatiados + Manjericão       |             80 g              |    **10,00 g**     |
| **Quatro Queijos**         | Mix Nobre (Gorgonzola, Parmesão, Provolone) |             100 g             |    **12,50 g**     |
| **Parma com Rúcula**       | Presunto de Parma Curado Fatiado            |             120 g             |    **15,00 g**     |
| **Portuguesa Tradicional** | Presunto Cozido Picado + Ovos Cozidos       |             140 g             |    **17,50 g**     |

---

## 5. Reconciliação de Estoque, Margem de Segurança e Ponto de Reposição

A reconciliação é executada em [`packages/ai-engine/src/stock-prediction/inventory.ts`](file:///d:/IAProjects/Pizzaria/packages/ai-engine/src/stock-prediction/inventory.ts):

### 5.1. Fórmula do Estoque Alvo e Compra Recomendada

Para cada ingrediente $k \in \{\text{farinha}, \text{queijo}, \text{molho}, \text{caixas}, \dots\}$:

1. **Insumo Bruto Necessário ($R_k$)**: Quantidade requerida para produzir a demanda projetada do período.
2. **Buffer de Segurança Operacional ($\beta$)**: Margem percentual para absorver perdas de bancada e variações de pedidos (padrão: $\beta = 0.10$ a $0.15$, isto é, 10% a 15%).
3. **Estoque Alvo com Margem ($T_k$)**:
   $$T_k = R_k \times (1 + \beta)$$
4. **Déficit de Estoque ($\Delta_k$)**:
   $$\Delta_k = \max(0, \; T_k - S_k)$$
   onde $S_k$ é o estoque atual físico registrado no sistema.
5. **Compra Recomendada ($Q_k$)**:
   $$Q_k = \text{roundCeil}(\Delta_k)$$

### 5.2. Matriz de Classificação de Urgência

Cada item de estoque recebe um status de prioridade:

```mermaid
flowchart TD
    CheckStock{"S_k < 0.80 * R_k ?"}
    CheckStock -->|Sim| Critical["🚨 CRITICAL<br/>Estoque cobre menos de 80% do consumo bruto.<br/>Risco iminente de ruptura."]
    CheckStock -->|Não| CheckBuffer{"S_k < T_k ?"}
    CheckBuffer -->|Sim| Warning["⚠️ WARNING<br/>Estoque cobre o consumo bruto, mas invade a margem de segurança."]
    CheckBuffer -->|Não| Adequate["✅ ADEQUATE<br/>Estoque cobre a demanda projetada + margem de segurança."]
```

| Nível de Urgência | Condição Matemática             | Impacto Operacional                                                      | Ação do Sistema                                                |
| :---------------- | :------------------------------ | :----------------------------------------------------------------------- | :------------------------------------------------------------- |
| **`CRITICAL`**    | $S_k < 0.80 \times R_k$         | A pizzaria não terá insumo para atender a noite de sábado.               | Destaque vermelho e notificação de compra urgente no WhatsApp. |
| **`WARNING`**     | $0.80 \times R_k \le S_k < T_k$ | O estoque atende a demanda média, mas qualquer chuva esgotará o produto. | Destaque amarelo e sugestão de compra de lote de segurança.    |
| **`ADEQUATE`**    | $S_k \ge T_k$                   | Estoque confortável com cobertura superior a 110% da projeção.           | Status verde; nenhuma compra imediata necessária.              |

---

## 6. Automação Operacional e Notificações WhatsApp

Nas noites de quinta-feira às 08:00 (via Cron Job [`StockPredictionJob`](file:///d:/IAProjects/Pizzaria/apps/backend-api/src/modules/stock/jobs/stock-prediction.job.ts)), o pipeline gera o relatório executivo e formata o payload para o mensageiro instantâneo do gerente de compras:

```text
🍕 *PREVISÃO DE ESTOQUE & COMPRAS — FIM DE SEMANA*
📅 Período: Fim de Semana (10/10 a 12/10)
🎯 Demanda Projetada: 148 pizzas (Pico: Sábado c/ 62 pizzas)

🚨 *ITENS CRÍTICOS PARA COMPRA:*
• *Queijo Muçarela*: Atual 25.0 kg | Necessário 44.4 kg ➔ 🛒 *COMPRAR 23.8 kg*
• *Farinha de Trigo*: Atual 30.0 kg | Necessário 33.7 kg ➔ 🛒 *COMPRAR 7.1 kg*
• *Caixas de Pizza G*: Atual 60 un | Necessário 96 un ➔ 🛒 *COMPRAR 45 un*

⚠️ *AVISOS DE SEGURANÇA:*
• Previsão de Chuva na Sexta-feira (+25% de delivery considerado).
• Final de Campeonato no Domingo (+30% nos pedidos das 19h às 21h).

_Gerado automaticamente pelo Motor Preditivo de IA White-Label_
```

---

## 7. Ciclo de Vida Operacional do Estoque (Fases 1, 2 e 3)

Para fechar o elo entre a **previsão algorítmica** gerada pelo motor WMA e a **execução operacional física** no salão e cozinha da pizzaria, foi implementada uma arquitetura modular de reabastecimento em três fases complementares, assegurando rastreabilidade contábil e eliminação de rupturas.

```mermaid
flowchart TD
    AI["🤖 Motor WMA de Predição<br/>(Déficit de Insumos Δk)"] --> UI["🖥️ Painel de Estoque IA<br/>(/estoque)"]

    UI -->|Opção 1: Granular| F1["1️⃣ Entrada Manual / Balanço<br/>(StockEntryModal)"]
    UI -->|Opção 2: Alta Agilidade| F2["2️⃣ Recebimento em Lote<br/>(BatchReceiveModal)"]
    UI -->|Opção 3: Automação Fiscal| F3["3️⃣ Importação de XML NF-e<br/>(NfeImportModal)"]

    F1 --> Ledger["📚 Livro-Razão Imutável<br/>(public.inventory_movements)"]
    F2 --> Ledger
    F3 --> NFeTable["📑 Registro Fiscal Anti-Duplicidade<br/>(public.nfe_imports)"]
    NFeTable --> Ledger

    Ledger --> Stock["📦 Saldo Consolidado em Tempo Real<br/>(public.inventory_items.current_stock)"]
    Stock -.->|Retroalimentação| AI
```

### 7.1. Fase 1: Livro-Razão Imutável (Ledger) e Entrada Manual

- **Estrutura de Auditoria (`public.inventory_movements`)**:
  - Toda e qualquer alteração de saldo gera uma linha imutável no ledger contendo `quantity_change` ($\Delta$), `resulting_balance`, `movement_type` (`purchase`, `adjustment`, `loss`, `nfe_import`), motivo textual, custo unitário e operador responsável (`performed_by`).
  - O saldo em `public.inventory_items.current_stock` é atualizado atomicamente na mesma transação.
- **Entrada Manual e Contagem Física ([`StockEntryModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/stock/StockEntryModal.tsx))**:
  - Suporta três modos operacionais: `+ Compra Realizada`, `= Ajuste por Balanço Físico` e `- Perda ou Descarte`.
  - **Chip Inteligente de Déficit**: Ao abrir o modal para um insumo com déficit projetado pela IA, um chip no topo exibe `Preencher déficit previsto (+X un)`. Um clique preenche automaticamente a quantidade exata recomendada pelo motor WMA.
- **Histórico e Rastreabilidade ([`StockHistoryModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/stock/StockHistoryModal.tsx))**:
  - Modal com linha do tempo completa de entradas, saídas e ajustes, permitindo conferência de perdas e auditoria de compras.

### 7.2. Fase 2: Recebimento de Compras em Lote com 1 Clique

- **Checklist Pré-Preenchido ([`BatchReceiveModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/stock/BatchReceiveModal.tsx))**:
  - Quando as compras semanais chegam à pizzaria, o gestor clica no botão de cabeçalho `[📦 Receber Compras Previstas]`.
  - O sistema filtra automaticamente todos os insumos que apresentavam déficit ($\Delta_k > 0$) e os apresenta em uma lista com caixas de seleção ativas e quantidades sugeridas.
  - O operador pode desmarcar itens não entregues pelo fornecedor ou ajustar quantidades pontuais que vieram a maior ou menor.
- **Processamento em Lote Atômico**:
  - O endpoint `/api/v1/stock/movements/batch` persiste todas as movimentações no livro-razão e atualiza todos os saldos em lote, convertendo o status de urgência dos itens de `CRITICAL` ou `WARNING` para `ADEQUATE` em milissegundos.

### 7.3. Fase 3: Ingestão Automatizada de NF-e da SEFAZ (Modelo 55/65)

- **Parser XML Sem Dependências Pesadas ([`nfe-parser.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/nfe-parser.ts))**:
  - Extrai os metadados fiscais obrigatórios: Chave de Acesso (44 dígitos), Número da Nota, Série, Data de Emissão, CNPJ e Razão Social do Fornecedor, valor total e itens discriminados (`<det>`).
- **Motor Heurístico de "De-Para" de Insumos**:
  - Algoritmo que correlaciona descrições livres das notas fiscais dos fornecedores (ex: `"QUEIJO MUSSARELA BARRA 4KG"`, `"FARINHA DE TRIGO TIPO 1 25KG"`, `"CAIXA PIZZA OITAVADA G"`) com os insumos canônicos da pizzaria (`mozzarella_kg`, `flour_kg`, `box_large`), calculando uma pontuação de confiança de correspondência (0 a 100%).
  - Permite revisão e reatribuição via seletor dropdown pelo operador antes da ingestão.
- **Defesa Anti-Duplicidade Fiscal**:
  - A tabela `public.nfe_imports` possui chave única combinada `(tenant_id, nfe_key)`.
  - Se a mesma nota fiscal eletrônica for importada novamente (seja por engano ou por outro colaborador), o sistema detecta a duplicidade na checagem prévia, exibindo um banner de bloqueio e desabilitando o botão de confirmação.
- **Sincronização de Custo Médio Unitário**:
  - O valor unitário apurado na nota fiscal é automaticamente registrado como `unit_cost` no item de estoque, garantindo que o CMV e a precificação dinâmica trabalhem sempre com custos reais de aquisição.
- **Ambiente de Testes com XML Canônico**:
  - O modal disponibiliza o botão `Testar com XML de Exemplo (SEFAZ)`, que carrega uma nota fiscal completa simulando fornecedores reais para demonstração ou validação local.

---

> 📄 **Documentos Relacionados**:
>
> - [Dicionário do Banco de Dados](/docs/database-dictionary.md)
> - [Diagrama ERD do Banco de Dados](/docs/database/erd-diagram.md)
> - [Visão Geral da Arquitetura da Camada de IA](/docs/ai/architecture-overview.md)
> - [Especificação Técnica do Motor de OCR de Cardápios](/docs/ai/menu-ocr-spec.md)
> - [Pipeline Autônomo de Auto-Cura (Self-Healing N3)](/docs/ai/self-healing-pipeline.md)
