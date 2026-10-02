import type { OrderItemInput } from '@pizzaria/api-contracts';
import { BadRequestError, NotFoundError } from '../../../lib/errors.js';
import {
  PizzaPricingCalculator,
  DEFAULT_CRUST_OPTIONS,
} from '../../catalog/domain/pizza-calculator.js';
import type { PizzaSizeDomain, PizzaFlavorSelection } from '../../catalog/domain/pizza.types.js';

export interface CatalogProductLookup {
  id: string;
  name: string;
  is_pizza: boolean;
  base_price: number;
  active: boolean;
}

export interface CatalogSizeLookup {
  id: string;
  name: string;
  slices: number;
  max_flavors: number;
  base_price: number;
  active: boolean;
}

export interface CatalogFlavorLookup {
  id: string;
  product_id: string;
  name: string;
  additional_price: number;
  active: boolean;
}

export interface RecalculatedOrderItem {
  productId: string;
  productName: string;
  sizeId: string | null;
  sizeName: string | null;
  flavorsJson: unknown | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  notes?: string;
}

export interface OrderPricingResult {
  items: RecalculatedOrderItem[];
  subtotalAmount: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
}

export class OrderPricingEngine {
  /**
   * Recalculates all order item values on the server side using the authoritative catalog database.
   * Completely ignores any client-submitted prices or totals to prevent tampering and fraud.
   */
  public static recalculate(params: {
    items: OrderItemInput[];
    deliveryFee: number;
    discountAmount?: number;
    productsMap: Map<string, CatalogProductLookup>;
    sizesMap: Map<string, CatalogSizeLookup>;
    flavorsMap: Map<string, CatalogFlavorLookup>;
  }): OrderPricingResult {
    const { items, deliveryFee, discountAmount = 0, productsMap, sizesMap, flavorsMap } = params;

    if (!items || items.length === 0) {
      throw new BadRequestError('O pedido deve conter pelo menos 1 item.', 'EMPTY_ORDER_ITEMS');
    }

    const recalculatedItems: RecalculatedOrderItem[] = [];
    let itemsSubtotal = 0;

    for (const itemInput of items) {
      const product = productsMap.get(itemInput.productId);

      if (!product || !product.active) {
        throw new NotFoundError(
          `Produto com ID '${itemInput.productId}' não encontrado ou inativo no cardápio.`,
          'PRODUCT_NOT_AVAILABLE',
        );
      }

      if (product.is_pizza) {
        // Pizza item validation & dynamic pricing
        if (!itemInput.sizeId) {
          throw new BadRequestError(
            `Para o produto '${product.name}', a seleção do tamanho da pizza é obrigatória.`,
            'PIZZA_SIZE_REQUIRED',
          );
        }

        const size = sizesMap.get(itemInput.sizeId);
        if (!size || !size.active) {
          throw new NotFoundError(
            `Tamanho de pizza com ID '${itemInput.sizeId}' não encontrado ou inativo.`,
            'PIZZA_SIZE_NOT_AVAILABLE',
          );
        }

        const flavorIds =
          itemInput.flavorIds && itemInput.flavorIds.length > 0
            ? itemInput.flavorIds
            : [itemInput.productId]; // Fallback to base product flavor if none specified

        if (flavorIds.length > size.max_flavors) {
          throw new BadRequestError(
            `O tamanho '${size.name}' suporta no máximo ${size.max_flavors} sabor(es). Foram selecionados ${flavorIds.length}.`,
            'MAX_FLAVORS_EXCEEDED',
          );
        }

        const domainFlavors: PizzaFlavorSelection[] = [];
        const flavorDetailsForRecord: Array<{ id: string; name: string; additionalPrice: number }> =
          [];

        for (const flavorId of flavorIds) {
          const flavor = flavorsMap.get(flavorId);
          if (!flavor || !flavor.active) {
            throw new NotFoundError(
              `Sabor de pizza com ID '${flavorId}' não encontrado ou inativo.`,
              'PIZZA_FLAVOR_NOT_AVAILABLE',
            );
          }

          domainFlavors.push({
            flavorId: flavor.id,
            name: flavor.name,
            additionalPrice: Number(flavor.additional_price),
          });

          flavorDetailsForRecord.push({
            id: flavor.id,
            name: flavor.name,
            additionalPrice: Number(flavor.additional_price),
          });
        }

        const domainSize: PizzaSizeDomain = {
          id: size.id,
          name: size.name,
          slices: size.slices,
          maxFlavors: size.max_flavors,
          basePrice: Number(size.base_price),
          active: size.active,
        };

        const pizzaCalc = PizzaPricingCalculator.calculate({
          size: domainSize,
          flavors: domainFlavors,
          availableCrusts: DEFAULT_CRUST_OPTIONS,
          pricingModel: 'highest',
        });

        const unitPrice = pizzaCalc.summary.totalPrice;
        const subtotal = Math.round((unitPrice * itemInput.quantity + Number.EPSILON) * 100) / 100;

        itemsSubtotal += subtotal;

        recalculatedItems.push({
          productId: product.id,
          productName: product.name,
          sizeId: size.id,
          sizeName: size.name,
          flavorsJson: {
            flavors: flavorDetailsForRecord,
            summary: pizzaCalc.summary,
          },
          quantity: itemInput.quantity,
          unitPrice,
          subtotal,
          notes: itemInput.notes,
        });
      } else {
        // Standard item (beverage, dessert, side)
        const unitPrice = Number(product.base_price ?? 0);
        const subtotal = Math.round((unitPrice * itemInput.quantity + Number.EPSILON) * 100) / 100;

        itemsSubtotal += subtotal;

        recalculatedItems.push({
          productId: product.id,
          productName: product.name,
          sizeId: null,
          sizeName: null,
          flavorsJson: null,
          quantity: itemInput.quantity,
          unitPrice,
          subtotal,
          notes: itemInput.notes,
        });
      }
    }

    const roundedSubtotal = Math.round((itemsSubtotal + Number.EPSILON) * 100) / 100;
    const roundedDeliveryFee = Math.round((deliveryFee + Number.EPSILON) * 100) / 100;
    const roundedDiscount = Math.round((discountAmount + Number.EPSILON) * 100) / 100;
    const totalAmount = Math.max(
      0,
      Math.round((roundedSubtotal + roundedDeliveryFee - roundedDiscount + Number.EPSILON) * 100) /
        100,
    );

    return {
      items: recalculatedItems,
      subtotalAmount: roundedSubtotal,
      deliveryFee: roundedDeliveryFee,
      discountAmount: roundedDiscount,
      totalAmount,
    };
  }
}
