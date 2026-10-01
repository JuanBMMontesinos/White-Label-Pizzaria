import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  TenantConfigSchema,
  ProductInputSchema,
  TenantRegistrationSchema,
  CalculateFreightSchema,
  SimulateOrderSchema,
  ProblemDetailsSchema,
  sanitizedString,
  CnpjSchema,
  CepSchema,
} from '../dist/index.js';

describe('@pizzaria/api-contracts Test Suite', () => {
  describe('Sanitization & Security Helpers', () => {
    test('sanitizedString rejects HTML tags and script injections', () => {
      const schema = sanitizedString({ min: 2, max: 50 });

      // Valid text
      assert.equal(schema.parse('Pizza Margherita Especial'), 'Pizza Margherita Especial');

      // Malicious payloads
      assert.throws(() => schema.parse('<script>alert("xss")</script>'));
      assert.throws(() => schema.parse('<img src=x onerror=alert(1)>'));
      assert.throws(() => schema.parse('javascript:stealCookies()'));
      assert.throws(() => schema.parse('<div style="display:none">hacked</div>'));
      assert.throws(() => schema.parse('Pizza <b onmouseover="alert(1)">Top</b>'));
    });

    test('CnpjSchema validates genuine CNPJs and rejects invalid/forged ones', () => {
      // CNPJ válido de teste (Módulo 11 correto)
      const validCnpj = '11.222.333/0001-81';
      assert.equal(CnpjSchema.parse(validCnpj), '11222333000181');

      // CNPJs inválidos
      assert.throws(() => CnpjSchema.parse('00.000.000/0000-00')); // Repetidos
      assert.throws(() => CnpjSchema.parse('11.111.111/1111-11'));
      assert.throws(() => CnpjSchema.parse('11.222.333/0001-99')); // Dígito incorreto
      assert.throws(() => CnpjSchema.parse('12345')); // Tamanho incorreto
    });

    test('CepSchema validates Brazilian postal codes and extracts clean digits', () => {
      assert.equal(CepSchema.parse('01310-100'), '01310100');
      assert.equal(CepSchema.parse('01310100'), '01310100');
      assert.throws(() => CepSchema.parse('123-45'));
      assert.throws(() => CepSchema.parse('ABCDE-FGH'));
    });
  });

  describe('CreateOrderSchema', () => {
    const validAddress = {
      street: 'Avenida Paulista',
      number: '1578',
      complement: 'Apto 101',
      neighborhood: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP',
      zipCode: '01310-200',
    };

    const validItem = {
      productId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      sizeId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      flavorIds: ['a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'],
      quantity: 2,
      notes: 'Massa fina, bem assada',
    };

    test('successfully parses a valid order', () => {
      const order = {
        items: [validItem],
        deliveryAddress: validAddress,
        paymentMethod: 'pix',
        customerNotes: 'Entregar na portaria',
      };

      const result = CreateOrderSchema.parse(order);
      assert.equal(result.paymentMethod, 'pix');
      assert.equal(result.items.length, 1);
      assert.equal(result.deliveryAddress.zipCode, '01310200');
    });

    test('enforces changeFor validation rules only for cash payments', () => {
      // Cash com changeFor: válido
      const validCash = {
        items: [validItem],
        deliveryAddress: validAddress,
        paymentMethod: 'cash',
        changeFor: 100.0,
      };
      assert.doesNotThrow(() => CreateOrderSchema.parse(validCash));

      // Pix com changeFor: inválido (rejeitado)
      const invalidPixWithChange = {
        items: [validItem],
        deliveryAddress: validAddress,
        paymentMethod: 'pix',
        changeFor: 100.0,
      };
      assert.throws(() => CreateOrderSchema.parse(invalidPixWithChange));
    });

    test('rejects orders with empty items array', () => {
      const emptyOrder = {
        items: [],
        deliveryAddress: validAddress,
        paymentMethod: 'pix',
      };
      assert.throws(() => CreateOrderSchema.parse(emptyOrder));
    });

    test('rejects XSS injection inside customerNotes', () => {
      const xssOrder = {
        items: [validItem],
        deliveryAddress: validAddress,
        paymentMethod: 'pix',
        customerNotes: '<script>alert("hack")</script>',
      };
      assert.throws(() => CreateOrderSchema.parse(xssOrder));
    });
  });

  describe('UpdateOrderStatusSchema', () => {
    test('allows state progression without reason for operational states', () => {
      const preparing = UpdateOrderStatusSchema.parse({ status: 'preparing' });
      assert.equal(preparing.status, 'preparing');

      const inTransit = UpdateOrderStatusSchema.parse({ status: 'in_transit' });
      assert.equal(inTransit.status, 'in_transit');

      const completed = UpdateOrderStatusSchema.parse({ status: 'completed' });
      assert.equal(completed.status, 'completed');
    });

    test('mandates a descriptive reason when cancelling an order', () => {
      // Sem reason: erro
      assert.throws(() => UpdateOrderStatusSchema.parse({ status: 'canceled' }));

      // Com reason válido: sucesso
      const validCanceled = UpdateOrderStatusSchema.parse({
        status: 'canceled',
        reason: 'Cliente solicitou cancelamento por atraso na entrega',
      });
      assert.equal(validCanceled.status, 'canceled');
    });
  });

  describe('TenantConfigSchema', () => {
    const validWeeklyHours = {
      monday: { isOpen: true, openTime: '18:00', closeTime: '23:30' },
      tuesday: { isOpen: true, openTime: '18:00', closeTime: '23:30' },
      wednesday: { isOpen: true, openTime: '18:00', closeTime: '23:30' },
      thursday: { isOpen: true, openTime: '18:00', closeTime: '23:30' },
      friday: { isOpen: true, openTime: '18:00', closeTime: '00:00' },
      saturday: { isOpen: true, openTime: '18:00', closeTime: '00:00' },
      sunday: { isOpen: true, openTime: '18:00', closeTime: '23:00' },
    };

    test('validates correct hex colors and configuration', () => {
      const config = {
        primaryColor: '#E11D48',
        secondaryColor: '#0F172A',
        logoUrl: 'https://cdn.pizzaria.com/tenants/fornalha/logo.png',
        deliveryFeeBase: 7.5,
        openHours: validWeeklyHours,
      };

      const parsed = TenantConfigSchema.parse(config);
      assert.equal(parsed.primaryColor, '#E11D48');
      assert.equal(parsed.deliveryFeeBase, 7.5);
    });

    test('rejects invalid color formats', () => {
      const invalidConfig = {
        primaryColor: 'red', // Not a hex code
        secondaryColor: '#0F172A',
        deliveryFeeBase: 5.0,
        openHours: validWeeklyHours,
      };
      assert.throws(() => TenantConfigSchema.parse(invalidConfig));
    });
  });

  describe('ProductInputSchema', () => {
    test('validates pizza and generic products', () => {
      const product = {
        categoryId: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
        name: 'Pizza Calabresa Clássica',
        description: 'Molho de tomate artesanal, calabresa fatiada, cebola e azeitonas pretas',
        isPizza: true,
        active: true,
        basePrice: 0,
      };

      const parsed = ProductInputSchema.parse(product);
      assert.equal(parsed.name, 'Pizza Calabresa Clássica');
      assert.equal(parsed.isPizza, true);
    });

    test('rejects HTML in product description', () => {
      const maliciousProduct = {
        categoryId: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
        name: 'Pizza Maliciosa',
        description: '<img src=x onerror=alert("xss")> Descrição normal',
        isPizza: false,
      };
      assert.throws(() => ProductInputSchema.parse(maliciousProduct));
    });
  });

  describe('RFC 7807 ProblemDetailsSchema', () => {
    test('validates standard problem details object with invalidParams', () => {
      const problem = {
        type: 'https://api.pizzaria.com/errors/invalid-parameter',
        title: 'Parâmetros Inválidos',
        status: 422,
        detail: 'Foram detectadas inconsistências no formulário de pedido.',
        instance: '/api/v1/orders',
        code: 'ORDER_VALIDATION_FAILED',
        timestamp: new Date().toISOString(),
        invalidParams: [
          { name: 'deliveryAddress.zipCode', reason: 'CEP inválido' },
          { name: 'items[0].quantity', reason: 'Quantidade mínima é 1' },
        ],
      };

      const parsed = ProblemDetailsSchema.parse(problem);
      assert.equal(parsed.status, 422);
      assert.equal(parsed.code, 'ORDER_VALIDATION_FAILED');
      assert.equal(parsed.invalidParams?.length, 2);
    });
  });
});
