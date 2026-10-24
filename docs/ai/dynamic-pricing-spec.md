# ⚡ Especificação do Motor de Precificação Dinâmica e Modulação de Picos

> **Classificação**: Especificação Técnica e Regras de Negócio de IA  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Módulo**: `@pizzaria/ai-engine/dynamic-pricing`  
> **Versão**: 1.0 (Baseline de Produção)  
> **Última Atualização**: Outubro de 2026

---

## 📑 Sumário

1. [Visão Geral e Objetivos do Módulo](#1-visão-geral-e-objetivos-do-módulo)
2. [Arquitetura de Estados de Congestionamento da Cozinha](#2-arquitetura-de-estados-de-congestionamento-da-cozinha)
3. [Motor de Detecção de Ociosidade (_Idle Capacity Engine_)](#3-motor-de-detecção-de-ociosidade-idle-capacity-engine)
   - 3.1 [Condições de Disparo da Promoção Relâmpago](#31-condições-de-disparo-da-promoção-relâmpago)
   - 3.2 [Campanha de Push Notificação por Raio Geográfico](#32-campanha-de-push-notificação-por-raio-geográfico)
4. [Motor de Modulação de Picos Extremos (_Peak Modulator_)](#4-motor-de-modulação-de-picos-extremos-peak-modulator)
   - 4.1 [Gatilhos de Sobrecarga e Mecanismos de Defesa](#41-gatilhos-de-sobrecarga-e-mecanismos-de-defesa)
   - 4.2 [Recuperação Gradual (_Peak Recovery_)](#42-recuperação-gradual-peak-recovery)
5. [Guardrails de Proteção de Margem (_Floor Price Guardrail_)](#5-guardrails-de-proteção-de-margem-floor-price-guardrail)
6. [Modos de Operação: Automático vs. Aprovação do Gerente](#6-modos-de-operação-automático-vs-aprovação-do-gerente)
7. [Contratos de API e Estrutura de Banco de Dados](#7-contratos-de-api-e-estrutura-de-banco-de-dados)
8. [Integração Ponta a Ponta com o Cardápio do Cliente (Storefront Realtime)](#8-integração-ponta-a-ponta-com-o-cardápio-do-cliente-storefront-realtime)
   - 8.1 [Ciclo de Disparo Operacional (Dashboard web-pizzaria)](#81-ciclo-de-disparo-operacional-dashboard-web-pizzaria)
   - 8.2 [Consumo e Aplicação no Storefront (web-client)](#82-consumo-e-aplicação-no-storefront-web-client)
   - 8.3 [Proteção de Margem e Normalização Fonética de Sabores](#83-proteção-de-margem-e-normalização-fonética-de-sabores)
   - 8.4 [Sincronização em Tempo Real (Zero-F5) e Countdown TTL](#84-sincronização-em-tempo-real-zero-f5-e-countdown-ttl)

---

## 1. Visão Geral e Objetivos do Módulo

O módulo de **Precificação Dinâmica e Modulação de Capacidade** opera como um balanceador inteligente de demanda para as pizzarias da rede. Ele atua em dois extremos operacionais opostos:

1. **Horários e Dias Ociosos (ex: Terças e Quartas, 18h às 19h15)**:
   - Fornos e pizzaiolos subutilizados geram custos fixos ociosos.
   - O motor identifica a capacidade ociosa e ativa **Promoções Relâmpago (Flash Sales)** temporárias (ex: 15% de desconto em pizzas tradicionais de alto giro como Calabresa e Margherita), disparando notificações push para clientes próximos (raio de 3 km).
2. **Picos Extremos de Congestionamento (ex: Sábados das 20h às 22h)**:
   - Cozinha saturada com mais de 15 pizzas simultâneas nos fornos ou filas superiores a 50 minutos ameaça o SLA de entrega.
   - O motor modula a demanda aumentando a estimativa visual de espera no cardápio web/app e aplicando uma sobretaxa temporária de conveniência no frete para desacelerar novos pedidos até a recuperação da cozinha.

---

## 2. Arquitetura de Estados de Congestionamento da Cozinha

A cozinha opera em uma máquina de estados finita de congestionamento calculada a cada 5 minutos:

```mermaid
stateDiagram-v2
    [*] --> IDLE: Utilização < 20%
    IDLE --> OPTIMAL: Utilização 20% a 75%
    OPTIMAL --> HEAVY: Utilização 75% a 100%
    HEAVY --> PEAK_EXTREME: Forno > 15 pedidos OU Espera > 50 min
    PEAK_EXTREME --> RECOVERING: Espera < 25 min & Forno <= 10
    RECOVERING --> OPTIMAL: Fila normalizada
```

| Nível de Congestionamento | Condição Operacional                                            | Ação do Motor de Precificação                                                               |
| :------------------------ | :-------------------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| **`IDLE`**                | Utilização da cozinha $< 20\%$ da capacidade nominal            | Avalia elegibilidade temporal e dispara Flash Sale (15% OFF).                               |
| **`OPTIMAL`**             | Utilização entre $20\%$ e $75\%$                                | Operação nominal. Preços de tabela sem modulação.                                           |
| **`HEAVY`**               | Utilização entre $75\%$ e $100\%$                               | Alerta preventivo na tela do operador KDS.                                                  |
| **`PEAK_EXTREME`**        | $> 15$ pizzas no forno **OU** tempo de espera $> 50\text{ min}$ | Modulação defensiva: +15 min no tempo estimado e sobretaxa de entrega ($+\text{R\$} 2,00$). |
| **`RECOVERING`**          | Tempo de espera recua para $< 25\text{ min}$                    | Desativa sobretaxa e restaura estimativas normais de entrega.                               |

---

## 3. Motor de Detecção de Ociosidade (_Idle Capacity Engine_)

Implementado em [`packages/ai-engine/src/dynamic-pricing/idle-detector.ts`](file:///d:/IAProjects/Pizzaria/packages/ai-engine/src/dynamic-pricing/idle-detector.ts):

### 3.1. Condições de Disparo da Promoção Relâmpago

Para que uma promoção relâmpago seja gerada, todas as seguintes condições devem ser satisfeitas simultaneamente:

1. **Janela Temporal Elegível**:
   - Terça-feira (`dayOfWeek = 2`) ou Quarta-feira (`dayOfWeek = 3`).
   - Ou horário de início de turno (18:00 às 19:15) em qualquer dia útil.
2. **Utilização Crítica**:
   $$\text{Taxa de Utilização} = \frac{\text{currentPendingOrders}}{\text{nominalCapacityPerHour}} < 0.20 \quad (20\%)$$
3. **Sem Promoção Ativa Concomitante**: Não pode haver outra campanha relâmpago em andamento no mesmo tenant.

### 3.2. Campanha de Push Notificação por Raio Geográfico

Quando a promoção é ativada (modo automático ou após clique do gerente), o despachador ([`push-dispatcher.ts`](file:///d:/IAProjects/Pizzaria/packages/ai-engine/src/dynamic-pricing/push-dispatcher.ts)) gera o payload direcionado:

```json
{
  "title": "🍕 Promoção Relâmpago de Fornada: 15% OFF!",
  "body": "Pizzas de Calabresa e Marguerita com desconto especial pelos próximos 45 minutos. Peça agora!",
  "targetRadiusKm": 3.0,
  "data": {
    "campaignType": "FLASH_SALE_IDLE",
    "discountPercent": "15",
    "targetFlavors": "Calabresa,Marguerita",
    "durationMinutes": "45"
  }
}
```

---

## 4. Motor de Modulação de Picos Extremos (_Peak Modulator_)

Implementado em [`packages/ai-engine/src/dynamic-pricing/peak-modulator.ts`](file:///d:/IAProjects/Pizzaria/packages/ai-engine/src/dynamic-pricing/peak-modulator.ts):

### 4.1. Gatilhos de Sobrecarga e Mecanismos de Defesa

Quando o volume de comanda supera a capacidade física dos fornos:

- **Gatilho**: $\text{ordersInOven} > 15$ **OU** $\text{estimatedWaitMinutes} > 50$.
- **Mecanismos Aplicados**:
  1. **Ajuste de Tempo Exibido**: Soma $+15\text{ minutos}$ na estimativa de entrega exibida na vitrine web e app, gerenciando a expectativa do cliente.
  2. **Sobretaxa de Entrega Temporária**: Aplica acréscimo de $\text{R\$} 2,00$ no frete (`peak_delivery_surcharge`) para desincentivar pedidos de baixo valor e priorizar pedidos de maior margem.
  3. **Banner Informativo**: Exibe aviso suave no cabeçalho do cardápio: _"Alta demanda de pedidos nesta noite. Nossos fornos estão a todo vapor!"_.

### 4.2. Recuperação Gradual (_Peak Recovery_)

Quando a fila de espera cai abaixo do limiar de segurança de $25\text{ minutos}$ e os fornos operam com $\le 10$ pizzas simultâneas, o evento é marcado como `RESOLVED`, revogando a sobretaxa e normalizando o tempo de entrega sem intervenção manual.

---

## 5. Guardrails de Proteção de Margem (_Floor Price Guardrail_)

Implementado em [`packages/ai-engine/src/dynamic-pricing/guardrails.ts`](file:///d:/IAProjects/Pizzaria/packages/ai-engine/src/dynamic-pricing/guardrails.ts):

Para proteger o fluxo de caixa do restaurante, **nenhum desconto pode reduzir o preço de venda abaixo do custo unitário do produto** (`min_cost_price` registrado na tabela `products`):

$$\text{Preço Calculado} = \text{basePrice} \times \left(1 - \frac{\text{discountPercent}}{100}\right)$$

$$\text{Preço Final} = \max(\text{minCostPrice}, \; \text{Preço Calculado})$$

Se o desconto padrão de 15% fizesse uma pizza de R$ 50,00 com custo de R$ 45,00 cair para R$ 42,50, o guardrail trava o preço em **R$ 45,00**, informando `floorPriceEnforced: true` no retorno da API.

---

## 6. Modos de Operação: Automático vs. Aprovação do Gerente

Configurável por tenant via coluna `promotion_mode` na tabela `dynamic_pricing_configs`:

1. **`AUTOMATIC`**:
   - A promoção relâmpago é ativada instantaneamente pelo cron job ou serviço de telemetria da cozinha.
   - Ideal para pizzarias com equipe enxuta que buscam automação 100% autônoma.
2. **`MANAGER_APPROVAL`**:
   - O evento é criado com status `PENDING_APPROVAL`.
   - Um alerta visual pisca no painel do operador ([`apps/web-pizzaria/src/app/(dashboard)/precificacao/page.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/%28dashboard%29/precificacao/page.tsx)).
   - O gerente pode clicar em **"Aprovar Promoção Relâmpago"** ou **"Rejeitar"**.

---

## 7. Contratos de API e Estrutura de Banco de Dados

### 7.1. Rotas no Backend Fastify

- **`POST /api/v1/pricing/evaluate`**: Avalia o estado em tempo real da cozinha e retorna decisões de precificação dinâmica.
- **`GET /api/v1/pricing/config`**: Retorna os parâmetros de capacidade, thresholds e descontos do tenant.
- **`POST /api/v1/pricing/config`**: Atualiza as configurações de precificação do tenant.
- **`GET /api/v1/pricing/events`**: Consulta o histórico de promoções relâmpago e eventos de pico.

### 7.2. Migração SQL `00008_dynamic_pricing_and_peak_management.sql` e `00012_dynamic_pricing_storefront_integration.sql`

- Tabela `public.dynamic_pricing_configs`: Parâmetros de ociosidade, picos e modo de aprovação.
- Tabela `public.dynamic_pricing_events`: Log imutável e estado ativo de promoções e modulações.
- Coluna `products.min_cost_price`: Preço mínimo de custo para proteção de margem.
- Políticas RLS de leitura pública para eventos ativos e configs (`00012_dynamic_pricing_storefront_integration.sql`).
- Publicação `supabase_realtime` com suporte nativo às tabelas `dynamic_pricing_events` e `dynamic_pricing_configs`.

---

## 8. Integração Ponta a Ponta com o Cardápio do Cliente (Storefront Realtime)

A precificação dinâmica e modulação de picos conecta diretamente a operação da cozinha ao portal de vendas do cliente final (`apps/web-client`):

```mermaid
flowchart LR
    KDS[KDS & Cozinha] --> Engine[Motor de IA / Ociosidade]
    Engine --> Admin[Painel Precificação web-pizzaria]
    Admin -->|Publicar / Ativar| DB[(dynamic_pricing_events)]
    Admin -->|Broadcast WebSocket| RT[Supabase Realtime]
    RT -->|catalog:tenantId:updates| Client[Storefront web-client]
    DB -->|Server Query| Client
    Client --> Badges[Banners, Badges De/Por & Surcharge]
```

### 8.1 Ciclo de Disparo Operacional (Dashboard `web-pizzaria`)

Implementado em [`apps/web-pizzaria/src/lib/pricing-service.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/pricing-service.ts) e gerenciado na tela [`apps/web-pizzaria/src/app/(dashboard)/precificacao/page.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/%28dashboard%29/precificacao/page.tsx):

1. **Leitura de Telemetria da Cozinha em Tempo Real**:
   - A tela realiza polling a cada 5 segundos nas comandas ativas do KDS (`orders` com status `received`, `preparing`, etc.).
   - Permite alternar entre o modo ao vivo real e o simulador de cenários de estresse.
2. **Ativação e Publicação**:
   - O gestor pode publicar eventos de **Promoção Relâmpago** (`FLASH_SALE_IDLE`) ou **Modulação de Pico** (`PEAK_MODULATION`).
   - A ativação encerra qualquer evento ativo anterior (`status = 'RESOLVED'`), persiste o novo evento com `status = 'ACTIVE'`, grava o snapshot métrico e emite um broadcast WebSocket no canal `catalog:${tenantId}:updates` com evento `PRICING_STATE_UPDATED`.
3. **Restauração e Normalização**:
   - Ao clicar em _"Restaurar Preços Normais"_, o evento ativo é finalizado (`status = 'RESOLVED'`), disparando broadcast imediato para restaurar os preços de tabela nos navegadores dos clientes conectados.
4. **Edição de Preço de Custo (Floor Price)**:
   - O gestor pode visualizar e ajustar o `min_cost_price` de qualquer pizza diretamente no dashboard de precificação com persistência atômica no Supabase.

### 8.2 Consumo e Aplicação no Storefront (`web-client`)

Implementado em [`apps/web-client/src/lib/catalog.ts`](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/catalog.ts) e [`apps/web-client/src/lib/dynamic-pricing-client.ts`](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/dynamic-pricing-client.ts):

1. **Consulta Server-Side (`getTenantCatalog`)**:
   - Ao renderizar o cardápio, a aplicação busca o evento ativo de maior prioridade em `public.dynamic_pricing_events` filtrando por `tenant_id`, `status = 'ACTIVE'` e validando se `expires_at > now()`.
   - Popula a propriedade `activeDynamicPricing` no objeto `TenantInfo`.
2. **Transformação Funcional Pura (`applyDynamicPricingToCatalog`)**:
   - Avalia cada produto do catálogo. Se o produto estiver na lista de sabores alvo (`idle_target_flavors`) de uma promoção relâmpago válida:
     - Calcula o preço promocional com base no `discount_percent`.
     - Submete o valor ao guardrail `enforceFloorPrice(product.basePrice, discountPercent, product.minCostPrice)`.
     - Injeta no produto as propriedades:
       - `originalPrice`: Preço cheio de tabela original.
       - `discountPercent`: Percentual real aplicado após guardrail de piso.
       - `savingsAmount`: Economia em Reais (`R$`).
       - `floorPriceEnforced`: Flag booleana indicando se o piso de custo atuou.
       - `isFlashSale: true`: Flag para acionamento de badges e componentes visuais.

### 8.3 Proteção de Margem e Normalização Fonética de Sabores

1. **Floor Price Guardrail no Cliente**:
   - Mesmo que a promoção conceda 20% ou 30% de desconto, o preço de venda da pizza nunca viola seu `min_cost_price`.
   - O cálculo garante precisão centesimal (`Math.round(... * 100) / 100`).
2. **Normalização Fonética e de Grafia (`normalizeFlavorToken`)**:
   - Cardápios de pizzarias frequentemente alternam entre ortografia italiana e aportuguesada (ex: `Marguerita` vs `Margherita` vs `Margarita`).
   - A função `normalizeFlavorToken` remove acentuações (`NFD`), converte para minúsculas e mapeia aliases fonéticos canônicos, garantindo correspondência exata de produtos e sabores independentemente do cadastro.

### 8.4 Sincronização em Tempo Real (Zero-F5) e Countdown TTL

1. **Canal Realtime `catalog:${tenant.id}:updates`**:
   - O componente [`StorefrontClient.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-client/src/components/StorefrontClient.tsx) assina o canal WebSocket de atualizações de catálogo.
   - Ao receber `PRICING_STATE_UPDATED` ou `ITEM_UPDATED`, aciona `router.refresh()` do Next.js App Router, atualizando os preços e banners em segundo plano sem perder o estado de navegação do usuário.
2. **Contador Regressivo Visual (TTL Countdown)**:
   - Para promoções relâmpago (`FLASH_SALE_IDLE`), o banner calcula dinamicamente o tempo restante até `expires_at`.
   - Exibe cronômetro animado no formato `MM:SS`. Ao atingir `00:00`, a promoção se auto-encerra no navegador e aciona `router.refresh()`.
3. **Consistência Ponta a Ponta**:
   - **Cardápio (`ProductCard`)**: Badges `⚡ -{discountPercent}% OFF • Relâmpago` e bloco De/Por com economia calculada.
   - **Montador de Pizza (`PizzaBuilderModal`)**: Cálculo de desconto proporcional nas frações selecionadas que contêm sabores promocionais.
   - **Carrinho (`CartDrawer`)**: Exibição de preço riscado, economia total e linha de taxa de pico destacada quando houver sobretaxa.
   - **Checkout (`/checkout`)**: Adição automática da sobretaxa de conveniência (`+R$ 2,00`) no frete durante picos extremos com banner explicativo de alta demanda.

---

> 📄 **Documentos Relacionados**:
>
> - [Visão Geral da Arquitetura da Camada de IA](/docs/ai/architecture-overview.md)
> - [Especificação Técnica do Motor de OCR de Cardápios](/docs/ai/menu-ocr-spec.md)
> - [Formulação Matemática dos Algoritmos Preditivos de Estoque](/docs/ai/predictive-algorithms.md)
> - [Pipeline Autônomo de Auto-Cura (Self-Healing N3)](/docs/ai/self-healing-pipeline.md)
