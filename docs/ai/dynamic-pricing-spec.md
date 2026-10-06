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

### 7.2. Migração SQL `00008_dynamic_pricing_and_peak_management.sql`

- Tabela `public.dynamic_pricing_configs`: Parâmetros de ociosidade, picos e modo de aprovação.
- Tabela `public.dynamic_pricing_events`: Log imutável e estado ativo de promoções e modulações.
- Coluna `products.min_cost_price`: Preço mínimo de custo para proteção de margem.

---

> 📄 **Documentos Relacionados**:
>
> - [Visão Geral da Arquitetura da Camada de IA](/docs/ai/architecture-overview.md)
> - [Especificação Técnica do Motor de OCR de Cardápios](/docs/ai/menu-ocr-spec.md)
> - [Formulação Matemática dos Algoritmos Preditivos de Estoque](/docs/ai/predictive-algorithms.md)
> - [Pipeline Autônomo de Auto-Cura (Self-Healing N3)](/docs/ai/self-healing-pipeline.md)
