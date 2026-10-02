import { describe, it, expect, beforeEach } from 'vitest';
import { createTestApp, MOCK_ACTIVE_TENANT, TOKENS } from '../helpers/test-app.js';
import {
  orderRepository,
  type DetailedOrder,
} from '../../src/modules/orders/repositories/order.repository.js';
import { paymentRepository } from '../../src/modules/payments/repositories/payment.repository.js';
import type { TenantPaymentConfig } from '../../src/modules/payments/domain/payment-types.js';
import type { AppInstance } from '../../src/app.js';
import type {
  CatalogProductLookup,
  CatalogSizeLookup,
  CatalogFlavorLookup,
} from '../../src/modules/orders/domain/order-pricing-engine.js';

describe('Integration: Operações Avançadas de Pedidos e Pagamentos (Frete, Simulação, Prioridade, Entregador e Taxas)', () => {
  let app: AppInstance;

  const inMemoryOrders = new Map<string, DetailedOrder>();

  const mockPizzaProduct: CatalogProductLookup = {
    id: 'a1111111-1111-4111-8111-111111111111',
    name: 'Pizza Margherita Suprema',
    is_pizza: true,
    base_price: 0.0,
    active: true,
  };

  const mockSizeMedia: CatalogSizeLookup = {
    id: 'b1111111-1111-4111-8111-111111111111',
    name: 'Média',
    slices: 6,
    max_flavors: 2,
    base_price: 50.0,
    active: true,
  };

  const mockFlavorMargherita: CatalogFlavorLookup = {
    id: 'c1111111-1111-4111-8111-111111111111',
    product_id: mockPizzaProduct.id,
    name: 'Margherita',
    additional_price: 0.0,
    active: true,
  };

  const baseOrder: DetailedOrder = {
    order: {
      id: '44444444-4444-4444-8444-444444444444',
      tenant_id: MOCK_ACTIVE_TENANT.id,
      customer_profile_id: 'usr-bella-customer-1',
      customer_name: 'Cliente Operações',
      customer_phone: '11999998888',
      idempotency_key: 'idemp-op-1',
      customer_notes: null,
      order_number: '#OP001',
      status: 'confirmed',
      total_amount: 58.0,
      delivery_fee: 8.0,
      payment_method: 'pix',
      payment_status: 'paid',
      delivery_address_json: { street: 'Rua Bela Vista, 200' },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    items: [],
    statusHistory: [],
  };

  beforeEach(async () => {
    app = await createTestApp();
    inMemoryOrders.clear();
    inMemoryOrders.set(baseOrder.order.id, JSON.parse(JSON.stringify(baseOrder)));

    orderRepository.findTenantSettings = async () => ({
      openHoursJson: {
        monday: {
          isOpen: true,
          open: '00:00',
          close: '23:59',
          openTime: '00:00',
          closeTime: '23:59',
        },
        tuesday: {
          isOpen: true,
          open: '00:00',
          close: '23:59',
          openTime: '00:00',
          closeTime: '23:59',
        },
        wednesday: {
          isOpen: true,
          open: '00:00',
          close: '23:59',
          openTime: '00:00',
          closeTime: '23:59',
        },
        thursday: {
          isOpen: true,
          open: '00:00',
          close: '23:59',
          openTime: '00:00',
          closeTime: '23:59',
        },
        friday: {
          isOpen: true,
          open: '00:00',
          close: '23:59',
          openTime: '00:00',
          closeTime: '23:59',
        },
        saturday: {
          isOpen: true,
          open: '00:00',
          close: '23:59',
          openTime: '00:00',
          closeTime: '23:59',
        },
        sunday: {
          isOpen: true,
          open: '00:00',
          close: '23:59',
          openTime: '00:00',
          closeTime: '23:59',
        },
      },
      deliveryConfig: {
        deliveryFeeBase: 8.0,
        deliveryRadiusKm: 12,
      },
    });

    orderRepository.findProductsForPricing = async () => {
      const map = new Map<string, CatalogProductLookup>();
      map.set(mockPizzaProduct.id, mockPizzaProduct);
      return map;
    };

    orderRepository.findSizesForPricing = async () => {
      const map = new Map<string, CatalogSizeLookup>();
      map.set(mockSizeMedia.id, mockSizeMedia);
      return map;
    };

    orderRepository.findFlavorsForPricing = async () => {
      const map = new Map<string, CatalogFlavorLookup>();
      map.set(mockFlavorMargherita.id, mockFlavorMargherita);
      return map;
    };

    orderRepository.findOrderById = async (tenantId, orderId) => {
      const d = inMemoryOrders.get(orderId);
      if (!d || d.order.tenant_id !== tenantId) return null;
      return d;
    };

    orderRepository.updateOrderPriority = async (_tenantId, orderId, priority, reason) => {
      const d = inMemoryOrders.get(orderId)!;
      d.order.priority = priority;
      d.order.priority_reason = reason ?? null;
      return d;
    };

    orderRepository.updateEstimatedTime = async (_tenantId, orderId, minutes) => {
      const d = inMemoryOrders.get(orderId)!;
      d.order.estimated_delivery_minutes = minutes;
      return d;
    };

    orderRepository.assignCourier = async (_tenantId, orderId, courier) => {
      const d = inMemoryOrders.get(orderId)!;
      d.order.courier_name = courier.name;
      d.order.courier_phone = courier.phone ?? null;
      d.order.courier_vehicle = courier.vehicle ?? null;
      return d;
    };

    let currentPaymentConfig: TenantPaymentConfig = {
      tenantId: MOCK_ACTIVE_TENANT.id,
      saasFeeType: 'hybrid',
      saasFeeFixed: 0.5,
      saasFeePercent: 0.02,
      paymentGatewayPreferred: 'mercadopago',
    };

    paymentRepository.getTenantPaymentConfig = async (tenantId) => ({
      ...currentPaymentConfig,
      tenantId,
    });

    paymentRepository.updateTenantPaymentConfig = async (_tenantId, config) => {
      currentPaymentConfig = {
        ...currentPaymentConfig,
        ...config,
      };
    };
  });

  describe('Cálculo de Frete e Simulação de Pedido', () => {
    it('POST /api/v1/orders/calculate-freight: deve calcular taxa de entrega para CEP válido', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/orders/calculate-freight',
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
        },
        payload: {
          zipCode: '01310-100',
          street: 'Av. Paulista',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.available).toBe(true);
      expect(body.deliveryFee).toBeDefined();
      expect(body.estimatedMinutes).toBeGreaterThan(0);
    });

    it('POST /api/v1/orders/simulate: deve simular carrinho e recalcular subtotal, frete e total', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/orders/simulate',
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
        },
        payload: {
          items: [
            {
              productId: mockPizzaProduct.id,
              sizeId: mockSizeMedia.id,
              flavorIds: [mockFlavorMargherita.id],
              quantity: 1,
            },
          ],
          deliveryAddress: {
            street: 'Rua Augusta',
            number: '100',
            neighborhood: 'Consolação',
            city: 'São Paulo',
            state: 'SP',
            zipCode: '01304-000',
          },
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.subtotalAmount).toBe(50.0);
      expect(body.totalAmount).toBeGreaterThanOrEqual(50.0);
      expect(body.items).toHaveLength(1);
    });
  });

  describe('Operações em Pedidos Ativos (Prioridade, Estimativa e Entregador)', () => {
    it('PATCH /api/v1/orders/:id/priority: deve marcar prioridade para a cozinha KDS', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${baseOrder.order.id}/priority`,
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
        payload: {
          priority: true,
          reason: 'Cliente VIP mesa 1',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(baseOrder.order.id);
    });

    it('PATCH /api/v1/orders/:id/estimated-time: deve atualizar tempo estimado de entrega', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${baseOrder.order.id}/estimated-time`,
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_ATTENDANT}`,
        },
        payload: {
          estimatedMinutes: 40,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(baseOrder.order.id);
    });

    it('PATCH /api/v1/orders/:id/courier: deve atribuir entregador ao pedido', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${baseOrder.order.id}/courier`,
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
        payload: {
          name: 'Roberto Entregador',
          phone: '11999998877',
          vehicle: 'Honda CG 160 Vermelha',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(baseOrder.order.id);
    });
  });

  describe('Simulação e Configuração de Taxas de Pagamento', () => {
    it('POST /api/v1/payments/simulate-fee: deve retornar o split projetado para o valor solicitado', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/simulate-fee',
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
        },
        payload: {
          amount: 150.0,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.totalAmount).toBe(150.0);
      expect(body.saasFeeAmount).toBeDefined();
      expect(body.netMerchantAmount).toBeDefined();
      expect(Number((body.saasFeeAmount + body.netMerchantAmount).toFixed(2))).toBe(150.0);
    });

    it('GET /api/v1/payments/settings: deve consultar configurações com credenciais mascaradas', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/payments/settings',
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.tenantId).toBe(MOCK_ACTIVE_TENANT.id);
      expect(body.saasFeeType).toBeDefined();
    });

    it('PATCH /api/v1/payments/settings: deve atualizar modelo de cobrança do tenant', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: '/api/v1/payments/settings',
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
        payload: {
          saasFeeType: 'percentage',
          saasFeePercent: 0.03,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.saasFeeType).toBe('percentage');
      expect(body.saasFeePercent).toBe(0.03);
    });
  });
});
