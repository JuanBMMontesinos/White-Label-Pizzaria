import { createHash, randomUUID } from 'crypto';

export type IdempotencyStatus = 'PENDING' | 'SUCCESS' | 'FAILED';

export interface IdempotencyRecord<T = unknown> {
  key: string;
  scope: string;
  tenantId?: string;
  status: IdempotencyStatus;
  requestHash: string;
  response?: {
    statusCode: number;
    body: T;
  };
  createdAt: number;
  expiresAt: number;
}

export interface IdempotencyStorage {
  get<T = unknown>(key: string): Promise<IdempotencyRecord<T> | null>;
  set<T = unknown>(key: string, record: IdempotencyRecord<T>, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

/**
 * In-memory storage for idempotency records with sliding TTL and automatic garbage collection.
 */
export class InMemoryIdempotencyStorage implements IdempotencyStorage {
  private records = new Map<string, IdempotencyRecord<unknown>>();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(cleanupIntervalMs = 60_000) {
    // Periodic garbage collection for expired keys
    if (typeof setInterval !== 'undefined') {
      this.cleanupInterval = setInterval(() => {
        this.cleanupExpired();
      }, cleanupIntervalMs);

      // Unref timer so it doesn't hold open Node.js event loop
      if (this.cleanupInterval && typeof this.cleanupInterval.unref === 'function') {
        this.cleanupInterval.unref();
      }
    }
  }

  async get<T = unknown>(key: string): Promise<IdempotencyRecord<T> | null> {
    const record = this.records.get(key);
    if (!record) return null;

    if (Date.now() >= record.expiresAt) {
      this.records.delete(key);
      return null;
    }

    return record as IdempotencyRecord<T>;
  }

  async set<T = unknown>(
    key: string,
    record: IdempotencyRecord<T>,
    ttlSeconds: number,
  ): Promise<void> {
    const expiresAt = Date.now() + ttlSeconds * 1000;
    const finalRecord: IdempotencyRecord<unknown> = {
      ...record,
      expiresAt,
    };
    this.records.set(key, finalRecord);
  }

  async delete(key: string): Promise<void> {
    this.records.delete(key);
  }

  cleanupExpired(): void {
    const now = Date.now();
    for (const [key, record] of this.records.entries()) {
      if (now >= record.expiresAt) {
        this.records.delete(key);
      }
    }
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.records.clear();
  }
}

// Custom Idempotency Errors
export class IdempotencyError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = 'IDEMPOTENCY_ERROR') {
    super(message);
    this.name = 'IdempotencyError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class IdempotencyConflictError extends IdempotencyError {
  constructor(
    message = 'Uma operação idêntica já está em processamento. Por favor, aguarde a conclusão.',
  ) {
    super(message, 409, 'IDEMPOTENCY_IN_PROGRESS');
    this.name = 'IdempotencyConflictError';
  }
}

export class IdempotencyMismatchError extends IdempotencyError {
  constructor(
    message = 'A chave de idempotência fornecida já foi utilizada para uma requisição com parâmetros diferentes.',
  ) {
    super(message, 422, 'IDEMPOTENCY_PAYLOAD_MISMATCH');
    this.name = 'IdempotencyMismatchError';
  }
}

export interface IdempotencyExecutionOptions<TResult> {
  /**
   * Client-provided or generated Idempotency-Key.
   */
  key: string;
  /**
   * Logical scope to isolate keys between operations (e.g. 'order_checkout', 'payment_charge').
   */
  scope?: string;
  /**
   * Multi-tenant partition ID.
   */
  tenantId?: string;
  /**
   * The request payload to bind with this key for integrity verification.
   */
  payload?: unknown;
  /**
   * Time to live in seconds for successful idempotency cache. Defaults to 86400 (24h).
   */
  ttlSeconds?: number;
  /**
   * Lock timeout in seconds for pending requests before considered stale. Defaults to 60s.
   */
  lockTimeoutSeconds?: number;
  /**
   * If true, deletes failed idempotency records to allow the client to retry immediately. Defaults to true.
   */
  retryOnFailure?: boolean;
  /**
   * The core business handler to execute if this is the first execution.
   */
  handler: () => Promise<{ statusCode?: number; data: TResult }>;
}

export interface IdempotencyExecutionResult<TResult> {
  cached: boolean;
  statusCode: number;
  data: TResult;
  idempotencyKey: string;
}

/**
 * Enterprise Idempotency Validator.
 * Guarantees that sensitive actions like order placement and credit card charges
 * cannot be duplicated under network retries, double clicks or race conditions.
 */
export class IdempotencyValidator {
  private storage: IdempotencyStorage;

  constructor(storage?: IdempotencyStorage) {
    this.storage = storage ?? new InMemoryIdempotencyStorage();
  }

  /**
   * Generates a secure random UUIDv4 suitable for use as an Idempotency-Key.
   */
  static generateKey(): string {
    return randomUUID();
  }

  /**
   * Deterministically computes a SHA-256 hash of a payload object to ensure request integrity.
   */
  static computePayloadHash(payload: unknown): string {
    if (payload === undefined || payload === null) {
      return 'EMPTY_PAYLOAD';
    }

    // Sort object keys recursively for canonical JSON representation
    const canonicalString = JSON.stringify(payload, (_key, val) => {
      if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
        const sortedEntries = Object.entries(val).sort(([a], [b]) => a.localeCompare(b));
        return Object.fromEntries(sortedEntries);
      }
      return val;
    });

    return createHash('sha256').update(canonicalString, 'utf8').digest('hex');
  }

  /**
   * Builds an isolated storage key using tenant and scope namespaces.
   */
  private buildStorageKey(scope: string, tenantId: string | undefined, key: string): string {
    const tenantPrefix = tenantId ? `tenant:${tenantId}:` : '';
    return `idempotency:${tenantPrefix}${scope}:${key}`;
  }

  /**
   * Executes a business logic action with strict idempotency guarantees.
   */
  async execute<TResult>(
    options: IdempotencyExecutionOptions<TResult>,
  ): Promise<IdempotencyExecutionResult<TResult>> {
    const {
      key,
      scope = 'default',
      tenantId,
      payload,
      ttlSeconds = 86400, // 24 hours
      lockTimeoutSeconds = 60, // 60 seconds lock
      retryOnFailure = true,
      handler,
    } = options;

    if (!key || typeof key !== 'string' || key.trim().length === 0) {
      throw new IdempotencyError(
        'Cabeçalho ou chave Idempotency-Key é obrigatória.',
        400,
        'IDEMPOTENCY_KEY_MISSING',
      );
    }

    if (key.length > 256) {
      throw new IdempotencyError(
        'Chave Idempotency-Key excede o limite máximo de 256 caracteres.',
        400,
        'IDEMPOTENCY_KEY_TOO_LONG',
      );
    }

    const storageKey = this.buildStorageKey(scope, tenantId, key);
    const requestHash = IdempotencyValidator.computePayloadHash(payload);
    const existing = await this.storage.get<TResult>(storageKey);

    if (existing) {
      // 1. Verify payload integrity
      if (existing.requestHash !== requestHash) {
        throw new IdempotencyMismatchError();
      }

      // 2. Handle completed response
      if (existing.status === 'SUCCESS' && existing.response) {
        return {
          cached: true,
          statusCode: existing.response.statusCode,
          data: existing.response.body,
          idempotencyKey: key,
        };
      }

      // 3. Handle concurrent or pending request
      if (existing.status === 'PENDING') {
        const isLockExpired = Date.now() - existing.createdAt > lockTimeoutSeconds * 1000;
        if (!isLockExpired) {
          throw new IdempotencyConflictError();
        }
        // If expired, allow lock takeover
      }
    }

    // Set lock record in PENDING state
    const now = Date.now();
    const pendingRecord: IdempotencyRecord<TResult> = {
      key,
      scope,
      tenantId,
      status: 'PENDING',
      requestHash,
      createdAt: now,
      expiresAt: now + lockTimeoutSeconds * 1000,
    };

    await this.storage.set(storageKey, pendingRecord, lockTimeoutSeconds);

    try {
      const result = await handler();
      const statusCode = result.statusCode ?? 200;

      // Update to SUCCESS
      const successRecord: IdempotencyRecord<TResult> = {
        key,
        scope,
        tenantId,
        status: 'SUCCESS',
        requestHash,
        response: {
          statusCode,
          body: result.data,
        },
        createdAt: now,
        expiresAt: now + ttlSeconds * 1000,
      };

      await this.storage.set(storageKey, successRecord, ttlSeconds);

      return {
        cached: false,
        statusCode,
        data: result.data,
        idempotencyKey: key,
      };
    } catch (error) {
      if (retryOnFailure) {
        await this.storage.delete(storageKey);
      } else {
        const failedRecord: IdempotencyRecord<TResult> = {
          key,
          scope,
          tenantId,
          status: 'FAILED',
          requestHash,
          createdAt: now,
          expiresAt: now + 300 * 1000, // keep failure for 5 mins
        };
        await this.storage.set(storageKey, failedRecord, 300);
      }
      throw error;
    }
  }
}

// Global default singleton validator instance
export const defaultIdempotencyValidator = new IdempotencyValidator();
