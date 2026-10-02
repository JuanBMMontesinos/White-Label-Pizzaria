import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createTestApp, MOCK_ACTIVE_TENANT } from '../helpers/test-app.js';
import {
  paymentRepository,
  type PaymentRow,
} from '../../src/modules/payments/repositories/payment.repository.js';
import { generateHmacSignature } from '@pizzaria/security';
import { env } from '../../src/config/env.js';
import type { AppInstance } from '../../src/app.js';
import type { OrderStatus, PaymentStatus, PaymentMethod } from '@pizzaria/database';

describe('Integration Security: Validação de Webhooks Criptografados e Proteção Anti-Fraude', () => {
  let app: AppInstance;

  // In-memory database records
  const inMemoryPayments = new Map<string, PaymentRow>();
  const inMemoryProcessedEvents = new Set<string>();
  const inMemoryOrders = new Map<
    string,
    {
      id: string;
      tenantId: string;
      totalAmount: number;
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      paymentMethod: PaymentMethod;
      customerName: string | null;
      customerPhone: string | null;
    }
  >();

  const testOrderId = 'order-webhook-test-123';
  const testPaymentId = 'pay-webhook-test-456';
  const mpSecret = env.MERCADO_PAGO_WEBHOOK_SECRET || env.PAYMENT_WEBHOOK_SECRET;

  beforeEach(async () => {
    app = await createTestApp();
    inMemoryPayments.clear();
    inMemoryProcessedEvents.clear();
    inMemoryOrders.clear();

    // Initial order state: pending_payment
    inMemoryOrders.set(testOrderId, {
      id: testOrderId,
      tenantId: MOCK_ACTIVE_TENANT.id,
      totalAmount: 94.5,
      status: 'pending_payment',
      paymentStatus: 'pending',
      paymentMethod: 'pix',
      customerName: 'Cliente Webhook',
      customerPhone: '11999990000',
    });

    inMemoryPayments.set(testPaymentId, {
      id: testPaymentId,
      tenant_id: MOCK_ACTIVE_TENANT.id,
      order_id: testOrderId,
      gateway: 'mercadopago',
      external_reference: 'mp-payment-99999',
      payment_method: 'pix',
      payment_method_detail: null,
      status: 'pending',
      amount: 94.5,
      saas_fee_amount: 1.89,
      net_merchant_amount: 92.61,
      split_type: 'hybrid',
      split_rate: 0.02,
      split_fixed_fee: 0.5,
      qr_code: 'pix-code',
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
    });

    // Wire repository mocks
    paymentRepository.findOrderForPayment = async (_tenantId, orderId) => {
      return inMemoryOrders.get(orderId) ?? null;
    };

    paymentRepository.findPaymentByExternalReference = async (_gateway, externalRef) => {
      for (const p of inMemoryPayments.values()) {
        if (
          p.external_reference === externalRef ||
          p.order_id === externalRef ||
          p.id === externalRef
        ) {
          return p;
        }
      }
      return null;
    };

    paymentRepository.findPaymentById = async (id) => inMemoryPayments.get(id) ?? null;

    paymentRepository.updatePaymentStatus = async (paymentId, status, paidAt) => {
      const p = inMemoryPayments.get(paymentId);
      if (p) {
        p.status = status;
        p.paid_at = paidAt ?? new Date().toISOString();
      }
    };

    paymentRepository.transitionOrderToReceived = async (_tenantId, orderId) => {
      const o = inMemoryOrders.get(orderId);
      if (o) {
        o.status = 'received';
        o.paymentStatus = 'paid';
      }
    };

    paymentRepository.isEventProcessed = async (gateway, eventId) => {
      return inMemoryProcessedEvents.has(`${gateway}:${eventId}`);
    };

    paymentRepository.recordProcessedEvent = async (params) => {
      inMemoryProcessedEvents.add(`${params.gateway}:${params.eventId}`);
    };
  });

  describe('Assinaturas HMAC Forjadas e Inválidas', () => {
    it('deve rejeitar webhook Mercado Pago com assinatura HMAC forjada/falsa e NÃO alterar o status do pedido', async () => {
      const currentTs = Math.floor(Date.now() / 1000);
      const forgedSignature = `ts=${currentTs},v1=9999999999999999999999999999999999999999999999999999999999999999`;
      const requestId = randomUUID();

      const payload = {
        action: 'payment.created',
        type: 'payment',
        data: { id: 'mp-payment-99999' },
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'x-signature': forgedSignature,
          'x-request-id': requestId,
          'content-type': 'application/json',
        },
        payload,
      });

      // Deve responder 401 Unauthorized
      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.status).toBe(401);
      expect(body.code).toBe('INVALID_MERCADOPAGO_SIGNATURE');

      // GARANTIA DE INTEGRIDADE:
      // O pedido no banco de dados NÃO sofreu alteração! Permanece intacto em pending_payment
      const orderInDb = inMemoryOrders.get(testOrderId);
      expect(orderInDb?.status).toBe('pending_payment');
      expect(orderInDb?.paymentStatus).toBe('pending');

      // Nenhum evento foi computado em processed_events
      expect(inMemoryProcessedEvents.size).toBe(0);
    });

    it('deve rejeitar webhook Stripe com assinatura HMAC forjada e NÃO alterar o status do pedido', async () => {
      const nowSeconds = Math.floor(Date.now() / 1000);
      const forgedStripeSignature = `t=${nowSeconds},v1=forged_stripe_signature_hash_value_1234567890`;

      const payload = {
        id: 'evt_stripe_forged_1',
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_test_123',
            metadata: { orderId: testOrderId, tenantId: MOCK_ACTIVE_TENANT.id },
          },
        },
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/stripe',
        headers: {
          'stripe-signature': forgedStripeSignature,
          'content-type': 'application/json',
        },
        payload,
      });

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.code).toBe('INVALID_STRIPE_SIGNATURE');

      // O pedido permanece intacto
      const orderInDb = inMemoryOrders.get(testOrderId);
      expect(orderInDb?.status).toBe('pending_payment');
      expect(orderInDb?.paymentStatus).toBe('pending');
    });

    it('deve rejeitar webhook com cabeçalho de assinatura ausente', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'content-type': 'application/json',
        },
        payload: { action: 'payment.updated', data: { id: '123' } },
      });

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.code).toBe('MISSING_MERCADOPAGO_SIGNATURE');
    });
  });

  describe('Proteção contra Replay Attack (Ataque de Repetição Temporal)', () => {
    it('deve rejeitar webhook com timestamp antigo (> 5 minutos) mesmo com hash HMAC autêntico', async () => {
      const dataId = 'mp-payment-99999';
      const requestId = randomUUID();
      // Timestamp de 10 minutos atrás (600 segundos)
      const expiredTs = Math.floor(Date.now() / 1000) - 600;

      const manifest = `id:${dataId};request-id:${requestId};ts:${expiredTs};`;
      const validHmacForExpiredTs = generateHmacSignature(manifest, mpSecret);
      const expiredSignature = `ts=${expiredTs},v1=${validHmacForExpiredTs}`;

      const payload = {
        action: 'payment.updated',
        data: { id: dataId },
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'x-signature': expiredSignature,
          'x-request-id': requestId,
          'content-type': 'application/json',
        },
        payload,
      });

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.code).toBe('WEBHOOK_REPLAY_ATTACK_DETECTED');
      expect(body.detail).toContain('Replay attack detectado');

      // Pedido continua inalterado
      const orderInDb = inMemoryOrders.get(testOrderId);
      expect(orderInDb?.status).toBe('pending_payment');
    });
  });

  describe('Processamento Legítimo de Webhook Autenticado', () => {
    it('deve aceitar webhook com assinatura legítima, avançar status do pedido para received e gravar processed_events', async () => {
      const dataId = 'mp-payment-99999';
      const requestId = randomUUID();
      const currentTs = Math.floor(Date.now() / 1000);

      const manifest = `id:${dataId};request-id:${requestId};ts:${currentTs};`;
      const legitimateHash = generateHmacSignature(manifest, mpSecret);
      const legitimateSignature = `ts=${currentTs},v1=${legitimateHash}`;

      const payload = {
        id: 'evt-legit-001',
        action: 'payment.updated',
        data: { id: dataId, status: 'approved' },
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'x-signature': legitimateSignature,
          'x-request-id': requestId,
          'content-type': 'application/json',
        },
        payload,
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.received).toBe(true);
      expect(body.status).toBe('processed');
      expect(body.approved).toBe(true);

      // Status do pedido foi atualizado para received e pago
      const orderInDb = inMemoryOrders.get(testOrderId);
      expect(orderInDb?.status).toBe('received');
      expect(orderInDb?.paymentStatus).toBe('paid');

      // Pagamento foi marcado como pago
      const paymentInDb = inMemoryPayments.get(testPaymentId);
      expect(paymentInDb?.status).toBe('paid');

      // Evento foi registrado para proteção contra duplicidade
      expect(inMemoryProcessedEvents.has('mercadopago:mp_evt_evt-legit-001')).toBe(true);
    });

    it('deve ser idempotente caso o mesmo evento legítimo seja reenviado (already_processed)', async () => {
      const dataId = 'mp-payment-99999';
      const requestId = randomUUID();
      const currentTs = Math.floor(Date.now() / 1000);

      const manifest = `id:${dataId};request-id:${requestId};ts:${currentTs};`;
      const legitimateHash = generateHmacSignature(manifest, mpSecret);
      const legitimateSignature = `ts=${currentTs},v1=${legitimateHash}`;

      // Pré-marca o evento como já processado no banco
      inMemoryProcessedEvents.add('mercadopago:mp_evt_evt-already-processed-9');

      const payload = {
        id: 'evt-already-processed-9',
        action: 'payment.updated',
        data: { id: dataId, status: 'approved' },
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'x-signature': legitimateSignature,
          'x-request-id': requestId,
          'content-type': 'application/json',
        },
        payload,
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.received).toBe(true);
      expect(body.status).toBe('already_processed');
    });
  });
});
