import type { FastifyRequest, FastifyReply } from 'fastify';
import { healthService } from '../services/health.service.js';

export async function getHealth(_req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const healthData = await healthService.getHealthStatus();

  // If database is down, respond with 503 Service Unavailable
  const statusCode = healthData.database.status === 'down' ? 503 : 200;

  reply.status(statusCode).send(healthData);
}
