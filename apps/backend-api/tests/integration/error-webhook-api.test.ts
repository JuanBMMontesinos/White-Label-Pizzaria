import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp, type AppInstance } from '../../src/app.js';
import { errorDeduplicator } from '../../src/modules/system/error-webhook.js';

describe('Integration: System Error Webhook Endpoint', () => {
  let app: AppInstance;

  beforeAll(async () => {
    process.env.SUPABASE_URL = 'https://ggzswfbptadqtmfhcwgs.supabase.co';
    process.env.SUPABASE_ANON_KEY =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdnenN3ZmJwdGFkcXRtZmhjd2dzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA4MTQwMjIsImV4cCI6MjEwNjM5MDAyMn0.RkBnLxLTHF1irlkPIyEgxHHqqPcKGWSHM4229cmuPmg';
    process.env.SUPABASE_SERVICE_ROLE_KEY =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdnenN3ZmJwdGFkcXRtZmhjd2dzIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MDgxNDAyMiwiZXhwIjoyMTA2MzkwMDIyfQ.0000000000000000000000000000000000000000000';
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('deve aceitar payload de erro interno e retornar status 202 com issueId e dados de despacho', async () => {
    errorDeduplicator.clear();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/system/error-webhook',
      payload: {
        errorMessage: 'Null pointer exception in kitchen display queue processor',
        errorType: 'NullPointerException',
        stackTrace: `NullPointerException: queue is null
    at KdsQueueService.processNext (apps/backend-api/src/modules/orders/services/kds.service.ts:77:14)`,
        sourceFile: 'apps/backend-api/src/modules/orders/services/kds.service.ts',
        lineNumber: 77,
        severity: 'ERROR',
        environment: 'production',
      },
    });

    expect(response.statusCode).toBe(202);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.issueId).toMatch(/^auto-heal-[a-f0-9]{10}$/);
    expect(body.sourceFile).toBe('apps/backend-api/src/modules/orders/services/kds.service.ts');
    expect(body.lineNumber).toBe(77);
    expect(body.occurrences).toBe(1);
  });

  it('deve deduplicar e retornar status 200 quando o mesmo erro for enviado repetidamente', async () => {
    const payload = {
      errorMessage: 'Null pointer exception in kitchen display queue processor',
      errorType: 'NullPointerException',
      stackTrace: `NullPointerException: queue is null
    at KdsQueueService.processNext (apps/backend-api/src/modules/orders/services/kds.service.ts:77:14)`,
      sourceFile: 'apps/backend-api/src/modules/orders/services/kds.service.ts',
      lineNumber: 77,
      severity: 'ERROR',
      environment: 'production',
    };

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/system/error-webhook',
      payload,
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.status).toBe('deduplicated');
    expect(body.occurrences).toBeGreaterThanOrEqual(2);
  });

  it('deve descartar erros transitórios de infraestrutura de rede (ex: ECONNRESET) retornando status 200 ignored', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/system/error-webhook',
      payload: {
        errorMessage: 'connect ECONNRESET 127.0.0.1:6379',
        errorType: 'NetworkError',
        stackTrace: 'NetworkError: ECONNRESET at Socket.onClose (node:net:10:1)',
        severity: 'ERROR',
      },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.status).toBe('ignored');
    expect(body.reason).toContain('infraestrutura externa transitória');
  });

  it('deve retornar 400 para payloads malformados ou inválidos', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/system/error-webhook',
      payload: {
        invalid: true,
      },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.success).toBe(false);
    expect(body.status).toBe('rejected');
  });
});
