# 🤖 Central de Documentação de Inteligência Artificial — Pizzaria White-Label

> **Classificação**: Índice Mestre da Camada de Inteligência Artificial  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Pacote**: [`@pizzaria/ai-engine`](file:///d:/IAProjects/Pizzaria/packages/ai-engine)  
> **Versão**: 1.0 (Baseline de Produção)  
> **Última Atualização**: Outubro de 2026

---

## 📑 Visão Geral

A camada de Inteligência Artificial da plataforma **Pizzaria White-Label** combina visão computacional multimodal, modelagem preditiva de demanda, precificação dinâmica em tempo real e automação autônoma de confiabilidade (_Self-Healing_).

Toda a engenharia foi construída sobre o SDK oficial `@google/genai` (Google Gemini 1.5 Flash, Pro e 2.5 Flash), garantindo contratos tipados estritos via Zod (`responseSchema`), proteção multicamada contra Prompt Injection, rotação de credenciais e tolerância a falhas com Circuit Breaker.

---

## 🧭 Mapa da Documentação Técnica

| Documento Técnico                                                                                                 | Escopo & Descrição                                                                                                                                                                                                               | Tecnologias Chave                                                   |
| :---------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------ |
| 🏛️ [**Visão Geral da Arquitetura**](file:///d:/IAProjects/Pizzaria/docs/ai/architecture-overview.md)              | Diagrama de arquitetura da camada de IA, custos por token, tempos de resposta (p50/p95/p99), limites de quota, Circuit Breaker e rotação de credenciais.                                                                         | Gemini 1.5 Flash/Pro, Zod, KeyManager, CircuitBreaker               |
| 📷 [**Especificação de Menu OCR**](file:///d:/IAProjects/Pizzaria/docs/ai/menu-ocr-spec.md)                       | Visão computacional multimodal para extração de cardápios físicos (1 a 5 fotos), pré-processamento de contraste (CLAHE/Sauvola) e matriz de acurácia.                                                                            | Gemini Vision, Base64, CLAHE, Schemas Zod                           |
| 📊 [**Algoritmos Preditivos de Estoque**](file:///d:/IAProjects/Pizzaria/docs/ai/predictive-algorithms.md)        | Formulação matemática da Média Móvel Ponderada (WMA), descontaminação de chuva/jogos, sazonalidade e Bill of Materials (BOM) por fatia.                                                                                          | WMA, BOM Canônico, Safety Stock, WhatsApp API                       |
| ⚡ [**Precificação Dinâmica & Picos**](file:///d:/IAProjects/Pizzaria/docs/ai/dynamic-pricing-spec.md)            | Detecção de capacidade ociosa em terças/quartas, promoções relâmpago (Flash Sales 15% OFF), modulação de pico e guardrail de custo mínimo.                                                                                       | FSM de Cozinha, Guardrails, Push Geo-radius                         |
| 🍕 [**Agente de Pedidos Autônomo (Luigi)**](file:///d:/IAProjects/Pizzaria/docs/ai/order-agent-spec.md)           | Atendente virtual conversacional multi-tenant com LangGraph para WhatsApp/Telegram, ferramentas determinísticas (zero alucinação), provisionamento obrigatório (`user_id NOT NULL`) e acionamento instantâneo do KDS da cozinha. | LangGraph, LangChain Core, Gemini 1.5 Flash, Supabase Realtime, KDS |
| 🛠️ [**Pipeline de Auto-Cura (Self-Healing N3)**](file:///d:/IAProjects/Pizzaria/docs/ai/self-healing-pipeline.md) | Ciclo de vida completo de um incidente em produção: captura de stack trace, triagem, deduplicação SHA-256, síntese de patch e PR automático.                                                                                     | Fastify Webhook, GitHub Actions, Vitest, Gemini 2.5                 |

---

## 🚀 Como Executar e Testar os Módulos de IA

```bash
# 1. Compilar o pacote da camada de IA
pnpm --filter @pizzaria/ai-engine build

# 2. Executar suíte de testes unitários do motor de IA
pnpm --filter @pizzaria/ai-engine test

# 3. Simular o pipeline autônomo de auto-cura (Modo Dry-Run)
pnpm ai:self-heal --dry-run=true

# 4. Validar linter e formatação da documentação
npx prettier --check "docs/ai/**/*.md"
```

---

> 📄 **Documentos Relacionados**:
>
> - [Modelo C4 de Arquitetura da Plataforma](/docs/architecture/c4-model.md)
> - [Dicionário de Banco de Dados & Políticas RLS](/docs/database-dictionary.md)
> - [Guia de Inicialização do Desenvolvedor](/docs/development/getting-started.md)
