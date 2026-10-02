import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WebhookService } from '../../src/modules/payments/services/webhook.service.js';
import { BadRequestError } from '../../src/lib/errors.js';
import { generateHmacSignature } from '@pizzaria/security';
import { env } from '../../src/config/env.js';
import type {
  IPaymentRepository,
  PaymentRow,
} from '../../src/modules/payments/repositories/payment.repository.js';
import type { IRealtimeEventsService } from '../../src/modules/payments/services/realtime-events.service.js';

describe('Unit: WebhookService Branches & Event Routing', () => {
  let mockRepo: IPaymentRepository;
  let mockRealtime: IRealtimeEventsService;
  let service: WebhookService;
  const secret = env.PAYMENT_WEBHOOK_SECRET || 'test-secret';

  beforeEach(() => {
    mockRepo = {
      getTenantPaymentConfig: vi.fn(),
      updateTenantPaymentConfig: vi.fn(),
      createPayment: vi.fn(),
      updatePaymentStatus: vi.fn(),
      findPaymentById: vi.fn(),
      findPaymentByOrderId: vi.fn(),
      findPaymentByExternalReference: vi.fn(),
      isEventProcessed: vi.fn().mockResolvedValue(false),
      recordProcessedEvent: vi.fn().mockResolvedValue(undefined),
      transitionOrderToReceived: vi.fn().mockResolvedValue(undefined),
      findOrderForPayment: vi.fn(),
    };

    mockRealtime = {
      emitToKitchen: vi.fn().mockResolvedValue(undefined),
      onKitchenEvent: vi.fn(),
      removeKitchenEventListener: vi.fn(),
    };

    service = new WebhookService(mockRepo, mockRealtime);
  });

  it('deve rejeitar gateways não suportados com BadRequestError', async () => {
    await expect(
      service.handleWebhook({
        gateway: 'paypal',
        headers: {},
        rawBody: '{}',
        body: {},
      }),
    ).rejects.toThrow(BadRequestError);
  });

  it('deve processar evento do Stripe com client_reference_id e payment_intent.succeeded', async () => {
    const rawBody = JSON.stringify({
      id: 'evt_stripe_test_1',
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: 'pi_test_123',
          client_reference_id: 'ord-client-ref-1',
        },
      },
    });

    const nowSec = Math.floor(Date.now() / 1000);
    const signature = generateHmacSignature(
      `${nowSec}.${rawBody}`,
      env.STRIPE_WEBHOOK_SECRET || secret,
    );

    const mockPayment: PaymentRow = {
      id: 'pay-uuid-1',
      tenant_id: 'tenant-uuid-1',
      order_id: 'ord-client-ref-1',
      amount: 45.0,
      payment_method: 'credit_card',
      payment_method_detail: null,
      status: 'pending',
      gateway: 'stripe',
      external_reference: 'pi_test_123',
      saas_fee_amount: 0.9,
      net_merchant_amount: 44.1,
      split_type: 'percentage',
      split_rate: 0.02,
      split_fixed_fee: null,
      qr_code: null,
      qr_code_base64: null,
      ticket_url: null,
      expires_at: null,
      paid_at: null,
      change_for: null,
      card_last4: null,
      card_brand: null,
      gateway_metadata: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockRepo.findPaymentByExternalReference = vi.fn().mockResolvedValue(mockPayment);

    const result = await service.handleWebhook({
      gateway: 'stripe',
      headers: {
        'stripe-signature': `t=${nowSec},v1=${signature}`,
      },
      rawBody,
      body: JSON.parse(rawBody),
    });

    expect(result.received).toBe(true);
    expect(result.status).toBe('processed');
    expect(result.approved).toBe(true);
    expect(result.orderId).toBe('ord-client-ref-1');
    expect(mockRepo.transitionOrderToReceived).toHaveBeenCalledWith(
      'tenant-uuid-1',
      'ord-client-ref-1',
      expect.any(String),
    );
    expect(mockRealtime.emitToKitchen).toHaveBeenCalled();
  });

  it('deve processar evento Mercado Pago com fallback de busca de pagamento por orderId', async () => {
    const rawBody = JSON.stringify({
      id: 987654321,
      action: 'payment.created',
      data: {
        id: 'data-mp-123',
        status: 'approved',
        external_reference: 'ord-mp-ref-2',
      },
    });

    const nowSec = Math.floor(Date.now() / 1000);
    const signature = generateHmacSignature(rawBody, env.MERCADO_PAGO_WEBHOOK_SECRET || secret);

    const mockPayment: PaymentRow = {
      id: 'pay-uuid-2',
      tenant_id: 'tenant-uuid-1',
      order_id: 'ord-mp-ref-2',
      amount: 88.0,
      payment_method: 'pix',
      payment_method_detail: null,
      status: 'pending',
      gateway: 'mercadopago',
      external_reference: null,
      saas_fee_amount: 1.76,
      net_merchant_amount: 86.24,
      split_type: 'percentage',
      split_rate: 0.02,
      split_fixed_fee: null,
      qr_code: 'qr-code-pix',
      qr_code_base64: null,
      ticket_url: null,
      expires_at: null,
      paid_at: null,
      change_for: null,
      card_last4: null,
      card_brand: null,
      gateway_metadata: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockRepo.findPaymentByExternalReference = vi.fn().mockResolvedValue(null);
    mockRepo.findPaymentByOrderId = vi.fn().mockResolvedValue(mockPayment);

    const result = await service.handleWebhook({
      gateway: 'mercadopago',
      headers: {
        'x-signature': `ts=${nowSec},v1=${signature}`,
      },
      rawBody,
      body: JSON.parse(rawBody),
    });

    expect(result.received).toBe(true);
    expect(result.approved).toBe(true);
    expect(result.orderId).toBe('ord-mp-ref-2');
    expect(mockRepo.updatePaymentStatus).toHaveBeenCalled();
  });

  it('deve registrar evento não-aprovado sem transicionar pedido', async () => {
    const rawBody = JSON.stringify({
      id: 'evt_stripe_refund',
      type: 'charge.refunded',
      data: { object: { id: 'ch_123' } },
    });

    const nowSec = Math.floor(Date.now() / 1000);
    const signature = generateHmacSignature(
      `${nowSec}.${rawBody}`,
      env.STRIPE_WEBHOOK_SECRET || secret,
    );

    const result = await service.handleWebhook({
      gateway: 'stripe',
      headers: {
        'stripe-signature': `t=${nowSec},v1=${signature}`,
      },
      rawBody,
      body: JSON.parse(rawBody),
    });

    expect(result.received).toBe(true);
    expect(result.status).toBe('processed');
    expect(result.approved).toBe(false);
    expect(mockRepo.transitionOrderToReceived).not.toHaveBeenCalled();
  });
});
