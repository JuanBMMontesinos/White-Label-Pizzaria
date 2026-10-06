import type { DailyHistoricalOrder } from './types.js';

export interface MockHistoryOptions {
  baseDailyVolume?: number; // e.g. 35 pizzas/weekday
  weekendLift?: number;
  rainProbability?: number;
  soccerProbability?: number;
  referenceDate?: Date;
}

/**
 * Gera um histórico representativo e matematicamente realista dos últimos 60 dias
 * para um tenant, respeitando a sazonalidade natural do varejo de pizzaria.
 */
export function generateMock60DayOrderHistory(
  tenantId: string,
  options: MockHistoryOptions = {},
): DailyHistoricalOrder[] {
  const {
    baseDailyVolume = 35,
    weekendLift = 1.5,
    rainProbability = 0.2,
    soccerProbability = 0.15,
    referenceDate = new Date(),
  } = options;

  const history: DailyHistoricalOrder[] = [];
  const totalDays = 60;

  // Usa seed determinística baseada no tenantId para consistência
  let seed = 0;
  for (let i = 0; i < tenantId.length; i++) {
    seed = (seed * 31 + tenantId.charCodeAt(i)) & 0xffffffff;
  }
  const pseudoRandom = () => {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 4294967296;
  };

  for (let offset = totalDays; offset >= 1; offset--) {
    const current = new Date(referenceDate);
    current.setDate(current.getDate() - offset);

    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, '0');
    const day = String(current.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const dayOfWeek = current.getDay(); // 0 = Domingo, 5 = Sexta, 6 = Sábado

    let multiplier = 1.0;
    if (dayOfWeek === 5)
      multiplier = 1.4; // Sexta (+40%)
    else if (dayOfWeek === 6)
      multiplier = 1.8; // Sábado (+80%)
    else if (dayOfWeek === 0)
      multiplier = 1.7; // Domingo (+70%)
    else if (dayOfWeek === 1)
      multiplier = 0.6; // Segunda
    else if (dayOfWeek === 2)
      multiplier = 0.65; // Terça
    else if (dayOfWeek === 3)
      multiplier = 0.75; // Quarta (jogos de meio de semana)
    else if (dayOfWeek === 4) multiplier = 0.85; // Quinta

    const isRainy = pseudoRandom() < rainProbability;
    if (isRainy) multiplier *= 1.25; // Chuva (+25%)

    // Jogos de futebol decisivos costumam ocorrer quarta, sábado ou domingo à noite
    const isDecisiveSoccerMatch =
      (dayOfWeek === 3 || dayOfWeek === 6 || dayOfWeek === 0) && pseudoRandom() < soccerProbability;
    if (isDecisiveSoccerMatch) multiplier *= 1.3; // Jogo decisivo (+30%)

    // Leve ruído estocástico de ±8%
    const noise = 0.92 + pseudoRandom() * 0.16;

    // Tendência temporal de crescimento leve nos 60 dias (recente > antigo)
    const recencyTrend = 0.9 + 0.2 * ((totalDays - offset) / totalDays);

    const rawTotalPizzas = Math.round(
      baseDailyVolume * multiplier * noise * recencyTrend * weekendLift,
    );
    const totalPizzas = Math.max(10, rawTotalPizzas);
    const totalOrders = Math.max(8, Math.round(totalPizzas * 0.85));

    // Distribuição por tamanhos
    const grandeQty = Math.round(totalPizzas * 0.65);
    const mediaQty = Math.round(totalPizzas * 0.2);
    const brotoQty = Math.round(totalPizzas * 0.1);
    const giganteQty = Math.max(0, totalPizzas - (grandeQty + mediaQty + brotoQty));

    history.push({
      date: dateStr,
      dayOfWeek,
      totalOrders,
      totalPizzas,
      pizzasBySize: {
        Grande: grandeQty,
        Média: mediaQty,
        Broto: brotoQty,
        Gigante: giganteQty,
      },
      pizzasByFlavor: {
        Calabresa: Math.round(totalPizzas * 0.35),
        Margherita: Math.round(totalPizzas * 0.2),
        'Frango com Catupiry': Math.round(totalPizzas * 0.2),
        'Quatro Queijos': Math.round(totalPizzas * 0.15),
        Bacon: Math.round(totalPizzas * 0.1),
      },
      isRainy,
      isDecisiveSoccerMatch,
    });
  }

  return history;
}
