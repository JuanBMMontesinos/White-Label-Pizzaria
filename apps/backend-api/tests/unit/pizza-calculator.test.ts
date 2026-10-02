import { describe, it, expect } from 'vitest';
import {
  PizzaPricingCalculator,
  DEFAULT_CRUST_OPTIONS,
} from '../../src/modules/catalog/domain/pizza-calculator.js';
import type {
  PizzaFlavorSelection,
  PizzaSizeDomain,
} from '../../src/modules/catalog/domain/pizza.types.js';
import { ValidationError } from '../../src/lib/errors.js';

describe('Unit: PizzaPricingCalculator - Regras de Montagem e Precificação Meio-a-Meio', () => {
  const SIZES: Record<string, PizzaSizeDomain> = {
    broto: {
      id: 'size-broto',
      name: 'Broto',
      slices: 4,
      maxFlavors: 1,
      basePrice: 38.0,
      active: true,
    },
    media: {
      id: 'size-media',
      name: 'Média',
      slices: 6,
      maxFlavors: 2,
      basePrice: 54.0,
      active: true,
    },
    grande: {
      id: 'size-grande',
      name: 'Grande',
      slices: 8,
      maxFlavors: 3,
      basePrice: 68.0,
      active: true,
    },
    gigante: {
      id: 'size-gigante',
      name: 'Gigante',
      slices: 12,
      maxFlavors: 4,
      basePrice: 88.0,
      active: true,
    },
    inativa: {
      id: 'size-inativa',
      name: 'Especial Descontinuada',
      slices: 8,
      maxFlavors: 2,
      basePrice: 60.0,
      active: false,
    },
  };

  const FLAVORS = {
    calabresa: {
      flavorId: 'flav-calabresa',
      name: 'Calabresa Artesanal',
      additionalPrice: 0.0,
      active: true,
    },
    quatroQueijos: {
      flavorId: 'flav-4queijos',
      name: 'Quatro Queijos Nobres',
      additionalPrice: 6.0,
      active: true,
    },
    camarao: {
      flavorId: 'flav-camarao',
      name: 'Camarão Catupiry',
      additionalPrice: 14.0,
      active: true,
    },
    esgotado: {
      flavorId: 'flav-trufas',
      name: 'Trufas Negras',
      additionalPrice: 25.0,
      active: false,
    },
  };

  describe('Cálculo por Maior Valor (pricingModel: highest)', () => {
    it('deve cobrar o adicional do sabor mais caro em pizza meio-a-meio de 2 sabores', () => {
      const flavors: PizzaFlavorSelection[] = [
        { ...FLAVORS.calabresa }, // adicional R$ 0.00
        { ...FLAVORS.camarao }, // adicional R$ 14.00
      ];

      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande, // base R$ 68.00
        flavors,
        pricingModel: 'highest',
      });

      expect(result.summary.sizeBasePrice).toBe(68.0);
      expect(result.summary.flavorAdditionalPrice).toBe(14.0);
      expect(result.summary.crustAdditionalPrice).toBe(0.0);
      expect(result.summary.extrasAdditionalPrice).toBe(0.0);
      expect(result.summary.totalPrice).toBe(82.0); // 68 + 14
      expect(result.flavors).toHaveLength(2);
      expect(result.flavors[0]!.slices).toBe(4);
      expect(result.flavors[1]!.slices).toBe(4);
    });

    it('deve cobrar o maior adicional dentre 3 sabores em pizza Grande', () => {
      const flavors: PizzaFlavorSelection[] = [
        { ...FLAVORS.calabresa }, // 0.00
        { ...FLAVORS.quatroQueijos }, // 6.00
        { ...FLAVORS.camarao }, // 14.00
      ];

      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors,
        pricingModel: 'highest',
      });

      expect(result.summary.flavorAdditionalPrice).toBe(14.0);
      expect(result.summary.totalPrice).toBe(82.0);
    });

    it('deve cobrar adicional zero quando todos os sabores não possuem taxa adicional', () => {
      const flavors: PizzaFlavorSelection[] = [
        { ...FLAVORS.calabresa },
        { ...FLAVORS.calabresa, flavorId: 'flav-mussarela', name: 'Mussarela Tradicional' },
      ];

      const result = PizzaPricingCalculator.calculate({
        size: SIZES.media, // base R$ 54.00
        flavors,
        pricingModel: 'highest',
      });

      expect(result.summary.flavorAdditionalPrice).toBe(0.0);
      expect(result.summary.totalPrice).toBe(54.0);
    });
  });

  describe('Cálculo por Média Ponderada (pricingModel: weighted_average)', () => {
    it('deve calcular a média ponderada exata 50/50 em pizza meio-a-meio', () => {
      const flavors: PizzaFlavorSelection[] = [
        { ...FLAVORS.calabresa }, // adicional R$ 0.00, 50%
        { ...FLAVORS.camarao }, // adicional R$ 14.00, 50%
      ];

      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande, // base R$ 68.00
        flavors,
        pricingModel: 'weighted_average',
      });

      // Média = (0 * 0.5) + (14 * 0.5) = 7.00
      expect(result.summary.flavorAdditionalPrice).toBe(7.0);
      expect(result.summary.totalPrice).toBe(75.0); // 68 + 7
      expect(result.flavors[0]!.fraction).toBe(0.5);
      expect(result.flavors[1]!.fraction).toBe(0.5);
    });

    it('deve calcular média ponderada respeitando alocação customizada de fatias (ex: 6 fatias vs 2 fatias)', () => {
      const flavors: PizzaFlavorSelection[] = [
        { ...FLAVORS.calabresa, slices: 6 }, // 6/8 = 75%, adicional 0.00
        { ...FLAVORS.camarao, slices: 2 }, // 2/8 = 25%, adicional 14.00
      ];

      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande, // 8 fatias, base R$ 68.00
        flavors,
        pricingModel: 'weighted_average',
      });

      // Média = (0 * 0.75) + (14 * 0.25) = 3.50
      expect(result.summary.flavorAdditionalPrice).toBe(3.5);
      expect(result.summary.totalPrice).toBe(71.5); // 68 + 3.50
    });

    it('deve calcular média ponderada com 3 sabores e arredondamento monetário preciso aos centavos', () => {
      const flavors: PizzaFlavorSelection[] = [
        { ...FLAVORS.calabresa }, // 0.00 * (1/3) = 0.00
        { ...FLAVORS.quatroQueijos }, // 6.00 * (1/3) = 2.00
        { ...FLAVORS.camarao }, // 14.00 * (1/3) = 4.6666...
      ];

      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors,
        pricingModel: 'weighted_average',
      });

      // 0 + (6 * 0.33) + (14 * 0.33) = 1.98 + 4.62 = 6.60
      expect(result.summary.flavorAdditionalPrice).toBe(6.6);
      expect(result.summary.totalPrice).toBe(74.6);
    });
  });

  describe('Bordas Recheadas e Ingredientes Extras', () => {
    it('deve somar valor da borda recheada selecionada por tipo string', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.media,
        flavors: [{ ...FLAVORS.calabresa }],
        crust: 'stuffed_catupiry',
        availableCrusts: DEFAULT_CRUST_OPTIONS,
      });

      expect(result.crust?.type).toBe('stuffed_catupiry');
      expect(result.crust?.additionalPrice).toBe(10.0);
      expect(result.summary.crustAdditionalPrice).toBe(10.0);
      expect(result.summary.totalPrice).toBe(64.0); // 54 + 0 + 10
    });

    it('deve somar borda recheada de chocolate doce', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors: [{ ...FLAVORS.calabresa }],
        crust: 'stuffed_chocolate',
      });

      expect(result.summary.crustAdditionalPrice).toBe(12.0);
      expect(result.summary.totalPrice).toBe(80.0); // 68 + 0 + 12
    });

    it('deve somar ingredientes extras selecionados para cada sabor específico', () => {
      const flavors: PizzaFlavorSelection[] = [
        {
          ...FLAVORS.calabresa,
          extras: [
            { name: 'Bacon Crocante', price: 5.5 },
            { name: 'Cebola Roxa Extra', price: 2.5 },
          ],
        },
        {
          ...FLAVORS.quatroQueijos,
          extras: [{ name: 'Gorgonzola Dobrado', price: 7.0 }],
        },
      ];

      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors,
        pricingModel: 'highest',
      });

      // extras: 5.50 + 2.50 + 7.00 = 15.00
      expect(result.summary.extrasAdditionalPrice).toBe(15.0);
      expect(result.summary.flavorAdditionalPrice).toBe(6.0); // quatro queijos
      expect(result.summary.totalPrice).toBe(89.0); // 68 + 6 + 0 + 15
    });
  });

  describe('Validações de Regras de Negócio e Falhas Esperadas', () => {
    it('deve rejeitar se o tamanho não for fornecido', () => {
      expect(() =>
        PizzaPricingCalculator.calculate({
          size: null,
          flavors: [{ ...FLAVORS.calabresa }],
        }),
      ).toThrow(ValidationError);
    });

    it('deve rejeitar se o tamanho estiver inativo', () => {
      expect(() =>
        PizzaPricingCalculator.calculate({
          size: SIZES.inativa,
          flavors: [{ ...FLAVORS.calabresa }],
        }),
      ).toThrow(ValidationError);
    });

    it('deve rejeitar se a lista de sabores estiver vazia', () => {
      expect(() =>
        PizzaPricingCalculator.calculate({
          size: SIZES.media,
          flavors: [],
        }),
      ).toThrow(ValidationError);
    });

    it('deve rejeitar se o número de sabores exceder o máximo permitido pelo tamanho (Broto = máx 1 sabor)', () => {
      expect(() =>
        PizzaPricingCalculator.calculate({
          size: SIZES.broto, // máx 1 sabor
          flavors: [{ ...FLAVORS.calabresa }, { ...FLAVORS.camarao }],
        }),
      ).toThrow(ValidationError);
    });

    it('deve rejeitar se algum sabor selecionado estiver inativo/esgotado no dia', () => {
      expect(() =>
        PizzaPricingCalculator.calculate({
          size: SIZES.media,
          flavors: [{ ...FLAVORS.calabresa }, { ...FLAVORS.esgotado }],
        }),
      ).toThrow(ValidationError);
    });

    it('deve rejeitar quando a soma das fatias customizadas for diferente do total do tamanho', () => {
      expect(() =>
        PizzaPricingCalculator.calculate({
          size: SIZES.grande, // 8 fatias
          flavors: [
            { ...FLAVORS.calabresa, slices: 3 },
            { ...FLAVORS.camarao, slices: 3 }, // total = 6 fatias (esperado 8)
          ],
        }),
      ).toThrow(ValidationError);
    });
  });
});
