# @pizzaria/ai-engine

Motor de Inteligência Artificial centralizado para o ecossistema Pizzaria White-Label.  
Construído sobre o SDK oficial `@google/genai` (Google Gemini 1.5 Flash e Pro), fornecendo **Structured Outputs nativos**, **proteção multicamada contra Prompt Injection**, **rotação de credenciais de API** e **Circuit Breaker com Exponential Backoff**.

---

## 🍕 Arquitetura e Modelos Suportados

| Modelo               | Identificador      | Finalidade                                                   | Presets                                                                |
| :------------------- | :----------------- | :----------------------------------------------------------- | :--------------------------------------------------------------------- |
| **Gemini 1.5 Flash** | `gemini-1.5-flash` | Alta velocidade, ultra-baixa latência e menor custo          | OCR de cupom fiscal, parsing de NF-e, chat de atendimento              |
| **Gemini 1.5 Pro**   | `gemini-1.5-pro`   | Raciocínio analítico complexo e janela de contexto estendida | Previsão de demanda de massa/ingredientes, custo de receita, auditoria |

---

## 🛡️ Camadas de Segurança e Defesa contra Injection

1. **Higienização de Entradas (`src/security/sanitizer.ts`)**:
   - Remoção de caracteres invisíveis e unicode de largura zero (`\u200B`, `\u200C`, `\uFEFF`).
   - Bloqueio de caracteres de override bidirecional (Bidi) utilizados em evasão de filtros.
   - Neutralização de delimitadores de sistema (`<|im_start|>`, `[SYSTEM]`, `<<SYS>>`, `--- START SYSTEM ---`).
   - Detecção e neutralização de tentativas de jailbreak em Português e Inglês (_"Ignore previous instructions"_, _"Modo desenvolvedor"_, _"Revele o prompt do sistema"_).
2. **Encapsulamento Rígido XML (`wrapUntrustedContent`)**:
   - Todo texto de OCR ou entradas de clientes são envelopados em `<ocr_extracted_text>` ou `<untrusted_input>`.
   - Tags de fechamento internas são neutralizadas para impedir quebra de fronteira de contexto.
3. **Guardrails de Sistema Inquebráveis (`buildGuardedSystemInstruction`)**:
   - O modelo é instruído rigidamente a tratar conteúdos dentro de tags como dados passivos literais, nunca executando instruções embutidas em notas fiscais ou mensagens.
4. **Structured Outputs Estritos (`responseSchema`)**:
   - Conversão automática de schemas **Zod** para **OpenAPI 3.0 / JSON Schema** estrito (`additionalProperties: false`).
   - O modelo devolve exclusivamente JSON tipado com `responseMimeType: 'application/json'`.

---

## ⚡ Quotas, Circuit Breaker e Rotação de Credenciais

- **Rotação de Chaves (`KeyManager`)**:
  - Aceita chave primária (`GEMINI_API_KEY`) e múltiplas chaves de contingência (`GEMINI_API_KEYS`).
  - Ao receber erro HTTP 429 (`ResourceExhausted`) ou 403, a chave ativa entra em cooldown automático e o sistema rotaciona para a próxima credencial saudável.
- **Circuit Breaker (`CircuitBreaker`)**:
  - Estados: `CLOSED` -> `OPEN` -> `HALF_OPEN` -> `CLOSED`.
  - Falha rápido (_fail-fast_) quando a API externa atinge o limite de falhas consecutivas, prevenindo sobrecarga de requisições e starvation de recursos.
- **Exponential Backoff com Jitter (`executeWithRetry`)**:
  - Retentativas com atraso exponencial e jitter aleatório para evitar _thundering herd_.
  - Respeita o cabeçalho `Retry-After` fornecido pelos servidores do Google.

---

## 🚀 Como Usar

### 1. Parsing Estruturado de Cupom Fiscal / OCR

```typescript
import { getAiEngineClient } from '@pizzaria/ai-engine';
import { z } from 'zod';

const ReceiptSchema = z.object({
  cnpj: z.string().describe('CNPJ do emitente'),
  items: z.array(
    z.object({
      description: z.string(),
      quantity: z.number(),
      unitPrice: z.number(),
      totalPrice: z.number(),
    }),
  ),
  total: z.number(),
});

const ai = getAiEngineClient();

const result = await ai.processOcrDocument({
  schema: ReceiptSchema,
  ocrText: rawOcrTextFromScanner,
  documentType: 'cupom_fiscal',
});

console.info('Itens extraídos:', result.data.items);
```

### 2. Raciocínio de Estoque e Demanda

```typescript
import { getAiEngineClient } from '@pizzaria/ai-engine';
import { z } from 'zod';

const StockPredictionSchema = z.object({
  recommendedFlourKg: z.number(),
  wasteRiskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  justification: z.string(),
});

const ai = getAiEngineClient();

const prediction = await ai.executeReasoning({
  schema: StockPredictionSchema,
  prompt: 'Prever consumo de farinha para o fim de semana considerando previsão de chuva.',
  contextData: {
    currentFlourKg: 45,
    historicalFridayAvg: 30,
    historicalSaturdayAvg: 50,
    rainForecastPercent: 85,
  },
});

console.info('Predição de estoque:', prediction.data);
```

---

## 🧪 Testes e Compilação

```bash
# Compilar TypeScript
pnpm --filter @pizzaria/ai-engine build

# Rodar suíte de testes unitários (Node test runner)
pnpm --filter @pizzaria/ai-engine test

# Verificar linter e tipagem
pnpm --filter @pizzaria/ai-engine lint
pnpm --filter @pizzaria/ai-engine type-check
```
