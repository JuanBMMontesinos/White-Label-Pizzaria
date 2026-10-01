import {
  timingSafeEqual,
  createHmac,
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from 'crypto';

/**
 * Constant-time string comparison to prevent timing attacks.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');

  if (bufA.length !== bufB.length) {
    return false;
  }

  return timingSafeEqual(bufA, bufB);
}

/**
 * Generates an HMAC-SHA256 signature for payloads (e.g. webhook verification).
 */
export function generateHmacSignature(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

/**
 * Verifies an HMAC-SHA256 signature using timing-safe comparison.
 */
export function verifyHmacSignature(payload: string, secret: string, signature: string): boolean {
  const expected = generateHmacSignature(payload, secret);
  return safeEqual(expected, signature);
}

/**
 * Generates a cryptographically secure random token (hex encoded).
 */
export function generateSecureToken(byteLength = 32): string {
  return randomBytes(byteLength).toString('hex');
}

/**
 * Computes SHA-256 hash of a string.
 */
export function sha256(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  tag: string;
}

/**
 * Encrypts sensitive data using AES-256-GCM (Authenticated Encryption).
 * Generates a unique 96-bit (12-byte) initialization vector (IV) per encryption.
 * @param plaintext Data to encrypt
 * @param secretKey 256-bit (32 bytes) hex string or utf8 key
 */
export function encryptAesGcm(plaintext: string, secretKey: string): EncryptedPayload {
  const keyBuffer =
    secretKey.length === 64
      ? Buffer.from(secretKey, 'hex')
      : createHash('sha256').update(secretKey).digest();
  const iv = randomBytes(12); // Standard GCM IV size
  const cipher = createCipheriv('aes-256-gcm', keyBuffer, iv);

  let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
  ciphertext += cipher.final('hex');

  const tag = cipher.getAuthTag().toString('hex');

  return {
    ciphertext,
    iv: iv.toString('hex'),
    tag,
  };
}

/**
 * Decrypts data encrypted with AES-256-GCM.
 * Validates authentication tag to prevent tampering (ciphertext malleability).
 */
export function decryptAesGcm(encrypted: EncryptedPayload, secretKey: string): string {
  const keyBuffer =
    secretKey.length === 64
      ? Buffer.from(secretKey, 'hex')
      : createHash('sha256').update(secretKey).digest();
  const iv = Buffer.from(encrypted.iv, 'hex');
  const tag = Buffer.from(encrypted.tag, 'hex');
  const decipher = createDecipheriv('aes-256-gcm', keyBuffer, iv);

  decipher.setAuthTag(tag);

  let plaintext = decipher.update(encrypted.ciphertext, 'hex', 'utf8');
  plaintext += decipher.final('utf8');

  return plaintext;
}
