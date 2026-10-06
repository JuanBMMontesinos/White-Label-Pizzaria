# 🛠️ Pipeline Autônomo de Auto-Cura de Incidentes (Self-Healing N3)

> **Classificação**: Especificação de Engenharia de Confiabilidade (SRE) e DevSecOps  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Módulo**: `infrastructure/scripts/ai-code-fixer.ts` e `apps/backend-api/src/modules/system/error-webhook.ts`  
> **Workflow**: `.github/workflows/ai-self-heal.yml`  
> **Versão**: 1.0 (Baseline de Produção)  
> **Última Atualização**: Outubro de 2026

---

## 📑 Sumário

1. [Visão Geral da Arquitetura Self-Healing](#1-visão-geral-da-arquitetura-self-healing)
2. [Fluxograma de Vida de um Incidente (End-to-End)](#2-fluxograma-de-vida-de-um-incidente-end-to-end)
3. [Etapa 1: Ingestão de Exceções e Normalização de Stack Trace](#3-etapa-1-ingestão-de-exceções-e-normalização-de-stack-trace)
4. [Etapa 2: Triagem Inteligente e Filtragem de Ruído de Borda](#4-etapa-2-triagem-inteligente-e-filtragem-de-ruído-de-borda)
5. [Etapa 3: Deduplicação e Controle de Cooldown (Anti-Storm Fingerprint)](#5-etapa-3-deduplicação-e-controle-de-cooldown-anti-storm-fingerprint)
6. [Etapa 4: Disparo Assíncrono via GitHub Actions Dispatch](#6-etapa-4-disparo-assíncrono-via-github-actions-dispatch)
7. [Etapa 5: Investigação de Causa Raiz e Síntese de Patch com IA](#7-etapa-5-investigação-de-causa-raiz-e-síntese-de-patch-com-ia)
8. [Etapa 6: Geração de Testes Unitários de Regressão e Validação Rigorosa](#8-etapa-6-geração-de-testes-unitários-de-regressão-e-validação-rigorosa)
9. [Etapa 7: Abertura de Pull Request e Aprovação em 1 Clique](#9-etapa-7-abertura-de-pull-request-e-aprovação-em-1-clique)
10. [Governança, Guardrails de Segurança e Políticas Anti-Loop](#10-governança-guardrails-de-segurança-e-políticas-anti-loop)

---

## 1. Visão Geral da Arquitetura Self-Healing

O **Pipeline Autônomo de Auto-Cura (Nível N3)** é o mecanismo de autocorreção em tempo de execução da plataforma White-Label Pizzaria. Quando uma exceção não tratada ocorre em ambiente de produção (seja no backend Fastify, em rotas Next.js ou em rotinas de mensageria), o sistema não apenas registra o incidente em ferramentas de observabilidade, mas **inicia imediatamente um ciclo automatizado de diagnóstico, reparo de código, criação de teste de regressão e abertura de Pull Request no GitHub**.

### Benefícios Operacionais:

- **Redução Drástica do MTTR (_Mean Time To Resolution_)**: O tempo entre a primeira ocorrência do bug e a disponibilização do patch validado cai de horas para **menos de 90 segundos**.
- **Regressão Zero**: Toda correção é obrigatoriamente acompanhada de um novo teste unitário em [Vitest](https://vitest.dev) que reproduz a condição de borda original e valida o comportamento correto.
- **Segurança Human-in-the-Loop**: A IA nunca comita diretamente na branch principal (`main`). Ela gera um Pull Request isolado com checklist DevSecOps para revisão e _merge_ em 1 clique pelo engenheiro responsável.

---

## 2. Fluxograma de Vida de um Incidente (End-to-End)

O diagrama abaixo detalha todos os estágios do ciclo de vida de uma exceção capturada em produção:

```mermaid
flowchart TD
    subgraph Runtime["1. Ambiente de Produção (Runtime)"]
        Exception["Exceção em Produção<br/>(TypeError / Null Pointer / Borda)"]
        GlobalHandler["Global Error Handler & Pino Logger<br/>• Sentry SDK / Fastify setErrorHandler"]
    end

    subgraph WebhookIngestion["2. Ingestão & Triagem (/api/v1/system/error-webhook)"]
        IngestEndpoint["POST /api/v1/system/error-webhook"]
        SchemaParser["Normalização Multi-Payload<br/>(Sentry / Pino / Direct)"]
        StackNormalizer["extractSourceFileAndLine()<br/>• Localiza arquivo e linha no Monorepo"]
        TriageFilter{"Triagem Inteligente:<br/>É erro de código corrigível?"}
        DiscardNoise["Descarte de Ruído:<br/>• Erros 4xx de cliente<br/>• Timeouts/Sockets transitórios"]
        Deduplicator{"Deduplicação SHA-256:<br/>Já está em cooldown (5 min)?"}
        DropDuplicate["Ignora Duplicata<br/>(Incrementa contador de ocorrências)"]
    end

    subgraph Dispatcher["3. Orquestração no GitHub"]
        GhDispatch["GitHub REST API<br/>POST /repos/:owner/:repo/dispatches<br/>(event_type: ai-self-heal)"]
        GhRunner["GitHub Actions Runner (Ubuntu)<br/>• ai-self-heal.yml<br/>• pnpm install --frozen-lockfile"]
    end

    subgraph AutonomousAgent["4. Agente Autônomo (ai-code-fixer.ts)"]
        BranchCreation["Criação de Branch Isolada<br/>git checkout -b fix/auto-heal-:issueId"]
        ContextGathering["Análise de Código e Testes Existentes<br/>findRelatedTestFiles()"]
        GeminiReasoning["Google Gemini 2.5 Flash / Pro<br/>• Root Cause Analysis (RCA)<br/>• Síntese de Patch Cirúrgico<br/>• Criação de Teste de Regressão Vitest"]
        ApplyPatch["Aplicação do Patch & Teste<br/>• Prettier code format"]
        RunVitest{"Execução da Suíte de Testes:<br/>pnpm test"}
        Rollback["❌ Falha nos Testes<br/>Abort / Rollback Defensivo"]
    end

    subgraph Resolution["5. Resolução & Notificação"]
        GitCommit["Git Commit & Push<br/>fix(self-heal): resolve :issueId"]
        OpenPR["Abertura de Pull Request no GitHub<br/>• Template estruturado com RCA<br/>• Checklist DevSecOps<br/>• Botão Merge em 1 Clique"]
        NotifyTeam["Notificação Webhook (Discord / Slack)<br/>Embed Rico com link do PR"]
    end

    %% Conexões
    Exception --> GlobalHandler
    GlobalHandler --> IngestEndpoint
    IngestEndpoint --> SchemaParser
    SchemaParser --> StackNormalizer
    StackNormalizer --> TriageFilter

    TriageFilter -->|Não (4xx / Rede)| DiscardNoise
    TriageFilter -->|Sim (FATAL / 5xx)| Deduplicator

    Deduplicator -->|Sim (Em Cooldown)| DropDuplicate
    Deduplicator -->|Não (Novo Incidente)| GhDispatch

    GhDispatch --> GhRunner
    GhRunner --> BranchCreation
    BranchCreation --> ContextGathering
    ContextGathering --> GeminiReasoning
    GeminiReasoning --> ApplyPatch
    ApplyPatch --> RunVitest

    RunVitest -->|Falha| Rollback
    RunVitest -->|Sucesso 100%| GitCommit
    GitCommit --> OpenPR
    OpenPR --> NotifyTeam
```

---

## 3. Etapa 1: Ingestão de Exceções e Normalização de Stack Trace

O endpoint de ingestão está localizado em [`apps/backend-api/src/modules/system/error-webhook.ts`](file:///d:/IAProjects/Pizzaria/apps/backend-api/src/modules/system/error-webhook.ts) e aceita 3 formatos canônicos de payload:

1. **Payload Nativo do Sentry (`SentryWebhookPayloadSchema`)**: Extrai exceções complexas com arrays de frames de rastreamento.
2. **Payload de Logs Estruturados Pino (`StructuredLogPayloadSchema`)**: Captura erros serializados pelo logger padrão do monorepo (`err.stack`, `commitSha`, `tenantSlug`).
3. **Payload Direto (`DirectErrorPayloadSchema`)**: Chamadas internas de serviços ou microsserviços auxiliares.

### Algoritmo de Extração de Arquivo e Linha

A função `extractSourceFileAndLine()` analisa a pilha de chamadas V8 de cima para baixo, aplicando as seguintes regras de filtragem:

- **Supressão de Ruído de Framework**: Descarta imediatamente frames contendo `node:internal`, `node_modules`, `vitest` e `pnpm`.
- **Identificação do Marco do Monorepo**: Procura pela primeira linha de código que aponte para `apps/`, `packages/` ou `infrastructure/`.
- **Normalização de Caminho**: Transforma caminhos absolutos do contêiner Docker (`/usr/src/app/...`) ou caminhos de desenvolvimento Windows (`D:/IAProjects/...`) em caminhos canônicos relativos ao repositório git (`apps/backend-api/src/...`).

---

## 4. Etapa 2: Triagem Inteligente e Filtragem de Ruído de Borda

Nem todo erro em produção deve acionar uma alteração no código-fonte. O motor de auto-cura possui um filtro estrito para descartar falhas transitórias de infraestrutura ou erros de requisição de clientes:

### Padrões Rejeitados Automaticamente (Sem Abertura de PR)

```typescript
const EXTERNAL_INFRA_AND_CLIENT_PATTERNS = [
  // Conexões de rede transitórias / abortadas
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
  'ClientClosedRequest',
  'AbortError',
  'fetch failed',
  'socket hang up',

  // Erros operacionais de cliente (RFC 7807 4xx) e validações Zod
  'BadRequestError',
  'NotFoundError',
  'UnauthorizedError',
  'ForbiddenError',
];
```

Erros classificados com severidade `WARNING` ou `INFO` também são ignorados. Somente falhas `FATAL` ou `ERROR` com origem confirmada no código-fonte do monorepo são admitidas.

---

## 5. Etapa 3: Deduplicação e Controle de Cooldown (Anti-Storm Fingerprint)

Em um cenário de pico de acessos, uma mesma falha pode ser disparada centenas de vezes em poucos segundos. Para prevenir sobrecarga no GitHub Actions e tempestades de Pull Requests duplicados, o sistema implementa controle de idempotência por impressão digital criptográfica:

### 5.1. Cálculo do Fingerprint SHA-256

$$\text{Fingerprint} = \text{SHA-256}\Big(\text{sourceFile} \parallel \text{lineNumber} \parallel \text{errorType} \parallel \text{errorMessage}\Big)$$

### 5.2. Janela de Cooldown

- Se o mesmo `Fingerprint` for recebido dentro de uma janela de **5 minutos** (ou **15 minutos** se um workflow já estiver em processamento), o evento é registrado apenas como um incremento no contador de ocorrências (`occurrences++`), e a requisição subsequente ao GitHub é suprimida.
- A resposta HTTP devolve status `200 OK` informando que o incidente já está em processo de resolução.

---

## 6. Etapa 4: Disparo Assíncrono via GitHub Actions Dispatch

Ao qualificar o incidente, o backend despacha um evento de repositório autenticado via token GitHub (`GITHUB_TOKEN`):

- **Endpoint**: `POST https://api.github.com/repos/:owner/:repo/dispatches`
- **Tipo de Evento**: `ai-self-heal`
- **Client Payload**:
  ```json
  {
    "issueId": "auto-heal-prod-a8f1b2",
    "errorMessage": "TypeError: Cannot read properties of undefined in dynamic pricing calculation",
    "stackTrace": "TypeError: Cannot read properties of undefined\n    at DynamicPricingService.evaluate (apps/backend-api/src/modules/pricing/services/dynamic-pricing.service.ts:45:15)",
    "sourceFile": "apps/backend-api/src/modules/pricing/services/dynamic-pricing.service.ts",
    "lineNumber": 45,
    "commitSha": "b7b974a"
  }
  ```

O workflow [`.github/workflows/ai-self-heal.yml`](file:///d:/IAProjects/Pizzaria/.github/workflows/ai-self-heal.yml) é inicializado em uma máquina virtual isolada Ubuntu, configurando Node.js 22, pnpm e restaurando caches do Turborepo.

---

## 7. Etapa 5: Investigação de Causa Raiz e Síntese de Patch com IA

O script orquestrador [`infrastructure/scripts/ai-code-fixer.ts`](file:///d:/IAProjects/Pizzaria/infrastructure/scripts/ai-code-fixer.ts) assume o controle da execução:

### 7.1. Coleta de Contexto

1. Abre o arquivo original indicado no stack trace (`sourceFile`).
2. Localiza automaticamente testes unitários preexistentes relacionados utilizando `findRelatedTestFiles()`.
3. Constrói o contexto analítico completo unindo: **código-fonte atual**, **stack trace de produção**, **linha exata da falha** e **testes existentes**.

### 7.2. Prompt de Sistema Especializado para Correção de Bugs

O prompt enviado ao **Gemini 2.5 Flash** impõe regras rígidas de integridade:

- **Análise Detalhada de Causa Raiz (RCA)**: Explicar o que disparou a exceção.
- **Correção Cirúrgica**: Aplicar guardas defensivas, encadeamentos opcionais (`?.`) ou verificações nulas sem alterar a assinatura de funções nem quebrar contratos de tipagem Zod/TypeScript.
- **Sem Omissões de Código**: Retornar o arquivo de código **completo** (nunca usar marcações como `// ... restante do código`).
- **Geração de Teste Unitário Obrigatório**: Escrever um teste em Vitest que falhava no comportamento anterior e agora passa com sucesso.

---

## 8. Etapa 6: Geração de Testes Unitários de Regressão e Validação Rigorosa

Antes de comitar qualquer alteração, o agente executa uma validação em múltiplos níveis:

1. **Aplicação do Patch e Formatação**: O código corrigido e o novo teste unitário (`auto-heal-<issueId>.test.ts`) são salvos e formatados com [Prettier](https://prettier.io).
2. **Execução de Testes Automatizados**:
   ```bash
   pnpm --filter @pizzaria/backend-api test "apps/backend-api/tests/unit/auto-heal-<issueId>.test.ts"
   ```
3. **Política de Tolerância Zero (Fail-Fast Rollback)**:
   - Se o novo teste unitário falhar OU qualquer teste existente quebrar, o agente aborta a operação imediatamente.
   - O workspace é revertido (`git checkout .`), impedindo que código quebrado ou testes inconsistentes cheguem ao repositório.

---

## 9. Etapa 7: Abertura de Pull Request e Aprovação em 1 Clique

Quando os testes passam com 100% de sucesso, o agente realiza:

1. **Commit Estruturado**:
   ```bash
   git commit -m "fix(self-heal): resolve auto-heal-prod-a8f1b2 - TypeError: Cannot read properties of undefined"
   ```
2. **Push para Branch Dedicada**:
   ```bash
   git push -u origin fix/auto-heal-prod-a8f1b2
   ```
3. **Criação do Pull Request via GitHub API**:
   O Pull Request é criado contendo:
   - Mensagem de erro e stack trace originais.
   - Análise de Causa Raiz detalhada.
   - Explicação da alteração cirúrgica.
   - Caminho do novo teste de regressão aprovado.
   - Checklist DevSecOps preenchido.
   - Botão para **Merge em 1 clique**.
4. **Notificação no Canal de Engenharia (Discord / Slack)**:
   Disparo de mensagem com embed rico em verde esmeralda destacando o link direto para revisão e aprovação.

---

## 10. Governança, Guardrails de Segurança e Políticas Anti-Loop

Para garantir confiabilidade absoluta no processo autônomo, as seguintes salvaguardas estão ativas:

| Salvaguarda                      | Implementação Técnica                                                                                                              | Finalidade                                                                                                                 |
| :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| **Isolamento de Branches**       | Branches prefixadas com `fix/auto-heal-*`                                                                                          | Impede qualquer escrita direta não autorizada na branch `main`.                                                            |
| **Prevenção de Loops Infinitos** | O script ignora erros originados em `infrastructure/scripts/` ou arquivos `.test.ts`                                               | Evita que uma falha no próprio agente ou no teste tente consertar a si mesma recursivamente.                               |
| **Escopo Mínimo de Permissões**  | GitHub Actions com `pull-requests: write` e `contents: write`                                                                      | Segue o princípio do menor privilégio, sem acesso a secrets sensíveis além dos estritamente necessários.                   |
| **Fallback Heurístico Offline**  | `generateHeuristicFix()` em [`ai-code-fixer.ts`](file:///d:/IAProjects/Pizzaria/infrastructure/scripts/ai-code-fixer.ts#L275-L324) | Se a API do Gemini estiver inacessível, o sistema aplica um patch heurístico determinístico com teste de regressão padrão. |

---

> 📄 **Documentos Relacionados**:
>
> - [Visão Geral da Arquitetura da Camada de IA](/docs/ai/architecture-overview.md)
> - [Especificação Técnica do Motor de OCR de Cardápios](/docs/ai/menu-ocr-spec.md)
> - [Formulação Matemática dos Algoritmos Preditivos de Estoque](/docs/ai/predictive-algorithms.md)
