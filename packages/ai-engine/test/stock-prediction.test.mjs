import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PIZZA_SIZES_BOM,
  DEFAULT_FLAVOR_TOPPINGS_BOM,
  calculateRequiredIngredients,
  predictWeekendDemand,
  reconcileStockWithDemand,
  generateExecutiveReport,
  runStockPredictionReportWorkflow,
  isThursday10AM,
  THURSDAY_10AM_CRON_EXPRESSION,
  generateMock60DayOrderHistory,
  StockPredictionRequestSchema,
} from '../dist/stock-prediction/index.js';

test('1. Mapeamento de Insumos por Pizza (BOM)', async (t) => {
  await t.test(
    'Valida consumo médio da Pizza Grande (8 fatias) conforme regras matemáticas',
    () => {
      const grande = DEFAULT_PIZZA_SIZES_BOM['Grande'];
      assert.ok(grande, 'Pizza Grande deve estar configurada no BOM');
      assert.equal(grande.slices, 8, 'Pizza Grande deve ter 8 fatias');
      assert.equal(grande.doughGrams, 350, 'Pizza Grande deve consumir ~350g de massa');
      assert.equal(
        grande.tomatoSauceGrams,
        100,
        'Pizza Grande deve consumir ~100g de molho de tomate',
      );
      // Muçarela deve estar no range de 250g a 350g
      assert.ok(
        grande.mozzarellaGrams >= 250 && grande.mozzarellaGrams <= 350,
        'Muçarela deve estar entre 250g e 350g',
      );
      assert.equal(grande.boxSizeName, 'Grande', 'Caixa deve ser tamanho Grande');
    },
  );

  await t.test('Valida gramaturas de adicionais por sabor (Calabresa ~180g, Bacon ~100g)', () => {
    const calabresa = DEFAULT_FLAVOR_TOPPINGS_BOM['Calabresa'];
    const bacon = DEFAULT_FLAVOR_TOPPINGS_BOM['Bacon'];

    assert.equal(calabresa.gramsPerWholePizza, 180, 'Calabresa deve ter ~180g por pizza');
    assert.equal(bacon.gramsPerWholePizza, 100, 'Bacon deve ter ~100g por pizza');
  });

  await t.test('Calcula insumos necessários para um lote de 10 pizzas Grandes de Calabresa', () => {
    const batch = calculateRequiredIngredients({ Grande: 10 }, { Calabresa: 10 });

    // 10 pizzas * 350g massa * 0.65 farinha = 2275g = 2.28kg de farinha
    assert.ok(
      batch.flourKg >= 2.25 && batch.flourKg <= 2.3,
      `Farinha calculada: ${batch.flourKg}kg`,
    );
    // 10 pizzas * 300g queijo = 3.0kg de muçarela
    assert.equal(batch.cheeseKg, 3.0, 'Deve consumir 3.0kg de muçarela');
    // 10 pizzas * 100g molho = 1.0L de molho
    assert.equal(batch.sauceLiters, 1.0, 'Deve consumir 1.0L de molho');
    // 10 caixas
    assert.equal(batch.boxesTotal, 10, 'Deve consumir 10 caixas de papelão');
    // 10 pizzas * 180g calabresa = 1.8kg de calabresa
    assert.equal(batch.toppingsKg['calabresa'], 1.8, 'Deve consumir 1.8kg de calabresa fatiada');
  });
});

test('2. Algoritmo de Previsão de Demanda de Fim de Semana (Time Series & Sazonalidade)', async (t) => {
  const tenantId = '11111111-1111-1111-1111-111111111111';

  await t.test('Gera histórico sintético determinístico de 60 dias para o tenant', () => {
    const history = generateMock60DayOrderHistory(tenantId);
    assert.equal(history.length, 60, 'Histórico deve conter exatamente 60 dias');
    const hasWeekends = history.some((h) => h.dayOfWeek === 5 || h.dayOfWeek === 6);
    assert.ok(hasWeekends, 'Deve conter sextas e sábados no histórico');
  });

  await t.test(
    'Aplica multiplicadores de fim de semana (Sexta +40%, Sábado +80%, Domingo +70%)',
    () => {
      const result = predictWeekendDemand({
        tenantId,
        targetWeekendStartDate: '2026-10-09', // Sexta-feira
      });

      assert.ok(
        result.weekendTotalPizzas > 0,
        'Total de pizzas do fim de semana deve ser maior que zero',
      );
      assert.ok(
        result.weeklyTotalPizzas >= result.weekendTotalPizzas,
        'Semana deve incluir fim de semana',
      );

      const friday = result.dailyForecasts.find((d) => d.dayOfWeekName === 'Sexta-feira');
      const saturday = result.dailyForecasts.find((d) => d.dayOfWeekName === 'Sábado');
      const sunday = result.dailyForecasts.find((d) => d.dayOfWeekName === 'Domingo');

      assert.equal(friday.dayMultiplier, 1.4, 'Sexta-feira deve ter multiplicador 1.40 (+40%)');
      assert.equal(saturday.dayMultiplier, 1.8, 'Sábado deve ter multiplicador 1.80 (+80%)');
      assert.equal(sunday.dayMultiplier, 1.7, 'Domingo deve ter multiplicador 1.70 (+70%)');

      // Sábado deve ter demanda maior ou igual a Sexta
      assert.ok(
        saturday.projectedPizzas >= friday.projectedPizzas,
        'Sábado deve ter maior projeção que sexta',
      );
    },
  );

  await t.test('Eleva a projeção com chuva (+25%) e noites com jogo decisivo (+30%)', () => {
    const normalResult = predictWeekendDemand({
      tenantId,
      targetWeekendStartDate: '2026-10-09',
      exogenousConditions: {
        isRainyFriday: false,
        isRainySaturday: false,
        isRainySunday: false,
        hasSoccerMatchFriday: false,
      },
    });

    const boostedResult = predictWeekendDemand({
      tenantId,
      targetWeekendStartDate: '2026-10-09',
      exogenousConditions: {
        isRainyFriday: true, // +25%
        isRainySaturday: true, // +25%
        isRainySunday: true, // +25%
        hasSoccerMatchFriday: true, // +30%
        hasSoccerMatchSaturday: true, // +30%
      },
    });

    assert.ok(
      boostedResult.weekendTotalPizzas > normalResult.weekendTotalPizzas,
      'Condições de chuva e jogo decisivo devem aumentar significativamente as vendas projetadas',
    );

    const fridayBoosted = boostedResult.dailyForecasts.find(
      (d) => d.dayOfWeekName === 'Sexta-feira',
    );
    assert.equal(fridayBoosted.weatherMultiplier, 1.25, 'Chuva deve aplicar 1.25 (+25%)');
    assert.equal(fridayBoosted.soccerMultiplier, 1.3, 'Jogo de futebol deve aplicar 1.30 (+30%)');
  });

  await t.test('Calcula insumos-chave projetados (Farinha, Queijo, Molho, Caixas)', () => {
    const result = predictWeekendDemand({
      tenantId,
      targetWeekendStartDate: '2026-10-09',
    });

    const ingredients = result.requiredWeekendIngredients;
    assert.ok(ingredients.flourKg > 0, 'Farinha em kg deve ser maior que zero');
    assert.ok(ingredients.cheeseKg > 0, 'Queijo em kg deve ser maior que zero');
    assert.ok(ingredients.sauceLiters > 0, 'Molho em litros deve ser maior que zero');
    assert.ok(ingredients.boxesTotal > 0, 'Caixas em unidades deve ser maior que zero');
  });
});

test('3. Relatório Semanal Automatizado para o Dono da Pizzaria', async (t) => {
  const tenantId = '11111111-1111-1111-1111-111111111111';

  await t.test('Reconcilia estoque e detecta déficit com margem de segurança', () => {
    const currentStock = [
      { key: 'cheese', name: 'Queijo Muçarela', unit: 'kg', currentStock: 25.0 },
      { key: 'flour', name: 'Farinha de Trigo', unit: 'kg', currentStock: 20.0 },
    ];

    const comparison = reconcileStockWithDemand(
      {
        flourKg: 45.0,
        cheeseKg: 58.0,
        sauceLiters: 20.0,
        boxesTotal: 200,
        boxesBySize: { Grande: 200 },
        toppingsKg: { calabresa: 15.0 },
      },
      currentStock,
      10, // 10% margem de segurança
    );

    const cheeseComp = comparison.find((c) => c.key === 'cheese');
    assert.ok(cheeseComp, 'Item de queijo deve estar na comparação');
    assert.equal(cheeseComp.requiredAmount, 58.0, 'Necessário de queijo deve ser 58kg');
    assert.equal(cheeseComp.currentStock, 25.0, 'Estoque atual deve ser 25kg');
    // Target with buffer: 58 * 1.10 = 63.8kg. Deficit: 63.8 - 25 = 38.8kg.
    assert.ok(cheeseComp.recommendedPurchase > 30, 'Recomendação de compra deve suprir o déficit');
    assert.equal(
      cheeseComp.urgency,
      'CRITICAL',
      'Estoque de 25kg para 58kg é menor que 50%, logo é CRÍTICO',
    );
  });

  await t.test('Gera resumo executivo fiel ao padrão do dono da pizzaria', () => {
    const forecast = {
      tenantId,
      generatedAt: new Date().toISOString(),
      historicalPeriodDays: 60,
      targetPeriod: {
        startDate: '2026-10-09',
        endDate: '2026-10-11',
        label: 'Fim de Semana (09/10 a 11/10)',
      },
      dailyForecasts: [
        {
          date: '2026-10-09',
          dayOfWeekName: 'Sexta-feira',
          dayOfWeekIndex: 5,
          isWeekend: true,
          baseDemand: 45,
          dayMultiplier: 1.4,
          weatherMultiplier: 1.0,
          soccerMultiplier: 1.0,
          combinedMultiplier: 1.4,
          projectedPizzas: 63,
        },
        {
          date: '2026-10-10',
          dayOfWeekName: 'Sábado',
          dayOfWeekIndex: 6,
          isWeekend: true,
          baseDemand: 45,
          dayMultiplier: 1.8,
          weatherMultiplier: 1.0,
          soccerMultiplier: 1.0,
          combinedMultiplier: 1.8,
          projectedPizzas: 81,
        },
        {
          date: '2026-10-11',
          dayOfWeekName: 'Domingo',
          dayOfWeekIndex: 0,
          isWeekend: true,
          baseDemand: 45,
          dayMultiplier: 1.7,
          weatherMultiplier: 1.0,
          soccerMultiplier: 1.0,
          combinedMultiplier: 1.7,
          projectedPizzas: 66,
        },
      ],
      weekendTotalPizzas: 210, // 210 pizzas
      weeklyTotalPizzas: 340,
      sizeDistribution: { Grande: 210 },
      flavorDistribution: { Calabresa: 210 },
      requiredWeekendIngredients: {
        flourKg: 47.8,
        cheeseKg: 58.0, // 58kg de muçarela
        sauceLiters: 21.0,
        boxesTotal: 210,
        boxesBySize: { Grande: 210 },
        toppingsKg: { calabresa: 37.8 },
      },
      requiredWeeklyIngredients: {
        flourKg: 77.0,
        cheeseKg: 93.0,
        sauceLiters: 34.0,
        boxesTotal: 340,
        boxesBySize: { Grande: 340 },
        toppingsKg: { calabresa: 61.0 },
      },
    };

    const comparison = [
      {
        key: 'cheese',
        name: 'Queijo Muçarela',
        unit: 'kg',
        requiredAmount: 58,
        currentStock: 25,
        safetyBufferPercent: 0,
        targetStockWithBuffer: 58,
        deficit: 33,
        recommendedPurchase: 35, // Recomendação calibrada de compra
        urgency: 'CRITICAL',
        alertMessage: 'Crítico',
      },
    ];

    const report = generateExecutiveReport(forecast, comparison);

    assert.ok(
      report.executiveSummary.includes('Previsão de vendas para este fim de semana: 210 pizzas'),
      'Deve conter a contagem correta de pizzas',
    );
    assert.ok(
      report.executiveSummary.includes('Você precisará de 58kg de muçarela'),
      'Deve conter a necessidade calculada de muçarela',
    );
    assert.ok(
      report.executiveSummary.includes('Seu estoque registrado é de apenas 25kg'),
      'Deve acusar o estoque registrado de 25kg',
    );
    assert.ok(
      report.executiveSummary.includes('Recomendamos comprar 35kg com antecedência'),
      'Deve recomendar a compra antecipada',
    );

    // Valida mensagem formatada para WhatsApp
    assert.ok(
      report.whatsappMessageFormatted.includes('RELATÓRIO EXECUTIVO'),
      'Deve ter cabeçalho WhatsApp',
    );
    assert.ok(
      report.whatsappMessageFormatted.includes('🛒 *LISTA DE COMPRAS'),
      'Deve ter lista de compras no WhatsApp',
    );
  });

  await t.test('Verifica regras do cron job (Toda quinta-feira às 10h da manhã)', () => {
    assert.equal(THURSDAY_10AM_CRON_EXPRESSION, '0 10 * * 4', 'Expressão cron deve ser 0 10 * * 4');

    const thursday10 = new Date('2026-10-08T10:00:00'); // Quinta-feira às 10:00
    assert.ok(isThursday10AM(thursday10), 'Deve identificar quinta-feira às 10h');

    const friday10 = new Date('2026-10-09T10:00:00');
    assert.ok(!isThursday10AM(friday10), 'Sexta-feira não deve acionar o cron de quinta');
  });

  await t.test('Valida schema Zod da requisição de predição de estoque', () => {
    const validPayload = {
      tenantId: '11111111-1111-1111-1111-111111111111',
      safetyBufferPercent: 15,
      exogenousConditions: {
        isRainyFriday: true,
        hasSoccerMatchSaturday: true,
      },
    };

    const parsed = StockPredictionRequestSchema.parse(validPayload);
    assert.equal(parsed.tenantId, validPayload.tenantId);
    assert.equal(parsed.safetyBufferPercent, 15);
    assert.equal(parsed.exogenousConditions.isRainyFriday, true);
  });

  await t.test('Executa o workflow completo de relatório para um tenant', async () => {
    const result = await runStockPredictionReportWorkflow({
      tenantId,
      safetyBufferPercent: 10,
    });

    assert.equal(result.tenantId, tenantId);
    assert.ok(result.report.projectedPizzasWeekend > 0);
    assert.ok(result.report.comparisonItems.length > 0);
    assert.ok(result.report.executiveSummary.length > 0);
    assert.ok(result.executedAt);
  });
});
