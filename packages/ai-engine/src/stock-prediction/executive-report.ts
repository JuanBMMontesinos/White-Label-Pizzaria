import { DemandForecastResult, ExecutiveReport, StockComparisonItem } from './types.js';

/**
 * Gera o relatório executivo inteligente e o resumo direto no padrão exigido pelo dono da pizzaria:
 * "Previsão de vendas para este fim de semana: 210 pizzas. Você precisará de 58kg de muçarela.
 *  Seu estoque registrado é de apenas 25kg. Recomendamos comprar 35kg com antecedência."
 */
export function generateExecutiveReport(
  forecast: DemandForecastResult,
  comparisonItems: StockComparisonItem[],
): ExecutiveReport {
  const weekendPizzas = forecast.weekendTotalPizzas;

  // Localiza o queijo muçarela
  const cheeseItem = comparisonItems.find(
    (i) => i.key === 'cheese' || i.name.toLowerCase().includes('muçarela'),
  );

  let executiveSummary = '';

  if (cheeseItem) {
    const requiredCheese = Math.round(cheeseItem.requiredAmount);
    const currentCheese = Math.round(cheeseItem.currentStock);
    const purchaseCheese = Math.round(cheeseItem.recommendedPurchase);

    if (purchaseCheese > 0) {
      executiveSummary = `Previsão de vendas para este fim de semana: ${weekendPizzas} pizzas. Você precisará de ${requiredCheese}kg de muçarela. Seu estoque registrado é de apenas ${currentCheese}kg. Recomendamos comprar ${purchaseCheese}kg com antecedência.`;
    } else {
      executiveSummary = `Previsão de vendas para este fim de semana: ${weekendPizzas} pizzas. Você precisará de ${requiredCheese}kg de muçarela. Seu estoque registrado é de ${currentCheese}kg, suficiente para atender com folga a demanda projetada.`;
    }
  } else {
    executiveSummary = `Previsão de vendas para este fim de semana: ${weekendPizzas} pizzas. Recomendamos revisar os insumos críticos na tabela de compras antecipadas.`;
  }

  // Alertas críticos
  const criticalItems = comparisonItems.filter((i) => i.urgency === 'CRITICAL');
  const warningItems = comparisonItems.filter((i) => i.urgency === 'WARNING');

  const criticalAlerts: string[] = [];
  for (const item of criticalItems) {
    criticalAlerts.push(
      `🚨 ${item.name}: Estoque de ${item.currentStock} ${item.unit} cobre menos de 50% do consumo projetado (${item.requiredAmount} ${item.unit}). Faltam ${item.recommendedPurchase} ${item.unit}!`,
    );
  }
  for (const item of warningItems) {
    criticalAlerts.push(
      `⚠️ ${item.name}: Comprar ${item.recommendedPurchase} ${item.unit} para atingir a margem de segurança operacional.`,
    );
  }

  // Formatação para envio por WhatsApp
  const periodLabel = forecast.targetPeriod.label;
  const whatsappLines: string[] = [
    `🍕 *RELATÓRIO EXECUTIVO DE ESTOQUE & COMPRAS*`,
    `📅 *${periodLabel}*`,
    ``,
    `📢 *Resumo Inteligente:*`,
    `"${executiveSummary}"`,
    ``,
    `📊 *Projeção Diária do Fim de Semana:*`,
  ];

  for (const day of forecast.dailyForecasts.filter((d) => d.isWeekend)) {
    const weatherIcon = day.weatherMultiplier > 1 ? '🌧️' : '☀️';
    const soccerIcon = day.soccerMultiplier > 1 ? '⚽' : '';
    whatsappLines.push(
      `• *${day.dayOfWeekName}* (${day.date}): ~${day.projectedPizzas} pizzas ${weatherIcon} ${soccerIcon}`.trim(),
    );
  }

  const itemsToBuy = comparisonItems.filter((i) => i.recommendedPurchase > 0);
  if (itemsToBuy.length > 0) {
    whatsappLines.push(``);
    whatsappLines.push(`🛒 *LISTA DE COMPRAS SUGERIDAS (com margem de segurança):*`);
    for (const item of itemsToBuy) {
      const badge = item.urgency === 'CRITICAL' ? '🔴 [URGENTE]' : '🟡 [ATENÇÃO]';
      whatsappLines.push(
        `${badge} *${item.name}*: Comprar *${item.recommendedPurchase} ${item.unit}* (Estoque: ${item.currentStock} | Necessário: ${item.requiredAmount})`,
      );
    }
  } else {
    whatsappLines.push(``);
    whatsappLines.push(
      `✅ *Estoque 100% abastecido:* Todos os insumos cobrem a demanda prevista com margem.`,
    );
  }

  whatsappLines.push(``);
  whatsappLines.push(
    `⚡ _Relatório gerado automaticamente pelo Motor Preditivo de IA da Pizzaria._`,
  );

  const whatsappMessageFormatted = whatsappLines.join('\n');

  return {
    tenantId: forecast.tenantId,
    generatedAt: forecast.generatedAt,
    periodLabel,
    projectedPizzasWeekend: weekendPizzas,
    executiveSummary,
    comparisonItems,
    criticalAlerts,
    whatsappMessageFormatted,
  };
}
