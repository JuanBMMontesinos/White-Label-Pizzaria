import type { FastifyPluginAsync } from 'fastify';
import { stockController } from '../controllers/stock.controller.js';

export const stockRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /api/v1/stock/prediction
   * Executa a previsão preditiva de fim de semana com WMA e sazonalidade
   */
  app.post('/prediction', stockController.predict);

  /**
   * GET /api/v1/stock/prediction
   * Consulta simplificada via GET com query params (ex: ?rain=true&soccer=true)
   */
  app.get('/prediction', stockController.getPrediction);

  /**
   * POST /api/v1/stock/prediction/trigger-report
   * Dispara o relatório semanal executivo com envio para WhatsApp
   */
  app.post('/prediction/trigger-report', stockController.triggerReport);

  /**
   * GET /api/v1/stock/inventory
   * Retorna os insumos e estoques atuais do tenant
   */
  app.get('/inventory', stockController.getInventory);

  /**
   * PUT /api/v1/stock/inventory
   * Atualiza a quantidade registrada de um insumo
   */
  app.put('/inventory', stockController.updateInventory);
};
