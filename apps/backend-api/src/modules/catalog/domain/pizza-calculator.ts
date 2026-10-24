import { ValidationError } from '../../../lib/errors.js';
import type {
  PizzaSizeDomain,
  PizzaFlavorSelection,
  StuffedCrustOption,
  PizzaAssemblyCalculation,
  PizzaPricingModel,
  CrustType,
} from './pizza.types.js';

export const DEFAULT_CRUST_OPTIONS: StuffedCrustOption[] = [
  {
    type: 'traditional',
    name: 'Massa Tradicional (Sem Borda Recheada)',
    additionalPrice: 0.0,
  },
  {
    type: 'stuffed_catupiry',
    name: 'Borda Recheada de Catupiry Original',
    additionalPrice: 10.0,
  },
  {
    type: 'stuffed_cheddar',
    name: 'Borda Recheada de Cheddar Cremoso',
    additionalPrice: 10.0,
  },
  {
    type: 'stuffed_chocolate',
    name: 'Borda Recheada de Chocolate ao Leite',
    additionalPrice: 12.0,
  },
];

export const STANDARD_PIZZA_RULES = {
  broto: { slices: 4, maxFlavors: 1 },
  media: { slices: 6, maxFlavors: 2 },
  grande: { slices: 8, maxFlavors: 3 },
  gigante: { slices: 12, maxFlavors: 4 },
} as const;

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export class PizzaPricingCalculator {
  /**
   * Validates and calculates final price and item breakdown for an assembled pizza.
   */
  public static calculate(params: {
    size?: PizzaSizeDomain | null;
    flavors: PizzaFlavorSelection[];
    crust?: StuffedCrustOption | CrustType | string;
    availableCrusts?: StuffedCrustOption[];
    pricingModel?: PizzaPricingModel;
  }): PizzaAssemblyCalculation {
    const { size, flavors, pricingModel = 'highest' } = params;

    // 1. Validate Size
    if (!size) {
      throw new ValidationError('O tamanho da pizza selecionado é obrigatório.');
    }
    if (!size.active) {
      throw new ValidationError(`O tamanho '${size.name}' está indisponível no momento.`);
    }

    // 2. Validate Flavors Count
    if (!flavors || flavors.length === 0) {
      throw new ValidationError('Ao menos 1 sabor deve ser selecionado para a pizza.');
    }

    if (flavors.length > size.maxFlavors) {
      throw new ValidationError(
        `O tamanho '${size.name}' permite no máximo ${size.maxFlavors} sabor(es), mas foram selecionados ${flavors.length}.`,
      );
    }

    // 3. Validate Slices / Fractions and Inactive Flavors
    let totalAssignedSlices = 0;
    let hasCustomSlices = false;

    for (const flavor of flavors) {
      if (flavor.active === false) {
        throw new ValidationError(
          `O sabor '${flavor.name ?? flavor.flavorId}' está temporariamente esgotado no dia.`,
        );
      }

      if (typeof flavor.slices === 'number' && flavor.slices > 0) {
        hasCustomSlices = true;
        totalAssignedSlices += flavor.slices;
      }
    }

    if (hasCustomSlices && totalAssignedSlices !== size.slices) {
      throw new ValidationError(
        `A soma das fatias dos sabores (${totalAssignedSlices}) deve totalizar exatamente o número de fatias do tamanho '${size.name}' (${size.slices} fatias).`,
      );
    }

    // Determine slice allocation and fraction per flavor
    const normalizedFlavors = flavors.map((flavor, index) => {
      let allocatedSlices: number;
      let fraction: number;

      if (hasCustomSlices && flavor.slices) {
        allocatedSlices = flavor.slices;
        fraction = flavor.slices / size.slices;
      } else {
        // Equal split if not explicitly customized
        // E.g., for 2 flavors on 6 slices -> 3 slices each
        const baseSlices = Math.floor(size.slices / flavors.length);
        const remainder = size.slices % flavors.length;
        allocatedSlices = baseSlices + (index < remainder ? 1 : 0);
        fraction = 1 / flavors.length;
      }

      const extras = (flavor.extras ?? []).map((extra) => ({
        id: extra.id,
        name: extra.name.trim(),
        price: roundMoney(Math.max(0, extra.price)),
      }));

      return {
        flavorId: flavor.flavorId,
        name: flavor.name ?? `Sabor ${index + 1}`,
        additionalPrice: roundMoney(Math.max(0, flavor.additionalPrice)),
        slices: allocatedSlices,
        fraction: roundMoney(fraction),
        notes: flavor.notes?.trim() || undefined,
        extras,
      };
    });

    // 4. Calculate Flavors Additional Price based on Tenant Pricing Model
    let flavorAdditionalPrice = 0;

    if (pricingModel === 'highest') {
      // Model A (Brazil standard): Highest-priced flavor determines additional value
      flavorAdditionalPrice = Math.max(...normalizedFlavors.map((f) => f.additionalPrice));
    } else {
      // Model B: Weighted average of chosen flavors based on slice proportion
      flavorAdditionalPrice = normalizedFlavors.reduce(
        (sum, f) => sum + f.additionalPrice * f.fraction,
        0,
      );
    }
    flavorAdditionalPrice = roundMoney(flavorAdditionalPrice);

    // 5. Calculate Crust Option
    const availableCrusts = params.availableCrusts ?? DEFAULT_CRUST_OPTIONS;
    let selectedCrust: StuffedCrustOption | undefined;

    if (params.crust) {
      if (typeof params.crust === 'string') {
        const crustType = params.crust;
        selectedCrust = availableCrusts.find((c) => c.type === crustType) ?? {
          type: crustType,
          name: crustType,
          additionalPrice: 0,
        };
      } else {
        selectedCrust = params.crust;
      }
    }

    const crustAdditionalPrice = selectedCrust ? roundMoney(selectedCrust.additionalPrice) : 0.0;

    // 6. Calculate Extras per Flavor
    const extrasAdditionalPrice = roundMoney(
      normalizedFlavors.reduce((total, f) => {
        const flavorExtrasSum = f.extras.reduce((sub, ex) => sub + ex.price, 0);
        return total + flavorExtrasSum;
      }, 0),
    );

    // 7. Calculate Total Price
    const sizeBasePrice = roundMoney(size.basePrice);
    const totalPrice = roundMoney(
      sizeBasePrice + flavorAdditionalPrice + crustAdditionalPrice + extrasAdditionalPrice,
    );

    return {
      size: {
        id: size.id,
        name: size.name,
        slices: size.slices,
        maxFlavors: size.maxFlavors,
        basePrice: sizeBasePrice,
      },
      pricingModel,
      flavors: normalizedFlavors,
      crust: selectedCrust,
      summary: {
        sizeBasePrice,
        flavorAdditionalPrice,
        crustAdditionalPrice,
        extrasAdditionalPrice,
        totalPrice,
      },
    };
  }
}
