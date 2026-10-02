import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp } from './helpers/test-app.js';

describe('Middlewares de Segurança: Helmet & CORS', () => {
  it('deve aplicar cabeçalhos de segurança estritos via Helmet', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.headers['x-frame-options'], 'DENY');
    assert.equal(response.headers['x-content-type-options'], 'nosniff');
    assert.ok(response.headers['content-security-policy']);
  });

  it('deve permitir origens permitidas pelo CORS e expor cabeçalhos customizados', async () => {
    const app = await createTestApp();

    // Preflight OPTIONS request
    const response = await app.inject({
      method: 'OPTIONS',
      url: '/api/v1/tenant/me',
      headers: {
        origin: 'http://localhost:3000',
        'access-control-request-method': 'GET',
        'access-control-request-headers': 'authorization,x-tenant-slug',
      },
    });

    assert.equal(response.statusCode, 204);
    assert.equal(response.headers['access-control-allow-origin'], 'http://localhost:3000');
    assert.equal(response.headers['access-control-allow-credentials'], 'true');
  });
});
