import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MenuImportPayloadSchema,
  validateMenuMedia,
  MenuOcrParser,
  getSampleMenuPayload,
  normalizeMediaFilesToBase64,
  MenuOcrValidationError,
} from '../dist/menu-ocr/index.js';

test('MenuImportPayloadSchema - Validates complete pizzeria payload', () => {
  const sample = getSampleMenuPayload(1);
  const validated = MenuImportPayloadSchema.parse(sample);

  assert.equal(validated.categories.length, 3);
  assert.equal(validated.sizes.length, 4);
  assert.equal(validated.borders_and_extras.length, 4);
  assert.equal(validated.metadata.detected_currency, 'BRL');
});

test('MenuImportPayloadSchema - Flags items requiring review', () => {
  const payload = {
    categories: [
      {
        name: 'Pizzas Especiais',
        sort_order: 1,
        items: [
          {
            name: 'Picanha com Alho',
            description: 'Picanha, muçarela e alho dourado',
            is_pizza: true,
            additional_price: 10,
            size_prices: [
              {
                size_name: 'Grande',
                price: 85.0,
                requires_review: true,
                review_reason: 'Preço parcialmente borrado na borda da folha',
              },
            ],
            requires_review: true,
            review_reason: 'Preço borrado no cardápio de papel',
          },
        ],
      },
    ],
    sizes: [
      {
        name: 'Grande',
        slices: 8,
        max_flavors: 2,
        base_price: 60.0,
        requires_review: false,
      },
    ],
    borders_and_extras: [
      {
        name: 'Borda Catupiry',
        category: 'border',
        price: 10.0,
        requires_review: false,
      },
    ],
    metadata: {
      confidence_score: 0.88,
      warnings: ['Preço ilegível marcado para revisão'],
      detected_currency: 'BRL',
      source_files_count: 1,
      total_products_detected: 1,
      total_review_items: 1,
    },
  };

  const parsed = MenuImportPayloadSchema.parse(payload);
  assert.equal(parsed.categories[0].items[0].requires_review, true);
  assert.equal(parsed.categories[0].items[0].review_reason, 'Preço borrado no cardápio de papel');
  assert.equal(parsed.categories[0].items[0].size_prices[0].requires_review, true);
});

test('validateMenuMedia - Enforces 1 to 5 files limit and valid mime types', () => {
  // Empty files
  assert.throws(
    () => validateMenuMedia([]),
    (err) => err instanceof MenuOcrValidationError && err.message.includes('pelo menos 1 foto'),
  );

  // More than 5 files
  const sixFiles = Array.from({ length: 6 }, (_, i) => ({
    mimeType: 'image/jpeg',
    data: 'dGVzdA==',
    filename: `foto_${i}.jpg`,
  }));
  assert.throws(
    () => validateMenuMedia(sixFiles),
    (err) => err instanceof MenuOcrValidationError && err.message.includes('Limite máximo'),
  );

  // Invalid mime type
  assert.throws(
    () =>
      validateMenuMedia([
        {
          mimeType: 'text/plain',
          data: 'dGVzdA==',
          filename: 'cardapio.txt',
        },
      ]),
    (err) => err instanceof MenuOcrValidationError && err.message.includes('não suportado'),
  );

  // Valid files (JPG, PNG, PDF)
  assert.doesNotThrow(() =>
    validateMenuMedia([
      { mimeType: 'image/jpeg', data: 'dGVzdA==', filename: 'page1.jpg' },
      { mimeType: 'image/png', data: 'dGVzdA==', filename: 'page2.png' },
      { mimeType: 'application/pdf', data: 'dGVzdA==', filename: 'cardapio.pdf' },
    ]),
  );
});

test('normalizeMediaFilesToBase64 - Converts buffer or clean base64 data', () => {
  const normalized = normalizeMediaFilesToBase64([
    {
      mimeType: 'IMAGE/JPEG',
      data: 'data:image/jpeg;base64,dGVzdA==',
    },
    {
      mimeType: 'image/png',
      buffer: Buffer.from('hello-image'),
    },
  ]);

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].mimeType, 'image/jpeg');
  assert.equal(normalized[0].data, 'dGVzdA==');
  assert.equal(normalized[1].mimeType, 'image/png');
  assert.equal(normalized[1].data, Buffer.from('hello-image').toString('base64'));
});

test('MenuOcrParser - Runs mock and validates aggregated counts', async () => {
  const parser = new MenuOcrParser();
  const result = await parser.parseMenu(
    [{ mimeType: 'image/jpeg', data: 'dGVzdA==', filename: 'menu.jpg' }],
    { forceMock: true },
  );

  assert.ok(result.categories.length > 0);
  assert.ok(result.sizes.length > 0);
  assert.equal(result.metadata.source_files_count, 1);
  assert.equal(result.metadata.detected_currency, 'BRL');
  assert.ok(result.metadata.total_products_detected >= 5);
  assert.ok(result.metadata.total_review_items >= 1);
});
