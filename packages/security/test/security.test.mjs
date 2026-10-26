import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  maskPhone,
  maskEmail,
  maskCpf,
  maskCreditCard,
  maskName,
  maskZipCode,
  maskAddress,
  maskObjectPii,
  tokenizePii,
  pseudonymize,
  IdempotencyValidator,
  IdempotencyConflictError,
  IdempotencyMismatchError,
  InMemoryIdempotencyStorage,
  sanitizeString,
  sanitizeObject,
  detectXss,
  detectSqlInjection,
  detectNoSqlInjection,
  escapeHtml,
  stripControlCharacters,
  getSecurityHeaders,
  buildStrictCsp,
  generateNonce,
  checkRateLimit,
  extractClientIp,
  InMemoryRateLimiter,
  RATE_LIMIT_RULES,
  handleSecurityMiddleware,
  encryptAesGcm,
  decryptAesGcm,
} from '../dist/index.js';

describe('@pizzaria/security Test Suite', () => {
  describe('1. LGPD Personal Data Masking & Tokenization', () => {
    test('maskPhone masks Brazilian mobile and landline phones correctly', () => {
      // 11 digits mobile: (XX) 9****-XXXX
      assert.equal(maskPhone('(11) 98765-1234'), '(11) 9****-1234');
      assert.equal(maskPhone('11987651234'), '(11) 9****-1234');

      // 10 digits landline: (XX) ****-XXXX
      assert.equal(maskPhone('(11) 3456-1234'), '(11) ****-1234');
      assert.equal(maskPhone('1134561234'), '(11) ****-1234');

      // International format with +55
      assert.equal(maskPhone('+5511987651234'), '+55 (11) 9****-1234');
      assert.equal(maskPhone('+55 (11) 98765-1234'), '+55 (11) 9****-1234');

      // Edge cases
      assert.equal(maskPhone(''), '****-****');
    });

    test('maskEmail preserves first/last characters while masking middle', () => {
      assert.equal(maskEmail('pedro@empresa.com.br'), 'p***o@empresa.com.br');
      assert.equal(maskEmail('joao.silva@exemplo.com'), 'j***a@exemplo.com');
      assert.equal(maskEmail('ana@teste.com'), 'a*a@teste.com');
      assert.equal(maskEmail('ab@teste.com'), 'a*@teste.com');
      assert.equal(maskEmail('a@teste.com'), '*@teste.com');
      assert.equal(maskEmail('invalid-email'), '***@***');
    });

    test('maskCpf masks CPF according to LGPD compliance', () => {
      assert.equal(maskCpf('123.456.789-01'), '***.***.789-**');
      assert.equal(maskCpf('12345678901'), '***.***.789-**');
      assert.equal(maskCpf('123.456.789-01', 'partial'), '123.***.***-01');
      assert.equal(maskCpf('invalid'), '***.***.***-**');
    });

    test('maskCreditCard complies with PCI-DSS', () => {
      assert.equal(maskCreditCard('4532117890123456'), '**** **** **** 3456');
      assert.equal(maskCreditCard('4532-1178-9012-3456'), '**** **** **** 3456');
      assert.equal(maskCreditCard('123'), '****');
    });

    test('maskName and maskZipCode protect identities in dispatch screens', () => {
      assert.equal(maskName('Maria Clara dos Santos'), 'Maria C. dos S.');
      assert.equal(maskName('Carlos Alberto'), 'Carlos A.');
      assert.equal(maskZipCode('01310-100'), '01310-***');
      assert.equal(
        maskAddress('Avenida Paulista, 1578, Apto 42'),
        'Avenida Paulista, [NÚMERO RESTRITO]',
      );
    });

    test('maskObjectPii recursively redacts and masks objects for logging and UI', () => {
      const payload = {
        customer: {
          name: 'João Carlos',
          phone: '11987651234',
          email: 'joao@pizzaria.com',
          cpf: '123.456.789-00',
        },
        payment: {
          cardNumber: '5500000000001234',
          cvv: '123',
          password: 'super-secret-password',
        },
        delivery: {
          cep: '01310-100',
          pizza: 'Margherita',
        },
      };

      const masked = maskObjectPii(payload);

      assert.equal(masked.customer.phone, '(11) 9****-1234');
      assert.equal(masked.customer.email, 'j***o@pizzaria.com');
      assert.equal(masked.customer.cpf, '***.***.789-**');
      assert.equal(masked.payment.cardNumber, '**** **** **** 1234');
      assert.equal(masked.payment.cvv, '[REDACTED]');
      assert.equal(masked.payment.password, '[REDACTED]');
      assert.equal(masked.delivery.cep, '01310-***');
      assert.equal(masked.delivery.pizza, 'Margherita'); // Non-PII preserved
    });

    test('tokenizePii provides deterministic blind indexing for database lookups', () => {
      const token1 = tokenizePii('(11) 98765-1234', 'test-secret');
      const token2 = tokenizePii('11987651234', 'test-secret');
      // Normalize should make them equal
      assert.equal(token1, token2);
      assert.equal(token1.length, 64); // SHA-256 hex length
    });

    test('pseudonymize generates anonymized identifiers', () => {
      const id = pseudonymize('user@example.com');
      assert.ok(id.startsWith('ANON_'));
      assert.equal(id.length, 21); // 'ANON_' (5) + 16 hex chars
    });

    test('encryptAesGcm and decryptAesGcm encrypts and restores data with authenticated tag', () => {
      const secret = 'a-super-secret-key-32-chars-long';
      const text = 'Dados confidenciais de transação financeira';

      const encrypted = encryptAesGcm(text, secret);
      assert.notEqual(encrypted.ciphertext, text);
      assert.ok(encrypted.iv);
      assert.ok(encrypted.tag);

      const decrypted = decryptAesGcm(encrypted, secret);
      assert.equal(decrypted, text);
    });
  });

  describe('2. Idempotency Validator', () => {
    test('executes action once and caches result on duplicate requests with same payload', async () => {
      const storage = new InMemoryIdempotencyStorage();
      const validator = new IdempotencyValidator(storage);
      const key = 'idem-checkout-test-001';
      let executionCount = 0;

      const orderPayload = { tenantId: 'tenant-123', items: [{ id: 'p1', qty: 2 }], total: 95.0 };

      // 1st invocation
      const result1 = await validator.execute({
        key,
        scope: 'checkout',
        payload: orderPayload,
        handler: async () => {
          executionCount++;
          return { statusCode: 201, data: { orderId: 'ord-abc-123', status: 'created' } };
        },
      });

      assert.equal(result1.cached, false);
      assert.equal(result1.statusCode, 201);
      assert.equal(result1.data.orderId, 'ord-abc-123');
      assert.equal(executionCount, 1);

      // 2nd invocation (repeated submit of same form)
      const result2 = await validator.execute({
        key,
        scope: 'checkout',
        payload: orderPayload,
        handler: async () => {
          executionCount++;
          return { statusCode: 201, data: { orderId: 'SHOULD-NOT-RUN', status: 'created' } };
        },
      });

      assert.equal(result2.cached, true);
      assert.equal(result2.statusCode, 201);
      assert.equal(result2.data.orderId, 'ord-abc-123');
      assert.equal(executionCount, 1); // Handler was not re-executed!
    });

    test('rejects request with IdempotencyMismatchError if payload is altered', async () => {
      const storage = new InMemoryIdempotencyStorage();
      const validator = new IdempotencyValidator(storage);
      const key = 'idem-checkout-mismatch-test';

      await validator.execute({
        key,
        scope: 'checkout',
        payload: { amount: 50 },
        handler: async () => ({ statusCode: 200, data: { success: true } }),
      });

      // Same key, different amount -> 422 mismatch
      await assert.rejects(
        async () => {
          await validator.execute({
            key,
            scope: 'checkout',
            payload: { amount: 150 }, // Altered payload!
            handler: async () => ({ statusCode: 200, data: { success: true } }),
          });
        },
        (err) => {
          assert.ok(err instanceof IdempotencyMismatchError);
          assert.equal(err.statusCode, 422);
          return true;
        },
      );
    });

    test('throws IdempotencyConflictError on concurrent requests with same key', async () => {
      const storage = new InMemoryIdempotencyStorage();
      const validator = new IdempotencyValidator(storage);
      const key = 'idem-concurrent-test';

      let resolveSlowHandler;
      const slowPromise = new Promise((resolve) => {
        resolveSlowHandler = resolve;
      });

      // Launch first request that pauses in PENDING
      const firstReq = validator.execute({
        key,
        scope: 'checkout',
        payload: { test: 1 },
        handler: async () => {
          await slowPromise;
          return { statusCode: 200, data: { done: true } };
        },
      });

      // Allow first request to acquire lock and enter PENDING state
      await new Promise((r) => setTimeout(r, 10));

      // Immediately launch second request while first is still pending
      await assert.rejects(
        async () => {
          await validator.execute({
            key,
            scope: 'checkout',
            payload: { test: 1 },
            handler: async () => ({ statusCode: 200, data: { done: true } }),
          });
        },
        (err) => {
          assert.ok(err instanceof IdempotencyConflictError);
          assert.equal(err.statusCode, 409);
          return true;
        },
      );

      // Finish first request
      resolveSlowHandler();
      const res1 = await firstReq;
      assert.equal(res1.data.done, true);
    });
  });

  describe('3. Input Sanitization & Attack Detection', () => {
    test('escapeHtml properly escapes dangerous HTML characters', () => {
      assert.equal(
        escapeHtml('<script>alert("XSS")</script>'),
        '&lt;script&gt;alert(&quot;XSS&quot;)&lt;&#x2F;script&gt;',
      );
      assert.equal(escapeHtml("Test ' OR '1'='1"), 'Test &#x27; OR &#x27;1&#x27;=&#x27;1');
    });

    test('stripControlCharacters removes null bytes and control chars', () => {
      const contaminated = 'Hello\x00World\x08!\r\nSafe\tText';
      assert.equal(stripControlCharacters(contaminated), 'HelloWorld!\r\nSafe\tText');
    });

    test('detectXss flags script tags, iframes, javascript URIs, and event handlers', () => {
      assert.equal(detectXss('<script>alert(1)</script>'), true);
      assert.equal(detectXss('<iframe src="malicious.site"></iframe>'), true);
      assert.equal(detectXss('javascript:alert(document.cookie)'), true);
      assert.equal(detectXss('<img src=x onerror="alert(1)">'), true);
      assert.equal(detectXss('Pizza Margherita Especial'), false);
    });

    test('detectSqlInjection flags SQL injection signatures', () => {
      assert.equal(detectSqlInjection("' OR '1'='1"), true);
      assert.equal(detectSqlInjection('1; DROP TABLE users; --'), true);
      assert.equal(detectSqlInjection('UNION SELECT username, password FROM profiles'), true);
      assert.equal(detectSqlInjection('Rua das Flores, 123'), false);
    });

    test('detectNoSqlInjection flags MongoDB operator injection attempts', () => {
      assert.equal(detectNoSqlInjection({ password: { $gt: '' } }), true);
      assert.equal(detectNoSqlInjection({ $where: 'sleep(5000)' }), true);
      assert.equal(detectNoSqlInjection({ user: 'maria', validField: 123 }), false);
    });

    test('sanitizeString strips tags, normalizes unicode, and escapes HTML', () => {
      const malicious = '<script>evil()</script>Pizza <b onclick="hack()">Calabresa</b> & Guaraná';
      const clean = sanitizeString(malicious);
      assert.ok(!clean.includes('<script>'));
      assert.ok(!clean.includes('onclick'));
      assert.ok(clean.includes('Pizza'));
      assert.ok(clean.includes('&amp; Guaraná'));
    });

    test('sanitizeObject neutralizes prototype pollution and strips NoSQL operator keys', () => {
      const maliciousPayload = {
        normalField: 'Pizza Portuguesa',
        nested: {
          description: '<script>alert(1)</script>Molho de tomate fresco',
        },
        $where: 'maliciousQuery()',
        $gt: 50,
      };

      const cleaned = sanitizeObject(maliciousPayload);

      assert.equal(cleaned.normalField, 'Pizza Portuguesa');
      assert.ok(!cleaned.nested.description.includes('<script>'));
      assert.equal(cleaned.$where, undefined); // Stripped!
      assert.equal(cleaned.$gt, undefined); // Stripped!
    });
  });

  describe('4. Secure HTTP Headers Configuration', () => {
    test('getSecurityHeaders contains all required OWASP security headers', () => {
      const headers = getSecurityHeaders({ isProduction: true });

      assert.equal(headers['X-Content-Type-Options'], 'nosniff');
      assert.equal(headers['X-Frame-Options'], 'DENY');
      assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
      assert.equal(
        headers['Strict-Transport-Security'],
        'max-age=63072000; includeSubDomains; preload',
      );
      assert.ok(headers['Content-Security-Policy'].includes("default-src 'self'"));
      assert.ok(headers['Content-Security-Policy'].includes("frame-ancestors 'none'"));
      assert.ok(headers['Permissions-Policy'].includes('camera=()'));
    });

    test('buildStrictCsp incorporates dynamic cryptographic nonce and strict-dynamic in production', () => {
      const nonce = generateNonce();
      assert.ok(nonce.length > 15);

      const csp = buildStrictCsp({ nonce, isProduction: true });
      assert.ok(csp.includes(`'nonce-${nonce}'`));
      assert.ok(csp.includes("'strict-dynamic'"));
      assert.ok(csp.includes('https://*.supabase.co'));
      assert.ok(csp.includes('upgrade-insecure-requests'));
    });

    test('buildStrictCsp allows inline scripts in production when allowInlineScripts is true', () => {
      const nonce = generateNonce();
      const csp = buildStrictCsp({ nonce, isProduction: true, allowInlineScripts: true });
      assert.ok(!csp.includes("'strict-dynamic'"));
      assert.ok(!csp.includes(`'nonce-${nonce}'`));
      assert.ok(csp.includes("'unsafe-inline'"));
      assert.ok(csp.includes("'unsafe-eval'"));
    });

    test('buildStrictCsp respects contentSecurityPolicy override', () => {
      const customCsp = "default-src 'self'; script-src 'self'";
      const csp = buildStrictCsp({ contentSecurityPolicy: customCsp });
      assert.equal(csp, customCsp);
    });
  });

  describe('5. Rate Limiting & Abuse Prevention Policies', () => {
    test('extractClientIp correctly identifies Cloudflare edge IP', () => {
      const headers = new Headers({
        'cf-connecting-ip': '203.0.113.195',
        'x-forwarded-for': '198.51.100.1, 10.0.0.1',
      });
      assert.equal(extractClientIp(headers), '203.0.113.195');
    });

    test('checkRateLimit enforces checkout limit (10 req/min per IP)', async () => {
      const limiter = new InMemoryRateLimiter();
      const ip = '192.168.1.100';

      // 10 requests should be allowed
      for (let i = 1; i <= 10; i++) {
        const res = await checkRateLimit({
          ip,
          rule: RATE_LIMIT_RULES.CHECKOUT,
          limiter,
        });
        assert.equal(res.allowed, true, `Request #${i} should be allowed`);
        assert.equal(res.remaining, 10 - i);
      }

      // 11th request must be blocked
      const blockedRes = await checkRateLimit({
        ip,
        rule: RATE_LIMIT_RULES.CHECKOUT,
        limiter,
      });

      assert.equal(blockedRes.allowed, false);
      assert.equal(blockedRes.remaining, 0);
      assert.equal(blockedRes.blockedReason, 'IP_LIMIT_EXCEEDED');
      assert.ok(blockedRes.headers['Retry-After']);
      assert.equal(blockedRes.headers['RateLimit-Remaining'], '0');
    });

    test('checkRateLimit enforces Tenant rate limit when specified', async () => {
      const limiter = new InMemoryRateLimiter();
      const rule = {
        name: 'test_tenant_rule',
        limit: 100,
        windowSeconds: 60,
        tenantLimit: 2, // Max 2 for the whole tenant
      };

      // User 1 in Tenant
      const res1 = await checkRateLimit({ ip: '1.1.1.1', tenantId: 'tenant-abc', rule, limiter });
      assert.equal(res1.allowed, true);

      // User 2 in Tenant
      const res2 = await checkRateLimit({ ip: '2.2.2.2', tenantId: 'tenant-abc', rule, limiter });
      assert.equal(res2.allowed, true);

      // User 3 in Tenant (Tenant limit exceeded)
      const res3 = await checkRateLimit({ ip: '3.3.3.3', tenantId: 'tenant-abc', rule, limiter });
      assert.equal(res3.allowed, false);
      assert.equal(res3.blockedReason, 'TENANT_LIMIT_EXCEEDED');
    });
  });

  describe('6. Next.js Security Middleware Handler', () => {
    test('handleSecurityMiddleware injects nonce, strict CSP and security headers', async () => {
      const req = new Request('https://pizzaria.com.br/menu', {
        headers: {
          'cf-connecting-ip': '187.100.20.10',
          'user-agent': 'Mozilla/5.0 TestBrowser',
        },
      });

      const result = await handleSecurityMiddleware(req);

      assert.ok(result.nonce);
      assert.equal(result.requestHeaders['x-nonce'], result.nonce);
      assert.ok(result.responseHeaders['Content-Security-Policy'].includes(result.nonce));
      assert.equal(result.responseHeaders['X-Frame-Options'], 'DENY');
      assert.equal(result.responseHeaders['X-Content-Type-Options'], 'nosniff');
      assert.equal(result.blockedResponse, undefined);
    });

    test('handleSecurityMiddleware blocks abuse on POST /checkout after exceeding limit', async () => {
      const ip = '189.20.30.40';

      for (let i = 0; i < 10; i++) {
        const req = new Request('https://pizzaria.com.br/checkout', {
          method: 'POST',
          headers: { 'cf-connecting-ip': ip },
        });
        await handleSecurityMiddleware(req);
      }

      // 11th request to checkout POST must be blocked
      const blockedReq = new Request('https://pizzaria.com.br/checkout', {
        method: 'POST',
        headers: { 'cf-connecting-ip': ip },
      });
      const blockedResult = await handleSecurityMiddleware(blockedReq);

      assert.ok(blockedResult.blockedResponse);
      assert.equal(blockedResult.blockedResponse.status, 429);
      const json = await blockedResult.blockedResponse.json();
      assert.equal(json.status, 429);
      assert.equal(json.code, 'IP_LIMIT_EXCEEDED');
    });

    test('handleSecurityMiddleware allows GET /checkout page views without hitting mutation limit', async () => {
      const ip = '189.20.30.41';

      // 15 page reloads of GET /checkout should not be blocked
      for (let i = 0; i < 15; i++) {
        const req = new Request('https://pizzaria.com.br/checkout', {
          method: 'GET',
          headers: { 'cf-connecting-ip': ip },
        });
        const result = await handleSecurityMiddleware(req);
        assert.equal(result.blockedResponse, undefined);
      }
    });

    test('handleSecurityMiddleware allows GET /api/orders polling beyond 10 req/min', async () => {
      const ip = '189.20.30.42';

      // 15 polling requests (e.g. 1 every 4s) to GET /api/orders?id=... should not be blocked by 10 req/min
      for (let i = 0; i < 15; i++) {
        const req = new Request('https://pizzaria.com.br/api/orders?id=order-123', {
          method: 'GET',
          headers: { 'cf-connecting-ip': ip },
        });
        const result = await handleSecurityMiddleware(req);
        assert.equal(result.blockedResponse, undefined, `Request #${i + 1} should be allowed`);
      }
    });
  });
});
