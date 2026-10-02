import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, MOCK_ACTIVE_TENANT } from './helpers/test-app.js';

describe('Middleware: authGuard - Autenticação & Isolamento Multi-Tenant', () => {
  it('deve rejeitar com 401 RFC 7807 quando o cabeçalho Authorization estiver ausente', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
    });

    assert.equal(response.statusCode, 401);
    assert.equal(response.headers['content-type'], 'application/problem+json; charset=utf-8');

    const problem = JSON.parse(response.payload);
    assert.equal(problem.status, 401);
    assert.equal(problem.code, 'MISSING_BEARER_TOKEN');
  });

  it('deve autenticar com sucesso quando o token JWT for válido e pertencer ao tenant da requisição', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: {
        authorization: 'Bearer valid_user_token_tenant_bella',
        'x-tenant-slug': 'bella-napoli',
      },
    });

    assert.equal(response.statusCode, 200);

    const body = JSON.parse(response.payload);
    assert.equal(body.user.id, 'usr-bella-admin-1');
    assert.equal(body.user.email, 'admin@bellanapoli.com.br');
    assert.equal(body.user.role, 'tenant_admin');
    assert.equal(body.user.tenantId, MOCK_ACTIVE_TENANT.id);
  });

  it('deve REJEITAR com 403 RFC 7807 quando um usuário do Tenant B tenta acessar contexto do Tenant A (Cross-Tenant Breach)', async () => {
    const app = await createTestApp();

    // Usuário do tenant "mamma-mia" tentando acessar com cabeçalho "bella-napoli"
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: {
        authorization: 'Bearer valid_user_token_tenant_mamma',
        'x-tenant-slug': 'bella-napoli',
      },
    });

    assert.equal(response.statusCode, 403);
    assert.equal(response.headers['content-type'], 'application/problem+json; charset=utf-8');

    const problem = JSON.parse(response.payload);
    assert.equal(problem.status, 403);
    assert.equal(problem.code, 'UNAUTHORIZED_TENANT_ACCESS');
    assert.ok(problem.detail.includes('não pertence ao estabelecimento'));
  });

  it('deve PERMITIR que um Superadmin acesse qualquer tenant sem restrição de tenant_id', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: {
        authorization: 'Bearer valid_superadmin_token',
        'x-tenant-slug': 'bella-napoli',
      },
    });

    assert.equal(response.statusCode, 200);

    const body = JSON.parse(response.payload);
    assert.equal(body.user.role, 'superadmin');
    assert.equal(body.user.tenantId, null);
    assert.equal(body.tenant.slug, 'bella-napoli');
  });
});
