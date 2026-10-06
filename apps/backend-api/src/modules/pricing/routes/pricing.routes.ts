import type { FastifyPluginAsync } from 'fastify';
import { pricingController } from '../controllers/pricing.controller.js';

export const pricingRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /api/v1/pricing/evaluate
   * Avalia a capacidade da cozinha e calcula descontos de ociosidade ou modulação de pico
   */
  app.post('/evaluate', pricingController.evaluate);

  /**
   * GET /api/v1/pricing/state
   * Consulta o estado ativo de promoções relâmpago e modulação de pico
   */
  app.get('/state', pricingController.getState);

  /**
   * POST /api/v1/pricing/flash-sale/approve
   * Aprovação de promoção relâmpago pelo gerente
   */
  app.post('/flash-sale/approve', pricingController.approveFlashSale);

  /**
   * GET /api/v1/pricing/config
   * Obtém as configurações de precificação do tenant
   */
  app.get('/config', pricingController.getConfig);

  /**
   * PUT /api/v1/pricing/config
   * Atualiza as configurações de precificação do tenant
   */
  app.put('/config', pricingController.updateConfig);
};
