import { z } from 'zod';
import {
  sanitizedString,
  UuidSchema,
  PositiveMoneySchema,
  NonNegativeMoneySchema,
} from './common.js';
import { CrustTypeSchema } from './enums.js';

/**
 * Cadastro e Atualização de Categoria do Cardápio
 */
export const CategoryInputSchema = z.object({
  name: sanitizedString({
    min: 2,
    max: 80,
    message: 'Nome da categoria deve ter entre 2 e 80 caracteres',
  }),
  sortOrder: z.number().int('Ordem de exibição deve ser um número inteiro').default(0),
  active: z.boolean().default(true),
});

/**
 * Resposta de Categoria do Cardápio
 */
export const CategoryResponseSchema = z.object({
  id: UuidSchema,
  tenantId: UuidSchema,
  name: z.string(),
  sortOrder: z.number().int(),
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/**
 * Cadastro e Atualização de Produto (Pizza, Bebida, Sobremesa, etc.)
 */
export const ProductInputSchema = z.object({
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
  imageUrl: z.string().url('URL da imagem deve ser um endereço válido').nullable().optional(),
  isPizza: z
    .boolean({ required_error: 'Informe se o item é uma pizza customizável' })
    .default(false),
  active: z.boolean().default(true),
  basePrice: NonNegativeMoneySchema.default(0).describe(
    'Preço unitário base para produtos avulsos ou não-pizza. Para pizzas, o preço é calculado pelos tamanhos e adicionais de sabores.',
  ),
  sortOrder: z.number().int().default(0),
});

/**
 * Resposta detalhada de Produto
 */
export const ProductResponseSchema = z.object({
  id: UuidSchema,
  tenantId: UuidSchema,
  categoryId: UuidSchema,
  name: z.string(),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  isPizza: z.boolean(),
  active: z.boolean(),
  basePrice: z.number(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/**
 * Cadastro e Atualização de Tamanhos de Pizza
 */
export const PizzaSizeInputSchema = z.object({
  name: sanitizedString({
    min: 2,
    max: 50,
    message: 'Nome do tamanho deve ter entre 2 e 50 caracteres (ex: Broto, Média, Grande, Gigante)',
  }),
  slices: z
    .number()
    .int('Número de fatias deve ser inteiro')
    .min(1, 'Mínimo de 1 fatia')
    .max(32, 'Máximo de 32 fatias'),
  maxFlavors: z
    .number()
    .int('Máximo de sabores deve ser inteiro')
    .min(1, 'Mínimo de 1 sabor')
    .max(8, 'Máximo de 8 sabores por pizza'),
  basePrice: PositiveMoneySchema.describe('Preço base fixo da pizza para este tamanho'),
  active: z.boolean().default(true),
});

export const PizzaSizeResponseSchema = z.object({
  id: UuidSchema,
  tenantId: UuidSchema,
  name: z.string(),
  slices: z.number().int(),
  maxFlavors: z.number().int(),
  basePrice: z.number(),
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/**
 * Cadastro e Atualização de Sabores / Adicionais Nobres
 */
export const PizzaFlavorInputSchema = z.object({
  productId: UuidSchema.describe('ID do produto base associado a este sabor'),
  additionalPrice: NonNegativeMoneySchema.default(0).describe(
    'Valor adicional cobrado por este sabor (ex: camarão, picanha, nutella)',
  ),
  active: z.boolean().default(true),
});

export const PizzaFlavorResponseSchema = z.object({
  id: UuidSchema,
  tenantId: UuidSchema,
  productId: UuidSchema,
  name: z.string().optional(),
  additionalPrice: z.number(),
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/**
 * Alternância de Disponibilidade (Pizzaria / KDS / Gerente de Turno)
 */
export const ProductAvailabilitySchema = z.object({
  active: z.boolean({ required_error: 'Defina o status ativo (true/false) do produto' }),
});

export const FlavorAvailabilitySchema = z.object({
  active: z.boolean({ required_error: 'Defina o status ativo (true/false) do sabor' }),
});

export const PizzaPricingModelSchema = z.enum(['highest', 'weighted_average'], {
  errorMap: () => ({
    message: 'Modelo de cálculo de preço de pizza inválido. Use "highest" ou "weighted_average".',
  }),
});
export type PizzaPricingModel = z.infer<typeof PizzaPricingModelSchema>;

export const CrustOptionSchema = z.object({
  type: CrustTypeSchema,
  name: z.string(),
  additionalPrice: NonNegativeMoneySchema.default(0),
});
export type CrustOption = z.infer<typeof CrustOptionSchema>;

/**
 * Resposta Agrupada do Cardápio Completo (Público Web Client e Mobile)
 */
export const PublicMenuCategorySchema = z.object({
  id: UuidSchema,
  name: z.string(),
  sortOrder: z.number().int(),
  products: z.array(ProductResponseSchema),
});

export const PublicMenuResponseSchema = z.object({
  tenant: z.object({
    id: UuidSchema,
    slug: z.string(),
    businessName: z.string(),
    primaryColor: z.string(),
    secondaryColor: z.string(),
    logoUrl: z.string().nullable().optional(),
    deliveryFeeBase: z.number(),
    isOpen: z.boolean(),
  }),
  categories: z.array(PublicMenuCategorySchema),
  pizzaSizes: z.array(PizzaSizeResponseSchema),
  pizzaFlavors: z.array(PizzaFlavorResponseSchema),
  crusts: z.array(CrustOptionSchema).default([]),
  pricingModel: PizzaPricingModelSchema.default('highest'),
});
