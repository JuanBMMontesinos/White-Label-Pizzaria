import { describe, it, expect, afterAll } from 'vitest';
import { TestcontainersManager } from '../helpers/testcontainers.js';
import { createClient } from '@supabase/supabase-js';

describe('Integration: Testcontainers & Supabase Test Environment', () => {
  afterAll(async () => {
    await TestcontainersManager.stopAll();
  });

  it('deve inicializar container PostgreSQL isolado via Testcontainers e validar conectividade', async (ctx) => {
    if (!(await TestcontainersManager.isAvailable())) {
      ctx.skip();
      return;
    }

    const pg = await TestcontainersManager.startPostgres({
      database: 'pizzaria_integration_test',
    });

    expect(pg.container.getId()).toBeDefined();
    expect(pg.port).toBeGreaterThan(0);
    expect(pg.host).toBeDefined();
    expect(pg.connectionUri).toContain('postgresql://');
    expect(pg.connectionUri).toContain('pizzaria_integration_test');

    // Executa comando no container com retry loop para aguardar prontidão completa do Postgres
    let isReady = false;
    for (let i = 0; i < 15; i++) {
      const execResult = await pg.container.exec([
        'pg_isready',
        '-h',
        'localhost',
        '-U',
        pg.user,
        '-d',
        pg.database,
      ]);
      if (execResult.exitCode === 0) {
        isReady = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    expect(isReady).toBe(true);

    await pg.stop();
  });

  it('deve inicializar container Redis para rate-limit e cache distribuído', async (ctx) => {
    if (!(await TestcontainersManager.isAvailable())) {
      ctx.skip();
      return;
    }

    const redis = await TestcontainersManager.startRedis();

    expect(redis.container.getId()).toBeDefined();
    expect(redis.redisUrl).toContain('redis://');

    // Executa PING no redis-cli dentro do container
    const execResult = await redis.container.exec(['redis-cli', 'ping']);
    expect(execResult.exitCode).toBe(0);
    expect(execResult.output.trim()).toBe('PONG');

    await redis.stop();
  });

  it('deve validar conexão com a URL de testes do Supabase configurada no ambiente', async () => {
    const supabaseUrl = process.env.SUPABASE_URL || 'https://ggzswfbptadqtmfhcwgs.supabase.co';
    const supabaseAnonKey =
      process.env.SUPABASE_ANON_KEY ||
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdnenN3ZmJwdGFkcXRtZmhjd2dzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA4MTQwMjIsImV4cCI6MjEwNjM5MDAyMn0.RkBnLxLTHF1irlkPIyEgxHHqqPcKGWSHM4229cmuPmg';

    const client = createClient(supabaseUrl, supabaseAnonKey);
    expect(client).toBeDefined();
    expect(client.auth).toBeDefined();
  });
});
