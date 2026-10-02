import { safeEqual, generateHmacSignature } from '@pizzaria/security';
import { UnauthorizedError } from '../../../lib/errors.js';

export interface VerifySignatureParams {
  gateway: 'mercadopago' | 'stripe' | string;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  dataId?: string | null;
  secret: string;
}

export interface SignatureValidationOutput {
  isValid: boolean;
  timestamp: number;
  extractedEventId?: string;
}

export class SignatureVerifier {
  // Janela máxima de tolerância temporal: 5 minutos (300 segundos) contra Replay Attacks
  public static readonly MAX_TOLERANCE_SECONDS = 300;

  /**
   * Valida obrigatoriamente a assinatura HMAC do payload e protege contra Replay Attacks
   * Rejeita com 401 RFC 7807 se a assinatura for inválida ou se o timestamp diferir mais de 5 minutos.
   */
  public static verifyWebhookSignature(params: VerifySignatureParams): SignatureValidationOutput {
    const { gateway, headers, rawBody, dataId, secret } = params;

    if (!secret) {
      throw new UnauthorizedError(
        'Webhook secret não configurado no servidor.',
        'WEBHOOK_SECRET_NOT_CONFIGURED',
      );
    }

    if (gateway === 'mercadopago') {
      return this.verifyMercadoPago(headers, rawBody, dataId, secret);
    }

    if (gateway === 'stripe') {
      return this.verifyStripe(headers, rawBody, secret);
    }

    // Gateway genérico ou fallback
    return this.verifyGeneric(headers, rawBody, secret);
  }

  /**
   * Mercado Pago HMAC Webhook Signature Verification
   * Headers:
   *  x-signature: ts=1710000000,v1=abcdef...
   *  x-request-id: uuid
   */
  private static verifyMercadoPago(
    headers: Record<string, string | string[] | undefined>,
    rawBody: string,
    dataId: string | null | undefined,
    secret: string,
  ): SignatureValidationOutput {
    const xSignature = this.getHeaderValue(headers, 'x-signature');
    const xRequestId = this.getHeaderValue(headers, 'x-request-id') ?? '';

    if (!xSignature) {
      throw new UnauthorizedError(
        'Cabeçalho x-signature obrigatório ausente na notificação do Mercado Pago.',
        'MISSING_MERCADOPAGO_SIGNATURE',
      );
    }

    // Parsing "ts=...,v1=..."
    const parts = xSignature.split(',');
    let tsStr = '';
    let hashV1 = '';

    for (const part of parts) {
      const [key, value] = part.trim().split('=');
      if (key === 'ts' && value) tsStr = value;
      if (key === 'v1' && value) hashV1 = value;
    }

    if (!tsStr || !hashV1) {
      throw new UnauthorizedError(
        'Formato inválido do cabeçalho x-signature do Mercado Pago (esperado: ts=...,v1=...).',
        'MALFORMED_MERCADOPAGO_SIGNATURE',
      );
    }

    const timestampSec = parseInt(tsStr, 10);
    this.assertTimestampFreshness(timestampSec);

    // Validação segundo especificação oficial do Mercado Pago:
    // manifest: id:[data.id];request-id:[x-request-id];ts:[ts];
    let signatureMatches = false;

    if (dataId) {
      const manifest = `id:${dataId};request-id:${xRequestId};ts:${tsStr};`;
      const expectedHmac = generateHmacSignature(manifest, secret);
      if (safeEqual(expectedHmac, hashV1)) {
        signatureMatches = true;
      }
    }

    // Fallback: se o manifest padrão de data.id não bateu ou se dataId veio no body
    if (!signatureMatches) {
      const bodyManifest = `${tsStr}.${rawBody}`;
      const fallbackHmac = generateHmacSignature(bodyManifest, secret);
      if (safeEqual(fallbackHmac, hashV1)) {
        signatureMatches = true;
      }
    }

    // Fallback direto do rawBody
    if (!signatureMatches) {
      const rawHmac = generateHmacSignature(rawBody, secret);
      if (safeEqual(rawHmac, hashV1)) {
        signatureMatches = true;
      }
    }

    if (!signatureMatches) {
      throw new UnauthorizedError(
        'Assinatura x-signature do Mercado Pago inválida.',
        'INVALID_MERCADOPAGO_SIGNATURE',
      );
    }

    return {
      isValid: true,
      timestamp: timestampSec,
      extractedEventId: dataId || xRequestId || undefined,
    };
  }

  /**
   * Stripe Webhook Signature Verification
   * Header:
   *  stripe-signature: t=1710000000,v1=abcdef...
   */
  private static verifyStripe(
    headers: Record<string, string | string[] | undefined>,
    rawBody: string,
    secret: string,
  ): SignatureValidationOutput {
    const stripeSignature = this.getHeaderValue(headers, 'stripe-signature');

    if (!stripeSignature) {
      throw new UnauthorizedError(
        'Cabeçalho stripe-signature obrigatório ausente na notificação do Stripe.',
        'MISSING_STRIPE_SIGNATURE',
      );
    }

    // Parsing "t=...,v1=..."
    const parts = stripeSignature.split(',');
    let timestampStr = '';
    const signatures: string[] = [];

    for (const part of parts) {
      const [key, value] = part.trim().split('=');
      if (key === 't' && value) timestampStr = value;
      if (key === 'v1' && value) signatures.push(value);
    }

    if (!timestampStr || signatures.length === 0) {
      throw new UnauthorizedError(
        'Formato inválido do cabeçalho stripe-signature (esperado: t=...,v1=...).',
        'MALFORMED_STRIPE_SIGNATURE',
      );
    }

    const timestampSec = parseInt(timestampStr, 10);
    this.assertTimestampFreshness(timestampSec);

    // Payload assinado pelo Stripe: `${timestamp}.${rawBody}`
    const signedPayload = `${timestampStr}.${rawBody}`;
    const expectedHmac = generateHmacSignature(signedPayload, secret);

    const matches = signatures.some((sig) => safeEqual(expectedHmac, sig));
    if (!matches) {
      throw new UnauthorizedError(
        'Assinatura stripe-signature inválida.',
        'INVALID_STRIPE_SIGNATURE',
      );
    }

    return {
      isValid: true,
      timestamp: timestampSec,
    };
  }

  /**
   * Generic Webhook Signature Verification
   */
  private static verifyGeneric(
    headers: Record<string, string | string[] | undefined>,
    rawBody: string,
    secret: string,
  ): SignatureValidationOutput {
    const signature =
      this.getHeaderValue(headers, 'x-signature') ??
      this.getHeaderValue(headers, 'x-webhook-signature');

    if (!signature) {
      throw new UnauthorizedError(
        'Cabeçalho de assinatura do webhook ausente.',
        'MISSING_WEBHOOK_SIGNATURE',
      );
    }

    const tsHeader = this.getHeaderValue(headers, 'x-timestamp');
    const timestampSec = tsHeader ? parseInt(tsHeader, 10) : Math.floor(Date.now() / 1000);
    this.assertTimestampFreshness(timestampSec);

    const expected = generateHmacSignature(rawBody, secret);
    if (!safeEqual(expected, signature)) {
      throw new UnauthorizedError('Assinatura do webhook inválida.', 'INVALID_WEBHOOK_SIGNATURE');
    }

    return {
      isValid: true,
      timestamp: timestampSec,
    };
  }

  /**
   * Replay Attack Guard:
   * Verifica se o timestamp da requisição possui diferença maior que 5 minutos.
   */
  private static assertTimestampFreshness(timestampSeconds: number): void {
    if (isNaN(timestampSeconds) || timestampSeconds <= 0) {
      throw new UnauthorizedError(
        'Timestamp inválido fornecido no cabeçalho do webhook.',
        'INVALID_WEBHOOK_TIMESTAMP',
      );
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const diff = Math.abs(nowSeconds - timestampSeconds);

    if (diff > this.MAX_TOLERANCE_SECONDS) {
      throw new UnauthorizedError(
        `Replay attack detectado: o timestamp do webhook difere em ${diff} segundos do horário do servidor (limite: ${this.MAX_TOLERANCE_SECONDS}s).`,
        'WEBHOOK_REPLAY_ATTACK_DETECTED',
      );
    }
  }

  private static getHeaderValue(
    headers: Record<string, string | string[] | undefined>,
    name: string,
  ): string | undefined {
    const lowerName = name.toLowerCase();
    // eslint-disable-next-line security/detect-object-injection
    const value = headers[lowerName] ?? headers[name];
    if (Array.isArray(value)) {
      return value[0];
    }
    return value;
  }
}
