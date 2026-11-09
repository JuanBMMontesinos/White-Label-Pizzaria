import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { HumanMessage, AIMessage, ToolMessage } from '@langchain/core/messages';
import {
  MockOrderAgentDataProvider,
  createOrderAgentTools,
  buildAgentSystemPrompt,
  formatMessagesForGemini,
} from '../dist/index.js';

describe('@pizzaria/ai-engine - Order Agent (Luigi) & Deterministic Tools', () => {
  const tenantId = '00000000-0000-4000-a000-000000000001';

  describe('1. MockOrderAgentDataProvider & Strict Guarantees', () => {
    test('provisions new customer with guaranteed non-null userId', async () => {
      const provider = new MockOrderAgentDataProvider();

      const customer = await provider.provisionCustomer(tenantId, {
        phone: '11988887777',
        name: 'Carlos Oliveira',
        address: {
          street: 'Av Paulista',
          number: '1000',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
          state: 'SP',
          cep: '01310100',
        },
      });

      assert.ok(customer.id);
      assert.ok(customer.userId, 'userId must be defined');
      assert.strictEqual(typeof customer.userId, 'string');
      assert.notStrictEqual(customer.userId, null);
      assert.notStrictEqual(customer.userId, undefined);
      assert.strictEqual(customer.name, 'Carlos Oliveira');
      assert.strictEqual(customer.phone, '11988887777');
      assert.strictEqual(customer.savedAddresses?.length, 1);
    });

    test('calculates pizza price deterministically using highest flavor rule + crust', async () => {
      const provider = new MockOrderAgentDataProvider();

      // Calabresa (59.90) + Margherita (64.90) + Catupiry crust (12.00)
      const quote = await provider.calculatePizzaPrice(tenantId, {
        sizeId: 'size_grande',
        flavorIds: ['prod_calabresa', 'prod_margherita'],
        crustId: 'crust_catupiry',
        quantity: 2,
      });

      assert.strictEqual(quote.valid, true);
      assert.strictEqual(quote.unitPrice, 64.9 + 12.0); // 76.90
      assert.strictEqual(quote.totalPrice, (64.9 + 12.0) * 2); // 153.80
      assert.ok(quote.calculationBreakdown.includes('76.90'));
    });

    test('calculates dynamic freight and coverage availability', async () => {
      const provider = new MockOrderAgentDataProvider();

      const freight = await provider.calculateFreight(tenantId, {
        street: 'Rua Augusta',
        number: '500',
        neighborhood: 'Consolação',
      });

      assert.strictEqual(freight.available, true);
      assert.strictEqual(freight.deliveryFee, 7.5);
      assert.strictEqual(freight.estimatedMinutes, 35);
    });

    test('creates official order with pending_payment for PIX and received for card', async () => {
      const provider = new MockOrderAgentDataProvider();

      const customer = await provider.provisionCustomer(tenantId, {
        phone: '11999990000',
        name: 'Mariana Lima',
      });

      const mockCart = {
        pizzas: [],
        items: [
          {
            id: 'item_1',
            productId: 'prod_coca_cola_2l',
            productName: 'Coca-Cola 2L',
            quantity: 2,
            unitPrice: 14.0,
            subtotal: 28.0,
          },
        ],
        subtotal: 28.0,
        deliveryFee: 7.5,
        discountAmount: 0,
        totalAmount: 35.5,
      };

      const mockDelivery = {
        type: 'delivery',
        street: 'Rua Pamplona',
        number: '200',
        neighborhood: 'Jardins',
        isValidCoverage: true,
      };

      // PIX order
      const pixOrder = await provider.createOfficialOrder(tenantId, {
        customer,
        cart: mockCart,
        delivery: mockDelivery,
        paymentMethod: 'pix',
        origin: 'whatsapp',
      });

      assert.strictEqual(pixOrder.status, 'pending_payment');
      assert.ok(pixOrder.pixDetails?.qrCodeText);

      // Card on delivery order
      const cardOrder = await provider.createOfficialOrder(tenantId, {
        customer,
        cart: mockCart,
        delivery: mockDelivery,
        paymentMethod: 'credit_card',
        origin: 'telegram',
      });

      assert.strictEqual(cardOrder.status, 'received');
      assert.ok(cardOrder.confirmationMessage.includes('KDS da cozinha'));
    });
  });

  describe('2. createOrderAgentTools State Mutations', () => {
    test('adicionar_pizza_carrinho calculates subtotal, applies freight, and updates state', async () => {
      const provider = new MockOrderAgentDataProvider();

      let state = {
        messages: [],
        threadId: 't1',
        tenantId,
        channel: 'whatsapp',
        externalContactId: '5511999999999',
        agentName: 'Luigi',
        agentTone: 'cordial_e_agil',
        currentStage: 'configuring_pizza',
        cart: {
          pizzas: [],
          items: [],
          subtotal: 0,
          deliveryFee: 5.0,
          discountAmount: 0,
          totalAmount: 5.0,
        },
        delivery: {
          type: 'delivery',
          isValidCoverage: true,
        },
        isHumanHandoff: false,
      };

      const tools = createOrderAgentTools({
        dataProvider: provider,
        tenantId,
        getState: () => state,
        updateState: (update) => {
          state = { ...state, ...update };
        },
      });

      const addPizzaTool = tools.find((t) => t.name === 'adicionar_pizza_carrinho');
      assert.ok(addPizzaTool);

      const resultStr = await addPizzaTool.invoke({
        sizeId: 'size_grande',
        sizeName: 'Grande (8 fatias)',
        flavorIds: ['prod_calabresa'],
        flavorNames: ['Pizza Calabresa Especial'],
        crustId: 'crust_catupiry',
        crustName: 'Catupiry Original',
        quantity: 1,
        unitPrice: 71.9,
      });

      const result = JSON.parse(resultStr);
      assert.strictEqual(result.status, 'item_added');
      assert.strictEqual(state.cart.pizzas.length, 1);
      assert.strictEqual(state.cart.subtotal, 71.9);
      assert.strictEqual(state.cart.totalAmount, 71.9 + 5.0); // 76.90
      assert.strictEqual(state.currentStage, 'reviewing_cart');
    });

    test('solicitar_transbordo_humano switches state to human_handoff', async () => {
      const provider = new MockOrderAgentDataProvider();

      let state = {
        messages: [],
        threadId: 't1',
        tenantId,
        channel: 'whatsapp',
        externalContactId: '5511999999999',
        agentName: 'Luigi',
        agentTone: 'cordial_e_agil',
        currentStage: 'greeting',
        cart: {
          pizzas: [],
          items: [],
          subtotal: 0,
          deliveryFee: 0,
          discountAmount: 0,
          totalAmount: 0,
        },
        delivery: { type: 'delivery', isValidCoverage: false },
        isHumanHandoff: false,
      };

      const tools = createOrderAgentTools({
        dataProvider: provider,
        tenantId,
        getState: () => state,
        updateState: (update) => {
          state = { ...state, ...update };
        },
      });

      const handoffTool = tools.find((t) => t.name === 'solicitar_transbordo_humano');
      assert.ok(handoffTool);

      const resultStr = await handoffTool.invoke({
        reason: 'Cliente irritado com atraso',
        summary: 'Pedido anterior com atraso de 20 min, cliente quer falar com gerente.',
      });

      const result = JSON.parse(resultStr);
      assert.strictEqual(result.handoffActive, true);
      assert.strictEqual(state.isHumanHandoff, true);
      assert.strictEqual(state.handoffReason, 'Cliente irritado com atraso');
      assert.strictEqual(state.currentStage, 'human_handoff');
    });
  });

  describe('3. formatMessagesForGemini', () => {
    test('transforms multi-turn conversation and tool calls into Gemini Contents', () => {
      const messages = [
        new HumanMessage('Quero uma pizza de calabresa'),
        new AIMessage({
          content: '',
          tool_calls: [
            {
              name: 'consultar_cardapio',
              args: { query: 'calabresa' },
              id: 'call_1',
            },
          ],
        }),
        new ToolMessage({
          name: 'consultar_cardapio',
          content: JSON.stringify({ items: [{ name: 'Pizza Calabresa', basePrice: 59.9 }] }),
          tool_call_id: 'call_1',
        }),
        new AIMessage('Temos a Pizza Calabresa Especial por R$ 59,90! Deseja borda recheada?'),
      ];

      const contents = formatMessagesForGemini(messages);

      assert.strictEqual(contents.length, 4);
      assert.strictEqual(contents[0]?.role, 'user');
      assert.strictEqual(contents[0]?.parts[0]?.text, 'Quero uma pizza de calabresa');

      assert.strictEqual(contents[1]?.role, 'model');
      assert.strictEqual(contents[1]?.parts[0]?.functionCall?.name, 'consultar_cardapio');

      assert.strictEqual(contents[2]?.role, 'user');
      assert.strictEqual(contents[2]?.parts[0]?.functionResponse?.name, 'consultar_cardapio');

      assert.strictEqual(contents[3]?.role, 'model');
      assert.ok(contents[3]?.parts[0]?.text?.includes('Calabresa Especial'));
    });
  });

  describe('4. buildAgentSystemPrompt Tone Customization', () => {
    test('injects Italian tone when agentTone is tradicional_italiano', () => {
      const prompt = buildAgentSystemPrompt({
        messages: [],
        threadId: 't1',
        tenantId,
        channel: 'whatsapp',
        externalContactId: '5511999999999',
        agentName: 'Gennaro',
        pizzeriaName: 'Bella Napoli',
        agentTone: 'tradicional_italiano',
        currentStage: 'greeting',
        cart: {
          pizzas: [],
          items: [],
          subtotal: 0,
          deliveryFee: 0,
          discountAmount: 0,
          totalAmount: 0,
        },
        delivery: { type: 'delivery', isValidCoverage: false },
        isHumanHandoff: false,
      });

      assert.ok(prompt.includes('Gennaro'));
      assert.ok(prompt.includes('Bella Napoli'));
      assert.ok(prompt.includes('Mamma mia'));
      assert.ok(prompt.includes('ZERO ALUCINAÇÃO'));
    });

    test('injects customer order history and favorite flavors into prompt for personalized greeting', () => {
      const prompt = buildAgentSystemPrompt({
        messages: [],
        threadId: 't1',
        tenantId,
        channel: 'whatsapp',
        externalContactId: '5511999999999',
        agentName: 'Luigi',
        agentTone: 'cordial_e_agil',
        currentStage: 'greeting',
        cart: {
          pizzas: [],
          items: [],
          subtotal: 0,
          deliveryFee: 0,
          discountAmount: 0,
          totalAmount: 0,
        },
        delivery: { type: 'delivery', isValidCoverage: false },
        isHumanHandoff: false,
        customer: {
          id: 'cust_123',
          userId: 'user_123',
          phone: '11988887777',
          name: 'Renata Vasconcellos',
          isNewCustomer: false,
          savedAddresses: [
            {
              street: 'Av Paulista',
              number: '1000',
              neighborhood: 'Bela Vista',
            },
          ],
          orderHistory: {
            hasPreviousOrders: true,
            totalOrdersCount: 4,
            favoriteFlavors: ['Pizza Calabresa Especial', 'Pizza Margherita Gourmet'],
            lastOrder: {
              id: 'ord_prev_001',
              orderNumber: '#B7F102',
              createdAt: '2026-11-05T20:30:00Z',
              itemsDescription: '1x Pizza Calabresa Especial + 1x Coca-Cola 2L',
              totalAmount: 85.9,
              pizzas: [],
              items: [],
            },
          },
        },
      });

      assert.ok(prompt.includes('Renata Vasconcellos'));
      assert.ok(prompt.includes('Pizza Calabresa Especial'));
      assert.ok(prompt.includes('#B7F102'));
      assert.ok(prompt.includes('repetir_ultimo_pedido'));
    });
  });

  describe('5. Phase 3 - RAG Semantic Knowledge & Order History Tools', () => {
    test('MockOrderAgentDataProvider returns mock order history and knowledge chunks', async () => {
      const provider = new MockOrderAgentDataProvider();

      const history = await provider.getCustomerOrderHistory(tenantId, 'user_123');
      assert.strictEqual(history.totalOrdersCount, 3);
      assert.ok(history.lastOrder);
      assert.strictEqual(history.lastOrder?.pizzas.length, 1);
      assert.strictEqual(history.favoriteFlavors.includes('Pizza Calabresa Especial'), true);

      const faq = await provider.searchKnowledgeBase(tenantId, 'qual a política de borda recheada');
      assert.ok(faq.answer.includes('Catupiry Original'));
      assert.ok(faq.sources.includes('Políticas de Ingredientes'));
    });

    test('consultar_historico_pedidos and repetir_ultimo_pedido tools populate cart with previous order', async () => {
      const provider = new MockOrderAgentDataProvider();

      let state = {
        messages: [],
        threadId: 't1',
        tenantId,
        channel: 'whatsapp',
        externalContactId: '5511999999999',
        agentName: 'Luigi',
        agentTone: 'cordial_e_agil',
        currentStage: 'greeting',
        cart: {
          pizzas: [],
          items: [],
          subtotal: 0,
          deliveryFee: 7.5,
          discountAmount: 0,
          totalAmount: 7.5,
        },
        delivery: { type: 'delivery', isValidCoverage: true },
        customer: {
          id: 'cust_123',
          userId: 'user_123',
          phone: '11988887777',
          name: 'Renata Vasconcellos',
          isNewCustomer: false,
        },
        isHumanHandoff: false,
      };

      const tools = createOrderAgentTools({
        dataProvider: provider,
        tenantId,
        getState: () => state,
        updateState: (update) => {
          state = { ...state, ...update };
        },
      });

      const historyTool = tools.find((t) => t.name === 'consultar_historico_pedidos');
      const repeatTool = tools.find((t) => t.name === 'repetir_ultimo_pedido');
      assert.ok(historyTool);
      assert.ok(repeatTool);

      // 1. Consult history
      const historyStr = await historyTool.invoke({});
      const historyRes = JSON.parse(historyStr);
      assert.strictEqual(historyRes.totalOrdersCount, 3);
      assert.ok(historyRes.lastOrder);
      assert.strictEqual(historyRes.lastOrder.id, 'ord_mock_prev_1');

      // 2. Repeat last order
      const repeatStr = await repeatTool.invoke({});
      const repeatRes = JSON.parse(repeatStr);
      assert.strictEqual(repeatRes.success, true);
      assert.strictEqual(repeatRes.repeatedOrderNumber, '#B7F102');

      // Verify state was mutated with the previous order items and subtotal
      assert.strictEqual(state.cart.pizzas.length, 1);
      assert.strictEqual(state.cart.pizzas[0]?.flavorNames[0], 'Pizza Calabresa Especial');
      assert.strictEqual(state.cart.items.length, 1);
      assert.strictEqual(state.cart.items[0]?.productName, 'Coca-Cola 2L');
      assert.strictEqual(state.cart.subtotal, 71.9 + 14.0); // 85.90
      assert.strictEqual(state.cart.totalAmount, 85.9 + 7.5); // 93.40 (with deliveryFee 7.5)
      assert.strictEqual(state.currentStage, 'reviewing_cart');
    });

    test('consultar_faq_rag returns semantic answers', async () => {
      const provider = new MockOrderAgentDataProvider();

      let state = {
        messages: [],
        threadId: 't1',
        tenantId,
        channel: 'telegram',
        externalContactId: 'tg_123',
        agentName: 'Luigi',
        agentTone: 'cordial_e_agil',
        currentStage: 'greeting',
        cart: {
          pizzas: [],
          items: [],
          subtotal: 0,
          deliveryFee: 0,
          discountAmount: 0,
          totalAmount: 0,
        },
        delivery: { type: 'delivery', isValidCoverage: false },
        isHumanHandoff: false,
      };

      const tools = createOrderAgentTools({
        dataProvider: provider,
        tenantId,
        getState: () => state,
        updateState: (update) => {
          state = { ...state, ...update };
        },
      });

      const ragTool = tools.find((t) => t.name === 'consultar_faq_rag');
      assert.ok(ragTool);

      const resultStr = await ragTool.invoke({
        query: 'Vocês usam qual tipo de fermentação na massa?',
      });
      const result = JSON.parse(resultStr);
      assert.ok(result.answer.includes('fermentação lenta e natural de 48 horas'));
      assert.ok(result.sources.includes('Manual de Massas'));
    });
  });
});
