import type { FastifyPluginAsync } from 'fastify';
import { aiController } from '../controllers/ai.controller.js';

export const aiRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /api/v1/ai/parse-menu
   * Processamento Multimodal de Cardápio via Visão Computacional (gemini-1.5-flash).
   * Recebe de 1 a 5 fotos ou páginas em PDF e retorna MenuImportPayload estruturado.
   */
  app.post('/parse-menu', aiController.parseMenu);
};
