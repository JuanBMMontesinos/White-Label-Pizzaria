import type { FastifyPluginAsync } from 'fastify';
import { handleErrorWebhook } from '../error-webhook.js';

export const systemRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /api/v1/system/error-webhook
   * Webhook público para recepção de erros em produção (Sentry, logs estruturados ou exceções diretas)
   * Realiza triagem, filtragem de infraestrutura externa, agrupamento e dispara pipeline de Self-Healing.
   */
  app.post('/error-webhook', handleErrorWebhook);
};
