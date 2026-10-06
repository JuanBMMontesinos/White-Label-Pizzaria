import type { FastifyRequest, FastifyReply } from 'fastify';
import { stockPredictionService } from '../services/stock-prediction.service.js';
import { StockPredictionRequestSchema } from '@pizzaria/ai-engine';
import { BadRequestError } from '../../../lib/errors.js';

export class StockController {
  /**
   * POST /api/v1/stock/prediction
   * Executa a previsão de demanda para o fim de semana e compara com estoque
   */
  public predict = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId =
      (req.body as { tenantId?: string })?.tenantId ||
      req.tenant?.id ||
      (req.headers['x-tenant-id'] as string) ||
      '11111111-1111-1111-1111-111111111111';

    const rawBody = (req.body as Record<string, unknown>) || {};
    const payload = {
      ...rawBody,
      tenantId,
    };

    const parseResult = StockPredictionRequestSchema.safeParse(payload);
    if (!parseResult.success) {
      throw new BadRequestError(
        `Parâmetros de predição inválidos: ${parseResult.error.errors.map((e) => e.message).join(', ')}`,
        'INVALID_STOCK_PREDICTION_PARAMS',
      );
    }

    const result = await stockPredictionService.generatePredictionReport(parseResult.data);
    reply.status(200).send(result);
  };

  /**
   * GET /api/v1/stock/prediction
   * Consulta simplificada via GET com query params (útil para dashboards e cron jobs)
   */
  public getPrediction = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const query = req.query as {
      tenant_id?: string;
      rain?: string;
      soccer?: string;
      buffer?: string;
    };

    const tenantId =
      query.tenant_id ||
      req.tenant?.id ||
      (req.headers['x-tenant-id'] as string) ||
      '11111111-1111-1111-1111-111111111111';

    const isRain = query.rain === 'true' || query.rain === '1';
    const hasSoccer = query.soccer === 'true' || query.soccer === '1';
    const buffer = query.buffer ? Number(query.buffer) : 10;

    const result = await stockPredictionService.generatePredictionReport({
      tenantId,
      safetyBufferPercent: isNaN(buffer) ? 10 : buffer,
      exogenousConditions: {
        isRainyFriday: isRain,
        isRainySaturday: isRain,
        isRainySunday: isRain,
        hasSoccerMatchFriday: hasSoccer,
        hasSoccerMatchSaturday: hasSoccer,
      },
    });

    reply.status(200).send(result);
  };

  /**
   * GET /api/v1/stock/inventory
   * Retorna os insumos cadastrados e seus estoques atuais
   */
  public getInventory = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId =
      req.tenant?.id ||
      (req.headers['x-tenant-id'] as string) ||
      '11111111-1111-1111-1111-111111111111';

    const items = await stockPredictionService.getTenantInventory(tenantId);
    reply.status(200).send({ tenantId, items });
  };

  /**
   * PUT /api/v1/stock/inventory
   * Atualiza a quantidade registrada de um insumo
   */
  public updateInventory = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId =
      req.tenant?.id ||
      (req.headers['x-tenant-id'] as string) ||
      '11111111-1111-1111-1111-111111111111';

    const body = req.body as { key: string; currentStock: number };
    if (!body.key || typeof body.currentStock !== 'number') {
      throw new BadRequestError(
        'Campos key e currentStock são obrigatórios',
        'INVALID_INVENTORY_UPDATE',
      );
    }

    await stockPredictionService.updateInventoryStock(tenantId, body.key, body.currentStock);
    reply.status(200).send({ success: true, key: body.key, currentStock: body.currentStock });
  };

  /**
   * POST /api/v1/stock/prediction/trigger-report
   * Disparo imediato do relatório semanal (usado pelo Cron ou botão manual do dashboard)
   */
  public triggerReport = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId =
      (req.body as { tenantId?: string })?.tenantId ||
      req.tenant?.id ||
      (req.headers['x-tenant-id'] as string) ||
      '11111111-1111-1111-1111-111111111111';

    const result = await stockPredictionService.generatePredictionReport({
      tenantId,
      safetyBufferPercent: 10,
    });

    reply.status(200).send({
      success: true,
      tenantId,
      triggeredAt: new Date().toISOString(),
      report: result.report,
      whatsappStatus: result.whatsappStatus,
    });
  };
}

export const stockController = new StockController();
