import { z } from 'zod';

/**
 * Mime-types aceitos para fotos e arquivos de cardápio físico (1 a 5 arquivos).
 */
export const ALLOWED_MENU_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
] as const;

export type AllowedMenuMimeType = (typeof ALLOWED_MENU_MIME_TYPES)[number];

export const MAX_MENU_FILES = 5;

/**
 * Preço específico mapeado por tamanho de pizza (ex: Broto, Média, Grande, Família)
 */
export const MenuOcrSizePriceSchema = z.object({
  size_name: z
    .string()
    .min(1, 'Nome do tamanho é obrigatório')
    .describe('Identificação do tamanho (ex: Broto, Média, Grande, Gigante, Família)'),
  price: z
    .number()
    .nonnegative('Preço deve ser maior ou igual a zero')
    .describe('Preço do sabor ou produto neste tamanho específico'),
  requires_review: z
    .boolean()
    .default(false)
    .describe('Indica se o preço estava ilegível, borrado ou ambíguo na foto'),
  review_reason: z
    .string()
    .optional()
    .describe('Motivo pelo qual este preço foi sinalizado para conferência humana'),
});
export type MenuOcrSizePrice = z.infer<typeof MenuOcrSizePriceSchema>;

/**
 * Produto extraído (sabor de pizza, bebida, sobremesa ou porção)
 */
export const MenuOcrProductSchema = z.object({
  name: z
    .string()
    .min(1, 'Nome do produto é obrigatório')
    .describe('Nome do produto ou sabor de pizza (ex: Calabresa, Margherita Verace, Coca-Cola 2L)'),
  description: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Descrição detalhada dos ingredientes ou composição (ex: Molho de tomate, muçarela, calabresa fatiada e cebola)',
    ),
  is_pizza: z
    .boolean()
    .default(false)
    .describe(
      'True se for sabor de pizza montável/fracionável; False se for bebida, sobremesa ou item avulso',
    ),
  price: z
    .number()
    .nonnegative('Preço unitário base deve ser não-negativo')
    .optional()
    .describe('Preço fixo/unitário para bebidas, sobremesas ou produtos com valor único'),
  size_prices: z
    .array(MenuOcrSizePriceSchema)
    .optional()
    .describe(
      'Mapeamento de preços por tamanho caso o cardápio exiba colunas de preços por tamanho',
    ),
  additional_price: z
    .number()
    .nonnegative('Preço adicional deve ser não-negativo')
    .default(0)
    .describe(
      'Adicional cobrado caso seja um sabor especial/nobre (ex: Camarão, Picanha, Nutella)',
    ),
  requires_review: z
    .boolean()
    .default(false)
    .describe('Marcado como true se houver qualquer dúvida visual na leitura do texto ou preço'),
  review_reason: z
    .string()
    .optional()
    .describe('Explicação detalhada da incerteza visual para orientação na conferência'),
});
export type MenuOcrProduct = z.infer<typeof MenuOcrProductSchema>;

/**
 * Categoria do cardápio agrupando produtos
 */
export const MenuOcrCategorySchema = z.object({
  name: z
    .string()
    .min(1, 'Nome da categoria é obrigatório')
    .describe(
      'Nome da categoria identificada (ex: Pizzas Tradicionais, Pizzas Especiais, Bebidas, Sobremesas)',
    ),
  description: z
    .string()
    .optional()
    .describe('Descrição opcional da categoria extraída do cardápio'),
  sort_order: z.number().int().default(0).describe('Ordem sequencial da categoria no cardápio'),
  items: z
    .array(MenuOcrProductSchema)
    .describe('Lista de produtos ou sabores pertencentes a esta categoria'),
});
export type MenuOcrCategory = z.infer<typeof MenuOcrCategorySchema>;

/**
 * Tamanhos de pizza detectados na estrutura do cardápio
 */
export const MenuOcrSizeSchema = z.object({
  name: z
    .string()
    .min(1, 'Nome do tamanho é obrigatório')
    .describe('Nome padronizado do tamanho (ex: Broto, Média, Grande, Gigante, Família)'),
  slices: z
    .number()
    .int()
    .min(1, 'Número de fatias deve ser positivo')
    .default(8)
    .describe('Número de fatias (ex: Broto: 4, Média: 6, Grande: 8, Gigante: 12)'),
  max_flavors: z
    .number()
    .int()
    .min(1, 'Máximo de sabores deve ser positivo')
    .default(2)
    .describe('Quantidade máxima de sabores permitida na montagem'),
  base_price: z
    .number()
    .nonnegative('Preço base deve ser não-negativo')
    .default(0)
    .describe('Preço base cobrado para a massa/disco deste tamanho, caso aplicável'),
  requires_review: z
    .boolean()
    .default(false)
    .describe('Indica se as informações deste tamanho exigem revisão humana'),
  review_reason: z.string().optional().describe('Motivo da revisão'),
});
export type MenuOcrSize = z.infer<typeof MenuOcrSizeSchema>;

/**
 * Bordas recheadas e opções adicionais encontradas no cardápio
 */
export const MenuOcrBorderExtraSchema = z.object({
  name: z
    .string()
    .min(1, 'Nome da borda ou adicional é obrigatório')
    .describe(
      'Nome da borda ou opcional (ex: Borda Recheada Catupiry Legítimo, Borda Cheddar, Bacon Extra)',
    ),
  category: z
    .enum(['border', 'extra', 'dough'])
    .default('border')
    .describe('Tipo do adicional: borda recheada, ingrediente adicional ou massa especial'),
  price: z
    .number()
    .nonnegative('Preço do adicional deve ser não-negativo')
    .default(0)
    .describe('Valor cobrado pelo adicional'),
  requires_review: z
    .boolean()
    .default(false)
    .describe('Indica se o valor da borda/adicional necessita de validação'),
  review_reason: z.string().optional().describe('Motivo da revisão'),
});
export type MenuOcrBorderExtra = z.infer<typeof MenuOcrBorderExtraSchema>;

/**
 * Metadados da extração e confiabilidade do OCR
 */
export const MenuOcrMetadataSchema = z.object({
  confidence_score: z
    .number()
    .min(0)
    .max(1)
    .default(0.95)
    .describe('Índice geral estimado de confiança da extração multimodal (0 a 1)'),
  warnings: z
    .array(z.string())
    .default([])
    .describe('Alertas e advertências gerados durante a leitura do cardápio'),
  detected_currency: z
    .string()
    .default('BRL')
    .describe('Moeda identificada no cardápio (ex: BRL, USD, EUR)'),
  source_files_count: z
    .number()
    .int()
    .min(1)
    .default(1)
    .describe('Quantidade de fotos ou páginas processadas'),
  total_products_detected: z
    .number()
    .int()
    .default(0)
    .describe('Total consolidado de produtos extraídos'),
  total_review_items: z
    .number()
    .int()
    .default(0)
    .describe('Total de itens que requerem conferência atenta'),
});
export type MenuOcrMetadata = z.infer<typeof MenuOcrMetadataSchema>;

/**
 * SCHEMA PRINCIPAL DE IMPORTAÇÃO DE CARDÁPIO VIA IA MULTIMODAL
 * Adere estritamente à especificação MenuImportPayloadSchema.
 */
export const MenuImportPayloadSchema = z.object({
  categories: z
    .array(MenuOcrCategorySchema)
    .min(1, 'Pelo menos uma categoria deve ser detectada')
    .describe('Categorias identificadas com seus respectivos produtos e sabores'),
  sizes: z
    .array(MenuOcrSizeSchema)
    .default([])
    .describe('Tamanhos de pizza identificados na estrutura do cardápio'),
  borders_and_extras: z
    .array(MenuOcrBorderExtraSchema)
    .default([])
    .describe('Bordas recheadas e adicionais extras com seus valores'),
  metadata: MenuOcrMetadataSchema.default({
    confidence_score: 0.95,
    warnings: [],
    detected_currency: 'BRL',
    source_files_count: 1,
    total_products_detected: 0,
    total_review_items: 0,
  }),
});

export type MenuImportPayload = z.infer<typeof MenuImportPayloadSchema>;

/**
 * Estrutura para entrada de arquivos no processador OCR
 */
export interface MenuMediaFile {
  /** Dados binários do arquivo */
  buffer?: Buffer | Uint8Array;
  /** Representação em base64 (sem prefixo data:...;base64,) */
  data?: string;
  /** Tipo MIME validado (ex: 'image/jpeg', 'application/pdf') */
  mimeType: string;
  /** Nome original do arquivo */
  filename?: string;
}
