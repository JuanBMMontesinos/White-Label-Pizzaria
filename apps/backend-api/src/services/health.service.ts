import type { IHealthRepository } from '../repositories/health.repository.js';
import { healthRepository } from '../repositories/health.repository.js';
import { env } from '../config/env.js';

export interface MemoryMetrics {
  rssMb: number;
  heapTotalMb: number;
  heapUsedMb: number;
  externalMb: number;
  heapUsedPercentage: number;
}

export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptimeSeconds: number;
  environment: string;
  nodeVersion: string;
  database: {
    status: 'up' | 'down';
    latencyMs: number;
    error?: string;
  };
  memory: MemoryMetrics;
}

export interface IHealthService {
  getHealthStatus(): Promise<HealthCheckResponse>;
}

export class HealthService implements IHealthService {
  private repository: IHealthRepository;
  private readonly startEpoch: number;

  constructor(repository: IHealthRepository = healthRepository) {
    this.repository = repository;
    this.startEpoch = Date.now();
  }

  public async getHealthStatus(): Promise<HealthCheckResponse> {
    const dbHealth = await this.repository.checkDatabaseHealth();
    const mem = process.memoryUsage();

    const bytesToMb = (bytes: number) => Math.round((bytes / 1024 / 1024) * 100) / 100;
    const heapUsedPercentage =
      mem.heapTotal > 0 ? Math.round((mem.heapUsed / mem.heapTotal) * 10000) / 100 : 0;

    const memory: MemoryMetrics = {
      rssMb: bytesToMb(mem.rss),
      heapTotalMb: bytesToMb(mem.heapTotal),
      heapUsedMb: bytesToMb(mem.heapUsed),
      externalMb: bytesToMb(mem.external),
      heapUsedPercentage,
    };

    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    if (dbHealth.status === 'down') {
      status = 'unhealthy';
    } else if (dbHealth.latencyMs > 1500 || heapUsedPercentage > 90) {
      status = 'degraded';
    }

    return {
      status,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - this.startEpoch) / 1000),
      environment: env.NODE_ENV,
      nodeVersion: process.version,
      database: dbHealth,
      memory,
    };
  }
}

export const healthService = new HealthService();
