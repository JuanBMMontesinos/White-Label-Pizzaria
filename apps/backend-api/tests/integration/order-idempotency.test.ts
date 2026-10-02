import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createTestApp, MOCK_ACTIVE_TENANT, TOKENS } from '../helpers/test-app.js';
import {
  orderRepository,
  type DetailedOrder,
  type OrderRecord,
  type OrderItemRecord,
} from '../../src/modules/orders/repositories/order.repository.js';
import type { AppInstance } from '../../src/app.js';
import type {
  CatalogProductLookup,
  CatalogSizeLookup,
  CatalogFlavorLookup,
} from '../../src/modules/orders/domain/order-pricing-engine.js';

describe('Integration: Idempotência de Pedidos (Prevenção de Duplicidade sob Alta Concorrência)', () => {
  let app: AppInstance;

  // In-memory database tables for orders
  const inMemoryOrders = new Map<string, DetailedOrder>();
  let createOrderCallCount = 0;

  // Mock catalog products
  const mockPizzaProduct: CatalogProductLookup = {
    id: 'a1111111-1111-4111-8111-111111111111',
    name: 'Pizza Calabresa Nobre',
    is_pizza: true,
    base_price: 0.0,
    active: true,
  };

  const mockSizeGrande: CatalogSizeLookup = {
    id: 'b1111111-1111-4111-8111-111111111111',
    name: 'Grande',
    slices: 8,
    max_flavors: 2,
    base_price: 65.0,
    active: true,
  };

  const mockFlavorCalabresa: CatalogFlavorLookup = {
    id: 'c1111111-1111-4111-8111-111111111111',
    product_id: mockPizzaProduct.id,
    name: 'Calabresa Tradicional',
    additional_price: 0.0,
    active: true,
  };

  beforeEach(async () => {
    app = await createTestApp();
    inMemoryOrders.clear();
    createOrderCallCount = 0;

    // Mock Catalog queries
    orderRepository.findTenantSettings = async () => ({
      openHoursJson: {
        monday: {
          isOpen: true,
          openTime: '00:00',
          closeTime: '23:59',
          open: '00:00',
          close: '23:59',
        },
        tuesday: {
          isOpen: true,
          openTime: '00:00',
          closeTime: '23:59',
          open: '00:00',
          close: '23:59',
        },
        wednesday: {
          isOpen: true,
          openTime: '00:00',
          closeTime: '23:59',
          open: '00:00',
          close: '23:59',
        },
        thursday: {
          isOpen: true,
          openTime: '00:00',
          closeTime: '23:59',
          open: '00:00',
          close: '23:59',
        },
        friday: {
          isOpen: true,
          openTime: '00:00',
          closeTime: '23:59',
          open: '00:00',
          close: '23:59',
        },
        saturday: {
          isOpen: true,
          openTime: '00:00',
          closeTime: '23:59',
          open: '00:00',
          close: '23:59',
        },
        sunday: {
          isOpen: true,
          openTime: '00:00',
          closeTime: '23:59',
          open: '00:00',
          close: '23:59',
        },
      },
      deliveryConfig: {
        deliveryFeeBase: 7.0,
        deliveryRadiusKm: 15,
      },
    });

    orderRepository.findProductsForPricing = async () => {
      const map = new Map<string, CatalogProductLookup>();
      map.set(mockPizzaProduct.id, mockPizzaProduct);
      return map;
    };

    orderRepository.findSizesForPricing = async () => {
      const map = new Map<string, CatalogSizeLookup>();
      map.set(mockSizeGrande.id, mockSizeGrande);
      return map;
    };

    orderRepository.findFlavorsForPricing = async () => {
      const map = new Map<string, CatalogFlavorLookup>();
      map.set(mockFlavorCalabresa.id, mockFlavorCalabresa);
      return map;
    };

    // Find order by idempotency key
    orderRepository.findOrderByIdempotencyKey = async (tenantId: string, key: string) => {
      for (const detailed of inMemoryOrders.values()) {
        if (detailed.order.tenant_id === tenantId && detailed.order.idempotency_key === key) {
          return detailed;
        }
      }
      return null;
    };

    orderRepository.findOrderById = async (tenantId: string, orderId: string) => {
      const detailed = inMemoryOrders.get(orderId);
      if (!detailed || detailed.order.tenant_id !== tenantId) return null;
      return detailed;
    };

    // Real persistence mock with concurrency tracking
    orderRepository.createOrder = async (params) => {
      createOrderCallCount++;

      // Simulate a small network / database delay (50ms) to test race condition window
      await new Promise((resolve) => setTimeout(resolve, 50));

      const orderId = randomUUID();
      const orderRecord: OrderRecord = {
        id: orderId,
        tenant_id: params.tenantId,
        customer_profile_id: params.customerProfileId,
        customer_name: params.customerName ?? 'Cliente Silva',
        customer_phone: params.customerPhone ?? '11999998888',
        idempotency_key: params.idempotencyKey ?? null,
        customer_notes: params.customerNotes ?? null,
        order_number: params.orderNumber ?? `#${orderId.slice(0, 6).toUpperCase()}`,
        status: params.status,
        total_amount: params.totalAmount,
        delivery_fee: params.deliveryFee,
        payment_method: params.paymentMethod,
        payment_status: 'pending',
        delivery_address_json: (params.deliveryAddress as Record<string, unknown>) ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const detailed: DetailedOrder = {
        order: orderRecord,
        items: (params.items as unknown as OrderItemRecord[]) || [],
        statusHistory: [],
      };

      inMemoryOrders.set(orderId, detailed);
      return detailed;
    };
  });

  const validOrderPayload = {
    customerName: 'Cliente Concorrente',
    customerPhone: '11988887777',
    paymentMethod: 'pix' as const,
    deliveryAddress: {
      street: 'Rua da Concorrencia',
      number: '500',
      neighborhood: 'Bela Vista',
      city: 'Sao Paulo',
      state: 'SP',
      zipCode: '01310-100',
    },
    items: [
      {
        productId: mockPizzaProduct.id,
        sizeId: mockSizeGrande.id,
        flavorIds: [mockFlavorCalabresa.id],
        quantity: 1,
      },
    ],
  };

  it('deve disparar 5 requisições concorrentes com a mesma X-Idempotency-Key e gravar apenas 1 único pedido', async () => {
    const sharedIdempotencyKey = randomUUID();

    // Dispara 5 requisições em paralelo exato via Promise.all
    const requests = Array.from({ length: 5 }).map(() =>
      app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          'x-idempotency-key': sharedIdempotencyKey,
          authorization: `Bearer ${TOKENS.BELLA_CUSTOMER}`,
        },
        payload: validOrderPayload,
      }),
    );

    const responses = await Promise.all(requests);

    // Validações de Resposta HTTP:
    // A primeira requisição processa (201 Created).
    // As requisições concorrentes retornam 201 (com o mesmo payload idempotente em cache)
    // ou 409 (IDEMPOTENCY_IN_PROGRESS caso cheguem durante a execução atômica do handler).
    const validStatusCodes = [200, 201, 409];
    for (const res of responses) {
      expect(validStatusCodes).toContain(res.statusCode);
    }

    const successfulResponses = responses.filter(
      (r) => r.statusCode === 200 || r.statusCode === 201,
    );
    expect(successfulResponses.length).toBeGreaterThanOrEqual(1);

    const firstSuccessful = successfulResponses[0]!;
    const firstSuccessfulBody = JSON.parse(firstSuccessful.body);
    const createdOrderId = firstSuccessfulBody.order?.id;
    expect(createdOrderId).toBeDefined();

    for (const res of successfulResponses) {
      const body = JSON.parse(res.body);
      expect(body.order.id).toBe(createdOrderId);
    }

    // INVARIANTE FUNDAMENTAL DE BANCO DE DADOS:
    // Exatamente 1 único pedido foi gravado no banco de dados!
    expect(inMemoryOrders.size).toBe(1);
    expect(createOrderCallCount).toBe(1);

    const savedOrder = Array.from(inMemoryOrders.values())[0]!;
    expect(savedOrder.order.id).toBe(createdOrderId);
    expect(savedOrder.order.idempotency_key).toBe(sharedIdempotencyKey);
  });

  it('deve retornar a resposta idempotente em cache ao reenviar a mesma chave após a conclusão do pedido', async () => {
    const sharedIdempotencyKey = randomUUID();

    // 1ª Requisição: Criação original
    const firstResponse = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers: {
        'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
        'x-idempotency-key': sharedIdempotencyKey,
        authorization: `Bearer ${TOKENS.BELLA_CUSTOMER}`,
      },
      payload: validOrderPayload,
    });

    expect(firstResponse.statusCode).toBe(201);
    const firstBody = JSON.parse(firstResponse.body);

    // 2ª Requisição: Reenvio sequencial com a mesma chave e payload
    const secondResponse = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers: {
        'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
        'x-idempotency-key': sharedIdempotencyKey,
        authorization: `Bearer ${TOKENS.BELLA_CUSTOMER}`,
      },
      payload: validOrderPayload,
    });

    // Deve retornar 201/200 sem invocar o createOrder novamente
    expect([200, 201]).toContain(secondResponse.statusCode);
    const secondBody = JSON.parse(secondResponse.body);
    expect(secondBody.order.id).toBe(firstBody.order.id);

    // Apenas 1 gravação ocorreu no banco
    expect(createOrderCallCount).toBe(1);
    expect(inMemoryOrders.size).toBe(1);
  });

  it('deve rejeitar se o cabeçalho X-Idempotency-Key estiver ausente', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers: {
        'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
      },
      payload: validOrderPayload,
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.code).toBe('MISSING_IDEMPOTENCY_KEY');
  });

  it('deve rejeitar se o cabeçalho X-Idempotency-Key não for um UUIDv4 válido', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers: {
        'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
        'x-idempotency-key': 'chave-invalida-12345',
      },
      payload: validOrderPayload,
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.code).toBe('INVALID_IDEMPOTENCY_KEY');
  });
});
