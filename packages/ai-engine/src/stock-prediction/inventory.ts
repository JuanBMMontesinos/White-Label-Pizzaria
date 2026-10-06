import {
  CurrentStockItem,
  RequiredIngredientsSummary,
  StockComparisonItem,
  StockUrgencyLevel,
} from './types.js';

/**
 * Estoque mock padrão representativo para simulação e demonstração.
 * Reproduz o caso de uso clássico onde o estoque está abaixo do pico de fim de semana.
 */
export const DEFAULT_SAMPLE_INVENTORY: CurrentStockItem[] = [
  {
    key: 'cheese',
    name: 'Queijo Muçarela',
    unit: 'kg',
    currentStock: 25.0, // Exatamente o valor do exemplo do requisito (25kg)
    minimumStock: 40.0,
    costPerUnit: 38.5,
  },
  {
    key: 'flour',
    name: 'Farinha de Trigo Especial',
    unit: 'kg',
    currentStock: 30.0,
    minimumStock: 40.0,
    costPerUnit: 5.2,
  },
  {
    key: 'sauce',
    name: 'Molho de Tomate Temperado',
    unit: 'litros',
    currentStock: 12.0,
    minimumStock: 20.0,
    costPerUnit: 8.5,
  },
  {
    key: 'boxes_total',
    name: 'Caixas de Papelão (Todas)',
    unit: 'unidades',
    currentStock: 95.0,
    minimumStock: 150.0,
    costPerUnit: 2.8,
  },
  {
    key: 'box_grande',
    name: 'Caixas de Papelão G (8 fatias)',
    unit: 'unidades',
    currentStock: 60.0,
    minimumStock: 100.0,
    costPerUnit: 2.9,
  },
  {
    key: 'calabresa',
    name: 'Calabresa Fatiada',
    unit: 'kg',
    currentStock: 6.5,
    minimumStock: 12.0,
    costPerUnit: 29.9,
  },
  {
    key: 'bacon',
    name: 'Bacon em Cubos',
    unit: 'kg',
    currentStock: 3.0,
    minimumStock: 5.0,
    costPerUnit: 34.0,
  },
  {
    key: 'catupiry',
    name: 'Requeijão Cremoso Catupiry',
    unit: 'kg',
    currentStock: 4.0,
    minimumStock: 8.0,
    costPerUnit: 32.5,
  },
  {
    key: 'frango',
    name: 'Peito de Frango Desfiado',
    unit: 'kg',
    currentStock: 5.0,
    minimumStock: 10.0,
    costPerUnit: 22.0,
  },
];

/**
 * Compara os insumos necessários projetados pelo BOM contra o estoque atual registrado,
 * aplicando margem de segurança operacional e gerando sugestões de compra automáticas.
 *
 * @param required Insumos calculados para o período
 * @param currentStockList Lista de estoque registrado no banco de dados (ou fallback)
 * @param safetyBufferPercent Percentual de margem de segurança (ex: 10% a 15%)
 */
export function reconcileStockWithDemand(
  required: RequiredIngredientsSummary,
  currentStockList: CurrentStockItem[] = DEFAULT_SAMPLE_INVENTORY,
  safetyBufferPercent: number = 10,
): StockComparisonItem[] {
  const stockMap = new Map<string, CurrentStockItem>();
  for (const item of currentStockList) {
    stockMap.set(item.key.toLowerCase(), item);
    // Também mapeia pelo nome em minúsculas
    stockMap.set(item.name.toLowerCase(), item);
  }

  // Mapeamento canônico dos insumos-chave exigidos pelo requisito:
  // Farinha em kg, Queijo em kg, Molho em litros, Caixas em unidades
  const targetKeys: Array<{
    key: string;
    name: string;
    unit: 'kg' | 'litros' | 'unidades';
    requiredAmount: number;
    matchKeys: string[];
  }> = [
    {
      key: 'cheese',
      name: 'Queijo Muçarela',
      unit: 'kg',
      requiredAmount: required.cheeseKg,
      matchKeys: ['cheese', 'queijo', 'mucarela', 'muçarela', 'queijo muçarela'],
    },
    {
      key: 'flour',
      name: 'Farinha de Trigo',
      unit: 'kg',
      requiredAmount: required.flourKg,
      matchKeys: ['flour', 'farinha', 'farinha de trigo'],
    },
    {
      key: 'sauce',
      name: 'Molho de Tomate',
      unit: 'litros',
      requiredAmount: required.sauceLiters,
      matchKeys: ['sauce', 'molho', 'molho de tomate'],
    },
    {
      key: 'boxes_total',
      name: 'Caixas de Pizza (Geral)',
      unit: 'unidades',
      requiredAmount: required.boxesTotal,
      matchKeys: ['boxes_total', 'caixas', 'caixas de papelão', 'caixas_total'],
    },
    {
      key: 'calabresa',
      name: 'Calabresa Fatiada',
      unit: 'kg',
      requiredAmount: required.toppingsKg['calabresa'] || 0,
      matchKeys: ['calabresa', 'calabresa fatiada'],
    },
    {
      key: 'bacon',
      name: 'Bacon em Cubos',
      unit: 'kg',
      requiredAmount: required.toppingsKg['bacon'] || 0,
      matchKeys: ['bacon', 'bacon em cubos'],
    },
    {
      key: 'catupiry',
      name: 'Requeijão Catupiry',
      unit: 'kg',
      requiredAmount: required.toppingsKg['catupiry'] || 0,
      matchKeys: ['catupiry', 'requeijao'],
    },
    {
      key: 'frango',
      name: 'Frango Desfiado',
      unit: 'kg',
      requiredAmount: required.toppingsKg['frango'] || 0,
      matchKeys: ['frango', 'frango desfiado'],
    },
  ];

  const results: StockComparisonItem[] = [];

  for (const target of targetKeys) {
    if (target.requiredAmount <= 0) continue;

    // Localiza no estoque registrado
    let currentItem: CurrentStockItem | undefined;
    for (const mk of target.matchKeys) {
      if (stockMap.has(mk)) {
        currentItem = stockMap.get(mk);
        break;
      }
    }

    const currentStock = currentItem ? currentItem.currentStock : 0;
    const targetWithBuffer = target.requiredAmount * (1 + safetyBufferPercent / 100);
    const deficit = Math.max(0, targetWithBuffer - currentStock);

    // Sugestão de compra: arredondada para cima em inteiros para unidades, ou 1 casa decimal para kg/litros
    const recommendedPurchase =
      target.unit === 'unidades' ? Math.ceil(deficit) : Math.round(deficit * 10) / 10;

    let urgency: StockUrgencyLevel = 'ADEQUATE';
    let alertMessage = `Estoque adequado (${currentStock}${target.unit}) para a demanda prevista de ${target.requiredAmount}${target.unit}.`;

    if (currentStock < target.requiredAmount * 0.5) {
      urgency = 'CRITICAL';
      alertMessage = `🚨 CRÍTICO: Estoque atual (${currentStock}${target.unit}) cobre menos de 50% da demanda prevista (${target.requiredAmount}${target.unit}). Risco iminente de ruptura de vendas!`;
    } else if (deficit > 0) {
      urgency = 'WARNING';
      alertMessage = `⚠️ ATENÇÃO: Estoque abaixo da margem de segurança (${targetWithBuffer.toFixed(1)}${target.unit}). Recomendamos comprar ${recommendedPurchase}${target.unit}.`;
    }

    results.push({
      key: target.key,
      name: target.name,
      unit: target.unit,
      requiredAmount: Math.round(target.requiredAmount * 10) / 10,
      currentStock: Math.round(currentStock * 10) / 10,
      safetyBufferPercent,
      targetStockWithBuffer: Math.round(targetWithBuffer * 10) / 10,
      deficit: Math.round(deficit * 10) / 10,
      recommendedPurchase,
      urgency,
      alertMessage,
    });
  }

  return results;
}
