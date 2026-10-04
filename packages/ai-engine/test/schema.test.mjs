import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import {
  zodToGeminiSchema,
  parseAndValidateStructuredOutput,
  StructuredOutputValidationError,
} from '../dist/index.js';

describe('@pizzaria/ai-engine - Structured Output & Schema Conversion', () => {
  describe('1. Zod to Gemini ResponseSchema Conversion', () => {
    test('converts basic primitive types to valid OpenAPI 3 object schema', () => {
      const SimpleSchema = z.object({
        name: z.string().describe('Item name'),
        price: z.number().describe('Unit price in BRL'),
        isAvailable: z.boolean(),
      });

      const geminiSchema = zodToGeminiSchema(SimpleSchema);

      assert.strictEqual(geminiSchema.type, 'object');
      assert.strictEqual(geminiSchema.additionalProperties, false);
      assert.deepStrictEqual(geminiSchema.required, ['name', 'price', 'isAvailable']);
      assert.strictEqual(geminiSchema.properties?.name?.type, 'string');
      assert.strictEqual(geminiSchema.properties?.name?.description, 'Item name');
      assert.strictEqual(geminiSchema.properties?.price?.type, 'number');
      assert.strictEqual(geminiSchema.properties?.isAvailable?.type, 'boolean');
      assert.strictEqual(geminiSchema['$schema'], undefined);
    });

    test('converts nested arrays, enums, and optional fields cleanly', () => {
      const ReceiptSchema = z.object({
        receiptId: z.string(),
        status: z.enum(['PENDING', 'APPROVED', 'CANCELLED']),
        items: z.array(
          z.object({
            description: z.string(),
            quantity: z.number().int(),
            unitPrice: z.number(),
          }),
        ),
        notes: z.string().optional(),
      });

      const schema = zodToGeminiSchema(ReceiptSchema);

      assert.strictEqual(schema.type, 'object');
      assert.deepStrictEqual(schema.properties?.status?.enum, ['PENDING', 'APPROVED', 'CANCELLED']);
      assert.strictEqual(schema.properties?.items?.type, 'array');
      assert.strictEqual(schema.properties?.items?.items?.type, 'object');
      assert.strictEqual(schema.properties?.items?.items?.additionalProperties, false);
      // Optional field 'notes' should not be in required array
      assert.ok(!schema.required?.includes('notes'));
      assert.ok(schema.required?.includes('receiptId'));
    });
  });

  describe('2. Structured Output Parsing & Validation', () => {
    const PizzaOrderSchema = z.object({
      orderId: z.string(),
      customerName: z.string(),
      flavors: z.array(z.string()),
      total: z.number().positive(),
    });

    test('parses and validates raw valid JSON output', () => {
      const raw = JSON.stringify({
        orderId: 'ORD-9981',
        customerName: 'Mario Rossi',
        flavors: ['Calabresa', 'Marguerita'],
        total: 89.5,
      });

      const result = parseAndValidateStructuredOutput(raw, PizzaOrderSchema);

      assert.strictEqual(result.orderId, 'ORD-9981');
      assert.strictEqual(result.customerName, 'Mario Rossi');
      assert.deepStrictEqual(result.flavors, ['Calabresa', 'Marguerita']);
      assert.strictEqual(result.total, 89.5);
    });

    test('parses JSON safely even if model wraps response in markdown code blocks', () => {
      const rawWithFences = `\`\`\`json
{
  "orderId": "ORD-1234",
  "customerName": "Luigi",
  "flavors": ["Quatro Queijos"],
  "total": 65.0
}
\`\`\``;

      const result = parseAndValidateStructuredOutput(rawWithFences, PizzaOrderSchema);
      assert.strictEqual(result.orderId, 'ORD-1234');
      assert.strictEqual(result.customerName, 'Luigi');
    });

    test('throws StructuredOutputValidationError on invalid JSON syntax', () => {
      const invalidJson = '{"orderId": "ORD-1", "customerName":';

      assert.throws(
        () => parseAndValidateStructuredOutput(invalidJson, PizzaOrderSchema),
        (err) => {
          assert.ok(err instanceof StructuredOutputValidationError);
          assert.ok(err.message.includes('Failed to parse model response as JSON'));
          return true;
        },
      );
    });

    test('throws StructuredOutputValidationError when JSON violates Zod schema types', () => {
      const wrongSchemaJson = JSON.stringify({
        orderId: 'ORD-1',
        customerName: 'Mario',
        flavors: 'not-an-array', // Should be array
        total: -50, // Should be positive
      });

      assert.throws(
        () => parseAndValidateStructuredOutput(wrongSchemaJson, PizzaOrderSchema),
        (err) => {
          assert.ok(err instanceof StructuredOutputValidationError);
          assert.ok(err.message.includes('violated the strict Zod schema'));
          assert.ok(err.zodIssues && err.zodIssues.length >= 2);
          return true;
        },
      );
    });
  });
});
