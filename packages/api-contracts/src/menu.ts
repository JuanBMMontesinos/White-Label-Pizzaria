import { z } from 'zod';
import { sanitizedString, UuidSchema, NonNegativeMoneySchema } from './schemas/common.js';
import { PizzaSizeSchema, CrustTypeSchema } from './schemas/enums.js';

export * from './schemas/menu.js';
export * from './types/menu.js';

export const IngredientSchema = z.object({
  id: UuidSchema,
  name: sanitizedString({ min: 2, max: 80 }),
  description: sanitizedString({ max: 200 }).optional(),
  isAllergen: z.boolean().default(false),
  priceModifier: NonNegativeMoneySchema.default(0),
});
export type Ingredient = z.infer<typeof IngredientSchema>;

export const PizzaProductSchema = z.object({
  id: UuidSchema,
  slug: sanitizedString({ min: 2, max: 60 }),
  name: sanitizedString({ min: 2, max: 100 }),
  description: sanitizedString({ min: 5, max: 500 }),
  basePrice: NonNegativeMoneySchema,
  imageUrl: z.string().url().optional(),
  availableSizes: z.array(PizzaSizeSchema),
  availableCrusts: z.array(CrustTypeSchema),
  ingredients: z.array(IngredientSchema),
  isAvailable: z.boolean().default(true),
  isPromotional: z.boolean().default(false),
  promotionalPrice: NonNegativeMoneySchema.optional(),
});
export type PizzaProduct = z.infer<typeof PizzaProductSchema>;

export const MenuCategorySchema = z.object({
  id: UuidSchema,
  name: sanitizedString({ min: 2, max: 80 }),
  slug: sanitizedString({ min: 2, max: 60 }),
  description: sanitizedString({ max: 200 }).optional(),
  displayOrder: z.number().int().default(0),
  items: z.array(PizzaProductSchema),
});
export type MenuCategory = z.infer<typeof MenuCategorySchema>;
