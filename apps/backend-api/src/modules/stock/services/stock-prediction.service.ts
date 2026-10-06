import {
  predictWeekendDemand,
  reconcileStockWithDemand,
  generateExecutiveReport,
  sendWhatsAppNotification,
  generateMock60DayOrderHistory,
  type DailyHistoricalOrder,
  type CurrentStockItem,
  type DemandForecastResult,
  type ExecutiveReport,
  type StockPredictionRequest,
  DEFAULT_SAMPLE_INVENTORY,
} from '@pizzaria/ai-engine';
import { supabaseAdmin } from '../../../lib/supabase.js';
import { logger } from '../../../lib/logger.js';

export class StockPredictionService {
  /**
   * Obtém o estoque atual de insumos do tenant (do banco ou fallback mock)
   */
  public async getTenantInventory(tenantId: string): Promise<CurrentStockItem[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('inventory_items')
        .select('*')
        .eq('tenant_id', tenantId);

      if (!error && data && data.length > 0) {
        return data.map((item) => ({
          key: item.key,
          name: item.name,
          unit: item.unit as 'kg' | 'litros' | 'unidades',
          currentStock: Number(item.current_stock),
          minimumStock: Number(item.minimum_stock),
          costPerUnit: Number(item.cost_per_unit),
        }));
      }
    } catch (err) {
      logger.warn({ err, tenantId }, 'Falha ao buscar estoque no Supabase, usando padrão.');
    }

    // Retorna inventário padrão calibrado
    return DEFAULT_SAMPLE_INVENTORY;
  }

  /**
   * Atualiza ou insere a quantidade em estoque de um insumo
   */
  public async updateInventoryStock(
    tenantId: string,
    key: string,
    currentStock: number,
  ): Promise<void> {
    try {
      await supabaseAdmin
        .from('inventory_items')
        .update({
          current_stock: currentStock,
          updated_at: new Date().toISOString(),
        })
        .eq('tenant_id', tenantId)
        .eq('key', key);
    } catch (err) {
      logger.warn({ err, tenantId, key }, 'Erro ao atualizar inventory_items no banco.');
    }
  }

  /**
   * Extrai ou sintetiza histórico dos últimos 60 dias de pedidos do tenant
   */
  public async get60DayOrderHistory(tenantId: string): Promise<DailyHistoricalOrder[]> {
    const sixtyDaysAgo = new Date();
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

    try {
      const { data: dbOrders, error } = await supabaseAdmin
        .from('orders')
        .select('id, created_at, status')
        .eq('tenant_id', tenantId)
        .gte('created_at', sixtyDaysAgo.toISOString())
        .neq('status', 'canceled');

      if (!error && dbOrders && dbOrders.length >= 10) {
        // Agrupa por dia
        const dayMap = new Map<string, { totalOrders: number; totalPizzas: number }>();

        for (const order of dbOrders) {
          const dateStr = order.created_at.split('T')[0] ?? '';
          const existing = dayMap.get(dateStr) || { totalOrders: 0, totalPizzas: 0 };
          existing.totalOrders += 1;
          existing.totalPizzas += 1.3; // Média estimada de 1.3 pizzas por pedido
          dayMap.set(dateStr, existing);
        }

        const history: DailyHistoricalOrder[] = [];
        for (const [dateStr, counts] of dayMap.entries()) {
          const d = new Date(`${dateStr}T12:00:00`);
          history.push({
            date: dateStr,
            dayOfWeek: d.getDay(),
            totalOrders: counts.totalOrders,
            totalPizzas: Math.round(counts.totalPizzas),
          });
        }

        if (history.length >= 7) {
          return history;
        }
      }
    } catch (err) {
      logger.warn({ err, tenantId }, 'Falha ao buscar pedidos históricos no banco.');
    }

    // Se histórico for recente ou demonstrativo, usa gerador determinístico calibrado
    return generateMock60DayOrderHistory(tenantId);
  }

  /**
   * Executa a previsão e gera o relatório completo de estoque
   */
  public async generatePredictionReport(params: StockPredictionRequest): Promise<{
    forecast: DemandForecastResult;
    report: ExecutiveReport;
    whatsappStatus: { sent: boolean; error?: string };
  }> {
    const tenantId = params.tenantId;

    // 1. Obtém histórico e estoque
    const historicalOrders =
      params.historicalOrders && params.historicalOrders.length > 0
        ? params.historicalOrders
        : await this.get60DayOrderHistory(tenantId);

    const currentStock =
      params.currentStock && params.currentStock.length > 0
        ? params.currentStock
        : await this.getTenantInventory(tenantId);

    // 2. Previsão de demanda via WMA e Sazonalidade
    const forecast = predictWeekendDemand({
      tenantId,
      historicalOrders,
      targetWeekendStartDate: params.targetWeekendStartDate,
      exogenousConditions: params.exogenousConditions,
      customBOM: params.customBOM,
    });

    // 3. Reconciliação com o estoque
    const comparisonItems = reconcileStockWithDemand(
      forecast.requiredWeekendIngredients,
      currentStock,
      params.safetyBufferPercent ?? 10,
    );

    // 4. Relatório Executivo
    const report = generateExecutiveReport(forecast, comparisonItems);

    // 5. WhatsApp Webhook se configurado
    let whatsappSent = false;
    let whatsappError: string | undefined;

    const webhookUrl = params.whatsappConfig?.webhookUrl || process.env.WHATSAPP_WEBHOOK_URL;
    const apiToken = params.whatsappConfig?.apiToken || process.env.WHATSAPP_API_TOKEN;
    const phoneNumber = params.whatsappConfig?.phoneNumber || process.env.WHATSAPP_OWNER_PHONE;

    if (webhookUrl) {
      const sendRes = await sendWhatsAppNotification(report.whatsappMessageFormatted, {
        webhookUrl,
        apiToken,
        phoneNumber,
      });
      whatsappSent = sendRes.success;
      whatsappError = sendRes.error;
    }

    // 6. Tenta persistir no histórico do banco (se tabela disponível)
    try {
      await supabaseAdmin.from('stock_prediction_reports').insert({
        tenant_id: tenantId,
        period_start: forecast.targetPeriod.startDate,
        period_end: forecast.targetPeriod.endDate,
        projected_pizzas: forecast.weekendTotalPizzas,
        forecast_details_json: JSON.parse(JSON.stringify(forecast)),
        comparison_items_json: JSON.parse(JSON.stringify(comparisonItems)),
        executive_summary: report.executiveSummary,
        whatsapp_status: whatsappSent ? 'sent' : webhookUrl ? 'failed' : 'not_configured',
        whatsapp_sent_at: whatsappSent ? new Date().toISOString() : null,
      });
    } catch {
      // Ignora silenciosamente se migration ainda não foi rodada localmente
    }

    return {
      forecast,
      report,
      whatsappStatus: {
        sent: whatsappSent,
        error: whatsappError,
      },
    };
  }
}

export const stockPredictionService = new StockPredictionService();
