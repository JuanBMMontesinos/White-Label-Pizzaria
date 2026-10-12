import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  normalizeErrorPayload,
  triageErrorEligibility,
  extractSourceFileAndLine,
  normalizeRepositoryFilePath,
  ErrorDeduplicator,
  triggerGitHubSelfHealDispatch,
  type NormalizedErrorEvent,
} from '../../src/modules/system/error-webhook.js';

describe('Unit: Self-Healing Error Webhook & Triage System', () => {
  let deduplicator: ErrorDeduplicator;

  beforeEach(() => {
    deduplicator = new ErrorDeduplicator(15);
  });

  describe('Extração de Caminhos e Frames do Monorepo', () => {
    it('deve normalizar caminhos absolutos do Windows para o caminho relativo do monorepo', () => {
      const winPath =
        'D:\\IAProjects\\Pizzaria\\apps\\backend-api\\src\\modules\\orders\\services\\order.service.ts';
      const normalized = normalizeRepositoryFilePath(winPath);
      expect(normalized).toBe('apps/backend-api/src/modules/orders/services/order.service.ts');
    });

    it('deve normalizar caminhos Linux/Docker para o monorepo', () => {
      const linuxPath = '/app/packages/ai-engine/src/resilience/circuit-breaker.ts';
      const normalized = normalizeRepositoryFilePath(linuxPath);
      expect(normalized).toBe('packages/ai-engine/src/resilience/circuit-breaker.ts');
    });

    it('deve extrair arquivo e linha corretos ignorando frames internos de node_modules', () => {
      const stack = `TypeError: Cannot read properties of undefined (reading 'calculate')
    at processTicksAndRejections (node:internal/process/task_queues:104:5)
    at runInFiber (D:/IAProjects/Pizzaria/node_modules/fastify/lib/wrap.js:20:5)
    at DynamicPricingService.evaluate (D:/IAProjects/Pizzaria/apps/backend-api/src/modules/pricing/services/dynamic-pricing.service.ts:42:15)
    at Object.evaluate (D:/IAProjects/Pizzaria/apps/backend-api/src/modules/pricing/controllers/pricing.controller.ts:18:22)`;

      const location = extractSourceFileAndLine(stack);
      expect(location.sourceFile).toBe(
        'apps/backend-api/src/modules/pricing/services/dynamic-pricing.service.ts',
      );
      expect(location.lineNumber).toBe(42);
    });
  });

  describe('Normalização de Múltiplos Formatos de Payload', () => {
    it('deve normalizar payload direto de exceção da aplicação', () => {
      const directPayload = {
        errorMessage: 'Divisão por zero ao calcular SLA do pedido',
        errorType: 'RangeError',
        stackTrace: `RangeError: Divisão por zero
    at calculateDeliverySla (D:/IAProjects/Pizzaria/apps/backend-api/src/modules/orders/services/sla.service.ts:88:9)`,
        sourceFile: 'apps/backend-api/src/modules/orders/services/sla.service.ts',
        lineNumber: 88,
        severity: 'FATAL' as const,
        environment: 'production',
      };

      const normalized = normalizeErrorPayload(directPayload);
      expect(normalized).not.toBeNull();
      expect(normalized?.errorMessage).toBe('Divisão por zero ao calcular SLA do pedido');
      expect(normalized?.errorType).toBe('RangeError');
      expect(normalized?.sourceFile).toBe(
        'apps/backend-api/src/modules/orders/services/sla.service.ts',
      );
      expect(normalized?.lineNumber).toBe(88);
      expect(normalized?.severity).toBe('FATAL');
      expect(normalized?.rawOrigin).toBe('direct');
    });

    it('deve normalizar payload estruturado estilo Sentry Webhook Alert', () => {
      const sentryPayload = {
        event: {
          event_id: 'a8b7c6d5e4f3',
          message: 'Unhandled Promise Rejection: TypeError in StockSync',
          level: 'error',
          release: 'commit-sha-abc-123',
          environment: 'production',
          exception: {
            values: [
              {
                type: 'TypeError',
                value: 'Cannot read properties of null (reading "inventory")',
                stacktrace: {
                  frames: [
                    {
                      filename: 'apps/backend-api/src/modules/stock/services/stock.service.ts',
                      function: 'syncInventory',
                      lineno: 115,
                    },
                  ],
                },
              },
            ],
          },
        },
      };

      const normalized = normalizeErrorPayload(sentryPayload);
      expect(normalized).not.toBeNull();
      expect(normalized?.errorMessage).toBe('Cannot read properties of null (reading "inventory")');
      expect(normalized?.errorType).toBe('TypeError');
      expect(normalized?.sourceFile).toBe(
        'apps/backend-api/src/modules/stock/services/stock.service.ts',
      );
      expect(normalized?.lineNumber).toBe(115);
      expect(normalized?.commitSha).toBe('commit-sha-abc-123');
      expect(normalized?.rawOrigin).toBe('sentry');
    });

    it('deve normalizar payload de log estruturado Pino (level 50 ou 60)', () => {
      const pinoPayload = {
        level: 50,
        err: {
          type: 'ReferenceError',
          message: 'Variable kdsBuffer is not defined',
          stack: `ReferenceError: Variable kdsBuffer is not defined
    at flushKds (D:/IAProjects/Pizzaria/apps/backend-api/src/modules/orders/services/kds.service.ts:54:12)`,
        },
        commitSha: 'git-rev-999',
        environment: 'staging',
      };

      const normalized = normalizeErrorPayload(pinoPayload);
      expect(normalized).not.toBeNull();
      expect(normalized?.errorType).toBe('ReferenceError');
      expect(normalized?.sourceFile).toBe(
        'apps/backend-api/src/modules/orders/services/kds.service.ts',
      );
      expect(normalized?.lineNumber).toBe(54);
      expect(normalized?.severity).toBe('ERROR');
      expect(normalized?.rawOrigin).toBe('structured_log');
    });

    it('deve rejeitar logs que não sejam de nível ERROR ou FATAL (ex: level 30 info)', () => {
      const infoLog = {
        level: 30,
        msg: 'User logged in successfully',
      };

      const normalized = normalizeErrorPayload(infoLog);
      expect(normalized).toBeNull();
    });
  });

  describe('Triagem e Filtragem de Infraestrutura Externa e Ruídos de Cliente', () => {
    it('deve filtrar erros de rede transitórios (ex: ECONNRESET, ETIMEDOUT)', () => {
      const errorEvent: NormalizedErrorEvent = {
        errorMessage: 'read ECONNRESET from socket client connection',
        errorType: 'FetchError',
        stackTrace: 'Error: read ECONNRESET at TCP.onStreamRead (node:net:500:20)',
        sourceFile: 'apps/backend-api/src/server.ts',
        lineNumber: 10,
        commitSha: 'sha123',
        severity: 'ERROR',
        environment: 'production',
        rawOrigin: 'direct',
      };

      const triage = triageErrorEligibility(errorEvent);
      expect(triage.eligible).toBe(false);
      expect(triage.reason).toContain('infraestrutura externa transitória');
    });

    it('deve filtrar erros 4xx operacionais de cliente e validações Zod', () => {
      const clientError: NormalizedErrorEvent = {
        errorMessage: 'ZodError: validation failed for property amount',
        errorType: 'BadRequestError',
        stackTrace: 'BadRequestError: Invalid payload at apps/backend-api/src/server.ts:1:1',
        sourceFile: 'apps/backend-api/src/modules/orders/controllers/order.controller.ts',
        lineNumber: 45,
        commitSha: 'sha123',
        severity: 'ERROR',
        environment: 'production',
        rawOrigin: 'direct',
      };

      const triage = triageErrorEligibility(clientError);
      expect(triage.eligible).toBe(false);
      expect(triage.reason).toContain('infraestrutura externa transitória ou cliente');
    });

    it('deve aprovar erros críticos de código interno legítimos (FATAL/ERROR em apps/ ou packages/)', () => {
      const legitBug: NormalizedErrorEvent = {
        errorMessage: 'TypeError: Cannot read properties of undefined (reading "splits")',
        errorType: 'TypeError',
        stackTrace: `TypeError: Cannot read properties of undefined (reading "splits")
    at PaymentSplitService.calculateSplit (apps/backend-api/src/modules/payments/services/split.service.ts:102:18)`,
        sourceFile: 'apps/backend-api/src/modules/payments/services/split.service.ts',
        lineNumber: 102,
        commitSha: 'commit-main-456',
        severity: 'FATAL',
        environment: 'production',
        rawOrigin: 'direct',
      };

      const triage = triageErrorEligibility(legitBug);
      expect(triage.eligible).toBe(true);
      expect(triage.reason).toBeUndefined();
    });
  });

  describe('Deduplicação e Agrupamento de Erros Idênticos', () => {
    it('deve gerar mesmo fingerprint para erros idênticos mesmo com UUIDs diferentes na mensagem', () => {
      const error1: NormalizedErrorEvent = {
        errorMessage: 'Falha ao processar pedido 123e4567-e89b-12d3-a456-426614174000: saldo nulo',
        errorType: 'AssertionError',
        stackTrace:
          'AssertionError: saldo nulo at apps/backend-api/src/modules/orders/services/order.service.ts:99:5',
        sourceFile: 'apps/backend-api/src/modules/orders/services/order.service.ts',
        lineNumber: 99,
        commitSha: 'sha1',
        severity: 'ERROR',
        environment: 'production',
        rawOrigin: 'direct',
      };

      const error2: NormalizedErrorEvent = {
        errorMessage: 'Falha ao processar pedido 987fcdeb-51a2-43f7-9012-3456789abcde: saldo nulo',
        errorType: 'AssertionError',
        stackTrace:
          'AssertionError: saldo nulo at apps/backend-api/src/modules/orders/services/order.service.ts:99:5',
        sourceFile: 'apps/backend-api/src/modules/orders/services/order.service.ts',
        lineNumber: 99,
        commitSha: 'sha1',
        severity: 'ERROR',
        environment: 'production',
        rawOrigin: 'direct',
      };

      const res1 = deduplicator.process(error1);
      const res2 = deduplicator.process(error2);

      expect(res1.isDuplicate).toBe(false);
      expect(res1.occurrences).toBe(1);

      expect(res2.isDuplicate).toBe(true);
      expect(res2.occurrences).toBe(2);
      expect(res2.issueId).toBe(res1.issueId);
      expect(res2.fingerprint).toBe(res1.fingerprint);
    });
  });

  describe('Disparo do GitHub Actions (repository_dispatch)', () => {
    it('deve realizar simulação em modo dry-run com segurança', async () => {
      const errorEvent: NormalizedErrorEvent = {
        errorMessage: 'Crítico: Falha de inicialização do cache Redis',
        errorType: 'SystemError',
        stackTrace: 'SystemError at apps/backend-api/src/lib/cache.ts:25:5',
        sourceFile: 'apps/backend-api/src/lib/cache.ts',
        lineNumber: 25,
        commitSha: 'sha-main',
        severity: 'FATAL',
        environment: 'production',
        rawOrigin: 'direct',
      };

      const result = await triggerGitHubSelfHealDispatch(errorEvent, 'auto-heal-test-01', 1, {
        dryRun: true,
      });

      expect(result.dryRun).toBe(true);
      expect(result.dispatched).toBe(false);
      expect(result.payload?.issueId).toBe('auto-heal-test-01');
      expect(result.payload?.sourceFile).toBe('apps/backend-api/src/lib/cache.ts');
    });

    it('deve chamar API do GitHub com headers e payload esperados quando ativo', async () => {
      const fakeFetch = vi.fn().mockResolvedValue({
        status: 204,
        text: async () => '',
      });

      process.env.GITHUB_TOKEN = 'ghp_mock_token_for_tests';
      process.env.GITHUB_REPO = 'JuanBMMontesinos/White-Label-Pizzaria';

      const errorEvent: NormalizedErrorEvent = {
        errorMessage: 'Unhandled crash',
        errorType: 'CrashError',
        stackTrace: 'CrashError at apps/backend-api/src/server.ts:50:2',
        sourceFile: 'apps/backend-api/src/server.ts',
        lineNumber: 50,
        commitSha: 'sha-prod',
        severity: 'ERROR',
        environment: 'production',
        rawOrigin: 'direct',
      };

      const result = await triggerGitHubSelfHealDispatch(errorEvent, 'auto-heal-abc', 1, {
        dryRun: false,
        fetchFn: fakeFetch as unknown as typeof fetch,
      });

      expect(result.dispatched).toBe(true);
      expect(result.status).toBe(204);
      expect(fakeFetch).toHaveBeenCalledTimes(1);

      const [calledUrl, calledInit] = fakeFetch.mock.calls[0] ?? [];
      expect(calledUrl).toBe(
        'https://api.github.com/repos/JuanBMMontesinos/White-Label-Pizzaria/dispatches',
      );
      expect(calledInit.method).toBe('POST');
      expect(calledInit.headers.Authorization).toBe('Bearer ghp_mock_token_for_tests');

      const body = JSON.parse(calledInit.body);
      expect(body.event_type).toBe('ai-self-heal');
      expect(body.client_payload.issueId).toBe('auto-heal-abc');
      expect(body.client_payload.errorMessage).toBe('Unhandled crash');
    });
  });
});
