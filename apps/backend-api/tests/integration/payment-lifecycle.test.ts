import { describe, test, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createTestApp, MOCK_ACTIVE_TENANT } from '../helpers/test-app.js';
import {
  paymentRepository,
  type PaymentRow,
} from '../../src/modules/payments/repositories/payment.repository.js';
import { FeeCalculator } from '../../src/modules/payments/domain/fee-calculator.js';
import { realtimeEventsService } from '../../src/modules/payments/services/realtime-events.service.js';
import { generateHmacSignature, sha256 } from '@pizzaria/security';
import { env } from '../../src/config/env.js';
import type { AppInstance } from '../../src/app.js';
import type {
  KitchenOrderEvent,
  TenantPaymentConfig,
} from '../../src/modules/payments/domain/payment-types.js';
import type { PaymentStatus, OrderStatus, PaymentMethod } from '@pizzaria/database';

describe('Módulo de Pagamentos, Split Automático e Webhooks Resilientes', () => {
  let app: AppInstance;

  // In-memory test stores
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

  let tenantPaymentConfig: TenantPaymentConfig = {
    tenantId: MOCK_ACTIVE_TENANT.id,
    saasFeeType: 'fixed',
    saasFeeFixed: 0.75, // R$ 0,75 taxa fixa
    saasFeePercent: 0.02, // 2%
    mpAccessToken: 'TEST-APP-USR-MOCK-TOKEN',
    mpPublicKey: 'TEST-APP-USR-MOCK-PUBLIC',
    stripeAccountId: 'acct_1MockPizzariaBella',
    paymentGatewayPreferred: 'mercadopago',
  };

  const capturedKitchenEvents: KitchenOrderEvent[] = [];

  beforeEach(async () => {
    app = await createTestApp();
    inMemoryPayments.clear();
    inMemoryProcessedEvents.clear();
    inMemoryOrders.clear();
    capturedKitchenEvents.length = 0;

    // Reset default tenant payment config
    tenantPaymentConfig = {
      tenantId: MOCK_ACTIVE_TENANT.id,
      saasFeeType: 'fixed',
      saasFeeFixed: 0.75,
      saasFeePercent: 0.02,
      mpAccessToken: 'TEST-APP-USR-MOCK-TOKEN',
      mpPublicKey: 'TEST-APP-USR-MOCK-PUBLIC',
      stripeAccountId: 'acct_1MockPizzariaBella',
      paymentGatewayPreferred: 'mercadopago',
    };

    // Kitchen WebSocket event listener
    realtimeEventsService.removeAllListeners();
    realtimeEventsService.onKitchenEvent((ev) => {
      capturedKitchenEvents.push(ev);
    });

    // Mock repository functions for fast, deterministic unit/integration testing
    paymentRepository.getTenantPaymentConfig = async (tId: string) => ({
      ...tenantPaymentConfig,
      tenantId: tId,
    });

    paymentRepository.updateTenantPaymentConfig = async (
      _tId: string,
      cfg: Partial<TenantPaymentConfig>,
    ) => {
      tenantPaymentConfig = {
        ...tenantPaymentConfig,
        ...cfg,
      };
    };

    paymentRepository.findOrderForPayment = async (_tId: string, oId: string) => {
      return inMemoryOrders.get(oId) ?? null;
    };

    paymentRepository.createPayment = async (data) => {
      const id = randomUUID();
      const row: PaymentRow = {
        id,
        tenant_id: data.tenant_id,
        order_id: data.order_id,
        gateway: data.gateway,
        external_reference: data.external_reference ?? null,
        payment_method: data.payment_method,
        payment_method_detail: data.payment_method_detail ?? null,
        status: data.status ?? 'pending',
        amount: Number(data.amount),
        saas_fee_amount: Number(data.saas_fee_amount ?? 0),
        net_merchant_amount: Number(data.net_merchant_amount ?? 0),
        split_type: data.split_type ?? 'none',
        split_rate:
          data.split_rate !== undefined && data.split_rate !== null
            ? Number(data.split_rate)
            : null,
        split_fixed_fee:
          data.split_fixed_fee !== undefined && data.split_fixed_fee !== null
            ? Number(data.split_fixed_fee)
            : null,
        qr_code: data.qr_code ?? null,
        qr_code_base64: data.qr_code_base64 ?? null,
        ticket_url: data.ticket_url ?? null,
        expires_at: data.expires_at ?? null,
        paid_at: data.paid_at ?? null,
        change_for:
          data.change_for !== undefined && data.change_for !== null
            ? Number(data.change_for)
            : null,
        card_last4: data.card_last4 ?? null,
        card_brand: data.card_brand ?? null,
        gateway_metadata: data.gateway_metadata ?? {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      inMemoryPayments.set(id, row);
      return row;
    };

    paymentRepository.findPaymentById = async (id: string) => {
      return inMemoryPayments.get(id) ?? null;
    };

    paymentRepository.findPaymentByOrderId = async (_tId: string, oId: string) => {
      for (const p of inMemoryPayments.values()) {
        if (p.order_id === oId) return p;
      }
      return null;
    };

    paymentRepository.findPaymentByExternalReference = async (
      gateway: string,
      externalRef: string,
    ) => {
      for (const p of inMemoryPayments.values()) {
        if (p.gateway === gateway && p.external_reference === externalRef) return p;
      }
      return null;
    };

    paymentRepository.updatePaymentStatus = async (
      paymentId: string,
      status: PaymentStatus,
      paidAt?: string | null,
    ) => {
      const p = inMemoryPayments.get(paymentId);
      if (p) {
        p.status = status;
        if (paidAt) p.paid_at = paidAt;
        p.updated_at = new Date().toISOString();
      }
    };

    paymentRepository.isEventProcessed = async (gateway: string, eventId: string) => {
      return inMemoryProcessedEvents.has(`${gateway}:${eventId}`);
    };

    paymentRepository.recordProcessedEvent = async (params) => {
      inMemoryProcessedEvents.add(`${params.gateway}:${params.eventId}`);
    };

    paymentRepository.transitionOrderToReceived = async (_tId: string, oId: string) => {
      const ord = inMemoryOrders.get(oId);
      if (ord) {
        ord.status = 'received';
        ord.paymentStatus = 'paid';
      }
    };
  });

  // ============================================================================
  // REQUISITO 1: MODELO DE MONETIZAÇÃO WHITE-LABEL (SPLIT AUTOMÁTICO)
  // ============================================================================
  describe('1. Modelo de Monetização White-Label (Split Automático)', () => {
    test('FeeCalculator: calcula taxa fixa por pedido (ex: R$ 0,75 para a plataforma, R$ 74,75 para a pizzaria)', () => {
      const split = FeeCalculator.calculateSplit({
        totalAmount: 75.5,
        tenantConfig: {
          ...tenantPaymentConfig,
          saasFeeType: 'fixed',
          saasFeeFixed: 0.75,
        },
      });

      assert.equal(split.totalAmount, 75.5);
      assert.equal(split.saasFeeAmount, 0.75);
      assert.equal(split.netMerchantAmount, 74.75);
      assert.equal(split.splitType, 'fixed');
      assert.equal(split.saasFeeAmount + split.netMerchantAmount, 75.5);
    });

    test('FeeCalculator: calcula taxa percentual (ex: 2.0% de R$ 100,00 = R$ 2,00 para a plataforma, R$ 98,00 para a pizzaria)', () => {
      const split = FeeCalculator.calculateSplit({
        totalAmount: 100.0,
        tenantConfig: {
          ...tenantPaymentConfig,
          saasFeeType: 'percentage',
          saasFeePercent: 0.02,
        },
      });

      assert.equal(split.totalAmount, 100.0);
      assert.equal(split.saasFeeAmount, 2.0);
      assert.equal(split.netMerchantAmount, 98.0);
      assert.equal(split.splitType, 'percentage');
      assert.equal(split.splitRate, 0.02);
    });

    test('FeeCalculator: calcula taxa híbrida (R$ 0,50 fixo + 1.5% do pedido)', () => {
      const split = FeeCalculator.calculateSplit({
        totalAmount: 100.0,
        tenantConfig: {
          ...tenantPaymentConfig,
          saasFeeType: 'hybrid',
          saasFeeFixed: 0.5,
          saasFeePercent: 0.015,
        },
      });

      // 0.50 + 1.50 = 2.00
      assert.equal(split.saasFeeAmount, 2.0);
      assert.equal(split.netMerchantAmount, 98.0);
      assert.equal(split.splitType, 'hybrid');
    });

    test('FeeCalculator: para pagamentos na entrega (dinheiro/maquininha), define splitType como deferred_invoice', () => {
      const split = FeeCalculator.calculateSplit({
        totalAmount: 80.0,
        tenantConfig: tenantPaymentConfig,
        isOffline: true,
      });

      assert.equal(split.splitType, 'deferred_invoice');
      assert.equal(split.saasFeeAmount, 0.75); // Registra R$ 0,75 de taxa a faturar no fechamento
      assert.equal(split.netMerchantAmount, 79.25);
    });

    test('FeeCalculator: proteção de teto (taxa do SaaS nunca excede o valor total do pedido)', () => {
      const split = FeeCalculator.calculateSplit({
        totalAmount: 0.5,
        tenantConfig: {
          ...tenantPaymentConfig,
          saasFeeType: 'fixed',
          saasFeeFixed: 0.75,
        },
      });

      assert.equal(split.saasFeeAmount, 0.5);
      assert.equal(split.netMerchantAmount, 0.0);
    });

    test('POST /api/v1/payments/simulate-fee: endpoint público/protegido para conferência do split', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/simulate-fee',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
        payload: {
          amount: 85.0,
        },
      });

      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.totalAmount, 85.0);
      assert.equal(body.saasFeeAmount, 0.75);
      assert.equal(body.netMerchantAmount, 84.25);
    });
  });

  // ============================================================================
  // REQUISITO 2: FORMAS DE PAGAMENTO NO MVP (PIX, CARTÃO ONLINE, ENTREGA)
  // ============================================================================
  describe('2. Formas de Pagamento no MVP', () => {
    test('Pix Dinâmico (Mercado Pago): gera QR Code Base64 e Copia-e-Cola com expiração de 15 minutos e split', async () => {
      const orderId = randomUUID();
      inMemoryOrders.set(orderId, {
        id: orderId,
        tenantId: MOCK_ACTIVE_TENANT.id,
        totalAmount: 75.5,
        status: 'pending_payment',
        paymentStatus: 'pending',
        paymentMethod: 'pix',
        customerName: 'Maria Silva',
        customerPhone: '11988887777',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/charge',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
        payload: {
          orderId,
          paymentMethod: 'pix',
          gateway: 'mercadopago',
          payer: {
            name: 'Maria Silva',
            email: 'maria@gmail.com',
            cpf: '123.456.789-00',
          },
        },
      });

      assert.equal(res.statusCode, 201);
      const data = res.json();

      assert.equal(data.orderId, orderId);
      assert.equal(data.gateway, 'mercadopago');
      assert.equal(data.paymentMethod, 'pix');
      assert.equal(data.status, 'pending');
      assert.equal(data.amount, 75.5);

      // Verificação do Split Automático
      assert.equal(data.split.saasFeeAmount, 0.75);
      assert.equal(data.split.netMerchantAmount, 74.75);
      assert.equal(data.split.splitType, 'fixed');

      // Verificação do Pix Dinâmico
      assert.ok(data.pix, 'Objeto pix deve estar presente');
      assert.ok(data.pix.qrCode.startsWith('00020126'), 'Pix Copia e Cola no padrão EMV do BC');
      assert.ok(data.pix.qrCodeBase64.length > 20, 'QR Code Base64 presente');

      // Expiração de 15 minutos (tolerância de alguns segundos)
      const expirationDate = new Date(data.pix.expiresAt);
      const diffMinutes = (expirationDate.getTime() - Date.now()) / (1000 * 60);
      assert.ok(
        diffMinutes >= 14 && diffMinutes <= 16,
        `Expiração esperada em ~15 min, recebido: ${diffMinutes}`,
      );

      // Validação de persistência na tabela payments
      const storedPayment = await paymentRepository.findPaymentByOrderId(
        MOCK_ACTIVE_TENANT.id,
        orderId,
      );
      assert.ok(storedPayment, 'Pagamento deve estar salvo no banco');
      assert.equal(storedPayment.gateway, 'mercadopago');
      assert.equal(storedPayment.split_type, 'fixed');
      assert.equal(storedPayment.saas_fee_amount, 0.75);
    });

    test('Cartão de Crédito Online: tokenização front-end e PCI-DSS (NUNCA armazena dados de cartão)', async () => {
      const orderId = randomUUID();
      inMemoryOrders.set(orderId, {
        id: orderId,
        tenantId: MOCK_ACTIVE_TENANT.id,
        totalAmount: 90.0,
        status: 'pending_payment',
        paymentStatus: 'pending',
        paymentMethod: 'credit_card',
        customerName: 'Carlos Souza',
        customerPhone: '11977776666',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/charge',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
        payload: {
          orderId,
          paymentMethod: 'credit_card',
          gateway: 'mercadopago',
          cardToken: 'tok_live_frontend_token_987654321', // Token seguro do front-end
          cardBrand: 'mastercard',
          cardLast4: '5566',
          installments: 1,
          payer: {
            email: 'carlos@gmail.com',
          },
        },
      });

      assert.equal(res.statusCode, 201);
      const data = res.json();

      assert.equal(data.status, 'paid');
      assert.equal(data.card.cardBrand, 'mastercard');
      assert.equal(data.card.cardLast4, '5566');

      // Verificação PCI-DSS: no banco de dados, apenas last4 e brand são armazenados
      const storedPayment = await paymentRepository.findPaymentByOrderId(
        MOCK_ACTIVE_TENANT.id,
        orderId,
      );
      assert.ok(storedPayment);
      assert.equal(storedPayment.card_last4, '5566');
      assert.equal(storedPayment.card_brand, 'mastercard');

      // Garante que não existem campos de cartão sensíveis no registro
      assert.equal((storedPayment as Record<string, unknown>).card_number, undefined);
      assert.equal((storedPayment as Record<string, unknown>).cvv, undefined);

      // Verificação de avanço imediato do pedido para 'received' e emissão para a cozinha
      const orderState = inMemoryOrders.get(orderId);
      assert.equal(orderState?.status, 'received');
      assert.equal(orderState?.paymentStatus, 'paid');

      assert.equal(capturedKitchenEvents.length, 1);
      const kitchenEvent = capturedKitchenEvents[0];
      assert.ok(kitchenEvent);
      assert.equal(kitchenEvent.event, 'order.payment_approved');
      assert.equal(kitchenEvent.orderId, orderId);
    });

    test('Pagamento na Entrega: opção dinheiro com troco e split faturado posteriormente', async () => {
      const orderId = randomUUID();
      inMemoryOrders.set(orderId, {
        id: orderId,
        tenantId: MOCK_ACTIVE_TENANT.id,
        totalAmount: 65.0,
        status: 'received',
        paymentStatus: 'pending',
        paymentMethod: 'cash',
        customerName: 'Renato Lima',
        customerPhone: '11966665555',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/charge',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
        payload: {
          orderId,
          paymentMethod: 'cash',
          changeFor: 100.0, // Troco para R$ 100,00
        },
      });

      assert.equal(res.statusCode, 201);
      const data = res.json();

      assert.equal(data.paymentMethod, 'cash');
      assert.equal(data.gateway, 'offline');
      assert.equal(data.status, 'pending');
      assert.equal(data.split.splitType, 'deferred_invoice');
      assert.equal(data.split.saasFeeAmount, 0.75); // Faturamento de R$ 0,75 para cobrança posterior
      assert.equal(data.offline?.changeFor, 100.0);

      // Checa se evento de pedido na entrega foi emitido para a cozinha
      assert.equal(capturedKitchenEvents.length, 1);
      const kitchenEvent = capturedKitchenEvents[0];
      assert.ok(kitchenEvent);
      assert.equal(kitchenEvent.event, 'order.created_cash');
    });

    test('Pagamento na Entrega: rejeita solicitação de troco inferior ao total do pedido com 400', async () => {
      const orderId = randomUUID();
      inMemoryOrders.set(orderId, {
        id: orderId,
        tenantId: MOCK_ACTIVE_TENANT.id,
        totalAmount: 80.0,
        status: 'received',
        paymentStatus: 'pending',
        paymentMethod: 'cash',
        customerName: 'Renato Lima',
        customerPhone: '11966665555',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/charge',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
        payload: {
          orderId,
          paymentMethod: 'cash',
          changeFor: 50.0, // R$ 50 é menor que R$ 80!
        },
      });

      assert.equal(res.statusCode, 400);
      const err = res.json();
      assert.equal(err.code, 'INVALID_CHANGE_AMOUNT');
    });
  });

  // ============================================================================
  // REQUISITO 3: WEBHOOK RECEIVER CRIPTOGRAFADO & RESILIENTE
  // ============================================================================
  describe('3. Webhook Receiver Criptografado & Resiliente', () => {
    const webhookSecretMP = env.MERCADO_PAGO_WEBHOOK_SECRET;
    const webhookSecretStripe = env.STRIPE_WEBHOOK_SECRET;

    test('Validação de Assinatura: rejeita webhook sem cabeçalho com 401 Unauthorized', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        payload: {
          action: 'payment.created',
          data: { id: '12345' },
        },
      });

      assert.equal(res.statusCode, 401);
      const err = res.json();
      assert.equal(err.code, 'MISSING_MERCADOPAGO_SIGNATURE');
    });

    test('Validação de Assinatura: rejeita assinatura forjada ou HMAC inválido com 401 Unauthorized', async () => {
      const nowSeconds = Math.floor(Date.now() / 1000);
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'x-signature': `ts=${nowSeconds},v1=assinatura_forjada_completamente_invalida_123456`,
          'x-request-id': 'req-test-uuid',
        },
        payload: {
          action: 'payment.created',
          data: { id: '12345' },
        },
      });

      assert.equal(res.statusCode, 401);
      const err = res.json();
      assert.equal(err.code, 'INVALID_MERCADOPAGO_SIGNATURE');
    });

    test('Proteção contra Replay Attack: rejeita evento com timestamp superior a 5 minutos com 401', async () => {
      // Timestamp de 10 minutos atrás (600 segundos)
      const oldTimestamp = Math.floor(Date.now() / 1000) - 600;
      const manifest = `id:99999;request-id:req-replay;ts:${oldTimestamp};`;
      const validHmacForOldTs = generateHmacSignature(manifest, webhookSecretMP);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'x-signature': `ts=${oldTimestamp},v1=${validHmacForOldTs}`,
          'x-request-id': 'req-replay',
        },
        payload: {
          action: 'payment.created',
          data: { id: '99999' },
        },
      });

      assert.equal(res.statusCode, 401);
      const err = res.json();
      assert.equal(err.code, 'WEBHOOK_REPLAY_ATTACK_DETECTED');
    });

    test('Mercado Pago: processa webhook aprovado (payment.approved), transiciona pedido e emite WebSocket para a cozinha', async () => {
      const orderId = randomUUID();
      const externalRef = 'mp_pay_888888';

      // 1. Setup order in pending_payment
      inMemoryOrders.set(orderId, {
        id: orderId,
        tenantId: MOCK_ACTIVE_TENANT.id,
        totalAmount: 95.0,
        status: 'pending_payment',
        paymentStatus: 'pending',
        paymentMethod: 'pix',
        customerName: 'Lucas Oliveira',
        customerPhone: '11955554444',
      });

      // 2. Setup initial pending payment transaction
      const paymentId = randomUUID();
      inMemoryPayments.set(paymentId, {
        id: paymentId,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        order_id: orderId,
        gateway: 'mercadopago',
        external_reference: externalRef,
        payment_method: 'pix',
        payment_method_detail: 'pix',
        status: 'pending',
        amount: 95.0,
        saas_fee_amount: 0.75,
        net_merchant_amount: 94.25,
        split_type: 'fixed',
        split_rate: 0.02,
        split_fixed_fee: 0.75,
        qr_code: '000201...',
        qr_code_base64: 'iVBORw0...',
        ticket_url: null,
        expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        paid_at: null,
        change_for: null,
        card_last4: null,
        card_brand: null,
        gateway_metadata: {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      // 3. Prepare authentic Mercado Pago Webhook payload and HMAC signature
      const nowSeconds = Math.floor(Date.now() / 1000);
      const requestId = 'req-mp-valid-1';
      const manifest = `id:${externalRef};request-id:${requestId};ts:${nowSeconds};`;
      const hmacSignature = generateHmacSignature(manifest, webhookSecretMP);

      const payload = {
        action: 'payment.updated',
        status: 'approved',
        data: {
          id: externalRef,
          status: 'approved',
        },
      };

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'x-signature': `ts=${nowSeconds},v1=${hmacSignature}`,
          'x-request-id': requestId,
        },
        payload,
      });

      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.received, true);
      assert.equal(body.approved, true);
      assert.equal(body.orderId, orderId);

      // Verificação 1: Status do pedido transicionado imediatamente para 'received' e payment_status para 'paid'
      const updatedOrder = inMemoryOrders.get(orderId);
      assert.equal(updatedOrder?.status, 'received');
      assert.equal(updatedOrder?.paymentStatus, 'paid');

      // Verificação 2: Transação em payments atualizada para 'paid'
      const updatedPayment = inMemoryPayments.get(paymentId);
      assert.equal(updatedPayment?.status, 'paid');
      assert.ok(updatedPayment?.paid_at);

      // Verificação 3: Emissão de evento WebSocket em tempo real para a tela da Cozinha (KDS)
      assert.equal(capturedKitchenEvents.length, 1);
      const kitchenEvent = capturedKitchenEvents[0];
      assert.ok(kitchenEvent);
      assert.equal(kitchenEvent.event, 'order.payment_approved');
      assert.equal(kitchenEvent.orderId, orderId);
      assert.equal(kitchenEvent.status, 'received');
      assert.equal(kitchenEvent.totalAmount, 95.0);

      // Verificação 4: Evento gravado em processed_events para prevenção de reprocessamento
      const isRecorded = await paymentRepository.isEventProcessed(
        'mercadopago',
        `mp_data_${externalRef}_payment.updated`,
      );
      assert.equal(isRecorded, true);
    });

    test('Proteção contra Replay Attack: reenvio de evento já processado retorna HTTP 200 idempotente sem reprocessar', async () => {
      const externalRef = 'mp_pay_idempotent_test';
      const eventId = `mp_data_${externalRef}_payment.updated`;

      // Simula que o evento já foi gravado em processed_events
      await paymentRepository.recordProcessedEvent({
        eventId,
        gateway: 'mercadopago',
        eventType: 'payment.updated',
        payloadHash: sha256('dummy'),
      });

      const nowSeconds = Math.floor(Date.now() / 1000);
      const requestId = 'req-mp-idempotent';
      const manifest = `id:${externalRef};request-id:${requestId};ts:${nowSeconds};`;
      const hmacSignature = generateHmacSignature(manifest, webhookSecretMP);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/mercadopago',
        headers: {
          'x-signature': `ts=${nowSeconds},v1=${hmacSignature}`,
          'x-request-id': requestId,
        },
        payload: {
          action: 'payment.updated',
          data: { id: externalRef },
        },
      });

      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.received, true);
      assert.equal(body.status, 'already_processed');
      // Nenhum novo evento emitido para a cozinha
      assert.equal(capturedKitchenEvents.length, 0);
    });

    test('Stripe Connect: processa webhook checkout.session.completed com assinatura stripe-signature e emite WebSocket', async () => {
      const orderId = randomUUID();
      const stripePaymentIntent = 'pi_stripe_live_777';

      inMemoryOrders.set(orderId, {
        id: orderId,
        tenantId: MOCK_ACTIVE_TENANT.id,
        totalAmount: 110.0,
        status: 'pending_payment',
        paymentStatus: 'pending',
        paymentMethod: 'credit_card',
        customerName: 'Juliana Costa',
        customerPhone: '11944443333',
      });

      const paymentId = randomUUID();
      inMemoryPayments.set(paymentId, {
        id: paymentId,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        order_id: orderId,
        gateway: 'stripe',
        external_reference: stripePaymentIntent,
        payment_method: 'credit_card',
        payment_method_detail: 'credit_card_visa',
        status: 'pending',
        amount: 110.0,
        saas_fee_amount: 0.75,
        net_merchant_amount: 109.25,
        split_type: 'fixed',
        split_rate: 0.02,
        split_fixed_fee: 0.75,
        qr_code: null,
        qr_code_base64: null,
        ticket_url: null,
        expires_at: null,
        paid_at: null,
        change_for: null,
        card_last4: '4242',
        card_brand: 'visa',
        gateway_metadata: {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      const payload = {
        id: 'evt_stripe_test_123',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: stripePaymentIntent,
            metadata: {
              order_id: orderId,
            },
          },
        },
      };

      const nowSeconds = Math.floor(Date.now() / 1000);
      const rawPayload = JSON.stringify(payload);
      const signedPayload = `${nowSeconds}.${rawPayload}`;
      const stripeHmac = generateHmacSignature(signedPayload, webhookSecretStripe);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook/stripe',
        headers: {
          'stripe-signature': `t=${nowSeconds},v1=${stripeHmac}`,
          'content-type': 'application/json',
        },
        payload,
      });

      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.received, true);
      assert.equal(body.approved, true);

      // Verificação de transição de pedido e emissão WebSocket
      assert.equal(inMemoryOrders.get(orderId)?.status, 'received');
      assert.equal(capturedKitchenEvents.length, 1);
      const kitchenEvent = capturedKitchenEvents[0];
      assert.ok(kitchenEvent);
      assert.equal(kitchenEvent.orderId, orderId);
      assert.equal(kitchenEvent.event, 'order.payment_approved');
    });
  });

  // ============================================================================
  // REQUISITO 4: ARMAZENAMENTO, AUDITORIA E GOVERNANÇA DE CONFIGURAÇÕES
  // ============================================================================
  describe('4. Armazenamento, Auditoria e Governança de Configurações', () => {
    test('GET /api/v1/payments/order/:orderId: recupera histórico e split do pagamento', async () => {
      const orderId = randomUUID();
      const paymentId = randomUUID();

      inMemoryPayments.set(paymentId, {
        id: paymentId,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        order_id: orderId,
        gateway: 'mercadopago',
        external_reference: 'mp_test_123',
        payment_method: 'pix',
        payment_method_detail: 'pix',
        status: 'paid',
        amount: 75.5,
        saas_fee_amount: 0.75,
        net_merchant_amount: 74.75,
        split_type: 'fixed',
        split_rate: 0.02,
        split_fixed_fee: 0.75,
        qr_code: '000201...',
        qr_code_base64: 'iVBORw0...',
        ticket_url: null,
        expires_at: new Date().toISOString(),
        paid_at: new Date().toISOString(),
        change_for: null,
        card_last4: null,
        card_brand: null,
        gateway_metadata: {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/payments/order/${orderId}`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
      });

      assert.equal(res.statusCode, 200);
      const data = res.json();
      assert.equal(data.order_id, orderId);
      assert.equal(data.status, 'paid');
      assert.equal(data.saas_fee_amount, 0.75);
    });

    test('GET /api/v1/payments/settings: retorna configurações do tenant mascarando tokens sensíveis', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/payments/settings',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella', // tenant_admin
        },
      });

      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.tenantId, MOCK_ACTIVE_TENANT.id);
      assert.equal(body.saasFeeFixed, 0.75);
      assert.equal(body.hasMpConnected, true);
      assert.ok(
        body.mpAccessTokenMasked.startsWith('****'),
        'Token de acesso deve estar mascarado',
      );
    });

    test('PATCH /api/v1/payments/settings: permite atualizar taxa do SaaS e credenciais de split', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/payments/settings',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella', // tenant_admin
        },
        payload: {
          saasFeeType: 'percentage',
          saasFeePercent: 0.025, // 2.5%
          stripeAccountId: 'acct_bella_nova_conta',
        },
      });

      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.saasFeeType, 'percentage');
      assert.equal(body.saasFeePercent, 0.025);
      assert.equal(body.stripeAccountId, 'acct_bella_nova_conta');
    });

    test('PATCH /api/v1/payments/settings: bloqueia acesso com 403 Forbidden para papel customer', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/payments/settings',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_customer_token_tenant_bella', // customer
        },
        payload: {
          saasFeeFixed: 0.0,
        },
      });

      assert.equal(res.statusCode, 403);
    });
  });
});
