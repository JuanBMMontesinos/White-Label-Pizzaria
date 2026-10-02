import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRealtimeSimulation } from '../tests/realtime-sim.js';
import { realtimeService } from '../src/services/realtime.service.js';
import { getKdsChannelName, getTrackingChannelName } from '@pizzaria/api-contracts';
import type { DetailedOrder } from '../src/modules/orders/repositories/order.repository.js';

describe('Supabase Realtime - Cozinha (KDS) e Rastreio do Cliente', () => {
  const tenantId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
  const orderId = 'd3b0c442-98fc-4c14-9afb-f4c8996fb924';

  beforeEach(() => {
    realtimeService.removeAllListeners();
  });

  test('deve formatar canais seguros de acordo com a convenção do sistema', () => {
    const kdsChannel = getKdsChannelName(tenantId);
    const trackingChannel = getTrackingChannelName(orderId);

    assert.strictEqual(kdsChannel, `tenant:${tenantId}:kds`);
    assert.strictEqual(trackingChannel, `order:${orderId}:tracking`);
  });

  test('deve sanitizar o payload do KDS e omitir dados financeiros confidenciais', () => {
    const mockDetailed: DetailedOrder = {
      order: {
        id: orderId,
        tenant_id: tenantId,
        customer_profile_id: 'cust-1',
        customer_name: 'Lucas Teste',
        customer_phone: '11999990000',
        idempotency_key: 'idem-1',
        customer_notes: 'Sem cebola',
        order_number: '#A1B2C3',
        priority: true,
        priority_reason: 'VIP',
        estimated_delivery_minutes: 30,
        estimated_delivery_at: null,
        courier_id: null,
        courier_name: null,
        courier_phone: null,
        courier_vehicle: null,
        status: 'received',
        total_amount: 89.9,
        delivery_fee: 10.0,
        payment_method: 'credit_card',
        payment_status: 'paid',
        delivery_address_json: {
          street: 'Av Paulista',
          number: '1000',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      items: [
        {
          id: 'item-1',
          order_id: orderId,
          tenant_id: tenantId,
          product_id: 'prod-1',
          size_id: 'size-1',
          flavors_json: null,
          quantity: 2,
          unit_price: 39.95,
          subtotal: 79.9,
          product_name: 'Pizza Quatro Queijos',
          size_name: 'Grande',
          created_at: new Date().toISOString(),
        },
      ],
      statusHistory: [],
    };

    const sanitized = realtimeService.sanitizeKdsPayload(mockDetailed, {
      priority: true,
      priorityReason: 'VIP',
    });

    // Dados operacionais devem estar presentes
    assert.strictEqual(sanitized.orderId, orderId);
    assert.strictEqual(sanitized.orderNumber, '#A1B2C3');
    assert.strictEqual(sanitized.tenantId, tenantId);
    assert.strictEqual(sanitized.customerNotes, 'Sem cebola');
    assert.strictEqual(sanitized.customerName, 'Lucas Teste');
    assert.strictEqual(sanitized.priority, true);
    assert.strictEqual(sanitized.priorityReason, 'VIP');
    assert.strictEqual(sanitized.simplifiedAddress?.street, 'Av Paulista');
    assert.strictEqual(sanitized.simplifiedAddress?.number, '1000');
    assert.strictEqual(sanitized.simplifiedAddress?.neighborhood, 'Bela Vista');
    assert.strictEqual(sanitized.items.length, 1);
    const firstItem = sanitized.items[0];
    assert.ok(firstItem, 'O primeiro item do pedido deve existir');
    assert.strictEqual(firstItem.productName, 'Pizza Quatro Queijos');
    assert.strictEqual(firstItem.quantity, 2);

    // Dados financeiros CONFIDENCIAIS NÃO DEVEM VAZAR
    const sanitizedRecord = sanitized as unknown as Record<string, unknown>;
    const itemRecord = firstItem as unknown as Record<string, unknown>;
    assert.strictEqual(sanitizedRecord['total_amount'], undefined);
    assert.strictEqual(sanitizedRecord['totalAmount'], undefined);
    assert.strictEqual(sanitizedRecord['delivery_fee'], undefined);
    assert.strictEqual(sanitizedRecord['deliveryFee'], undefined);
    assert.strictEqual(sanitizedRecord['payment_method'], undefined);
    assert.strictEqual(sanitizedRecord['paymentMethod'], undefined);
    assert.strictEqual(sanitizedRecord['payment_status'], undefined);
    assert.strictEqual(sanitizedRecord['paymentStatus'], undefined);
    assert.strictEqual(itemRecord['unit_price'], undefined);
    assert.strictEqual(itemRecord['unitPrice'], undefined);
    assert.strictEqual(itemRecord['subtotal'], undefined);
  });

  test('deve executar simulação completa de eventos e verificar latência < 500ms', async () => {
    const results = await runRealtimeSimulation();

    assert.ok(results.length >= 6, 'Deveria conter pelo menos 6 cenários simulados');
    for (const res of results) {
      assert.strictEqual(
        res.thresholdPassed,
        true,
        `Cenário '${res.step}' falhou no limite de latência: ${res.latencyMs}ms`,
      );
      assert.strictEqual(
        res.securityPassed,
        true,
        `Cenário '${res.step}' falhou na verificação de segurança do payload!`,
      );
    }
  });
});
