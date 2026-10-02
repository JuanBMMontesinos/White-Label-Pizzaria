import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp } from './helpers/test-app.js';

describe('Middleware: errorHandler - Padrão RFC 7807 (Problem Details)', () => {
  it('deve retornar RFC 7807 para rota não encontrada (404)', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/rota-que-certamente-nao-existe-12345',
    });

    assert.equal(response.statusCode, 404);
    assert.equal(response.headers['content-type'], 'application/problem+json; charset=utf-8');

    const problem = JSON.parse(response.payload);
    assert.equal(problem.type, 'https://api.pizzaria.com/errors/route-not-found');
    assert.equal(problem.title, 'Route Not Found');
    assert.equal(problem.status, 404);
    assert.equal(problem.code, 'ROUTE_NOT_FOUND');
    assert.equal(problem.instance, '/rota-que-certamente-nao-existe-12345');
    assert.ok(problem.timestamp);
  });

  it('deve formatar erro de validação Zod no padrão RFC 7807 com invalidParams (422)', async () => {
    const app = await createTestApp();

    // Payload inválido no login: email inválido e senha curta
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'email_invalido_sem_arroba',
        password: '123',
      },
    });

    assert.equal(response.statusCode, 422);
    assert.equal(response.headers['content-type'], 'application/problem+json; charset=utf-8');

    const problem = JSON.parse(response.payload);
    assert.equal(problem.type, 'https://api.pizzaria.com/errors/validation-error');
    assert.equal(problem.title, 'Validation Error');
    assert.equal(problem.status, 422);
    assert.equal(problem.code, 'VALIDATION_FAILED');
    assert.ok(Array.isArray(problem.invalidParams));
    assert.ok(problem.invalidParams.length >= 2);

    const emailError = problem.invalidParams.find((p: { name: string }) => p.name === 'email');
    const passwordError = problem.invalidParams.find(
      (p: { name: string }) => p.name === 'password',
    );

    assert.ok(emailError);
    assert.ok(passwordError);
  });
});
