/* eslint-disable security/detect-object-injection */
import {
  BOMConfig,
  DailyHistoricalOrder,
  DayForecastFactors,
  DemandForecastResult,
  ExogenousScenarioConditions,
} from './types.js';
import { calculateRequiredIngredients, getDefaultBOMConfig } from './bom.js';
import { generateMock60DayOrderHistory } from './mock-history.js';

export const DAY_OF_WEEK_NAMES = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

/**
 * Fatores multiplicadores de Sazonalidade canônicos definidos pelo requisito de negócio:
 * - Sexta-feira: +40% (1.40)
 * - Sábado: +80% (1.80)
 * - Domingo: +70% (1.70)
 * - Dias de semana: fatores proporcionais calibrados
 */
export const SEASONALITY_DAY_MULTIPLIERS: Record<number, number> = {
  0: 1.7, // Domingo (+70%)
  1: 0.65, // Segunda-feira
  2: 0.7, // Terça-feira
  3: 0.75, // Quarta-feira
  4: 0.85, // Quinta-feira
  5: 1.4, // Sexta-feira (+40%)
  6: 1.8, // Sábado (+80%)
};

/**
 * Fator de clima adverso / dia chuvoso: +25%
 */
export const RAIN_MULTIPLIER = 1.25;

/**
 * Fator de noites com jogos de futebol decisivos: +30%
 */
export const DECISIVE_SOCCER_MULTIPLIER = 1.3;

export interface ForecastOptions {
  tenantId: string;
  historicalOrders?: DailyHistoricalOrder[];
  targetWeekendStartDate?: string; // YYYY-MM-DD da próxima sexta-feira
  exogenousConditions?: ExogenousScenarioConditions;
  customBOM?: BOMConfig;
}

/**
 * Encontra a próxima sexta-feira a partir de uma data de referência (ou da data atual)
 */
export function getUpcomingFriday(referenceDate: Date = new Date()): Date {
  const date = new Date(referenceDate);
  date.setHours(0, 0, 0, 0);
  const currentDay = date.getDay(); // 0 = Domingo, 5 = Sexta

  let daysUntilFriday = (5 - currentDay + 7) % 7;
  // Se já for sexta-feira após 14h, ou se for sábado/domingo, aponta para a sexta mais relevante
  if (daysUntilFriday === 0 && referenceDate.getHours() >= 14) {
    daysUntilFriday = 0; // Sexta-feira atual
  }

  date.setDate(date.getDate() + daysUntilFriday);
  return date;
}

/**
 * Formata um objeto Date para YYYY-MM-DD
 */
export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Executa a previsão preditiva de demanda com base nos últimos 60 dias de pedidos do tenant,
 * aplicando Média Móvel Ponderada (WMA) com decaimento temporal, multiplicadores de sazonalidade,
 * clima (chuva) e eventos futebolísticos.
 */
export function predictWeekendDemand(options: ForecastOptions): DemandForecastResult {
  const {
    tenantId,
    targetWeekendStartDate,
    exogenousConditions = {},
    customBOM = getDefaultBOMConfig(),
  } = options;

  // 1. Obtém ou sintetiza histórico dos últimos 60 dias
  let historicalOrders = options.historicalOrders;
  if (!historicalOrders || historicalOrders.length === 0) {
    historicalOrders = generateMock60DayOrderHistory(tenantId);
  }

  const N = historicalOrders.length;

  // 2. Cálculo da Média Móvel Ponderada (WMA - Weighted Moving Average)
  // Pesos temporais recentes w(t) = 0.5 + 0.5 * (t / N), onde dias mais recentes têm até 2x o peso
  let weightedBaseDemandSum = 0;
  let totalWeightSum = 0;

  // Acumuladores para extração da distribuição empírica de tamanhos e sabores
  const sizeCountMap: Record<string, number> = {};
  const flavorCountMap: Record<string, number> = {};

  for (let t = 0; t < N; t++) {
    const dayData = historicalOrders[t];
    if (!dayData) continue;
    const weight = 0.5 + 0.5 * ((t + 1) / N);

    // Descontamina fatores exógenos passados (chuva e jogos passados) para isolar a demanda basal
    let pastExogenousFactor = 1.0;
    if (dayData.isRainy) pastExogenousFactor *= RAIN_MULTIPLIER;
    if (dayData.isDecisiveSoccerMatch) pastExogenousFactor *= DECISIVE_SOCCER_MULTIPLIER;

    // Isola o efeito de dia da semana do histórico
    const dayDowMultiplier = SEASONALITY_DAY_MULTIPLIERS[dayData.dayOfWeek] ?? 1.0;
    const deSeasonalizedBase = dayData.totalPizzas / (dayDowMultiplier * pastExogenousFactor);

    weightedBaseDemandSum += deSeasonalizedBase * weight;
    totalWeightSum += weight;

    // Rastreia distribuição de tamanhos
    if (dayData.pizzasBySize) {
      for (const [s, count] of Object.entries(dayData.pizzasBySize)) {
        sizeCountMap[s] = (sizeCountMap[s] || 0) + count * weight;
      }
    }

    // Rastreia distribuição de sabores
    if (dayData.pizzasByFlavor) {
      for (const [f, count] of Object.entries(dayData.pizzasByFlavor)) {
        flavorCountMap[f] = (flavorCountMap[f] || 0) + count * weight;
      }
    }
  }

  // Demanda Basal Média de Pizza por Dia (normalizada)
  const baselineDailyDemand = totalWeightSum > 0 ? weightedBaseDemandSum / totalWeightSum : 35.0;

  // 3. Define as datas do horizonte de previsão (Sexta-feira a Domingo, e semana completa)
  const fridayDate = targetWeekendStartDate
    ? new Date(`${targetWeekendStartDate}T00:00:00`)
    : getUpcomingFriday();

  const dailyForecasts: DayForecastFactors[] = [];

  const rainMultiplier = exogenousConditions.customRainMultiplier ?? RAIN_MULTIPLIER;
  const soccerMultiplier = exogenousConditions.customSoccerMultiplier ?? DECISIVE_SOCCER_MULTIPLIER;

  // Projeta 7 dias iniciando na Sexta-feira
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const targetDate = new Date(fridayDate);
    targetDate.setDate(targetDate.getDate() + dayOffset);

    const dateStr = formatDateISO(targetDate);
    const dow = targetDate.getDay();
    const dayName = DAY_OF_WEEK_NAMES[dow] ?? 'Dia';
    const isWeekend = dow === 5 || dow === 6 || dow === 0;

    const dayMultiplier = SEASONALITY_DAY_MULTIPLIERS[dow] ?? 1.0;

    // Fatores de clima e futebol específicos para o dia
    let isRainyForDay = false;
    let isSoccerForDay = false;

    if (dow === 5) {
      // Sexta
      isRainyForDay = Boolean(exogenousConditions.isRainyFriday);
      isSoccerForDay = Boolean(exogenousConditions.hasSoccerMatchFriday);
    } else if (dow === 6) {
      // Sábado
      isRainyForDay = Boolean(exogenousConditions.isRainySaturday);
      isSoccerForDay = Boolean(exogenousConditions.hasSoccerMatchSaturday);
    } else if (dow === 0) {
      // Domingo
      isRainyForDay = Boolean(exogenousConditions.isRainySunday);
      isSoccerForDay = Boolean(exogenousConditions.hasSoccerMatchSunday);
    }

    const currentWeatherMultiplier = isRainyForDay ? rainMultiplier : 1.0;
    const currentSoccerMultiplier = isSoccerForDay ? soccerMultiplier : 1.0;

    const combinedMultiplier = dayMultiplier * currentWeatherMultiplier * currentSoccerMultiplier;

    const projectedPizzas = Math.round(baselineDailyDemand * combinedMultiplier);

    dailyForecasts.push({
      date: dateStr,
      dayOfWeekName: dayName,
      dayOfWeekIndex: dow,
      isWeekend,
      baseDemand: Math.round(baselineDailyDemand * 10) / 10,
      dayMultiplier,
      weatherMultiplier: currentWeatherMultiplier,
      soccerMultiplier: currentSoccerMultiplier,
      combinedMultiplier: Math.round(combinedMultiplier * 100) / 100,
      projectedPizzas: Math.max(5, projectedPizzas),
    });
  }

  // Fim de semana: Sexta (índice 0), Sábado (índice 1), Domingo (índice 2)
  const weekendForecasts = dailyForecasts.filter((d) => d.isWeekend);
  const weekendTotalPizzas = weekendForecasts.reduce((acc, d) => acc + d.projectedPizzas, 0);
  const weeklyTotalPizzas = dailyForecasts.reduce((acc, d) => acc + d.projectedPizzas, 0);

  // 4. Calcula proporções de tamanhos e sabores a partir da amostra ponderada
  const sizeDistribution: Record<string, number> = {};
  const totalSizeSum = Object.values(sizeCountMap).reduce((a, b) => a + b, 0);

  if (totalSizeSum > 0) {
    for (const [sizeName, count] of Object.entries(sizeCountMap)) {
      sizeDistribution[sizeName] = Math.round((count / totalSizeSum) * weekendTotalPizzas);
    }
  } else {
    // Proporção padrão do setor se não houver detalhamento por tamanho
    sizeDistribution['Grande'] = Math.round(weekendTotalPizzas * 0.65);
    sizeDistribution['Média'] = Math.round(weekendTotalPizzas * 0.2);
    sizeDistribution['Broto'] = Math.round(weekendTotalPizzas * 0.1);
    sizeDistribution['Gigante'] = Math.max(
      0,
      weekendTotalPizzas -
        (sizeDistribution['Grande'] + sizeDistribution['Média'] + sizeDistribution['Broto']),
    );
  }

  const flavorDistribution: Record<string, number> = {};
  const totalFlavorSum = Object.values(flavorCountMap).reduce((a, b) => a + b, 0);

  if (totalFlavorSum > 0) {
    for (const [flavorName, count] of Object.entries(flavorCountMap)) {
      flavorDistribution[flavorName] = Math.round((count / totalFlavorSum) * weekendTotalPizzas);
    }
  } else {
    flavorDistribution['Calabresa'] = Math.round(weekendTotalPizzas * 0.35);
    flavorDistribution['Margherita'] = Math.round(weekendTotalPizzas * 0.2);
    flavorDistribution['Frango com Catupiry'] = Math.round(weekendTotalPizzas * 0.2);
    flavorDistribution['Quatro Queijos'] = Math.round(weekendTotalPizzas * 0.15);
    flavorDistribution['Bacon'] = Math.round(weekendTotalPizzas * 0.1);
  }

  // 5. Insumos necessários calculados via BOM (Bill of Materials)
  const requiredWeekendIngredients = calculateRequiredIngredients(
    sizeDistribution,
    flavorDistribution,
    customBOM,
  );

  // Projeção proporcional para a semana completa
  const weeklyRatio = weeklyTotalPizzas / (weekendTotalPizzas || 1);
  const weeklySizesDistribution: Record<string, number> = {};
  for (const [s, q] of Object.entries(sizeDistribution)) {
    weeklySizesDistribution[s] = Math.round(q * weeklyRatio);
  }
  const weeklyFlavorsDistribution: Record<string, number> = {};
  for (const [f, q] of Object.entries(flavorDistribution)) {
    weeklyFlavorsDistribution[f] = Math.round(q * weeklyRatio);
  }

  const requiredWeeklyIngredients = calculateRequiredIngredients(
    weeklySizesDistribution,
    weeklyFlavorsDistribution,
    customBOM,
  );

  const sundayDate = new Date(fridayDate);
  sundayDate.setDate(sundayDate.getDate() + 2);

  const startFormatted = `${String(fridayDate.getDate()).padStart(2, '0')}/${String(fridayDate.getMonth() + 1).padStart(2, '0')}`;
  const endFormatted = `${String(sundayDate.getDate()).padStart(2, '0')}/${String(sundayDate.getMonth() + 1).padStart(2, '0')}`;

  return {
    tenantId,
    generatedAt: new Date().toISOString(),
    historicalPeriodDays: N,
    targetPeriod: {
      startDate: formatDateISO(fridayDate),
      endDate: formatDateISO(sundayDate),
      label: `Fim de Semana (${startFormatted} a ${endFormatted})`,
    },
    dailyForecasts,
    weekendTotalPizzas,
    weeklyTotalPizzas,
    sizeDistribution,
    flavorDistribution,
    requiredWeekendIngredients,
    requiredWeeklyIngredients,
  };
}
