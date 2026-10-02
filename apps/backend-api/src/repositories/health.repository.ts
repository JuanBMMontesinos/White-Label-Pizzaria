import type { TypedSupabaseClient } from '@pizzaria/database';
import { supabaseAdmin } from '../lib/supabase.js';

export interface DatabaseHealthResult {
  status: 'up' | 'down';
  latencyMs: number;
  error?: string;
}

export interface IHealthRepository {
  checkDatabaseHealth(): Promise<DatabaseHealthResult>;
}

export class HealthRepository implements IHealthRepository {
  private client: TypedSupabaseClient;

  constructor(client: TypedSupabaseClient = supabaseAdmin) {
    this.client = client;
  }

  public async checkDatabaseHealth(): Promise<DatabaseHealthResult> {
    const startTime = performance.now();
    try {
      // Query minimal dataset to verify database responsiveness
      const { error } = await this.client.from('tenants').select('id').limit(1);
      const latencyMs = Math.round(performance.now() - startTime);

      if (error) {
        return {
          status: 'down',
          latencyMs,
          error: error.message,
        };
      }

      return {
        status: 'up',
        latencyMs,
      };
    } catch (err: unknown) {
      const latencyMs = Math.round(performance.now() - startTime);
      return {
        status: 'down',
        latencyMs,
        error: err instanceof Error ? err.message : 'Unknown database error',
      };
    }
  }
}

export const healthRepository = new HealthRepository();
