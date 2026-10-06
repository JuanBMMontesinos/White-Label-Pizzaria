import { NextResponse } from 'next/server';
import {
  DynamicPricingEngine,
  DEFAULT_DYNAMIC_PRICING_CONFIG,
  prepareFlashSalePushCampaign,
} from '@pizzaria/ai-engine';
import type { KitchenCapacityMetrics, ProductPriceInfo } from '@pizzaria/ai-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const defaultCatalogProducts: ProductPriceInfo[] = [
  {
    productId: 'prod_calabresa',
    name: 'Pizza Calabresa',
    basePrice: 52.0,
    minimumCost: 35.0,
    isPizza: true,
    flavors: ['Calabresa'],
  },
  {
    productId: 'prod_marguerita',
    name: 'Pizza Marguerita',
    basePrice: 55.0,
    minimumCost: 30.0,
    isPizza: true,
    flavors: ['Marguerita'],
  },
  {
    productId: 'prod_quatro_queijos',
    name: 'Pizza Quatro Queijos',
    basePrice: 65.0,
    minimumCost: 45.0,
    isPizza: true,
    flavors: ['Quatro Queijos'],
  },
  {
    productId: 'prod_frango_catupiry',
    name: 'Pizza Frango com Catupiry',
    basePrice: 58.0,
    minimumCost: 40.0,
    isPizza: true,
    flavors: ['Frango com Catupiry'],
  },
  {
    productId: 'prod_bacon',
    name: 'Pizza Bacon Crocante',
    basePrice: 62.0,
    minimumCost: 42.0,
    isPizza: true,
    flavors: ['Bacon'],
  },
  {
    productId: 'prod_refrigerante',
    name: 'Coca-Cola 2L',
    basePrice: 14.0,
    minimumCost: 9.0,
    isPizza: false,
  },
];

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));

    const metrics: KitchenCapacityMetrics = {
      nominalCapacityPerHour: Number(body.nominalCapacityPerHour || 40),
      currentPendingOrders: Number(body.currentPendingOrders ?? 4),
      ordersInOven: Number(body.ordersInOven ?? 2),
      estimatedWaitMinutes: Number(body.estimatedWaitMinutes ?? 15),
    };

    const products: ProductPriceInfo[] =
      Array.isArray(body.products) && body.products.length > 0
        ? body.products
        : defaultCatalogProducts;

    const engine = new DynamicPricingEngine(body.config);
    const result = engine.evaluate(metrics, products, {
      tenantId: body.tenantId || '00000000-0000-0000-0000-000000000001',
      simulatedTime: body.simulatedTime,
      currentFlashSale: body.currentFlashSale,
    });

    const pushCampaign =
      result.idlePromotion.promotion && result.idlePromotion.actionRequired === 'AUTO_ACTIVATED'
        ? prepareFlashSalePushCampaign(result.idlePromotion.promotion)
        : null;

    return NextResponse.json({
      success: true,
      data: {
        ...result,
        pushCampaign,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Erro interno ao processar precificação';
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const nominalCapacityPerHour = Number(searchParams.get('capacity') || 40);
    const currentPendingOrders = Number(searchParams.get('pending') || 4);
    const ordersInOven = Number(searchParams.get('oven') || 2);
    const estimatedWaitMinutes = Number(searchParams.get('wait') || 15);
    const simulatedTime = searchParams.get('simulatedTime') || undefined;

    const metrics: KitchenCapacityMetrics = {
      nominalCapacityPerHour,
      currentPendingOrders,
      ordersInOven,
      estimatedWaitMinutes,
    };

    const engine = new DynamicPricingEngine(DEFAULT_DYNAMIC_PRICING_CONFIG);
    const result = engine.evaluate(metrics, defaultCatalogProducts, {
      tenantId: '00000000-0000-0000-0000-000000000001',
      simulatedTime,
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao avaliar precificação';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
