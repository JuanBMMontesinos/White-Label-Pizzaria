import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateTimeWindow,
  evaluateKitchenIdleState,
  generateIdleFlashSalePromotion,
  formatFlashSaleDescription,
  createFlashSalePushPayload,
  evaluatePeakModulation,
  calculateTransparentWaitTime,
  enforceFloorPrice,
  isTtlExpired,
  calculateTtlWindow,
  DynamicPricingEngine,
  DayOfWeek,
} from '../dist/dynamic-pricing/index.js';

test('1. Descontos Inteligentes em Horários de Baixa Demanda (Idle Detection)', async (t) => {
  await t.test('Identifica Terças e Quartas-feiras como janelas elegíveis a qualquer horário', () => {
    // Terça-feira (ex: 2026-10-06 14:00)
    const tuesday = new Date('2026-10-06T14:00:00Z');
    tuesday.setHours(14, 0, 0, 0); // local day 2
    const windowTuesday = evaluateTimeWindow(tuesday);
    assert.equal(windowTuesday.dayOfWeek, DayOfWeek.TUESDAY);
    assert.equal(windowTuesday.isIdleEligibleWindow, true);

    // Quarta-feira (ex: 2026-10-07 15:30)
    const wednesday = new Date('2026-10-07T15:30:00Z');
    wednesday.setHours(15, 30, 0, 0);
    const windowWednesday = evaluateTimeWindow(wednesday);
    assert.equal(windowWednesday.dayOfWeek, DayOfWeek.WEDNESDAY);
    assert.equal(windowWednesday.isIdleEligibleWindow, true);
  });

  await t.test('Identifica início de expediente (18h às 19h15) em qualquer dia da semana', () => {
    // Sexta-feira às 18:30 (dentro do intervalo 18h - 19h15)
    const friday1830 = new Date('2026-10-09T18:30:00Z');
    friday1830.setHours(18, 30, 0, 0);
    const windowEarly = evaluateTimeWindow(friday1830);
    assert.equal(windowEarly.isIdleEligibleWindow, true);

    // Sexta-feira às 18:00 em ponto (início do intervalo)
    const friday1800 = new Date('2026-10-09T18:00:00Z');
    friday1800.setHours(18, 0, 0, 0);
    assert.equal(evaluateTimeWindow(friday1800).isIdleEligibleWindow, true);

    // Sexta-feira às 19:15 em ponto (limite superior do intervalo)
    const friday1915 = new Date('2026-10-09T19:15:00Z');
    friday1915.setHours(19, 15, 0, 0);
    assert.equal(evaluateTimeWindow(friday1915).isIdleEligibleWindow, true);

    // Sexta-feira às 19:16 (fora do intervalo de início de expediente)
    const friday1916 = new Date('2026-10-09T19:16:00Z');
    friday1916.setHours(19, 16, 0, 0);
    assert.equal(evaluateTimeWindow(friday1916).isIdleEligibleWindow, false);

    // Sábado às 21:00 (pico pleno de sábado, fora da janela)
    const saturday2100 = new Date('2026-10-10T21:00:00Z');
    saturday2100.setHours(21, 0, 0, 0);
    assert.equal(evaluateTimeWindow(saturday2100).isIdleEligibleWindow, false);
  });

  await t.test('Avalia ociosidade quando fila de pedidos está abaixo de 20% da capacidade nominal', () => {
    // Capacidade nominal de 50 pedidos/hora, com 5 pedidos pendentes (10% de utilização)
    const idleMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 5,
      ordersInOven: 2,
      estimatedWaitMinutes: 12,
    };
    const idleCheck = evaluateKitchenIdleState(idleMetrics, 0.2);
    assert.equal(idleCheck.isIdle, true);
    assert.equal(idleCheck.utilizationRate, 0.1);
    assert.match(idleCheck.reason, /abaixo do limiar de ociosidade/i);

    // Capacidade nominal de 50 pedidos/hora, com 15 pedidos pendentes (30% de utilização)
    const busyMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 15,
      ordersInOven: 8,
      estimatedWaitMinutes: 28,
    };
    const busyCheck = evaluateKitchenIdleState(busyMetrics, 0.2);
    assert.equal(busyCheck.isIdle, false);
    assert.equal(busyCheck.utilizationRate, 0.3);
  });

  await t.test('Gera a descrição exata da promoção e push notification para raio de 3km', () => {
    const desc = formatFlashSaleDescription(['Calabresa', 'Marguerita'], 15, 45);
    assert.equal(
      desc,
      'Pizza Calabresa e Marguerita com 15% de desconto nos próximos 45 minutos',
      'Texto da promoção deve seguir exatamente o padrão solicitado',
    );

    const push = createFlashSalePushPayload(['Calabresa', 'Marguerita'], 15, 45, '2026-10-06T19:00:00Z', 3.0);
    assert.equal(push.targetRadiusKm, 3.0, 'Raio de push deve ser de 3km');
    assert.match(push.body, /Pizza Calabresa e Marguerita com 15% de desconto/);
    assert.equal(push.data.discountPercent, '15');
    assert.equal(push.data.durationMinutes, '45');
  });

  await t.test('Cria promoção relâmpago de ociosidade com TTL de 45 minutos', () => {
    const now = new Date('2026-10-06T18:15:00Z');
    const promo = generateIdleFlashSalePromotion({
      tenantId: 'tenant_test',
      referenceTime: now,
      autoActivate: true,
    });

    assert.equal(promo.status, 'ACTIVE');
    assert.equal(promo.discountPercentage, 15);
    assert.equal(promo.durationMinutes, 45);
    assert.deepEqual(promo.targetFlavors, ['Calabresa', 'Marguerita']);
    assert.ok(promo.expiresAt);

    // Expiração deve ser exatamente 45 minutos após ativação
    const diffMs = new Date(promo.expiresAt).getTime() - new Date(promo.activatedAt).getTime();
    assert.equal(diffMs, 45 * 60 * 1000);
  });
});

test('2. Modulação em Horários de Pico Extremo (Proteção de Qualidade)', async (t) => {
  await t.test('Dispara pico quando pedidos no forno excedem 15 (> 15)', () => {
    const peakOvenMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 25,
      ordersInOven: 18, // > 15
      estimatedWaitMinutes: 45,
    };

    const peakResult = evaluatePeakModulation(peakOvenMetrics);
    assert.equal(peakResult.isPeakExtreme, true);
    assert.equal(peakResult.status, 'PEAK_ACTIVE');
    assert.equal(peakResult.isSurchargeActive, true);
    assert.equal(peakResult.peakDeliverySurcharge, 2.0, 'Taxa de pico temporária deve ser R$ 2,00');
    assert.ok(
      peakResult.adjustedDisplayWaitMinutes > peakOvenMetrics.estimatedWaitMinutes,
      'Tempo de espera exibido deve ser aumentado para transparência',
    );
  });

  await t.test('Dispara pico quando tempo de espera estimado no KDS excede 50 minutos (> 50 min)', () => {
    const peakWaitMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 30,
      ordersInOven: 14,
      estimatedWaitMinutes: 58, // > 50 min
    };

    const peakResult = evaluatePeakModulation(peakWaitMetrics);
    assert.equal(peakResult.isPeakExtreme, true);
    assert.equal(peakResult.status, 'PEAK_ACTIVE');
    assert.equal(peakResult.isSurchargeActive, true);
    assert.equal(peakResult.peakDeliverySurcharge, 2.0);
    assert.ok(peakResult.adjustedDisplayWaitMinutes >= 73);
  });

  await t.test('Calcula acréscimo de tempo transparente com base na saturação do forno', () => {
    const waitCalc = calculateTransparentWaitTime(50, 18);
    // 50 min + pelo menos 15 min de buffer = >= 65 min
    assert.ok(waitCalc.adjustedDisplayWaitMinutes >= 65);
    assert.ok(waitCalc.addedWaitMinutes >= 15);
  });

  await t.test('Mantém proteção por histerese até KDS voltar a níveis seguros (< 25 min de fila)', () => {
    const previousPeakState = {
      isPeakExtreme: true,
      ordersInOven: 18,
      rawWaitMinutes: 55,
      adjustedDisplayWaitMinutes: 75,
      addedWaitMinutes: 20,
      peakDeliverySurcharge: 2.0,
      isSurchargeActive: true,
      safeRecoveryThresholdMinutes: 25,
      status: 'PEAK_ACTIVE',
      reason: 'Pico',
    };

    // Caso 1: A fila caiu para 32 min e 12 no forno (ainda acima de 25 min) -> deve permanecer em proteção/recuperação
    const stillRecoveringMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 18,
      ordersInOven: 12,
      estimatedWaitMinutes: 32,
    };
    const recoveringResult = evaluatePeakModulation(stillRecoveringMetrics, previousPeakState);
    assert.equal(recoveringResult.status, 'RECOVERING');
    assert.equal(recoveringResult.isSurchargeActive, true, 'Taxa deve continuar ativa durante recuperação');

    // Caso 2: A fila caiu para 18 min e 8 no forno (< 25 min e <= 10) -> normalização total
    const safeMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 9,
      ordersInOven: 8,
      estimatedWaitMinutes: 18,
    };
    const normalizedResult = evaluatePeakModulation(safeMetrics, previousPeakState);
    assert.equal(normalizedResult.status, 'NORMAL');
    assert.equal(normalizedResult.isSurchargeActive, false, 'Taxa de pico deve ser desativada');
    assert.equal(normalizedResult.peakDeliverySurcharge, 0.0);
    assert.equal(normalizedResult.addedWaitMinutes, 0);
  });
});

test('3. Guardrails Rígidos de Segurança (Piso de Custo e TTL)', async (t) => {
  await t.test('Impede que qualquer produto tenha preço final abaixo do custo mínimo cadastrado', () => {
    // Caso 1: Preço R$ 50, custo mínimo R$ 45. Desconto de 15% daria R$ 42,50 (abaixo de R$ 45)
    // O piso deve travar em R$ 45,00
    const restricted = enforceFloorPrice(50.0, 15, 45.0);
    assert.equal(restricted.finalPrice, 45.0, 'Preço deve ser travado no piso de custo de R$ 45,00');
    assert.equal(restricted.floorPriceEnforced, true, 'Deve indicar que o piso foi acionado');
    assert.equal(restricted.effectiveDiscountPercent, 10.0, 'Desconto efetivo deve ser limitado a 10%');
    assert.equal(restricted.savingsAmount, 5.0);

    // Caso 2: Preço R$ 60, custo mínimo R$ 30. Desconto de 15% dá R$ 51,00 (acima do custo de R$ 30)
    // Desconto é totalmente permitido
    const allowed = enforceFloorPrice(60.0, 15, 30.0);
    assert.equal(allowed.finalPrice, 51.0);
    assert.equal(allowed.floorPriceEnforced, false);
    assert.equal(allowed.effectiveDiscountPercent, 15.0);
    assert.equal(allowed.savingsAmount, 9.0);

    // Caso 3: Preço base já é igual ou menor ao custo mínimo (R$ 35 e R$ 35) -> 0% de desconto permitido
    const atCost = enforceFloorPrice(35.0, 15, 35.0);
    assert.equal(atCost.finalPrice, 35.0);
    assert.equal(atCost.effectiveDiscountPercent, 0);
    assert.equal(atCost.floorPriceEnforced, true);
  });

  await t.test('Expira alterações temporárias após o Time-to-Live (TTL)', () => {
    const startTime = new Date('2026-10-06T18:00:00Z');
    const { expiresAt } = calculateTtlWindow(startTime, 45);

    // 20 minutos depois (ainda não expirou)
    const twentyMinsLater = new Date('2026-10-06T18:20:00Z');
    assert.equal(isTtlExpired(expiresAt, twentyMinsLater), false);

    // 44 minutos e 59 segundos depois (não expirou)
    const fortyFourMinsLater = new Date('2026-10-06T18:44:59Z');
    assert.equal(isTtlExpired(expiresAt, fortyFourMinsLater), false);

    // 45 minutos depois em ponto (expirou)
    const fortyFiveMinsLater = new Date('2026-10-06T18:45:00Z');
    assert.equal(isTtlExpired(expiresAt, fortyFiveMinsLater), true);

    // 50 minutos depois (expirou)
    const fiftyMinsLater = new Date('2026-10-06T18:50:00Z');
    assert.equal(isTtlExpired(expiresAt, fiftyMinsLater), true);
  });
});

test('4. Orquestração Integrada via DynamicPricingEngine', async (t) => {
  const engine = new DynamicPricingEngine();

  const products = [
    {
      productId: 'prod_calabresa',
      name: 'Pizza Calabresa Especial',
      basePrice: 50.0,
      minimumCost: 45.0, // Piso alto: força clamp
      isPizza: true,
      flavors: ['Calabresa'],
    },
    {
      productId: 'prod_marguerita',
      name: 'Pizza Marguerita Clássica',
      basePrice: 60.0,
      minimumCost: 30.0, // Piso folgado: 15% aplicado normalmente
      isPizza: true,
      flavors: ['Marguerita'],
    },
    {
      productId: 'prod_refrigerante',
      name: 'Coca-Cola 2L',
      basePrice: 14.0,
      minimumCost: 9.0,
      isPizza: false,
    },
  ];

  await t.test('Cenário de Ociosidade em Terça-feira com 10% de fila ativa promoção e protege piso', () => {
    const tuesdayTime = new Date('2026-10-06T18:30:00Z');
    tuesdayTime.setHours(18, 30, 0, 0);

    const idleMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 5, // 10% de capacidade
      ordersInOven: 2,
      estimatedWaitMinutes: 10,
    };

    const result = engine.evaluate(idleMetrics, products, {
      tenantId: 'tenant_demo',
      simulatedTime: tuesdayTime,
    });

    assert.equal(result.congestionLevel, 'IDLE');
    assert.equal(result.idlePromotion.isTriggered, true);
    assert.equal(result.idlePromotion.actionRequired, 'AUTO_ACTIVATED');
    assert.ok(result.idlePromotion.promotion);
    assert.equal(result.idlePromotion.promotion.discountPercentage, 15);

    // Validar preços recalculados com guardrails
    const calabresaPrice = result.priceCalculations.find((p) => p.productId === 'prod_calabresa');
    const margueritaPrice = result.priceCalculations.find((p) => p.productId === 'prod_marguerita');
    const refrigerantePrice = result.priceCalculations.find((p) => p.productId === 'prod_refrigerante');

    // Calabresa: base 50, desconto 15% daria 42.50, mas piso é 45.00
    assert.equal(calabresaPrice.finalPrice, 45.0);
    assert.equal(calabresaPrice.floorPriceEnforced, true, 'Piso deve ter sido acionado na Calabresa');

    // Marguerita: base 60, desconto 15% = 51.00 (piso 30.00 não acionado)
    assert.equal(margueritaPrice.finalPrice, 51.0);
    assert.equal(margueritaPrice.floorPriceEnforced, false);

    // Refrigerante não é sabor em promoção
    assert.equal(refrigerantePrice.finalPrice, 14.0);
    assert.equal(refrigerantePrice.discountPercent, 0);

    assert.equal(result.guardrailsSummary.floorPriceProtectedCount, 1);
  });

  await t.test('Cenário de Pico Extremo bloqueia promoções de ociosidade e aplica taxa e tempo', () => {
    const peakMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 35,
      ordersInOven: 17, // > 15
      estimatedWaitMinutes: 55, // > 50
    };

    const result = engine.evaluate(peakMetrics, products);

    assert.equal(result.congestionLevel, 'PEAK_EXTREME');
    assert.equal(result.peakModulation.isPeakExtreme, true);
    assert.equal(result.peakModulation.peakDeliverySurcharge, 2.0);
    assert.ok(result.peakModulation.adjustedDisplayWaitMinutes >= 70);
    // Não pode ativar promoção de ociosidade durante pico extremo
    assert.equal(result.idlePromotion.isTriggered, false);
  });

  await t.test('Expiração de TTL desativa promoção em execução', () => {
    // Promoção que iniciou às 18:00 e expira às 18:45
    const startedAt = new Date('2026-10-06T18:00:00Z');
    const promo = generateIdleFlashSalePromotion({
      tenantId: 'tenant_demo',
      referenceTime: startedAt,
      autoActivate: true,
    });

    // Simulando avaliação às 18:50 (50 min depois, expirada!)
    const simulated50MinLater = new Date('2026-10-06T18:50:00Z');
    const normalMetrics = {
      nominalCapacityPerHour: 50,
      currentPendingOrders: 20, // 40% de capacidade (não ocioso)
      ordersInOven: 8,
      estimatedWaitMinutes: 25,
    };

    const result = engine.evaluate(normalMetrics, products, {
      tenantId: 'tenant_demo',
      simulatedTime: simulated50MinLater,
      currentFlashSale: promo,
    });

    assert.equal(result.idlePromotion.promotion.status, 'EXPIRED');

    // Nenhuma pizza deve ter desconto ativo porque a promoção expirou
    const calabresaPrice = result.priceCalculations.find((p) => p.productId === 'prod_calabresa');
    assert.equal(calabresaPrice.finalPrice, 50.0);
    assert.equal(calabresaPrice.discountPercent, 0);
  });
});
