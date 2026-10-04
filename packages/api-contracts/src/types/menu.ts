import { z } from 'zod';
import {
  CategoryInputSchema,
  CategoryResponseSchema,
  ProductInputSchema,
  ProductResponseSchema,
  PizzaSizeInputSchema,
  PizzaSizeResponseSchema,
  PizzaFlavorInputSchema,
  PizzaFlavorResponseSchema,
  ProductAvailabilitySchema,
  FlavorAvailabilitySchema,
  PublicMenuCategorySchema,
  PublicMenuResponseSchema,
  MenuImportPayloadSchema,
  MenuOcrCategorySchema,
  MenuOcrProductSchema,
  MenuOcrSizePriceSchema,
  MenuOcrSizeSchema,
  MenuOcrBorderExtraSchema,
  MenuOcrMetadataSchema,
} from '../schemas/menu.js';

export type CategoryInput = z.infer<typeof CategoryInputSchema>;
export type CategoryResponse = z.infer<typeof CategoryResponseSchema>;
export type ProductInput = z.infer<typeof ProductInputSchema>;
export type ProductResponse = z.infer<typeof ProductResponseSchema>;
export type PizzaSizeInput = z.infer<typeof PizzaSizeInputSchema>;
export type PizzaSizeResponse = z.infer<typeof PizzaSizeResponseSchema>;
export type PizzaFlavorInput = z.infer<typeof PizzaFlavorInputSchema>;
export type PizzaFlavorResponse = z.infer<typeof PizzaFlavorResponseSchema>;
export type ProductAvailabilityInput = z.infer<typeof ProductAvailabilitySchema>;
export type FlavorAvailabilityInput = z.infer<typeof FlavorAvailabilitySchema>;
export type PublicMenuCategory = z.infer<typeof PublicMenuCategorySchema>;
export type PublicMenuResponse = z.infer<typeof PublicMenuResponseSchema>;

export type MenuImportPayload = z.infer<typeof MenuImportPayloadSchema>;
export type MenuOcrCategory = z.infer<typeof MenuOcrCategorySchema>;
export type MenuOcrProduct = z.infer<typeof MenuOcrProductSchema>;
export type MenuOcrSizePrice = z.infer<typeof MenuOcrSizePriceSchema>;
export type MenuOcrSize = z.infer<typeof MenuOcrSizeSchema>;
export type MenuOcrBorderExtra = z.infer<typeof MenuOcrBorderExtraSchema>;
export type MenuOcrMetadata = z.infer<typeof MenuOcrMetadataSchema>;
