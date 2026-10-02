import { describe, it, expect, beforeEach } from 'vitest';
import {
  createTestApp,
  MOCK_ACTIVE_TENANT,
  MOCK_OTHER_TENANT,
  TOKENS,
} from '../helpers/test-app.js';
import {
  orderRepository,
  type DetailedOrder,
} from '../../src/modules/orders/repositories/order.repository.js';
import {
  paymentRepository,
  type PaymentRow,
} from '../../src/modules/payments/repositories/payment.repository.js';
import type { AppInstance } from '../../src/app.js';

describe('Integration Security: Teste de Vazamento Multi-Tenant (Isolamento Criptográfico e Lógico)', () => {
  let app: AppInstance;

  // In-memory isolated storage partitioned by tenant
  const inMemoryOrders = new Map<string, DetailedOrder>();
  const inMemoryPayments = new Map<string, PaymentRow>();

  // Mock order for Tenant A (Bella Napoli)
  const orderTenantA: DetailedOrder = {
    order: {
      id: '11111111-1111-4111-8111-111111111111',
      tenant_id: MOCK_ACTIVE_TENANT.id,
      customer_profile_id: 'usr-bella-customer-1',
      customer_name: 'Cliente VIP Bella Napoli',
      customer_phone: '11999991111',
      idempotency_key: 'idemp-a-1111',
      customer_notes: 'Campainha não funciona',
      order_number: '#BELLA1',
      status: 'received',
      total_amount: 88.0,
      delivery_fee: 8.0,
      payment_method: 'pix',
      payment_status: 'paid',
      delivery_address_json: { street: 'Rua das Pizzas, 100' },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    items: [
      {
        id: 'item-a-1',
        order_id: '11111111-1111-4111-8111-111111111111',
        tenant_id: MOCK_ACTIVE_TENANT.id,
        product_id: 'prod-pizza-1',
        size_id: 'size-grande',
        flavors_json: null,
        quantity: 1,
        unit_price: 80.0,
        subtotal: 80.0,
        product_name: 'Pizza Calabresa Nobre',
        created_at: new Date().toISOString(),
      },
    ],
    statusHistory: [],
  };

  // Mock order for Tenant B (Mamma Mia) - CONFIDENTIAL TARGET
  const orderTenantB: DetailedOrder = {
    order: {
      id: '22222222-2222-4222-8222-222222222222',
      tenant_id: MOCK_OTHER_TENANT.id,
      customer_profile_id: 'usr-mamma-customer-9',
      customer_name: 'Cliente Secreto Mamma Mia',
      customer_phone: '11988882222',
      idempotency_key: 'idemp-b-2222',
      customer_notes: 'Deixar na portaria do condomínio de luxo',
      order_number: '#MAMMA2',
      status: 'preparing',
      total_amount: 145.0,
      delivery_fee: 10.0,
      payment_method: 'credit_card',
      payment_status: 'paid',
      delivery_address_json: { street: 'Av. Paulista, 2000' },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    items: [
      {
        id: 'item-b-1',
        order_id: '22222222-2222-4222-8222-222222222222',
        tenant_id: MOCK_OTHER_TENANT.id,
        product_id: 'prod-pizza-2',
        size_id: 'size-gigante',
        flavors_json: null,
        quantity: 1,
        unit_price: 135.0,
        subtotal: 135.0,
        product_name: 'Pizza Trufada Especial',
        created_at: new Date().toISOString(),
      },
    ],
    statusHistory: [],
  };

  beforeEach(async () => {
    app = await createTestApp();
    inMemoryOrders.clear();
    inMemoryPayments.clear();

    inMemoryOrders.set(orderTenantA.order.id, orderTenantA);
    inMemoryOrders.set(orderTenantB.order.id, orderTenantB);

    // Wire repository to enforce strict tenant boundary
    orderRepository.findOrderById = async (tenantId: string, orderId: string) => {
      const detailed = inMemoryOrders.get(orderId);
      if (!detailed || detailed.order.tenant_id !== tenantId) {
        return null;
      }
      return detailed;
    };

    orderRepository.updateOrderStatus = async (
      tenantId: string,
      orderId: string,
      newStatus,
      _changedBy,
      _reason,
    ) => {
      const detailed = inMemoryOrders.get(orderId);
      if (!detailed || detailed.order.tenant_id !== tenantId) {
        throw new Error('Order not found');
      }
      const previous = detailed.order.status;
      detailed.order.status = newStatus;
      return { previousStatus: previous, newStatus, updatedAt: new Date().toISOString() };
    };

    paymentRepository.findPaymentByOrderId = async (tenantId: string, orderId: string) => {
      const payment = inMemoryPayments.get(orderId);
      if (!payment || payment.tenant_id !== tenantId) {
        return null;
      }
      return payment;
    };
  });

  describe('Tentativas de Acesso e Vazamento entre Tenant A e Tenant B', () => {
    it('Cenário 1: Usuário autenticado do Tenant A tenta buscar pedido do Tenant B via GET /api/v1/orders/:id -> Deve retornar 404 Not Found sem vazar dados', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/${orderTenantB.order.id}`,
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug, // Contexto: Bella Napoli (Tenant A)
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`, // Token: Admin Bella Napoli
        },
      });

      // O pedido do Tenant B não deve ser localizado no escopo do Tenant A
      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);

      // Verificação RFC 7807 de erro
      expect(body.status).toBe(404);
      expect(body.title).toBe('Not Found');

      // VAZAMENTO DE SEGURANÇA ZERO:
      // O body NÃO pode conter dados confidenciais do cliente ou itens do Tenant B
      expect(response.body).not.toContain('Cliente Secreto Mamma Mia');
      expect(response.body).not.toContain('Pizza Trufada Especial');
      expect(response.body).not.toContain('Av. Paulista, 2000');
      expect(response.body).not.toContain('11988882222');
      expect(response.body).not.toContain('145.0');
    });

    it('Cenário 2: Usuário do Tenant A tenta forjar header X-Tenant-Slug do Tenant B -> Deve retornar 403 Forbidden', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/${orderTenantB.order.id}`,
        headers: {
          'x-tenant-slug': MOCK_OTHER_TENANT.slug, // Tentativa de apontar para o Tenant B (Mamma Mia)
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`, // Com credenciais do Tenant A (Bella Napoli)
        },
      });

      // authGuard detecta que o usuário autenticado não pertence ao tenant requisitado
      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);

      expect(body.status).toBe(403);
      expect(body.code).toBe('UNAUTHORIZED_TENANT_ACCESS');
      expect(body.detail).toContain(
        'o usuário autenticado não pertence ao estabelecimento desta requisição',
      );

      // Garante isolamento estrito sem vazamento
      expect(response.body).not.toContain('Cliente Secreto Mamma Mia');
    });

    it('Cenário 3: Usuário do Tenant A tenta alterar status de pedido do Tenant B via PATCH /api/v1/orders/:id/status -> Deve ser bloqueado com 403 Forbidden ou 404', async () => {
      // Tentativa 3a: No contexto de seu próprio tenant
      const resInOwnTenant = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${orderTenantB.order.id}/status`,
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
        payload: {
          status: 'canceled',
          reason: 'Ataque de cancelamento não autorizado',
        },
      });

      // No escopo do Tenant A, o pedido não existe
      expect(resInOwnTenant.statusCode).toBe(404);

      // Tentativa 3b: No contexto do Tenant B com token do Tenant A
      const resInTargetTenant = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${orderTenantB.order.id}/status`,
        headers: {
          'x-tenant-slug': MOCK_OTHER_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
        payload: {
          status: 'canceled',
          reason: 'Ataque de cancelamento forjando slug',
        },
      });

      expect(resInTargetTenant.statusCode).toBe(403);
      expect(JSON.parse(resInTargetTenant.body).code).toBe('UNAUTHORIZED_TENANT_ACCESS');

      // Comprova que o status do pedido do Tenant B NUNCA foi alterado
      expect(orderTenantB.order.status).toBe('preparing');
    });

    it('Cenário 4: Usuário do Tenant A tenta consultar dados de pagamento do Tenant B -> Deve retornar 404 ou 403', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/payments/order/${orderTenantB.order.id}`,
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_ADMIN}`,
        },
      });

      expect([403, 404]).toContain(response.statusCode);
      expect(response.body).not.toContain('Cliente Secreto');
    });

    it('Cenário 5: Cliente comum do Tenant A não consegue ver pedido de outro cliente mesmo dentro do mesmo tenant -> 403 Forbidden', async () => {
      const otherCustomerOrder: DetailedOrder = {
        order: {
          ...orderTenantA.order,
          id: '33333333-3333-4333-8333-333333333333',
          customer_profile_id: 'usr-different-cust-id',
          customer_name: 'Outro Cliente Vizinho',
        },
        items: [],
        statusHistory: [],
      };
      inMemoryOrders.set(otherCustomerOrder.order.id, otherCustomerOrder);

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/${otherCustomerOrder.order.id}`,
        headers: {
          'x-tenant-slug': MOCK_ACTIVE_TENANT.slug,
          authorization: `Bearer ${TOKENS.BELLA_CUSTOMER}`, // Token de cliente 'usr-bella-customer-1'
        },
      });

      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);
      expect(body.code).toBe('UNAUTHORIZED_ORDER_VIEW');
    });

    it('Cenário 6: Superadmin possui permissão legítima global para acessar pedidos de qualquer tenant', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/orders/${orderTenantB.order.id}`,
        headers: {
          'x-tenant-slug': MOCK_OTHER_TENANT.slug,
          authorization: `Bearer ${TOKENS.SUPERADMIN}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(orderTenantB.order.id);
      expect(body.tenantId).toBe(orderTenantB.order.tenant_id);
    });
  });
});
