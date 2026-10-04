import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import {
  AiEngineClient,
  GEMINI_MODELS,
  MODEL_PRESETS,
  getAiEngineClient,
} from '../dist/index.js';

describe('@pizzaria/ai-engine - AiEngineClient Integration', () => {
  describe('1. Initialization & Configuration', () => {
    test('initializes client with valid primary and fallback keys', () => {
      const client = new AiEngineClient({
        primaryApiKey: 'AIzaSyPrimaryValid123',
        fallbackApiKeys: ['AIzaSyFallbackValid456'],
        defaultModel: GEMINI_MODELS.FLASH,
      });

      assert.strictEqual(client.config.primaryApiKey, 'AIzaSyPrimaryValid123');
      assert.strictEqual(client.config.defaultModel, 'gemini-1.5-flash');
      assert.strictEqual(client.keyManager.getTotalKeys(), 2);
    });

    test('supports model constants and presets', () => {
      assert.strictEqual(GEMINI_MODELS.FLASH, 'gemini-1.5-flash');
      assert.strictEqual(GEMINI_MODELS.PRO, 'gemini-1.5-pro');

      assert.strictEqual(MODEL_PRESETS.OCR_EXTRACTOR, GEMINI_MODELS.FLASH);
      assert.strictEqual(MODEL_PRESETS.RECEIPT_PARSER, GEMINI_MODELS.FLASH);
      assert.strictEqual(MODEL_PRESETS.STOCK_REASONING, GEMINI_MODELS.PRO);
      assert.strictEqual(MODEL_PRESETS.RECIPE_OPTIMIZATION, GEMINI_MODELS.PRO);
    });

    test('health check returns diagnostic status of circuit breaker and key pool', () => {
      const client = new AiEngineClient({
        primaryApiKey: 'AIzaSyKeyA1234567890',
        fallbackApiKeys: ['AIzaSyKeyB1234567890'],
      });

      const health = client.getHealth();
      assert.strictEqual(health.circuitBreaker.state, 'CLOSED');
      assert.strictEqual(health.keyManager.totalKeys, 2);
      assert.strictEqual(health.keyManager.healthyKeys, 2);
      assert.ok(health.keyManager.activeKeyMasked.startsWith('AIza...'));
    });

    test('getAiEngineClient singleton works correctly', () => {
      const instance = getAiEngineClient({
        primaryApiKey: 'singleton-primary-key',
      });
      assert.ok(instance instanceof AiEngineClient);
      assert.strictEqual(instance.config.primaryApiKey, 'singleton-primary-key');
    });
  });

  describe('2. Structured Output Workflow & Guardrails Validation', () => {
    test('processOcrDocument wraps untrusted content and applies zero temperature', async () => {
      const client = new AiEngineClient({
        primaryApiKey: 'dummy-gemini-key',
      });

      const MockOcrSchema = z.object({
        storeName: z.string(),
        totalAmount: z.number(),
      });

      // Intercept generateStructured to verify parameters without making real network calls
      let capturedParams;
      const originalGenerate = client.generateStructured.bind(client);
      client.generateStructured = async (params) => {
        capturedParams = params;
        return {
          data: { storeName: 'Bella Napoli', totalAmount: 85.0 },
          model: params.model,
          rawText: '{"storeName": "Bella Napoli", "totalAmount": 85.0}',
        };
      };

      const result = await client.processOcrDocument({
        schema: MockOcrSchema,
        ocrText: 'BELLA NAPOLI - R$ 85,00',
        documentType: 'cupom_fiscal',
      });

      assert.strictEqual(result.data.storeName, 'Bella Napoli');
      assert.strictEqual(result.data.totalAmount, 85.0);
      assert.strictEqual(capturedParams.model, GEMINI_MODELS.FLASH);
      assert.strictEqual(capturedParams.temperature, 0.0);
      assert.strictEqual(capturedParams.untrustedTagName, 'ocr_extracted_text');
      assert.strictEqual(capturedParams.sanitizePrompt, true);
      assert.strictEqual(capturedParams.wrapUntrusted, true);

      // Restore
      client.generateStructured = originalGenerate;
    });

    test('executeReasoning formats context data and defaults to gemini-1.5-pro', async () => {
      const client = new AiEngineClient({
        primaryApiKey: 'dummy-gemini-key',
      });

      const ReasoningSchema = z.object({
        recommendedDoughBatches: z.number().int(),
        wasteRiskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH']),
      });

      let capturedParams;
      client.generateStructured = async (params) => {
        capturedParams = params;
        return {
          data: { recommendedDoughBatches: 15, wasteRiskLevel: 'LOW' },
          model: params.model,
          rawText: '{"recommendedDoughBatches": 15, "wasteRiskLevel": "LOW"}',
        };
      };

      const result = await client.executeReasoning({
        schema: ReasoningSchema,
        prompt: 'Forecast required dough batches for Friday night based on rain forecast.',
        contextData: { currentStockKg: 20, pastFridayAvgOrders: 180, rainyWeather: true },
      });

      assert.strictEqual(result.data.recommendedDoughBatches, 15);
      assert.strictEqual(result.data.wasteRiskLevel, 'LOW');
      assert.strictEqual(capturedParams.model, GEMINI_MODELS.PRO);
      assert.ok(capturedParams.prompt.includes('[DOMAIN CONTEXT DATA]:'));
      assert.ok(capturedParams.prompt.includes('"currentStockKg": 20'));
      assert.strictEqual(capturedParams.temperature, 0.2);
    });
  });
});
