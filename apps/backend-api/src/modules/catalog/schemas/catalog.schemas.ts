import { z } from 'zod';
import {
  UuidSchema,
  sanitizedString,
  NonNegativeMoneySchema,
  CrustTypeSchema,
  PizzaPricingModelSchema,
} from '@pizzaria/api-contracts';

/**
 * Criação de Produto (Admin)
 */
export const CreateProductInputSchema = z.object({
  categoryId: UuidSchema,
  name: sanitizedString({
    min: 2,
    max: 100,
    message: 'Nome do produto deve ter entre 2 e 100 caracteres',
  }),
  description: sanitizedString({
    max: 500,
    message: 'Descrição do produto não pode exceder 500 caracteres',
  })
    .nullable()
    .optional(),
  imageUrl: z.string().url('URL da imagem inválida').nullable().optional(),
  isPizza: z.boolean({ required_error: 'Informe se o produto é uma pizza customizável' }),
  active: z.boolean().default(true),
  basePrice: NonNegativeMoneySchema.default(0),
  flavorAdditionalPrice: NonNegativeMoneySchema.optional().describe(
    'Valor adicional cobrado quando este produto for selecionado como sabor de pizza',
  ),
});
export type CreateProductInput = z.infer<typeof CreateProductInputSchema>;

/**
 * Alternância de Disponibilidade / Estoque Imediato (Cozinha e Balcão)
 */
export const ToggleStockParamsSchema = z.object({
  id: UuidSchema,
});
export type ToggleStockParams = z.infer<typeof ToggleStockParamsSchema>;

export const ToggleStockBodySchema = z.object({
  active: z.boolean().optional(),
});
export type ToggleStockBody = z.infer<typeof ToggleStockBodySchema>;

/**
 * Parâmetros de Montagem e Cálculo Dinâmico de Pizza
 */
export const PizzaFlavorAssemblyInputSchema = z.object({
  flavorId: UuidSchema,
  slices: z.number().int().min(1).optional(),
  fraction: z.number().min(0).max(1).optional(),
  notes: sanitizedString({ max: 200 }).optional(),
  extras: z
    .array(
      z.object({
        id: z.string().optional(),
        name: sanitizedString({ min: 2, max: 80 }),
        price: NonNegativeMoneySchema,
      }),
    )
    .optional()
    .default([]),
});

export const CalculatePizzaInputSchema = z.object({
  sizeId: UuidSchema,
  flavors: z.array(PizzaFlavorAssemblyInputSchema).min(1, 'Ao menos 1 sabor deve ser escolhido'),
  crustType: z.union([CrustTypeSchema, z.string()]).optional(),
  pricingModel: PizzaPricingModelSchema.optional(),
});
export type CalculatePizzaInput = z.infer<typeof CalculatePizzaInputSchema>;

/**
 * Resposta de Upload de Imagem
 */
export const UploadImageResponseSchema = z.object({
  url: z.string().url(),
  path: z.string(),
  fileName: z.string(),
  size: z.number().int(),
  mimeType: z.string(),
});
export type UploadImageResponse = z.infer<typeof UploadImageResponseSchema>;

/**
 * Estrutura Hierárquica do Cardápio Público
 */
export const CatalogProductItemSchema = z.object({
  id: UuidSchema,
  categoryId: UuidSchema,
  name: z.string(),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  isPizza: z.boolean(),
  active: z.boolean(),
  basePrice: z.number(),
  flavor: z
    .object({
      id: UuidSchema,
      additionalPrice: z.number(),
      active: z.boolean(),
    })
    .nullable()
    .optional(),
});
export type CatalogProductItem = z.infer<typeof CatalogProductItemSchema>;

export const CatalogCategoryItemSchema = z.object({
  id: UuidSchema,
  name: z.string(),
  sortOrder: z.number().int(),
  products: z.array(CatalogProductItemSchema),
});
export type CatalogCategoryItem = z.infer<typeof CatalogCategoryItemSchema>;

export const PublicCatalogResponseSchema = z.object({
  tenant: z.object({
    id: UuidSchema,
    slug: z.string(),
    businessName: z.string(),
    primaryColor: z.string(),
    secondaryColor: z.string(),
    logoUrl: z.string().nullable().optional(),
    deliveryFeeBase: z.number(),
    pricingModel: PizzaPricingModelSchema,
    isOpen: z.boolean(),
  }),
  categories: z.array(CatalogCategoryItemSchema),
  pizzaSizes: z.array(
    z.object({
      id: UuidSchema,
      name: z.string(),
      slices: z.number().int(),
      maxFlavors: z.number().int(),
      basePrice: z.number(),
      active: z.boolean(),
    }),
  ),
  pizzaFlavors: z.array(
    z.object({
      id: UuidSchema,
      productId: UuidSchema,
      name: z.string(),
      additionalPrice: z.number(),
      active: z.boolean(),
    }),
  ),
  crusts: z.array(
    z.object({
      id: z.string().optional(),
      slug: z.string().optional(),
      type: z.union([CrustTypeSchema, z.string()]),
      name: z.string(),
      additionalPrice: z.number(),
      isDefault: z.boolean().optional(),
    }),
  ),
  pricingModel: PizzaPricingModelSchema,
});
export type PublicCatalogResponse = z.infer<typeof PublicCatalogResponseSchema>;
