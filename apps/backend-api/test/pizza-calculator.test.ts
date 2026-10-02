import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PizzaPricingCalculator } from '../src/modules/catalog/domain/pizza-calculator.js';
import type { PizzaFlavorSelection } from '../src/modules/catalog/domain/pizza.types.js';

describe('Domain: PizzaPricingCalculator - Regras de Montagem e Precificação', () => {
  const SIZES = {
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
  };

  const FLAVORS = {
    calabresa: {
      flavorId: 'flav-calabresa',
      name: 'Calabresa Especial',
      additionalPrice: 0.0,
      active: true,
    },
    quatroQueijos: {
      flavorId: 'flav-4queijos',
      name: 'Quatro Queijos',
      additionalPrice: 5.0,
      active: true,
    },
    camarao: {
      flavorId: 'flav-camarao',
      name: 'Camarão Catupiry',
      additionalPrice: 12.0,
      active: true,
    },
    nutella: {
      flavorId: 'flav-nutella',
      name: 'Nutella com Morango',
      additionalPrice: 8.0,
      active: true,
    },
    esgotado: {
      flavorId: 'flav-esgotado',
      name: 'Picanha ao Alho',
      additionalPrice: 15.0,
      active: false,
    },
  };

  describe('1. Validações de Tamanhos e Limites de Sabores', () => {
    it('Broto com 4 fatias deve permitir até 1 sabor', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.broto,
        flavors: [FLAVORS.calabresa],
      });

      assert.equal(result.size.name, 'Broto');
      assert.equal(result.size.slices, 4);
      assert.equal(result.size.maxFlavors, 1);
      assert.equal(result.flavors.length, 1);
      assert.equal(result.summary.totalPrice, 38.0);
    });

    it('Broto deve rejeitar 2 sabores por exceder limite', () => {
      assert.throws(
        () => {
          PizzaPricingCalculator.calculate({
            size: SIZES.broto,
            flavors: [FLAVORS.calabresa, FLAVORS.quatroQueijos],
          });
        },
        {
          name: 'ValidationError',
          message: /permite no máximo 1 sabor\(es\)/,
        },
      );
    });

    it('Média com 6 fatias deve permitir até 2 sabores', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.media,
        flavors: [FLAVORS.calabresa, FLAVORS.quatroQueijos],
      });

      assert.equal(result.flavors.length, 2);
      assert.equal(result.size.slices, 6);
      assert.equal(result.flavors[0]?.slices, 3);
      assert.equal(result.flavors[1]?.slices, 3);
    });

    it('Média deve rejeitar 3 sabores por exceder limite', () => {
      assert.throws(
        () => {
          PizzaPricingCalculator.calculate({
            size: SIZES.media,
            flavors: [FLAVORS.calabresa, FLAVORS.quatroQueijos, FLAVORS.camarao],
          });
        },
        {
          name: 'ValidationError',
          message: /permite no máximo 2 sabor\(es\)/,
        },
      );
    });

    it('Grande com 8 fatias deve permitir até 3 sabores', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors: [FLAVORS.calabresa, FLAVORS.quatroQueijos, FLAVORS.camarao],
      });

      assert.equal(result.flavors.length, 3);
      assert.equal(result.size.slices, 8);
    });

    it('Gigante com 12 fatias deve permitir até 4 sabores', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.gigante,
        flavors: [FLAVORS.calabresa, FLAVORS.quatroQueijos, FLAVORS.camarao, FLAVORS.nutella],
      });

      assert.equal(result.flavors.length, 4);
      assert.equal(result.size.slices, 12);
      assert.equal(result.flavors[0]?.slices, 3);
      assert.equal(result.flavors[1]?.slices, 3);
      assert.equal(result.flavors[2]?.slices, 3);
      assert.equal(result.flavors[3]?.slices, 3);
    });

    it('Gigante deve rejeitar 5 sabores', () => {
      assert.throws(
        () => {
          PizzaPricingCalculator.calculate({
            size: SIZES.gigante,
            flavors: [
              FLAVORS.calabresa,
              FLAVORS.quatroQueijos,
              FLAVORS.camarao,
              FLAVORS.nutella,
              { flavorId: 'flav-outro', additionalPrice: 2, active: true },
            ],
          });
        },
        {
          name: 'ValidationError',
          message: /permite no máximo 4 sabor\(es\)/,
        },
      );
    });

    it('Deve rejeitar sabor inativo ou esgotado', () => {
      assert.throws(
        () => {
          PizzaPricingCalculator.calculate({
            size: SIZES.grande,
            flavors: [FLAVORS.calabresa, FLAVORS.esgotado],
          });
        },
        {
          name: 'ValidationError',
          message: /está temporariamente esgotado/,
        },
      );
    });

    it('Deve rejeitar se a soma de fatias customizadas for diferente do tamanho da pizza', () => {
      const customFlavors: PizzaFlavorSelection[] = [
        { ...FLAVORS.calabresa, slices: 2 },
        { ...FLAVORS.camarao, slices: 4 }, // total 6 em pizza Grande de 8
      ];

      assert.throws(
        () => {
          PizzaPricingCalculator.calculate({
            size: SIZES.grande,
            flavors: customFlavors,
          });
        },
        {
          name: 'ValidationError',
          message: /totalizar exatamente o número de fatias do tamanho 'Grande' \(8 fatias\)/,
        },
      );
    });
  });

  describe('2. Modelo A: Preço pelo Sabor de Maior Valor (Regra Padrão no Brasil)', () => {
    it('deve precificar pizza Grande de 2 sabores pelo sabor de maior adicional (Calabresa R$0 + Camarão R$12 = +R$12)', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors: [FLAVORS.calabresa, FLAVORS.camarao],
        pricingModel: 'highest',
      });

      // Base (68.00) + Maior Adicional (12.00) = 80.00
      assert.equal(result.summary.sizeBasePrice, 68.0);
      assert.equal(result.summary.flavorAdditionalPrice, 12.0);
      assert.equal(result.summary.totalPrice, 80.0);
    });

    it('deve precificar pizza Gigante de 3 sabores pelo sabor mais caro', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.gigante, // Base: 88.00
        flavors: [
          FLAVORS.calabresa, // 0.00
          FLAVORS.quatroQueijos, // 5.00
          FLAVORS.camarao, // 12.00
        ],
        pricingModel: 'highest',
      });

      // Base 88 + max(0, 5, 12) = 100.00
      assert.equal(result.summary.sizeBasePrice, 88.0);
      assert.equal(result.summary.flavorAdditionalPrice, 12.0);
      assert.equal(result.summary.totalPrice, 100.0);
    });
  });

  describe('3. Modelo B: Preço pela Média Ponderada dos Sabores Escolhidos', () => {
    it('deve calcular média ponderada 50%/50% em pizza de 2 sabores (Calabresa R$0 + Camarão R$12 = +R$6)', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande, // 68.00
        flavors: [FLAVORS.calabresa, FLAVORS.camarao],
        pricingModel: 'weighted_average',
      });

      // Base (68.00) + Média (0 * 0.5 + 12 * 0.5 = 6.00) = 74.00
      assert.equal(result.summary.sizeBasePrice, 68.0);
      assert.equal(result.summary.flavorAdditionalPrice, 6.0);
      assert.equal(result.summary.totalPrice, 74.0);
    });

    it('deve calcular média ponderada com fatias assimétricas (2 fatias Calabresa + 6 fatias Camarão)', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande, // 8 fatias, base 68.00
        flavors: [
          { ...FLAVORS.calabresa, slices: 2 }, // 2/8 = 0.25 -> 0 * 0.25 = 0
          { ...FLAVORS.camarao, slices: 6 }, // 6/8 = 0.75 -> 12 * 0.75 = 9
        ],
        pricingModel: 'weighted_average',
      });

      // Adicional: (0 * 0.25) + (12 * 0.75) = 9.00
      // Total: 68.00 + 9.00 = 77.00
      assert.equal(result.summary.sizeBasePrice, 68.0);
      assert.equal(result.summary.flavorAdditionalPrice, 9.0);
      assert.equal(result.summary.totalPrice, 77.0);
    });
  });

  describe('4. Bordas Recheadas (Catupiry, Cheddar, Chocolate)', () => {
    it('deve adicionar valor de borda de Catupiry (+R$ 10.00)', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande, // 68.00
        flavors: [FLAVORS.calabresa],
        crust: 'stuffed_catupiry',
      });

      assert.equal(result.crust?.type, 'stuffed_catupiry');
      assert.equal(result.summary.crustAdditionalPrice, 10.0);
      assert.equal(result.summary.totalPrice, 78.0); // 68 + 0 + 10
    });

    it('deve adicionar valor de borda de Cheddar (+R$ 10.00)', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors: [FLAVORS.calabresa],
        crust: 'stuffed_cheddar',
      });

      assert.equal(result.summary.crustAdditionalPrice, 10.0);
      assert.equal(result.summary.totalPrice, 78.0);
    });

    it('deve adicionar valor de borda de Chocolate (+R$ 12.00)', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors: [FLAVORS.nutella], // add 8.00
        crust: 'stuffed_chocolate',
      });

      // 68.00 (base) + 8.00 (sabor) + 12.00 (borda) = 88.00
      assert.equal(result.summary.crustAdditionalPrice, 12.0);
      assert.equal(result.summary.totalPrice, 88.0);
    });

    it('massa tradicional sem borda recheada não tem custo adicional (+R$ 0.00)', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande,
        flavors: [FLAVORS.calabresa],
        crust: 'traditional',
      });

      assert.equal(result.summary.crustAdditionalPrice, 0.0);
      assert.equal(result.summary.totalPrice, 68.0);
    });
  });

  describe('5. Ingredientes Extras e Observações por Sabor', () => {
    it('deve somar ingredientes adicionais e preservar observações por sabor', () => {
      const result = PizzaPricingCalculator.calculate({
        size: SIZES.grande, // 68.00
        flavors: [
          {
            ...FLAVORS.calabresa,
            notes: 'Sem cebola no lado de Calabresa',
            extras: [
              { name: 'Bacon em cubos crocante', price: 4.5 },
              { name: 'Parmesão ralado fresco', price: 3.5 },
            ],
          },
          {
            ...FLAVORS.camarao, // 12.00
            notes: 'Alho frito extra bem torrado',
            extras: [{ name: 'Catupiry extra na cobertura', price: 6.0 }],
          },
        ],
        crust: 'stuffed_catupiry', // 10.00
        pricingModel: 'highest',
      });

      // Extras total: 4.50 + 3.50 + 6.00 = 14.00
      // Base: 68.00
      // Sabor (Modelo A): 12.00
      // Borda: 10.00
      // Extras: 14.00
      // Total: 68 + 12 + 10 + 14 = 104.00
      assert.equal(result.summary.sizeBasePrice, 68.0);
      assert.equal(result.summary.flavorAdditionalPrice, 12.0);
      assert.equal(result.summary.crustAdditionalPrice, 10.0);
      assert.equal(result.summary.extrasAdditionalPrice, 14.0);
      assert.equal(result.summary.totalPrice, 104.0);

      // Verify notes preservation
      assert.equal(result.flavors[0]?.notes, 'Sem cebola no lado de Calabresa');
      assert.equal(result.flavors[1]?.notes, 'Alho frito extra bem torrado');
    });
  });
});
