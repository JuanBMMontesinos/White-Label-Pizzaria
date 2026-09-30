import { z } from 'zod';
import { PizzaSizeSchema, CrustTypeSchema } from './enums';

export const IngredientSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2),
  description: z.string().optional(),
  isAllergen: z.boolean().default(false),
  priceModifier: z.number().nonnegative().default(0),
});
export type Ingredient = z.infer<typeof IngredientSchema>;

export const PizzaProductSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(2),
  name: z.string().min(2),
  description: z.string().min(5),
  basePrice: z.number().positive(),
  imageUrl: z.string().url().optional(),
  availableSizes: z.array(PizzaSizeSchema),
  availableCrusts: z.array(CrustTypeSchema),
  ingredients: z.array(IngredientSchema),
  isAvailable: z.boolean().default(true),
  isPromotional: z.boolean().default(false),
  promotionalPrice: z.number().positive().optional(),
});
export type PizzaProduct = z.infer<typeof PizzaProductSchema>;

export const MenuCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string().optional(),
  displayOrder: z.number().int().default(0),
  items: z.array(PizzaProductSchema),
});
export type MenuCategory = z.infer<typeof MenuCategorySchema>;
