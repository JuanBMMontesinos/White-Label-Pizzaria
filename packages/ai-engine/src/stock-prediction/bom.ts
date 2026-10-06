/* eslint-disable security/detect-object-injection */
import type {
  BOMConfig,
  PizzaSizeBOM,
  FlavorToppingBOM,
  RequiredIngredientsSummary,
} from './types.js';

/**
 * Proporção padrão de Farinha de Trigo na Massa de Pizza (Hidratação ~60% a 65%).
 * 100g de farinha + 60ml de água + sal/azeite = ~165g de massa bruta.
 * Farinha = ~65% do peso da massa.
 */
export const DEFAULT_FLOUR_RATIO_IN_DOUGH = 0.65;

/**
 * Densidade média do molho de tomate temperado para pizza (1.0 kg/L).
 */
export const DEFAULT_SAUCE_DENSITY_KG_PER_LITER = 1.0;

/**
 * Consumo médio padrão de insumos por tamanho de pizza (BOM Canônico).
 * - Pizza Grande (8 fatias): 350g massa (~227.5g farinha), 100g molho (0.10L), 300g muçarela (faixa 250g-350g), 1 caixa G.
 * - Pizza Broto (4 fatias): 175g massa (~113.75g farinha), 50g molho (0.05L), 150g muçarela, 1 caixa Broto.
 * - Pizza Média (6 fatias): 260g massa (~169.0g farinha), 75g molho (0.075L), 225g muçarela, 1 caixa M.
 * - Pizza Gigante (12 fatias): 525g massa (~341.25g farinha), 150g molho (0.15L), 450g muçarela, 1 caixa GG.
 */
export const DEFAULT_PIZZA_SIZES_BOM: Record<string, PizzaSizeBOM> = {
  Broto: {
    slices: 4,
    doughGrams: 175,
    flourRatio: DEFAULT_FLOUR_RATIO_IN_DOUGH,
    tomatoSauceGrams: 50,
    mozzarellaGrams: 150,
    boxSizeName: 'Broto',
  },
  Média: {
    slices: 6,
    doughGrams: 260,
    flourRatio: DEFAULT_FLOUR_RATIO_IN_DOUGH,
    tomatoSauceGrams: 75,
    mozzarellaGrams: 225,
    boxSizeName: 'Média',
  },
  Media: {
    slices: 6,
    doughGrams: 260,
    flourRatio: DEFAULT_FLOUR_RATIO_IN_DOUGH,
    tomatoSauceGrams: 75,
    mozzarellaGrams: 225,
    boxSizeName: 'Média',
  },
  Grande: {
    slices: 8,
    doughGrams: 350,
    flourRatio: DEFAULT_FLOUR_RATIO_IN_DOUGH,
    tomatoSauceGrams: 100,
    mozzarellaGrams: 300, // Ponto médio exato da faixa exigida (250g a 350g)
    boxSizeName: 'Grande',
  },
  Gigante: {
    slices: 12,
    doughGrams: 525,
    flourRatio: DEFAULT_FLOUR_RATIO_IN_DOUGH,
    tomatoSauceGrams: 150,
    mozzarellaGrams: 450,
    boxSizeName: 'Gigante',
  },
};

/**
 * Adicionais proporcionais por sabor para uma pizza inteira (Grande).
 * Valores expressos em gramas de recheio líquido/sólido por pizza inteira.
 */
export const DEFAULT_FLAVOR_TOPPINGS_BOM: Record<string, FlavorToppingBOM> = {
  Calabresa: {
    name: 'Calabresa Fatiada',
    ingredientKey: 'calabresa',
    gramsPerWholePizza: 180, // ~180g conforme requisito
  },
  Bacon: {
    name: 'Bacon em Cubos',
    ingredientKey: 'bacon',
    gramsPerWholePizza: 100, // ~100g conforme requisito
  },
  Frango: {
    name: 'Frango Desfiado Temperado',
    ingredientKey: 'frango',
    gramsPerWholePizza: 160,
  },
  'Frango com Catupiry': {
    name: 'Frango c/ Catupiry (Frango)',
    ingredientKey: 'frango',
    gramsPerWholePizza: 160,
  },
  Catupiry: {
    name: 'Requeijão Cremoso Catupiry',
    ingredientKey: 'catupiry',
    gramsPerWholePizza: 150,
  },
  Margherita: {
    name: 'Tomate & Manjericão Fresco',
    ingredientKey: 'tomate_manjericao',
    gramsPerWholePizza: 80,
  },
  'Quatro Queijos': {
    name: 'Mix de Queijos Nobres (Gorgonzola/Parmesão/Provolone)',
    ingredientKey: 'mix_queijos_nobres',
    gramsPerWholePizza: 100,
  },
  '4 Queijos': {
    name: 'Mix de Queijos Nobres',
    ingredientKey: 'mix_queijos_nobres',
    gramsPerWholePizza: 100,
  },
  Parma: {
    name: 'Presunto Parma / Rúcula',
    ingredientKey: 'presunto_parma',
    gramsPerWholePizza: 120,
  },
  Portuguesa: {
    name: 'Presunto Cozido & Ovos/Ervilhas',
    ingredientKey: 'presunto_cozido',
    gramsPerWholePizza: 140,
  },
};

export function getDefaultBOMConfig(): BOMConfig {
  return {
    sizes: { ...DEFAULT_PIZZA_SIZES_BOM },
    flavors: { ...DEFAULT_FLAVOR_TOPPINGS_BOM },
    flourRatioInDough: DEFAULT_FLOUR_RATIO_IN_DOUGH,
    sauceDensityKgPerLiter: DEFAULT_SAUCE_DENSITY_KG_PER_LITER,
  };
}

/**
 * Normaliza o nome do tamanho (ex: "GRANDE", "grande (8 fatias)" -> "Grande")
 */
export function normalizeSizeName(rawName: string): string {
  const clean = (rawName || '').trim().toLowerCase();
  if (clean.includes('broto') || clean.includes('pequena')) return 'Broto';
  if (clean.includes('méd') || clean.includes('med')) return 'Média';
  if (clean.includes('gigan') || clean.includes('família') || clean.includes('familia'))
    return 'Gigante';
  return 'Grande';
}

/**
 * Normaliza a chave do sabor para correspondência no catálogo de insumos
 */
export function normalizeFlavorKey(flavorName: string): string {
  const clean = (flavorName || '').trim().toLowerCase();
  if (clean.includes('calabre')) return 'Calabresa';
  if (clean.includes('bacon')) return 'Bacon';
  if (clean.includes('catupiry') && !clean.includes('frango')) return 'Catupiry';
  if (clean.includes('frango')) return 'Frango';
  if (clean.includes('margher') || clean.includes('marguer')) return 'Margherita';
  if (clean.includes('quatro') || clean.includes('4 queijo') || clean.includes('formaggi'))
    return 'Quatro Queijos';
  if (clean.includes('parma')) return 'Parma';
  if (clean.includes('portug')) return 'Portuguesa';
  return flavorName.trim();
}

/**
 * Fator de escala proporcional de recheio para outros tamanhos baseado na pizza Grande (8 fatias = 1.0)
 */
export function getSizeToppingScaleFactor(sizeName: string): number {
  const normalized = normalizeSizeName(sizeName);
  switch (normalized) {
    case 'Broto':
      return 0.5; // 4 fatias
    case 'Média':
      return 0.75; // 6 fatias
    case 'Gigante':
      return 1.5; // 12 fatias
    case 'Grande':
    default:
      return 1.0; // 8 fatias
  }
}

/**
 * Calcula a quantidade de insumos consumidos por um lote de pizzas distribuídas por tamanho e sabor.
 *
 * @param pizzasBySize Mapa de quantidade por tamanho (ex: { Grande: 150, Média: 40, Broto: 20 })
 * @param pizzasByFlavor Mapa de proporção ou quantidade por sabor (ex: { Calabresa: 80, Margherita: 60 })
 * @param config Configuração customizada do BOM (ou usa padrão)
 */
export function calculateRequiredIngredients(
  pizzasBySize: Record<string, number>,
  pizzasByFlavor: Record<string, number>,
  config: BOMConfig = getDefaultBOMConfig(),
): RequiredIngredientsSummary {
  let totalFlourGrams = 0;
  let totalCheeseGrams = 0;
  let totalSauceGrams = 0;
  let totalBoxes = 0;
  const boxesBySize: Record<string, number> = {
    Broto: 0,
    Média: 0,
    Grande: 0,
    Gigante: 0,
  };

  // 1. Processa Base Comum (Massa/Farinha, Molho de Tomate, Queijo Muçarela, Caixas)
  for (const [rawSize, qty] of Object.entries(pizzasBySize)) {
    if (qty <= 0) continue;
    const sizeName = normalizeSizeName(rawSize);
    const sizeBOM =
      config.sizes[sizeName] ?? config.sizes['Grande'] ?? DEFAULT_PIZZA_SIZES_BOM['Grande']!;

    const flourRatio =
      sizeBOM.flourRatio ?? config.flourRatioInDough ?? DEFAULT_FLOUR_RATIO_IN_DOUGH;
    const flourPerPizzaGrams = sizeBOM.doughGrams * flourRatio;
    totalFlourGrams += flourPerPizzaGrams * qty;
    totalCheeseGrams += sizeBOM.mozzarellaGrams * qty;
    totalSauceGrams += sizeBOM.tomatoSauceGrams * qty;

    totalBoxes += qty;
    boxesBySize[sizeName] = (boxesBySize[sizeName] || 0) + qty;
  }

  // 2. Processa Toppings/Adicionais por Sabor
  const toppingsKg: Record<string, number> = {};
  const totalPizzasFlavorSum = Object.values(pizzasByFlavor).reduce((a, b) => a + b, 0);

  // Calcula tamanho médio ponderado para o scaling do recheio
  const totalPizzasSizesSum = Object.values(pizzasBySize).reduce((a, b) => a + b, 0);
  let averageScale = 1.0;
  if (totalPizzasSizesSum > 0) {
    let weightedScaleSum = 0;
    for (const [rawSize, count] of Object.entries(pizzasBySize)) {
      weightedScaleSum += getSizeToppingScaleFactor(rawSize) * count;
    }
    averageScale = weightedScaleSum / totalPizzasSizesSum;
  }

  for (const [rawFlavor, qty] of Object.entries(pizzasByFlavor)) {
    if (qty <= 0) continue;
    const normalizedFlavor = normalizeFlavorKey(rawFlavor);
    const toppingBOM = config.flavors[normalizedFlavor];

    if (toppingBOM) {
      const ingredientKey = toppingBOM.ingredientKey;
      const gramsPerPizza = toppingBOM.gramsPerWholePizza * averageScale;
      const consumedKg = (gramsPerPizza * qty) / 1000;
      toppingsKg[ingredientKey] = (toppingsKg[ingredientKey] || 0) + consumedKg;
    } else {
      // Sabor desconhecido ou customizado: aplica média padrão de 120g de recheio
      const genericKey = normalizedFlavor.toLowerCase().replace(/\s+/g, '_');
      const consumedKg = (120 * averageScale * qty) / 1000;
      toppingsKg[genericKey] = (toppingsKg[genericKey] || 0) + consumedKg;
    }
  }

  // Se pizzasByFlavor for vazio ou não preenchido, preenche toppings clássicos com base na distribuição típica
  if (totalPizzasFlavorSum === 0 && totalPizzasSizesSum > 0) {
    // Estimativa clássica paulistana/brasileira de distribuição de sabores:
    // 35% Calabresa, 20% Frango c/ Catupiry, 20% Muçarela/Margherita, 15% 4 Queijos, 10% Bacon
    const calabresaQty = totalPizzasSizesSum * 0.35;
    const frangoQty = totalPizzasSizesSum * 0.2;
    const catupiryQty = totalPizzasSizesSum * 0.2;
    const baconQty = totalPizzasSizesSum * 0.1;
    const queijosNobresQty = totalPizzasSizesSum * 0.15;

    const calabresaGrams = DEFAULT_FLAVOR_TOPPINGS_BOM['Calabresa']?.gramsPerWholePizza ?? 180;
    const frangoGrams = DEFAULT_FLAVOR_TOPPINGS_BOM['Frango']?.gramsPerWholePizza ?? 160;
    const catupiryGrams = DEFAULT_FLAVOR_TOPPINGS_BOM['Catupiry']?.gramsPerWholePizza ?? 150;
    const baconGrams = DEFAULT_FLAVOR_TOPPINGS_BOM['Bacon']?.gramsPerWholePizza ?? 100;
    const queijosNobresGrams =
      DEFAULT_FLAVOR_TOPPINGS_BOM['Quatro Queijos']?.gramsPerWholePizza ?? 100;

    toppingsKg['calabresa'] = (calabresaGrams * averageScale * calabresaQty) / 1000;
    toppingsKg['frango'] = (frangoGrams * averageScale * frangoQty) / 1000;
    toppingsKg['catupiry'] = (catupiryGrams * averageScale * catupiryQty) / 1000;
    toppingsKg['bacon'] = (baconGrams * averageScale * baconQty) / 1000;
    toppingsKg['mix_queijos_nobres'] =
      (queijosNobresGrams * averageScale * queijosNobresQty) / 1000;
  }

  // Arredonda valores para 2 casas decimais precisas
  const round2 = (val: number) => Math.round(val * 100) / 100;

  return {
    flourKg: round2(totalFlourGrams / 1000),
    cheeseKg: round2(totalCheeseGrams / 1000),
    sauceLiters: round2(
      (totalSauceGrams / 1000) *
        (config.sauceDensityKgPerLiter ?? DEFAULT_SAUCE_DENSITY_KG_PER_LITER),
    ),
    boxesTotal: Math.ceil(totalBoxes),
    boxesBySize,
    toppingsKg: Object.fromEntries(Object.entries(toppingsKg).map(([k, v]) => [k, round2(v)])),
  };
}
