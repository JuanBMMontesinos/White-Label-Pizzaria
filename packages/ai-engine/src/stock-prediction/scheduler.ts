import { ExecutiveReport, StockPredictionRequest } from './types.js';
import { predictWeekendDemand } from './forecasting.js';
import { reconcileStockWithDemand } from './inventory.js';
import { generateExecutiveReport } from './executive-report.js';
import { sendWhatsAppNotification } from './whatsapp.js';

/**
 * Expressão cron padrão para a execução semanal:
 * "Toda quinta-feira às 10h da manhã":
 * 0 (minuto 0) 10 (hora 10) * * 4 (quinta-feira, 0=Dom, 4=Qui)
 */
export const THURSDAY_10AM_CRON_EXPRESSION = '0 10 * * 4';

export interface SchedulerExecutionResult {
  tenantId: string;
  report: ExecutiveReport;
  whatsappSent: boolean;
  whatsappError?: string;
  executedAt: string;
}

/**
 * Verifica se uma data específica corresponde ao horário de quinta-feira às 10h da manhã
 */
export function isThursday10AM(date: Date = new Date()): boolean {
  return date.getDay() === 4 && date.getHours() === 10;
}

/**
 * Executa o fluxo completo do relatório executivo semanal para um tenant:
 * 1. Análise histórica dos últimos 60 dias com sazonalidade e WMA
 * 2. Cálculo do BOM (farinha, muçarela, molho, caixas e toppings)
 * 3. Reconciliação com estoque registrado e cálculo de déficit com margem de segurança
 * 4. Geração do resumo executivo inteligente
 * 5. Disparo opcional do WhatsApp via webhook
 */
export async function runStockPredictionReportWorkflow(
  params: StockPredictionRequest,
): Promise<SchedulerExecutionResult> {
  const executedAt = new Date().toISOString();

  // 1. Executa a previsão de demanda
  const forecast = predictWeekendDemand({
    tenantId: params.tenantId,
    historicalOrders: params.historicalOrders,
    targetWeekendStartDate: params.targetWeekendStartDate,
    exogenousConditions: params.exogenousConditions,
    customBOM: params.customBOM,
  });

  // 2. Reconciliação com o estoque registrado
  const comparisonItems = reconcileStockWithDemand(
    forecast.requiredWeekendIngredients,
    params.currentStock,
    params.safetyBufferPercent ?? 10,
  );

  // 3. Geração do relatório executivo
  const report = generateExecutiveReport(forecast, comparisonItems);

  // 4. Disparo de WhatsApp se webhook configurado
  let whatsappSent = false;
  let whatsappError: string | undefined;

  if (params.whatsappConfig?.webhookUrl) {
    const notifyRes = await sendWhatsAppNotification(report.whatsappMessageFormatted, {
      webhookUrl: params.whatsappConfig.webhookUrl,
      apiToken: params.whatsappConfig.apiToken,
      phoneNumber: params.whatsappConfig.phoneNumber,
    });
    whatsappSent = notifyRes.success;
    whatsappError = notifyRes.error;
  }

  return {
    tenantId: params.tenantId,
    report,
    whatsappSent,
    whatsappError,
    executedAt,
  };
}

/**
 * Agendador cron resiliente em memória para processamento periódico em serviços Node.js
 */
export class StockPredictionScheduler {
  private intervalId: NodeJS.Timeout | null = null;
  private lastExecutedDateKey: string | null = null;

  constructor(
    private readonly tenantIds: string[],
    private readonly onExecute: (tenantId: string) => Promise<SchedulerExecutionResult> = async (
      tid,
    ) => runStockPredictionReportWorkflow({ tenantId: tid }),
  ) {}

  public start(): void {
    if (this.intervalId) return;

    // Checa a cada minuto se é quinta-feira às 10h00
    this.intervalId = setInterval(async () => {
      const now = new Date();
      const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${now.getHours()}`;

      if (isThursday10AM(now) && this.lastExecutedDateKey !== dateKey) {
        this.lastExecutedDateKey = dateKey;
        await this.triggerAll();
      }
    }, 60000);
  }

  public stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  public async triggerAll(): Promise<SchedulerExecutionResult[]> {
    const results: SchedulerExecutionResult[] = [];
    for (const tenantId of this.tenantIds) {
      try {
        const res = await this.onExecute(tenantId);
        results.push(res);
      } catch (err) {
        console.error(`[StockPredictionScheduler] Erro no tenant ${tenantId}:`, err);
      }
    }
    return results;
  }
}
