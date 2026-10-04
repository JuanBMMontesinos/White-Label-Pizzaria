import { describe, it, expect } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('Unit / Integration: POST /api/v1/ai/parse-menu', () => {
  it('rejects requests with missing menu files', async () => {
    const app = await buildApp();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/parse-menu',
      payload: {},
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.detail).toContain('Nenhum arquivo de cardápio detectado');
  });

  it('successfully parses menu via JSON base64 payload', async () => {
    const app = await buildApp();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/parse-menu',
      payload: {
        images: [
          {
            mimeType: 'image/jpeg',
            data: Buffer.from('fake-menu-image-content').toString('base64'),
            filename: 'cardapio_pizzaria.jpg',
          },
        ],
      },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.categories).toBeDefined();
    expect(Array.isArray(body.categories)).toBe(true);
    expect(body.categories.length).toBeGreaterThan(0);
    expect(body.sizes).toBeDefined();
    expect(body.borders_and_extras).toBeDefined();
    expect(body.metadata).toBeDefined();
    expect(body.metadata.detected_currency).toBe('BRL');
  });
});
