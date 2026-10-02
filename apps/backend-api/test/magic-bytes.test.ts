import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateImageMagicBytes,
  MAX_CATALOG_IMAGE_SIZE,
} from '../src/modules/catalog/utils/magic-bytes.js';

describe('Utils: validateImageMagicBytes - Validação Estrita de Arquivos', () => {
  it('deve validar com sucesso imagem JPEG autêntica (magic bytes FF D8 FF)', () => {
    // Valid JPEG header: FF D8 FF E0 00 10 4A 46 49 46 00 01
    const jpegBuffer = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
    ]);

    const result = validateImageMagicBytes(jpegBuffer);

    assert.equal(result.isValid, true);
    assert.equal(result.mimeType, 'image/jpeg');
    assert.equal(result.extension, 'jpg');
    assert.ok(result.safeFileName.endsWith('.jpg'));
    assert.equal(result.sizeBytes, jpegBuffer.length);
  });

  it('deve validar com sucesso imagem PNG autêntica (magic bytes 89 50 4E 47 0D 0A 1A 0A)', () => {
    const pngBuffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
      0x52,
    ]);

    const result = validateImageMagicBytes(pngBuffer);

    assert.equal(result.isValid, true);
    assert.equal(result.mimeType, 'image/png');
    assert.equal(result.extension, 'png');
    assert.ok(result.safeFileName.endsWith('.png'));
  });

  it('deve validar com sucesso imagem WebP autêntica (RIFF...WEBP)', () => {
    // WebP structure: 4 bytes 'RIFF', 4 bytes length, 4 bytes 'WEBP'
    const webpBuffer = Buffer.from([
      0x52,
      0x49,
      0x46,
      0x46, // 'RIFF'
      0x24,
      0x00,
      0x00,
      0x00, // file size
      0x57,
      0x45,
      0x42,
      0x50, // 'WEBP'
      0x56,
      0x50,
      0x38,
      0x20, // 'VP8 '
    ]);

    const result = validateImageMagicBytes(webpBuffer);

    assert.equal(result.isValid, true);
    assert.equal(result.mimeType, 'image/webp');
    assert.equal(result.extension, 'webp');
    assert.ok(result.safeFileName.endsWith('.webp'));
  });

  it('deve rejeitar arquivo de texto disfarçado de imagem (.html ou .txt)', () => {
    const fakeImageBuffer = Buffer.from('<html><head><script>alert("hack")</script></head></html>');

    assert.throws(
      () => {
        validateImageMagicBytes(fakeImageBuffer);
      },
      {
        name: 'BadRequestError',
        message: /Apenas imagens JPEG, PNG ou WebP são permitidas/,
      },
    );
  });

  it('deve rejeitar binário executável disfarçado (MZ header)', () => {
    const exeBuffer = Buffer.from([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00,
    ]);

    assert.throws(
      () => {
        validateImageMagicBytes(exeBuffer);
      },
      {
        name: 'BadRequestError',
        message: /Apenas imagens JPEG, PNG ou WebP são permitidas/,
      },
    );
  });

  it('deve rejeitar arquivo menor que o cabeçalho mínimo (12 bytes)', () => {
    const tinyBuffer = Buffer.from([0xff, 0xd8, 0xff]);

    assert.throws(
      () => {
        validateImageMagicBytes(tinyBuffer);
      },
      {
        name: 'BadRequestError',
        message: /Arquivo corrompido ou menor que o cabeçalho mínimo/,
      },
    );
  });

  it('deve rejeitar arquivo que excede o limite de 2MB', () => {
    // 2MB + 1 byte
    const oversizedBuffer = Buffer.alloc(MAX_CATALOG_IMAGE_SIZE + 1, 0xff);

    assert.throws(
      () => {
        validateImageMagicBytes(oversizedBuffer);
      },
      {
        name: 'BadRequestError',
        message: /excedendo o limite máximo de 2MB/,
      },
    );
  });

  it('deve gerar nome com hash seguro e prefixo temporal para prevenir colisão', () => {
    const jpegBuffer = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x00, 0x00,
    ]);

    const result1 = validateImageMagicBytes(jpegBuffer);
    const result2 = validateImageMagicBytes(jpegBuffer);

    // Should contain a valid hex hash
    assert.match(result1.safeFileName, /^[0-9]+-[a-f0-9]{16}\.jpg$/);
    assert.match(result2.safeFileName, /^[0-9]+-[a-f0-9]{16}\.jpg$/);
  });
});
