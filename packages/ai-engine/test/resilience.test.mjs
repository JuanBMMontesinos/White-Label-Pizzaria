import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  KeyManager,
  CircuitBreaker,
  CircuitBreakerOpenError,
  executeWithRetry,
  ResiliencePipeline,
  parseAndValidateApiKeys,
} from '../dist/index.js';

describe('@pizzaria/ai-engine - Resilience, Circuit Breaker & Credential Rotation', () => {
  describe('1. API Key Validation & Rotation (KeyManager)', () => {
    test('parses and deduplicates primary and fallback keys correctly', () => {
      const { primaryKey, fallbackApiKeys, allKeys } = parseAndValidateApiKeys(
        'key-primary',
        'key-fallback-1, key-fallback-2; key-primary',
      );

      assert.strictEqual(primaryKey, 'key-primary');
      assert.deepStrictEqual(fallbackApiKeys, ['key-fallback-1', 'key-fallback-2']);
      assert.strictEqual(allKeys.length, 3);
    });

    test('throws error when no valid keys are supplied', () => {
      assert.throws(() => parseAndValidateApiKeys('', []), /No valid Gemini API keys found/);
    });

    test('masks sensitive API keys in diagnostic output', () => {
      const masked = KeyManager.mask('AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234');
      assert.strictEqual(masked, 'AIza...1234');
    });

    test('rotates to fallback key when a key is marked rate-limited', () => {
      const manager = new KeyManager('key-1', ['key-2', 'key-3']);

      assert.strictEqual(manager.getActiveKey().key, 'key-1');

      // Simulate 429 quota exhaustion on key-1
      manager.reportFailure('key-1', { status: 429, message: 'ResourceExhausted' });

      // Should automatically rotate to key-2
      const activeAfterFailure = manager.getActiveKey();
      assert.strictEqual(activeAfterFailure.key, 'key-2');
      assert.strictEqual(activeAfterFailure.isDegraded, false);

      const status = manager.getStatus();
      assert.strictEqual(status.healthyKeys, 2);
    });

    test('recovers key health after cooldown period expires', async () => {
      const manager = new KeyManager('key-fast-recover', ['key-backup']);
      // Cooldown of only 50ms for test speed
      manager.reportFailure('key-fast-recover', { status: 429 }, 50);

      // Immediately after, it should be in cooldown
      assert.strictEqual(manager.getActiveKey().key, 'key-backup');

      // Wait 60ms for cooldown to expire
      await new Promise((resolve) => setTimeout(resolve, 60));

      // After wait, key-fast-recover should be healthy again
      const restored = manager.getActiveKey();
      assert.strictEqual(restored.isDegraded, false);
    });
  });

  describe('2. Circuit Breaker Behavior', () => {
    test('allows normal calls in CLOSED state and tracks successes', async () => {
      const cb = new CircuitBreaker({ failureThreshold: 3 });

      const result = await cb.execute(async () => 'success_data');
      assert.strictEqual(result, 'success_data');
      assert.strictEqual(cb.getState(), 'CLOSED');
    });

    test('trips to OPEN state when consecutive failures reach threshold', async () => {
      const cb = new CircuitBreaker({
        failureThreshold: 3,
        resetTimeoutMs: 100,
      });

      const quotaError = { status: 429, message: 'ResourceExhausted' };

      // Fail 1
      await assert.rejects(() =>
        cb.execute(async () => {
          throw quotaError;
        }),
      );
      assert.strictEqual(cb.getState(), 'CLOSED');

      // Fail 2
      await assert.rejects(() =>
        cb.execute(async () => {
          throw quotaError;
        }),
      );
      assert.strictEqual(cb.getState(), 'CLOSED');

      // Fail 3 -> trips to OPEN
      await assert.rejects(() =>
        cb.execute(async () => {
          throw quotaError;
        }),
      );
      assert.strictEqual(cb.getState(), 'OPEN');

      // 4th call must fail fast without executing action!
      let executedAction = false;
      await assert.rejects(
        () =>
          cb.execute(async () => {
            executedAction = true;
            return 'should_not_run';
          }),
        (err) => {
          assert.ok(err instanceof CircuitBreakerOpenError);
          assert.strictEqual(err.state, 'OPEN');
          return true;
        },
      );

      assert.strictEqual(executedAction, false);
    });

    test('transitions from OPEN to HALF_OPEN after timeout and recovers to CLOSED', async () => {
      const cb = new CircuitBreaker({
        failureThreshold: 2,
        resetTimeoutMs: 50,
        halfOpenSuccessThreshold: 2,
      });

      // Trip circuit
      await assert.rejects(() =>
        cb.execute(async () => {
          throw { status: 503 };
        }),
      );
      await assert.rejects(() =>
        cb.execute(async () => {
          throw { status: 503 };
        }),
      );
      assert.strictEqual(cb.getState(), 'OPEN');

      // Wait for reset timeout
      await new Promise((resolve) => setTimeout(resolve, 60));

      // First successful trial call in HALF_OPEN
      const trial1 = await cb.execute(async () => 'trial_1');
      assert.strictEqual(trial1, 'trial_1');
      assert.strictEqual(cb.getState(), 'HALF_OPEN');

      // Second successful trial call closes circuit
      const trial2 = await cb.execute(async () => 'trial_2');
      assert.strictEqual(trial2, 'trial_2');
      assert.strictEqual(cb.getState(), 'CLOSED');
    });

    test('non-server errors like validation errors do not trip circuit breaker', async () => {
      const cb = new CircuitBreaker({ failureThreshold: 2 });
      const clientValidationError = new Error('Invalid pizza size requested');

      await assert.rejects(() =>
        cb.execute(async () => {
          throw clientValidationError;
        }),
      );
      await assert.rejects(() =>
        cb.execute(async () => {
          throw clientValidationError;
        }),
      );

      // Circuit must remain CLOSED because validation errors are caller errors, not upstream outages
      assert.strictEqual(cb.getState(), 'CLOSED');
    });
  });

  describe('3. Exponential Backoff & Retry Logic', () => {
    test('retries transient 429 errors and succeeds when service recovers', async () => {
      let attempts = 0;

      const result = await executeWithRetry(
        async () => {
          attempts += 1;
          if (attempts < 3) {
            throw { status: 429, message: 'ResourceExhausted quota exceeded' };
          }
          return 'recovered_payload';
        },
        {
          maxRetries: 3,
          initialDelayMs: 10,
          maxDelayMs: 50,
          jitter: false,
        },
      );

      assert.strictEqual(result, 'recovered_payload');
      assert.strictEqual(attempts, 3);
    });

    test('fails immediately on non-retriable 400 Bad Request error', async () => {
      let attempts = 0;

      await assert.rejects(
        () =>
          executeWithRetry(
            async () => {
              attempts += 1;
              throw { status: 400, message: 'Invalid field syntax' };
            },
            { maxRetries: 3, initialDelayMs: 10 },
          ),
        (err) => {
          assert.strictEqual(err.status, 400);
          return true;
        },
      );

      assert.strictEqual(attempts, 1);
    });
  });

  describe('4. Integrated ResiliencePipeline', () => {
    test('rotates keys across attempts and completes successfully', async () => {
      const keyManager = new KeyManager('key-A', ['key-B']);
      const pipeline = new ResiliencePipeline(keyManager, {
        retry: { maxRetries: 2, initialDelayMs: 10, jitter: false },
      });

      const usedKeys = [];

      const result = await pipeline.execute(async (key) => {
        usedKeys.push(key);
        if (key === 'key-A') {
          throw { status: 429, message: 'Quota exceeded for key-A' };
        }
        return 'success_from_backup';
      });

      assert.strictEqual(result, 'success_from_backup');
      assert.ok(usedKeys.includes('key-A'));
      assert.ok(usedKeys.includes('key-B'));
    });
  });
});
