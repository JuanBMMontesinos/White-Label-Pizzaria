import { describe, it, expect, vi } from 'vitest';
import {
  parseCliArgs,
  generateHeuristicFix,
  sendDeveloperNotification,
  runAiCodeFixer,
  type AiFixerParams,
} from '../../../../infrastructure/scripts/ai-code-fixer.js';

describe('Unit: AI Code Fixer Autonomous Agent', () => {
  it('deve fazer parsing correto dos argumentos CLI e variáveis de ambiente', () => {
    const args = [
      '--issue-id=issue-987',
      '--error-message=Cannot read properties of null',
      '--source-file=apps/backend-api/src/modules/pricing/services/dynamic-pricing.service.ts',
      '--line-number=55',
      '--dry-run=true',
    ];

    const parsed = parseCliArgs(args);
    expect(parsed.issueId).toBe('issue-987');
    expect(parsed.errorMessage).toBe('Cannot read properties of null');
    expect(parsed.sourceFile).toBe(
      'apps/backend-api/src/modules/pricing/services/dynamic-pricing.service.ts',
    );
    expect(parsed.lineNumber).toBe(55);
    expect(parsed.dryRun).toBe(true);
  });

  it('deve gerar análise de causa raiz, explicação de patch e código de teste no modo heurístico', () => {
    const params: AiFixerParams = {
      issueId: 'test-heal-101',
      errorMessage: 'TypeError: pricingConfig is undefined',
      stackTrace: 'at DynamicPricingService.evaluate (dynamic-pricing.service.ts:40:10)',
      sourceFile: 'apps/backend-api/src/modules/pricing/services/dynamic-pricing.service.ts',
      lineNumber: 40,
      commitSha: 'commit123',
      dryRun: true,
      createPr: false,
      githubRepo: 'JuanBMMontesinos/White-Label-Pizzaria',
    };

    const sourceCode = `export class DynamicPricingService {
  evaluate() { return true; }
}`;

    const output = generateHeuristicFix(params, sourceCode);
    expect(output.rootCauseAnalysis).toContain('dynamic-pricing.service.ts');
    expect(output.patchExplanation).toContain('Contratos Zod');
    expect(output.regressionTestFileName).toBe('auto-heal-test-heal-101.test.ts');
    expect(output.regressionTestCode).toContain('auto-heal-test-heal-101');
    expect(output.regressionTestCode).toContain("describe('Self-Healing Regression:");
  });

  it('deve enviar notificação webhook para o canal do desenvolvedor com formato esperado', async () => {
    const fakeFetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fakeFetch);

    const params: AiFixerParams = {
      issueId: 'issue-555',
      errorMessage: 'Crash in KDS queue',
      stackTrace: '',
      sourceFile: 'apps/backend-api/src/modules/orders/services/kds.service.ts',
      lineNumber: 20,
      commitSha: 'sha',
      dryRun: true,
      createPr: false,
      githubRepo: 'JuanBMMontesinos/White-Label-Pizzaria',
      notifyWebhookUrl: 'https://discord.com/api/webhooks/mock/test',
    };

    await sendDeveloperNotification(params, {
      success: true,
      issueId: 'issue-555',
      branchName: 'fix/auto-heal-issue-555',
      sourceFile: params.sourceFile,
      rootCauseAnalysis: 'Causa raiz analisada',
      patchExplanation: 'Patch aplicado',
      testsPassed: true,
      prUrl: 'https://github.com/JuanBMMontesinos/White-Label-Pizzaria/pull/42',
    });

    expect(fakeFetch).toHaveBeenCalledTimes(1);
    const firstCall = fakeFetch.mock.calls[0];
    expect(firstCall).toBeDefined();
    const [calledUrl, calledInit] = firstCall!;
    expect(calledUrl).toBe('https://discord.com/api/webhooks/mock/test');
    expect(calledInit.method).toBe('POST');
    const body = JSON.parse(calledInit.body);
    expect(body.content).toContain('Self-Healing IA N3');
    expect(body.embeds[0].title).toContain('Crash in KDS queue');

    vi.unstubAllGlobals();
  });

  it('deve executar o fluxo em modo dry-run com sucesso validando integridade', async () => {
    const params: AiFixerParams = {
      issueId: 'dry-run-001',
      errorMessage: 'Simulated edge-case warning',
      stackTrace: 'at DynamicPricingService (dynamic-pricing.service.ts:1:1)',
      sourceFile: 'apps/backend-api/src/modules/pricing/services/dynamic-pricing.service.ts',
      lineNumber: 10,
      commitSha: 'HEAD',
      dryRun: true,
      createPr: false,
      githubRepo: 'JuanBMMontesinos/White-Label-Pizzaria',
    };

    const result = await runAiCodeFixer(params);
    expect(result.success).toBe(true);
    expect(result.testsPassed).toBe(true);
    expect(result.branchName).toBe('fix/auto-heal-dry-run-001');
  });
});
