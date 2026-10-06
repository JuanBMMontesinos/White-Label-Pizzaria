import { NextResponse } from 'next/server';
import {
  predictWeekendDemand,
  reconcileStockWithDemand,
  generateExecutiveReport,
  sendWhatsAppNotification,
  DEFAULT_SAMPLE_INVENTORY,
  StockPredictionRequestSchema,
} from '@pizzaria/ai-engine';

import type { StockPredictionRequest } from '@pizzaria/ai-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const parseResult = StockPredictionRequestSchema.safeParse(body);

    const payload: StockPredictionRequest = parseResult.success
      ? parseResult.data
      : {
          tenantId: body.tenantId || '11111111-1111-1111-1111-111111111111',
          safetyBufferPercent:
            typeof body.safetyBufferPercent === 'number' ? body.safetyBufferPercent : 10,
          exogenousConditions: body.exogenousConditions || {},
          currentStock: body.currentStock,
          historicalOrders: body.historicalOrders,
          targetWeekendStartDate: body.targetWeekendStartDate,
          customBOM: body.customBOM,
          whatsappConfig: body.whatsappConfig,
        };

    const currentStock =
      payload.currentStock && payload.currentStock.length > 0
        ? payload.currentStock
        : DEFAULT_SAMPLE_INVENTORY;

    // 1. Previsão de demanda via WMA e Sazonalidade
    const forecast = predictWeekendDemand({
      tenantId: payload.tenantId,
      historicalOrders: payload.historicalOrders,
      targetWeekendStartDate: payload.targetWeekendStartDate,
      exogenousConditions: payload.exogenousConditions,
      customBOM: payload.customBOM,
    });

    // 2. Reconciliação com estoque registrado
    const comparisonItems = reconcileStockWithDemand(
      forecast.requiredWeekendIngredients,
      currentStock,
      payload.safetyBufferPercent ?? 10,
    );

    // 3. Relatório Executivo
    const report = generateExecutiveReport(forecast, comparisonItems);

    // 4. Disparo WhatsApp se solicitado
    let whatsappResult = { sent: false, error: undefined as string | undefined };
    const webhookUrl = payload.whatsappConfig?.webhookUrl || process.env.WHATSAPP_WEBHOOK_URL;

    if (webhookUrl && body.dispatchWhatsApp === true) {
      const res = await sendWhatsAppNotification(report.whatsappMessageFormatted, {
        webhookUrl,
        apiToken: payload.whatsappConfig?.apiToken || process.env.WHATSAPP_API_TOKEN,
        phoneNumber: payload.whatsappConfig?.phoneNumber || process.env.WHATSAPP_OWNER_PHONE,
      });
      whatsappResult = { sent: res.success, error: res.error };
    }

    return NextResponse.json({
      success: true,
      tenantId: payload.tenantId,
      forecast,
      comparisonItems,
      report,
      whatsappResult,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const tenantId = searchParams.get('tenantId') || '11111111-1111-1111-1111-111111111111';
    const isRain = searchParams.get('rain') === 'true';
    const hasSoccer = searchParams.get('soccer') === 'true';
    const buffer = Number(searchParams.get('buffer') || 10);

    const forecast = predictWeekendDemand({
      tenantId,
      exogenousConditions: {
        isRainyFriday: isRain,
        isRainySaturday: isRain,
        isRainySunday: isRain,
        hasSoccerMatchFriday: hasSoccer,
        hasSoccerMatchSaturday: hasSoccer,
      },
    });

    const comparisonItems = reconcileStockWithDemand(
      forecast.requiredWeekendIngredients,
      DEFAULT_SAMPLE_INVENTORY,
      buffer,
    );

    const report = generateExecutiveReport(forecast, comparisonItems);

    return NextResponse.json({
      success: true,
      tenantId,
      forecast,
      comparisonItems,
      report,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
