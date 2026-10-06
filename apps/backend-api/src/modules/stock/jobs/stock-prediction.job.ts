import {
  StockPredictionScheduler,
  isThursday10AM,
  THURSDAY_10AM_CRON_EXPRESSION,
} from '@pizzaria/ai-engine';
import { stockPredictionService } from '../services/stock-prediction.service.js';
import { supabaseAdmin } from '../../../lib/supabase.js';
import { logger } from '../../../lib/logger.js';

let schedulerInstance: StockPredictionScheduler | null = null;

/**
 * Inicializa o cron job semanal executando toda quinta-feira às 10h da manhã
 * para todos os tenants ativos da plataforma.
 */
export async function initStockPredictionCron(): Promise<StockPredictionScheduler> {
  if (schedulerInstance) {
    return schedulerInstance;
  }

  logger.info(
    { cron: THURSDAY_10AM_CRON_EXPRESSION },
    'Iniciando Agendador de Inteligência Preditiva de Estoque (Quinta-feira 10h)...',
  );

  // Busca lista inicial de tenants ativos
  let activeTenantIds: string[] = [
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
  ];

  try {
    const { data: tenants } = await supabaseAdmin.from('tenants').select('id').eq('active', true);

    if (tenants && tenants.length > 0) {
      activeTenantIds = tenants.map((t) => t.id);
    }
  } catch (err) {
    logger.warn({ err }, 'Usando tenants padrão para o cron de predição de estoque.');
  }

  schedulerInstance = new StockPredictionScheduler(activeTenantIds, async (tenantId) => {
    logger.info({ tenantId }, '⏰ Executando Relatório Semanal Preditivo de Estoque...');
    const result = await stockPredictionService.generatePredictionReport({
      tenantId,
      safetyBufferPercent: 10,
    });

    logger.info(
      {
        tenantId,
        projectedPizzas: result.forecast.weekendTotalPizzas,
        summary: result.report.executiveSummary,
        whatsappSent: result.whatsappStatus.sent,
      },
      '✅ Relatório Semanal Preditivo concluído com sucesso.',
    );

    return {
      tenantId,
      report: result.report,
      whatsappSent: result.whatsappStatus.sent,
      whatsappError: result.whatsappStatus.error,
      executedAt: new Date().toISOString(),
    };
  });

  schedulerInstance.start();
  return schedulerInstance;
}

export { isThursday10AM, THURSDAY_10AM_CRON_EXPRESSION };
