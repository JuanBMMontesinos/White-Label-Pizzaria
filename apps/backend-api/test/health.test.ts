import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp } from './helpers/test-app.js';
import { healthRepository } from '../src/repositories/health.repository.js';

describe('GET /health - Healthcheck & Métricas', () => {
  it('deve retornar status 200 e integridade do banco de dados e memória quando saudável', async () => {
    const app = await createTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    assert.equal(response.statusCode, 200);

    const body = JSON.parse(response.payload);
    assert.equal(body.status, 'healthy');
    assert.equal(body.database.status, 'up');
    assert.ok(typeof body.database.latencyMs === 'number');
    assert.ok(body.memory.rssMb > 0);
    assert.ok(body.memory.heapTotalMb > 0);
    assert.ok(body.memory.heapUsedMb > 0);
    assert.ok(body.uptimeSeconds >= 0);
    assert.ok(body.nodeVersion.startsWith('v'));
  });

  it('deve retornar status 503 quando a conexão com o banco de dados falhar', async () => {
    const app = await createTestApp();

    // Simula queda de conexão do banco
    healthRepository.checkDatabaseHealth = async () => ({
      status: 'down',
      latencyMs: 50,
      error: 'Connection terminated unexpectedly',
    });

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    assert.equal(response.statusCode, 503);

    const body = JSON.parse(response.payload);
    assert.equal(body.status, 'unhealthy');
    assert.equal(body.database.status, 'down');
    assert.equal(body.database.error, 'Connection terminated unexpectedly');
  });
});
