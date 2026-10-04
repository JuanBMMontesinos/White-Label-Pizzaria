/**
 * Credential Rotator & Key Manager for Google Gen AI API
 * Manages primary and fallback API keys, tracks per-key rate limit cooldowns,
 * and automatically rotates credentials upon hitting quota limits.
 */

export interface KeyEntry {
  key: string;
  isHealthy: boolean;
  cooldownUntil: number;
  failureCount: number;
  successCount: number;
  lastUsedAt: number;
}

export interface KeyPoolStatus {
  totalKeys: number;
  healthyKeys: number;
  currentIndex: number;
  activeKeyMasked: string;
  keys: {
    masked: string;
    isHealthy: boolean;
    remainingCooldownMs: number;
    failureCount: number;
  }[];
}

export class KeyManager {
  private readonly keys: KeyEntry[] = [];
  private currentIndex = 0;

  constructor(primaryKey: string, fallbackKeys: string[] = []) {
    const rawKeys = [primaryKey, ...fallbackKeys]
      .map((k) => k?.trim())
      .filter((k): k is string => Boolean(k && k.length > 0));

    // Deduplicate
    const uniqueKeys = Array.from(new Set(rawKeys));

    if (uniqueKeys.length === 0) {
      throw new Error('KeyManager requires at least one valid Gemini API key.');
    }

    for (const key of uniqueKeys) {
      this.keys.push({
        key,
        isHealthy: true,
        cooldownUntil: 0,
        failureCount: 0,
        successCount: 0,
        lastUsedAt: 0,
      });
    }
  }

  public static mask(key: string): string {
    if (!key || key.length <= 8) return '****';
    const start = key.slice(0, 4);
    const end = key.slice(-4);
    return `${start}...${end}`;
  }

  private getKey(index: number): KeyEntry {
    const entry = this.keys.at(index);
    if (!entry) {
      const fallback = this.keys.at(0);
      if (!fallback) {
        throw new Error('No keys configured in KeyManager.');
      }
      return fallback;
    }
    return entry;
  }

  /**
   * Returns the best currently available API key.
   * If the current active key is in cooldown, attempts to find an alternative healthy key.
   */
  public getActiveKey(): { key: string; isDegraded: boolean; remainingCooldownMs: number } {
    const now = Date.now();
    const total = this.keys.length;

    // Check if the current pointer key is healthy
    const current = this.getKey(this.currentIndex);
    if (now >= current.cooldownUntil) {
      current.isHealthy = true;
      current.lastUsedAt = now;
      return { key: current.key, isDegraded: false, remainingCooldownMs: 0 };
    }

    // Try finding another healthy key in the pool
    for (let i = 0; i < total; i++) {
      const candidateIndex = (this.currentIndex + i) % total;
      const candidate = this.getKey(candidateIndex);
      if (now >= candidate.cooldownUntil) {
        candidate.isHealthy = true;
        candidate.lastUsedAt = now;
        this.currentIndex = candidateIndex;
        return { key: candidate.key, isDegraded: false, remainingCooldownMs: 0 };
      }
    }

    // All keys are currently in cooldown! Pick the one that expires soonest
    let soonestIndex = 0;
    let minWait = Infinity;
    for (let i = 0; i < total; i++) {
      const entry = this.getKey(i);
      const wait = Math.max(0, entry.cooldownUntil - now);
      if (wait < minWait) {
        minWait = wait;
        soonestIndex = i;
      }
    }

    this.currentIndex = soonestIndex;
    const selected = this.getKey(soonestIndex);
    return {
      key: selected.key,
      isDegraded: true,
      remainingCooldownMs: minWait,
    };
  }

  /**
   * Rotates pointer to the next available credential.
   */
  public rotate(): string {
    if (this.keys.length > 1) {
      this.currentIndex = (this.currentIndex + 1) % this.keys.length;
    }
    return this.getActiveKey().key;
  }

  /**
   * Reports a failure on a specific key.
   * If the error is a rate-limit (429) or quota exhaustion, puts the key into cooldown.
   */
  public reportFailure(key: string, error: unknown, cooldownMs = 60000): void {
    const entry = this.keys.find((k) => k.key === key);
    if (!entry) return;

    entry.failureCount += 1;
    const msg = String((error as { message?: string }).message || error).toLowerCase();
    const status =
      (error as { status?: number; statusCode?: number }).status ??
      (error as { status?: number; statusCode?: number }).statusCode;

    const isQuotaError =
      status === 429 ||
      status === 403 ||
      msg.includes('429') ||
      msg.includes('resource_exhausted') ||
      msg.includes('quota');

    if (isQuotaError) {
      entry.isHealthy = false;
      entry.cooldownUntil = Date.now() + cooldownMs;
      // Auto rotate to next key if available
      this.rotate();
    }
  }

  /**
   * Reports a successful API call on a specific key.
   */
  public reportSuccess(key: string): void {
    const entry = this.keys.find((k) => k.key === key);
    if (!entry) return;

    entry.isHealthy = true;
    entry.failureCount = 0;
    entry.successCount += 1;
    entry.cooldownUntil = 0;
  }

  /**
   * Gets pool health diagnostics for observability
   */
  public getStatus(): KeyPoolStatus {
    const now = Date.now();
    let healthyCount = 0;

    const keysStatus = this.keys.map((k) => {
      const isHealthy = now >= k.cooldownUntil;
      if (isHealthy) healthyCount += 1;
      return {
        masked: KeyManager.mask(k.key),
        isHealthy,
        remainingCooldownMs: Math.max(0, k.cooldownUntil - now),
        failureCount: k.failureCount,
      };
    });

    const activeKey = this.getKey(this.currentIndex).key;

    return {
      totalKeys: this.keys.length,
      healthyKeys: healthyCount,
      currentIndex: this.currentIndex,
      activeKeyMasked: KeyManager.mask(activeKey),
      keys: keysStatus,
    };
  }

  public getTotalKeys(): number {
    return this.keys.length;
  }
}
