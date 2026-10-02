import crypto from 'node:crypto';
import { BadRequestError } from '../../../lib/errors.js';

export const MAX_CATALOG_IMAGE_SIZE = 2 * 1024 * 1024; // 2MB

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type SupportedImageExtension = 'jpg' | 'png' | 'webp';

export interface ImageValidationResult {
  isValid: boolean;
  mimeType: SupportedImageMime;
  extension: SupportedImageExtension;
  safeFileName: string;
  sizeBytes: number;
}

/**
 * Validates real magic bytes of an uploaded file buffer.
 * Rejects disguised files (e.g. .exe, .html, .svg with malicious payloads).
 * Only JPEG, PNG and WebP under 2MB are permitted.
 */
export function validateImageMagicBytes(buffer: Buffer): ImageValidationResult {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestError('Nenhum arquivo enviado para upload.', 'EMPTY_FILE');
  }

  if (buffer.length > MAX_CATALOG_IMAGE_SIZE) {
    throw new BadRequestError(
      `O arquivo enviado possui ${(buffer.length / (1024 * 1024)).toFixed(2)}MB, excedendo o limite máximo de 2MB.`,
      'FILE_TOO_LARGE',
    );
  }

  if (buffer.length < 12) {
    throw new BadRequestError(
      'Arquivo corrompido ou menor que o cabeçalho mínimo exigido (12 bytes).',
      'CORRUPTED_FILE_HEADER',
    );
  }

  // 1. JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const safeFileName = `${Date.now()}-${hash}.jpg`;
    return {
      isValid: true,
      mimeType: 'image/jpeg',
      extension: 'jpg',
      safeFileName,
      sizeBytes: buffer.length,
    };
  }

  // 2. PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const safeFileName = `${Date.now()}-${hash}.png`;
    return {
      isValid: true,
      mimeType: 'image/png',
      extension: 'png',
      safeFileName,
      sizeBytes: buffer.length,
    };
  }

  // 3. WebP: 'RIFF' (bytes 0..3) and 'WEBP' (bytes 8..11)
  const isRiff =
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46;
  const isWebp =
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;

  if (isRiff && isWebp) {
    const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const safeFileName = `${Date.now()}-${hash}.webp`;
    return {
      isValid: true,
      mimeType: 'image/webp',
      extension: 'webp',
      safeFileName,
      sizeBytes: buffer.length,
    };
  }

  throw new BadRequestError(
    'Formato de arquivo não suportado. Apenas imagens JPEG, PNG ou WebP são permitidas.',
    'INVALID_IMAGE_MAGIC_BYTES',
  );
}
