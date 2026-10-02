import { describe, test, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createTestApp } from '../helpers/test-app.js';
import { orderRepository } from '../../src/modules/orders/repositories/order.repository.js';
import { OrderStateMachine } from '../../src/modules/orders/domain/order-state-machine.js';
import { TenantOperatingHoursEvaluator } from '../../src/modules/orders/domain/tenant-operating-hours.js';
import { DeliveryCalculator } from '../../src/modules/orders/domain/delivery-calculator.js';
import { OrderPricingEngine } from '../../src/modules/orders/domain/order-pricing-engine.js';
import type {
  DetailedOrder,
  OrderRecord,
  OrderItemRecord,
  OrderStatusHistoryRecord,
} from '../../src/modules/orders/repositories/order.repository.js';
import type { OrderStatus, UserRole } from '@pizzaria/api-contracts';
import type { AppInstance } from '../../src/app.js';

describe('Order Engine, Validação de Horários e Máquina de Estados', () => {
  let app: AppInstance;

  // In-memory test store for orders
  const inMemoryOrders = new Map<string, DetailedOrder>();

  // Mock catalog products
  const mockPizzaProduct = {
    id: 'a1111111-1111-4111-8111-111111111111',
    name: 'Pizza Calabresa Especial',
    is_pizza: true,
    base_price: 0.0,
    active: true,
  };

  const mockDrinkProduct = {
    id: 'a2222222-2222-4222-8222-222222222222',
    name: 'Coca-Cola 2L Gelada',
    is_pizza: false,
    base_price: 14.5,
    active: true,
  };

  const mockSizeGrande = {
    id: 'b1111111-1111-4111-8111-111111111111',
    name: 'Grande',
    slices: 8,
    max_flavors: 2,
    base_price: 55.0,
    active: true,
  };

  const mockFlavorCalabresa = {
    id: 'c1111111-1111-4111-8111-111111111111',
    product_id: mockPizzaProduct.id,
    name: 'Calabresa Artesanal',
    additional_price: 0.0,
    active: true,
  };

  const mockFlavorCamarao = {
    id: 'c2222222-2222-4222-8222-222222222222',
    product_id: 'c3333333-3333-4333-8333-333333333333',
    name: 'Camarão com Catupiry',
    additional_price: 15.0,
    active: true,
  };

  beforeEach(async () => {
    inMemoryOrders.clear();
    app = await createTestApp();

    // Mock order repository methods for isolated unit/integration tests
    orderRepository.findTenantSettings = async (_tenantId: string) => ({
      openHoursJson: {
        timezone: 'America/Sao_Paulo',
        // Open all week 00:00 to 23:59 for test suite consistency
        sunday: { isOpen: true, open: '00:00', close: '23:59' },
        monday: { isOpen: true, open: '00:00', close: '23:59' },
        tuesday: { isOpen: true, open: '00:00', close: '23:59' },
        wednesday: { isOpen: true, open: '00:00', close: '23:59' },
        thursday: { isOpen: true, open: '00:00', close: '23:59' },
        friday: { isOpen: true, open: '00:00', close: '23:59' },
        saturday: { isOpen: true, open: '00:00', close: '23:59' },
      },
      deliveryConfig: {
        storeLat: -23.55052,
        storeLng: -46.633308,
        deliveryFeeBase: 7.5,
        deliveryRadiusKm: 10.0,
        deliveryRulesJson: {
          feePerKm: 2.0,
          basePrepMinutes: 25,
          distanceTiers: [
            { maxKm: 3, fee: 7.5 },
            { maxKm: 6, fee: 11.0 },
            { maxKm: 10, fee: 16.0 },
          ],
        },
      },
    });

    orderRepository.findProductsForPricing = async (_tenantId: string, ids: string[]) => {
      const map = new Map();
      if (ids.includes(mockPizzaProduct.id)) map.set(mockPizzaProduct.id, mockPizzaProduct);
      if (ids.includes(mockDrinkProduct.id)) map.set(mockDrinkProduct.id, mockDrinkProduct);
      return map;
    };

    orderRepository.findSizesForPricing = async (_tenantId: string, ids: string[]) => {
      const map = new Map();
      if (ids.includes(mockSizeGrande.id)) map.set(mockSizeGrande.id, mockSizeGrande);
      return map;
    };

    orderRepository.findFlavorsForPricing = async (_tenantId: string, ids: string[]) => {
      const map = new Map();
      if (ids.includes(mockFlavorCalabresa.id))
        map.set(mockFlavorCalabresa.id, mockFlavorCalabresa);
      if (ids.includes(mockFlavorCamarao.id)) map.set(mockFlavorCamarao.id, mockFlavorCamarao);
      return map;
    };

    orderRepository.findOrderById = async (_tenantId: string, orderId: string) => {
      return inMemoryOrders.get(orderId) ?? null;
    };

    orderRepository.findOrderByIdempotencyKey = async (_tenantId: string, key: string) => {
      for (const detailed of inMemoryOrders.values()) {
        if (detailed.order.idempotency_key === key) return detailed;
      }
      return null;
    };

    orderRepository.createOrder = async (params) => {
      const orderId = randomUUID();
      const now = new Date().toISOString();

      const orderRecord: OrderRecord = {
        id: orderId,
        tenant_id: params.tenantId,
        customer_profile_id: params.customerProfileId,
        customer_name: params.customerName ?? null,
        customer_phone: params.customerPhone ?? null,
        idempotency_key: params.idempotencyKey ?? null,
        customer_notes: params.customerNotes ?? null,
        status: params.status,
        total_amount: params.totalAmount,
        delivery_fee: params.deliveryFee,
        payment_method: params.paymentMethod,
        payment_status: params.paymentStatus,
        delivery_address_json: params.deliveryAddress,
        created_at: now,
        updated_at: now,
      };

      const itemRecords: OrderItemRecord[] = params.items.map((it) => ({
        id: randomUUID(),
        order_id: orderId,
        tenant_id: params.tenantId,
        product_id: it.productId,
        size_id: it.sizeId,
        flavors_json: it.flavorsJson,
        quantity: it.quantity,
        unit_price: it.unitPrice,
        subtotal: it.subtotal,
        product_name: it.productName,
        size_name: it.sizeName,
        created_at: now,
      }));

      const historyRecord: OrderStatusHistoryRecord = {
        id: randomUUID(),
        order_id: orderId,
        tenant_id: params.tenantId,
        from_status: null,
        to_status: params.status,
        changed_by: params.actorId ?? params.customerProfileId,
        reason: null,
        created_at: now,
      };

      const detailed: DetailedOrder = {
        order: orderRecord,
        items: itemRecords,
        statusHistory: [historyRecord],
      };

      inMemoryOrders.set(orderId, detailed);
      return detailed;
    };

    orderRepository.updateOrderStatus = async (
      _tenantId: string,
      orderId: string,
      newStatus: OrderStatus,
      changedBy: string | null,
      reason?: string | null,
    ) => {
      const existing = inMemoryOrders.get(orderId);
      if (!existing) throw new Error('Order not found');

      const previousStatus = existing.order.status;
      const now = new Date().toISOString();
      existing.order.status = newStatus;
      existing.order.updated_at = now;

      const historyRecord: OrderStatusHistoryRecord = {
        id: randomUUID(),
        order_id: orderId,
        tenant_id: existing.order.tenant_id,
        from_status: previousStatus,
        to_status: newStatus,
        changed_by: changedBy,
        reason: reason ?? null,
        created_at: now,
      };

      existing.statusHistory.push(historyRecord);
      return { previousStatus, newStatus, updatedAt: now };
    };

    orderRepository.getKitchenQueue = async (
      _tenantId: string,
      statuses: OrderStatus[] = ['received', 'confirmed', 'preparing'],
    ) => {
      const result: DetailedOrder[] = [];
      for (const detailed of inMemoryOrders.values()) {
        if (statuses.includes(detailed.order.status)) {
          result.push(detailed);
        }
      }
      return result.sort((a, b) => a.order.created_at.localeCompare(b.order.created_at));
    };
  });

  // ============================================================================
  // REQUISITO 1: VALIDAÇÕES PRÉVIAS (HORÁRIOS, RAIO/FRETE, RECALCULO DE PREÇOS)
  // ============================================================================
  describe('1. Validações Prévias à Criação do Pedido', () => {
    test('Operating Hours: detecta estabelecimento aberto dentro do expediente', () => {
      const openHours = {
        timezone: 'America/Sao_Paulo',
        friday: { isOpen: true, open: '18:00', close: '23:30' },
      };
      // Friday at 19:30 UTC-3 (22:30 UTC)
      const testDate = new Date('2026-10-02T22:30:00Z');
      const evalResult = TenantOperatingHoursEvaluator.evaluate(openHours, testDate);
      assert.equal(evalResult.isOpen, true);
    });

    test('Operating Hours: detecta estabelecimento fechado fora do horário', () => {
      const openHours = {
        timezone: 'America/Sao_Paulo',
        friday: { isOpen: true, open: '18:00', close: '23:30' },
      };
      // Friday at 15:00 UTC-3 (18:00 UTC)
      const testDate = new Date('2026-10-02T18:00:00Z');
      const evalResult = TenantOperatingHoursEvaluator.evaluate(openHours, testDate);
      assert.equal(evalResult.isOpen, false);
      assert.match(evalResult.reason ?? '', /fechado no momento/i);
    });

    test('Operating Hours: suporta turno noturno atravessando a meia-noite (madrugada de sábado)', () => {
      const openHours = {
        timezone: 'America/Sao_Paulo',
        friday: { isOpen: true, open: '18:00', close: '02:00' }, // Abre sex 18h e fecha sáb 02h
        saturday: { isOpen: true, open: '18:00', close: '02:00' },
      };
      // Saturday at 01:15 UTC-3 (04:15 UTC) -> pertence ao turno da noite de sexta!
      const testDate = new Date('2026-10-03T04:15:00Z');
      const evalResult = TenantOperatingHoursEvaluator.evaluate(openHours, testDate);
      assert.equal(evalResult.isOpen, true);
    });

    test('Delivery Radius: aceita endereço dentro do raio máximo de 10 km', () => {
      const storeConfig = {
        storeLat: -23.55052,
        storeLng: -46.633308,
        deliveryFeeBase: 7.5,
        deliveryRadiusKm: 10.0,
      };
      // Endereço na Av. Paulista (~2.8 km da Sé)
      const target = {
        zipCode: '01310100',
        coordinates: { latitude: -23.561414, longitude: -46.655881 },
      };
      const result = DeliveryCalculator.calculate(storeConfig, target);
      assert.equal(result.available, true);
      assert.ok((result.distanceKm ?? 0) <= 10.0);
      assert.ok(result.deliveryFee >= 7.5);
    });

    test('Delivery Radius: rejeita com RFC 7807 endereço fora do raio máximo de atendimento', () => {
      const storeConfig = {
        storeLat: -23.55052,
        storeLng: -46.633308,
        deliveryFeeBase: 7.5,
        deliveryRadiusKm: 10.0,
      };
      // Campinas (~90 km de SP)
      const target = {
        zipCode: '13010000',
        coordinates: { latitude: -22.90556, longitude: -47.06083 },
      };
      assert.throws(
        () => DeliveryCalculator.calculate(storeConfig, target),
        (err: unknown) => {
          const e = err as { code?: string; statusCode?: number };
          return e.code === 'OUT_OF_DELIVERY_RADIUS' && e.statusCode === 400;
        },
      );
    });

    test('Price Integrity: backend recalcula preços no servidor e ignora valores enviados pelo front-end (anti-fraude)', () => {
      const productsMap = new Map([[mockPizzaProduct.id, mockPizzaProduct]]);
      const sizesMap = new Map([[mockSizeGrande.id, mockSizeGrande]]);
      const flavorsMap = new Map([
        [mockFlavorCalabresa.id, mockFlavorCalabresa],
        [mockFlavorCamarao.id, mockFlavorCamarao],
      ]);

      // Cliente tenta enviar preço de R$ 1.00 para uma pizza grande de Camarão (R$ 55 base + R$ 15 adicional = R$ 70)
      const clientItems = [
        {
          productId: mockPizzaProduct.id,
          sizeId: mockSizeGrande.id,
          flavorIds: [mockFlavorCalabresa.id, mockFlavorCamarao.id],
          quantity: 2,
          notes: 'Bem assada',
        },
      ];

      const recalculated = OrderPricingEngine.recalculate({
        items: clientItems,
        deliveryFee: 11.0,
        discountAmount: 0,
        productsMap,
        sizesMap,
        flavorsMap,
      });

      // Pizza Grande (55) + Camarão (15) = R$ 70.00 unitário
      // 2 unidades = R$ 140.00 + R$ 11.00 frete = R$ 151.00
      assert.equal(recalculated.items[0]?.unitPrice, 70.0);
      assert.equal(recalculated.items[0]?.subtotal, 140.0);
      assert.equal(recalculated.subtotalAmount, 140.0);
      assert.equal(recalculated.deliveryFee, 11.0);
      assert.equal(recalculated.totalAmount, 151.0);
    });
  });

  // ============================================================================
  // REQUISITO 2: CHAVE DE IDEMPOTÊNCIA OBRIGATÓRIA (UUIDv4 E JANELA DE 15 MIN)
  // ============================================================================
  describe('2. Chave de Idempotência Obrigatória (X-Idempotency-Key)', () => {
    const validOrderPayload = {
      items: [
        {
          productId: mockPizzaProduct.id,
          sizeId: mockSizeGrande.id,
          flavorIds: [mockFlavorCalabresa.id],
          quantity: 1,
        },
      ],
      deliveryAddress: {
        street: 'Av. Paulista',
        number: '1000',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
        zipCode: '01310-100',
        coordinates: { latitude: -23.561414, longitude: -46.655881 },
      },
      paymentMethod: 'pix',
      customerNotes: 'Entregar na portaria',
    };

    test('rejeita requisição sem o cabeçalho X-Idempotency-Key com 400 Bad Request', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: validOrderPayload,
      });

      assert.equal(res.statusCode, 400);
      const body = JSON.parse(res.body);
      assert.equal(body.code, 'MISSING_IDEMPOTENCY_KEY');
    });

    test('rejeita cabeçalho X-Idempotency-Key inválido (não-UUIDv4) com 400 Bad Request', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': 'chave-invalida-1234',
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: validOrderPayload,
      });

      assert.equal(res.statusCode, 400);
      const body = JSON.parse(res.body);
      assert.equal(body.code, 'INVALID_IDEMPOTENCY_KEY');
    });

    test('cria pedido com sucesso (201 Created) e retorna o pedido já criado em retentativas idênticas dentro de 15 minutos sem duplicar no banco', async () => {
      const idempotencyKey = randomUUID();

      // Primeira submissão
      const res1 = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': idempotencyKey,
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: validOrderPayload,
      });

      assert.equal(res1.statusCode, 201);
      const data1 = JSON.parse(res1.body);
      assert.ok(data1.order.id);
      assert.equal(data1.order.status, 'pending_payment');
      assert.equal(inMemoryOrders.size, 1);

      // Segunda submissão com a MESMA chave de idempotência (Simulação de clique duplo ou retry)
      const res2 = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': idempotencyKey,
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: validOrderPayload,
      });

      assert.equal(res2.statusCode, 201);
      const data2 = JSON.parse(res2.body);
      // Retorna o MESMO pedido
      assert.equal(data2.order.id, data1.order.id);
      // O banco de dados NÃO duplicou o registro
      assert.equal(inMemoryOrders.size, 1);
    });

    test('rejeita com 400/422 se reenviar mesma chave de idempotência com payload alterado', async () => {
      const idempotencyKey = randomUUID();

      // Primeira submissão com 1 item
      await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': idempotencyKey,
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: validOrderPayload,
      });

      // Segunda submissão com payload diferente
      const modifiedPayload = {
        ...validOrderPayload,
        customerNotes: 'Alterei as observações do pedido',
      };

      const res2 = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': idempotencyKey,
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: modifiedPayload,
      });

      assert.ok(res2.statusCode === 400 || res2.statusCode === 422);
      const body = JSON.parse(res2.body);
      assert.equal(body.code, 'IDEMPOTENCY_PAYLOAD_MISMATCH');
    });
  });

  // ============================================================================
  // REQUISITO 3: MÁQUINA DE ESTADOS (STATE MACHINE) & AUDITORIA
  // ============================================================================
  describe('3. Máquina de Estados de Pedidos (State Machine)', () => {
    test('avanço de status no ciclo normal: pending_payment -> received -> confirmed -> preparing -> ready_for_pickup -> in_transit -> delivered', () => {
      const flow: Array<{ from: OrderStatus; to: OrderStatus; role: UserRole }> = [
        { from: 'pending_payment', to: 'received', role: 'tenant_admin' },
        { from: 'received', to: 'confirmed', role: 'attendant' },
        { from: 'confirmed', to: 'preparing', role: 'kitchen' },
        { from: 'preparing', to: 'ready_for_pickup', role: 'kitchen' },
        { from: 'ready_for_pickup', to: 'in_transit', role: 'attendant' },
        { from: 'in_transit', to: 'delivered', role: 'courier' },
      ];

      for (const step of flow) {
        assert.doesNotThrow(() => {
          OrderStateMachine.validateTransition({
            fromStatus: step.from,
            toStatus: step.to,
            actorRole: step.role,
          });
        });
      }
    });

    test('proíbe estritamente transição de delivered para preparing (regra terminal)', () => {
      assert.throws(
        () => {
          OrderStateMachine.validateTransition({
            fromStatus: 'delivered',
            toStatus: 'preparing',
            actorRole: 'tenant_admin',
          });
        },
        (err: unknown) =>
          (err as { code?: string; statusCode?: number }).code === 'ORDER_ALREADY_DELIVERED' &&
          (err as { code?: string; statusCode?: number }).statusCode === 400,
      );
    });

    test('proíbe estritamente cancelar pedido já em rota (in_transit) sem autorização do gerente', () => {
      // Cozinha tenta cancelar pedido em rota -> Proibido
      assert.throws(
        () => {
          OrderStateMachine.validateTransition({
            fromStatus: 'in_transit',
            toStatus: 'canceled',
            actorRole: 'kitchen',
            reason: 'Cliente cancelou por telefone',
          });
        },
        (err: unknown) =>
          (err as { code?: string; statusCode?: number }).code ===
            'MANAGER_APPROVAL_REQUIRED_FOR_IN_TRANSIT_CANCEL' &&
          (err as { code?: string; statusCode?: number }).statusCode === 403,
      );

      // Entregador tenta cancelar pedido em rota -> Proibido
      assert.throws(
        () => {
          OrderStateMachine.validateTransition({
            fromStatus: 'in_transit',
            toStatus: 'canceled',
            actorRole: 'courier',
            reason: 'Endereço não encontrado',
          });
        },
        (err: unknown) =>
          (err as { code?: string; statusCode?: number }).code ===
            'MANAGER_APPROVAL_REQUIRED_FOR_IN_TRANSIT_CANCEL' &&
          (err as { code?: string; statusCode?: number }).statusCode === 403,
      );

      // Gerente (tenant_admin) cancelando com motivo -> Autorizado!
      assert.doesNotThrow(() => {
        OrderStateMachine.validateTransition({
          fromStatus: 'in_transit',
          toStatus: 'canceled',
          actorRole: 'tenant_admin',
          reason: 'Acidente de trânsito verificado pelo gerente da loja',
        });
      });
    });

    test('exige obrigatoriamente motivo detalhado (reason) ao cancelar pedido', () => {
      assert.throws(
        () => {
          OrderStateMachine.validateTransition({
            fromStatus: 'preparing',
            toStatus: 'canceled',
            actorRole: 'tenant_admin',
            reason: '', // Motivo vazio
          });
        },
        (err: unknown) => (err as { statusCode?: number }).statusCode === 422,
      );
    });

    test('grava histórico de transição em order_status_history com changed_by, horário e motivo de cancelamento', async () => {
      // Criar pedido
      const idempotencyKey = randomUUID();
      const createRes = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': idempotencyKey,
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: {
          items: [
            {
              productId: mockPizzaProduct.id,
              sizeId: mockSizeGrande.id,
              flavorIds: [mockFlavorCalabresa.id],
              quantity: 1,
            },
          ],
          deliveryAddress: {
            street: 'Av. Paulista',
            number: '1000',
            neighborhood: 'Bela Vista',
            city: 'São Paulo',
            state: 'SP',
            zipCode: '01310-100',
          },
          paymentMethod: 'cash',
        },
      });

      assert.equal(createRes.statusCode, 201);
      const createdOrder = JSON.parse(createRes.body).order;

      // Avançar status para preparing com o cozinheiro
      const patchRes1 = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${createdOrder.id}/status`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_kitchen_token_tenant_bella',
        },
        payload: { status: 'preparing' },
      });
      assert.equal(patchRes1.statusCode, 200);

      // Cancelar pedido como tenant_admin com motivo
      const patchRes2 = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${createdOrder.id}/status`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella',
        },
        payload: {
          status: 'canceled',
          reason: 'Falta de gás no forno a lenha',
        },
      });
      assert.equal(patchRes2.statusCode, 200);

      // Verificar histórico no GET /orders/:id
      const getRes = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/${createdOrder.id}`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella',
        },
      });

      assert.equal(getRes.statusCode, 200);
      const orderDetails = JSON.parse(getRes.body);
      assert.equal(orderDetails.status, 'canceled');
      assert.ok(orderDetails.statusHistory.length >= 3);

      const cancelHistoryItem = orderDetails.statusHistory[orderDetails.statusHistory.length - 1];
      assert.equal(cancelHistoryItem.toStatus, 'canceled');
      assert.equal(cancelHistoryItem.reason, 'Falta de gás no forno a lenha');
      assert.equal(cancelHistoryItem.changedBy, 'usr-bella-admin-1');
      assert.ok(cancelHistoryItem.createdAt);
    });
  });

  // ============================================================================
  // REQUISITO 4: ENDPOINTS (POST, GET :id, PATCH :id/status, GET kitchen-queue)
  // ============================================================================
  describe('4. Endpoints da API de Pedidos', () => {
    test('POST /api/v1/orders: suporta checkout de cliente convidado (Guest) com validação de telefone', async () => {
      const idempotencyKey = randomUUID();

      const guestRes = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': idempotencyKey,
        },
        payload: {
          customerName: 'Carlos Oliveira',
          customerPhone: '11987654321',
          items: [
            {
              productId: mockPizzaProduct.id,
              sizeId: mockSizeGrande.id,
              flavorIds: [mockFlavorCalabresa.id],
              quantity: 1,
            },
          ],
          deliveryAddress: {
            street: 'Rua Augusta',
            number: '500',
            neighborhood: 'Consolação',
            city: 'São Paulo',
            state: 'SP',
            zipCode: '01304-000',
          },
          paymentMethod: 'cash',
        },
      });

      assert.equal(guestRes.statusCode, 201);
      const data = JSON.parse(guestRes.body);
      assert.equal(data.order.customerName, 'Carlos Oliveira');
      assert.equal(data.order.customerPhone, '11987654321');
      assert.equal(data.order.customerProfileId, null);
    });

    test('POST /api/v1/orders: rejeita guest checkout sem telefone com 422 Unprocessable Entity', async () => {
      const idempotencyKey = randomUUID();

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': idempotencyKey,
        },
        payload: {
          customerName: 'Sem Telefone',
          items: [
            {
              productId: mockPizzaProduct.id,
              sizeId: mockSizeGrande.id,
              flavorIds: [mockFlavorCalabresa.id],
              quantity: 1,
            },
          ],
          deliveryAddress: {
            street: 'Rua Augusta',
            number: '500',
            neighborhood: 'Consolação',
            city: 'São Paulo',
            state: 'SP',
            zipCode: '01304-000',
          },
          paymentMethod: 'cash',
        },
      });

      assert.equal(res.statusCode, 422);
      const body = JSON.parse(res.body);
      assert.ok(
        body.invalidParams?.some((p: { code?: string }) => p.code === 'GUEST_PHONE_REQUIRED') ||
          body.code === 'GUEST_PHONE_REQUIRED' ||
          body.code === 'UNPROCESSABLE_ENTITY',
      );
    });

    test('GET /api/v1/orders/kitchen-queue: lista fila KDS com pedidos em preparo/aguardando em ordem FIFO', async () => {
      // Inserir pedido 1 (mais antigo)
      await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': randomUUID(),
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: {
          items: [
            {
              productId: mockPizzaProduct.id,
              sizeId: mockSizeGrande.id,
              flavorIds: [mockFlavorCalabresa.id],
              quantity: 1,
            },
          ],
          deliveryAddress: {
            street: 'Rua A',
            number: '1',
            neighborhood: 'Centro',
            city: 'São Paulo',
            state: 'SP',
            zipCode: '01000-000',
          },
          paymentMethod: 'cash',
          customerNotes: 'Pedido 1 mais antigo',
        },
      });

      // Inserir pedido 2 (mais recente)
      await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': randomUUID(),
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: {
          items: [
            {
              productId: mockDrinkProduct.id,
              quantity: 2,
            },
          ],
          deliveryAddress: {
            street: 'Rua B',
            number: '2',
            neighborhood: 'Centro',
            city: 'São Paulo',
            state: 'SP',
            zipCode: '01000-000',
          },
          paymentMethod: 'cash',
          customerNotes: 'Pedido 2 mais recente',
        },
      });

      // Consultar KDS com a role da cozinha
      const kdsRes = await app.inject({
        method: 'GET',
        url: '/api/v1/orders/kitchen-queue',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_kitchen_token_tenant_bella',
        },
      });

      assert.equal(kdsRes.statusCode, 200);
      const queue = JSON.parse(kdsRes.body);
      assert.equal(queue.length, 2);
      assert.equal(queue[0].customerNotes, 'Pedido 1 mais antigo');
      assert.equal(queue[1].customerNotes, 'Pedido 2 mais recente');
    });

    test('GET /api/v1/orders/kitchen-queue: bloqueia acesso para role customer com 403 Forbidden', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/orders/kitchen-queue',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
      });

      assert.equal(res.statusCode, 403);
      const body = JSON.parse(res.body);
      assert.equal(body.code, 'INSUFFICIENT_ROLE_PERMISSIONS');
    });

    test('PATCH /api/v1/orders/:id/status: bloqueia avanço de status por cliente não autorizado', async () => {
      const idempotencyKey = randomUUID();
      const createRes = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          'x-idempotency-key': idempotencyKey,
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: {
          items: [{ productId: mockDrinkProduct.id, quantity: 1 }],
          deliveryAddress: {
            street: 'Rua X',
            number: '10',
            neighborhood: 'Bairro',
            city: 'São Paulo',
            state: 'SP',
            zipCode: '01000-000',
          },
          paymentMethod: 'cash',
        },
      });

      const orderId = JSON.parse(createRes.body).order.id;

      // Cliente comum tenta marcar pedido como "delivered"
      const patchRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${orderId}/status`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: { status: 'delivered' },
      });

      assert.equal(patchRes.statusCode, 403);
      const body = JSON.parse(patchRes.body);
      assert.equal(body.code, 'INSUFFICIENT_ROLE_PERMISSIONS');
    });
  });
});
