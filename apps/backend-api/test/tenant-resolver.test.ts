import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, MOCK_ACTIVE_TENANT } from './helpers/test-app.js';

describe('Middleware: tenantResolver - Multi-Tenant Context', () => {
  it('deve resolver o tenant ativo via cabeçalho X-Tenant-Slug e injetar no contexto', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/tenant/me',
      headers: {
        'x-tenant-slug': 'bella-napoli',
      },
    });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.payload);
    assert.equal(body.tenant.id, MOCK_ACTIVE_TENANT.id);
    assert.equal(body.tenant.slug, 'bella-napoli');
    assert.equal(body.tenant.businessName, 'Pizzaria Bella Napoli');
    assert.equal(body.tenant.active, true);
  });

  it('deve resolver o tenant ativo via subdomínio do Hostname', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/tenant/me',
      headers: {
        host: 'bella-napoli.pizzaria.com.br',
      },
    });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.payload);
    assert.equal(body.tenant.slug, 'bella-napoli');
  });

  it('deve rejeitar com 404 RFC 7807 quando o tenant não existir', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/tenant/me',
      headers: {
        'x-tenant-slug': 'inexistent-pizza-slug',
      },
    });

    assert.equal(response.statusCode, 404);
    assert.equal(response.headers['content-type'], 'application/problem+json; charset=utf-8');

    const problem = JSON.parse(response.payload);
    assert.equal(problem.status, 404);
    assert.equal(problem.code, 'TENANT_NOT_FOUND');
    assert.ok(problem.detail.includes('inexistent-pizza-slug'));
    assert.equal(problem.instance, '/api/v1/tenant/me');
  });

  it('deve rejeitar com 403 RFC 7807 quando o tenant estiver suspenso ou inativo', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/tenant/me',
      headers: {
        'x-tenant-slug': 'suspended-pizza',
      },
    });

    assert.equal(response.statusCode, 403);
    assert.equal(response.headers['content-type'], 'application/problem+json; charset=utf-8');

    const problem = JSON.parse(response.payload);
    assert.equal(problem.status, 403);
    assert.equal(problem.code, 'TENANT_INACTIVE');
    assert.ok(problem.detail.includes('temporariamente suspenso ou inativo'));
  });

  it('deve rejeitar com 400 RFC 7807 se a rota exige tenant e nenhum cabeçalho ou subdomínio for informado', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/tenant/me',
    });

    assert.equal(response.statusCode, 400);
    const problem = JSON.parse(response.payload);
    assert.equal(problem.code, 'MISSING_TENANT_CONTEXT');
  });

  it('deve retornar detalhes públicos e configurações visuais do tenant por slug', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/tenants/bella-napoli',
    });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.payload);
    assert.equal(body.tenant.slug, 'bella-napoli');
    assert.equal(body.settings.primaryColor, '#E11D48');
    assert.equal(body.settings.deliveryFeeBase, 7.5);
  });
});
