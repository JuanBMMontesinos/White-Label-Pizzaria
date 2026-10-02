import { describe, it, expect } from 'vitest';
import { SignatureVerifier } from '../../src/modules/payments/domain/signature-verifier.js';
import { generateHmacSignature } from '@pizzaria/security';
import { UnauthorizedError } from '../../src/lib/errors.js';

describe('Unit: SignatureVerifier (Validação de Assinaturas Webhook e Replay Guard)', () => {
  const secret = 'super-webhook-secret-key-123456';
  const rawBody = JSON.stringify({ event: 'payment.success', id: 'pay-123' });

  it('deve lançar erro se secret não for fornecido', () => {
    expect(() => {
      SignatureVerifier.verifyWebhookSignature({
        gateway: 'generic',
        headers: {},
        rawBody,
        secret: '',
      });
    }).toThrow(UnauthorizedError);
  });

  describe('Gateway Genérico', () => {
    it('deve validar assinatura válida com x-signature e x-timestamp', () => {
      const nowSec = Math.floor(Date.now() / 1000);
      const signature = generateHmacSignature(rawBody, secret);

      const result = SignatureVerifier.verifyWebhookSignature({
        gateway: 'generic',
        headers: {
          'x-signature': signature,
          'x-timestamp': String(nowSec),
        },
        rawBody,
        secret,
      });

      expect(result.isValid).toBe(true);
      expect(result.timestamp).toBe(nowSec);
    });

    it('deve validar assinatura quando vier no cabeçalho x-webhook-signature', () => {
      const signature = generateHmacSignature(rawBody, secret);

      const result = SignatureVerifier.verifyWebhookSignature({
        gateway: 'generic',
        headers: {
          'x-webhook-signature': signature,
        },
        rawBody,
        secret,
      });

      expect(result.isValid).toBe(true);
    });

    it('deve aceitar valor de cabeçalho quando passado como array', () => {
      const signature = generateHmacSignature(rawBody, secret);

      const result = SignatureVerifier.verifyWebhookSignature({
        gateway: 'generic',
        headers: {
          'x-signature': [signature, 'second-sig'],
        },
        rawBody,
        secret,
      });

      expect(result.isValid).toBe(true);
    });

    it('deve rejeitar requisição sem assinatura', () => {
      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'generic',
          headers: {},
          rawBody,
          secret,
        });
      }).toThrow(UnauthorizedError);
    });

    it('deve rejeitar requisição com assinatura HMAC incompatível', () => {
      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'generic',
          headers: {
            'x-signature': 'invalid-hash-here',
          },
          rawBody,
          secret,
        });
      }).toThrow(UnauthorizedError);
    });
  });

  describe('Replay Attack Guard & Timestamp Validation', () => {
    it('deve rejeitar timestamp NaN ou menor/igual a zero', () => {
      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'generic',
          headers: {
            'x-signature': 'abc',
            'x-timestamp': '-50',
          },
          rawBody,
          secret,
        });
      }).toThrow(UnauthorizedError);
    });

    it('deve rejeitar timestamp com diferença superior a 300 segundos', () => {
      const expiredTimestamp = Math.floor(Date.now() / 1000) - 400; // 6.6 minutos atrás
      const signature = generateHmacSignature(rawBody, secret);

      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'generic',
          headers: {
            'x-signature': signature,
            'x-timestamp': String(expiredTimestamp),
          },
          rawBody,
          secret,
        });
      }).toThrow(/Replay attack detectado/);
    });
  });

  describe('Mercado Pago Signature Verification', () => {
    it('deve rejeitar quando cabeçalho x-signature estiver ausente', () => {
      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'mercadopago',
          headers: {},
          rawBody,
          secret,
        });
      }).toThrow(/Cabeçalho x-signature obrigatório ausente/);
    });

    it('deve rejeitar cabeçalho x-signature malformatado', () => {
      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'mercadopago',
          headers: {
            'x-signature': 'malformed-signature-without-ts-and-v1',
          },
          rawBody,
          secret,
        });
      }).toThrow(/Formato inválido do cabeçalho x-signature/);
    });

    it('deve validar assinatura do Mercado Pago via fallback de rawBody', () => {
      const nowSec = Math.floor(Date.now() / 1000);
      const rawHmac = generateHmacSignature(rawBody, secret);

      const result = SignatureVerifier.verifyWebhookSignature({
        gateway: 'mercadopago',
        headers: {
          'x-signature': `ts=${nowSec},v1=${rawHmac}`,
          'x-request-id': 'req-mp-123',
        },
        rawBody,
        secret,
      });

      expect(result.isValid).toBe(true);
      expect(result.extractedEventId).toBe('req-mp-123');
    });

    it('deve validar assinatura do Mercado Pago via manifest de dataId', () => {
      const nowSec = Math.floor(Date.now() / 1000);
      const dataId = 'mp-data-999';
      const requestId = 'req-mp-777';
      const manifest = `id:${dataId};request-id:${requestId};ts:${nowSec};`;
      const hmac = generateHmacSignature(manifest, secret);

      const result = SignatureVerifier.verifyWebhookSignature({
        gateway: 'mercadopago',
        headers: {
          'x-signature': `ts=${nowSec},v1=${hmac}`,
          'x-request-id': requestId,
        },
        rawBody,
        dataId,
        secret,
      });

      expect(result.isValid).toBe(true);
      expect(result.extractedEventId).toBe(dataId);
    });

    it('deve rejeitar quando nenhuma das opções de HMAC coincidir', () => {
      const nowSec = Math.floor(Date.now() / 1000);

      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'mercadopago',
          headers: {
            'x-signature': `ts=${nowSec},v1=invalido`,
          },
          rawBody,
          secret,
        });
      }).toThrow(/Assinatura x-signature do Mercado Pago inválida/);
    });
  });

  describe('Stripe Signature Verification', () => {
    it('deve rejeitar quando cabeçalho stripe-signature estiver ausente', () => {
      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'stripe',
          headers: {},
          rawBody,
          secret,
        });
      }).toThrow(/Cabeçalho stripe-signature obrigatório ausente/);
    });

    it('deve rejeitar quando cabeçalho stripe-signature for malformatado', () => {
      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'stripe',
          headers: {
            'stripe-signature': 'formato-invalido',
          },
          rawBody,
          secret,
        });
      }).toThrow(/Formato inválido do cabeçalho stripe-signature/);
    });

    it('deve rejeitar quando assinatura do Stripe não bater com nenhuma das chaves v1 fornecidas', () => {
      const nowSec = Math.floor(Date.now() / 1000);

      expect(() => {
        SignatureVerifier.verifyWebhookSignature({
          gateway: 'stripe',
          headers: {
            'stripe-signature': `t=${nowSec},v1=hash1,v1=hash2`,
          },
          rawBody,
          secret,
        });
      }).toThrow(/Assinatura stripe-signature inválida/);
    });
  });
});
