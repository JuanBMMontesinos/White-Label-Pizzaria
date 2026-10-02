import { z } from 'zod';
import { OrderStatusSchema, PaymentMethodSchema, PaymentStatusSchema } from './enums.js';
import {
  sanitizedString,
  CepSchema,
  UuidSchema,
  PositiveMoneySchema,
  NonNegativeMoneySchema,
  PaginationQuerySchema,
} from './common.js';

/**
 * Endereço de entrega sanitizado e validado
 */
export const OrderAddressSchema = z.object({
  street: sanitizedString({
    min: 3,
    max: 120,
    message: 'Nome da rua/logradouro deve ter entre 3 e 120 caracteres',
  }),
  number: sanitizedString({
    min: 1,
    max: 20,
    message: 'Número do endereço deve ter entre 1 e 20 caracteres',
  }),
  complement: sanitizedString({
    max: 60,
    message: 'Complemento não pode exceder 60 caracteres (ex: Apto 42, Bloco C)',
  }).optional(),
  neighborhood: sanitizedString({
    min: 2,
    max: 80,
    message: 'Bairro deve ter entre 2 e 80 caracteres',
  }),
  city: sanitizedString({
    min: 2,
    max: 80,
    message: 'Cidade deve ter entre 2 e 80 caracteres',
  }),
  state: z
    .string({ required_error: 'Estado (UF) é obrigatório' })
    .trim()
    .toUpperCase()
    .length(2, 'Estado deve conter a sigla de 2 caracteres da UF (ex: SP, RJ, MG)'),
  zipCode: CepSchema,
  referencePoint: sanitizedString({
    max: 150,
    message: 'Ponto de referência não pode exceder 150 caracteres',
  }).optional(),
  coordinates: z
    .object({
      latitude: z.number().min(-90).max(90, 'Latitude inválida'),
      longitude: z.number().min(-180).max(180, 'Longitude inválida'),
    })
    .optional(),
});

/**
 * Item individual no fluxo de submissão do pedido
 */
export const OrderItemInputSchema = z
  .object({
    productId: UuidSchema.describe('ID do produto'),
    sizeId: UuidSchema.optional().describe('ID do tamanho selecionado (obrigatório para pizzas)'),
    flavorIds: z
      .array(UuidSchema)
      .max(6, 'Uma pizza suporta no máximo 6 divisões de sabor')
      .optional()
      .describe('IDs dos sabores selecionados para a composição da pizza'),
    quantity: z
      .number({ required_error: 'Quantidade é obrigatória' })
      .int('Quantidade deve ser um número inteiro')
      .min(1, 'Quantidade mínima é 1 item')
      .max(50, 'Quantidade máxima permitida por item é 50 unidades'),
    notes: sanitizedString({
      max: 200,
      message: 'Observações do item não podem exceder 200 caracteres (ex: sem cebola, bem assada)',
    }).optional(),
  })
  .refine(
    (item) => {
      // Se tiver sabores definidos, precisa ter tamanho selecionado
      if (item.flavorIds && item.flavorIds.length > 0 && !item.sizeId) {
        return false;
      }
      return true;
    },
    {
      message: 'Para pizzas com múltiplos sabores, é obrigatório selecionar o tamanho.',
      path: ['sizeId'],
    },
  );

/**
 * Cálculo de Frete e Estimativa de Entrega
 */
export const CalculateFreightSchema = z.object({
  zipCode: CepSchema,
  street: sanitizedString({ min: 2, max: 120 }).optional(),
  number: sanitizedString({ max: 20 }).optional(),
  neighborhood: sanitizedString({ max: 80 }).optional(),
  city: sanitizedString({ max: 80 }).optional(),
  coordinates: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .optional(),
});

export const CalculateFreightResponseSchema = z.object({
  deliveryFee: NonNegativeMoneySchema,
  estimatedMinutes: z.number().int().positive('Tempo estimado em minutos deve ser positivo'),
  available: z.boolean().describe('Indica se o CEP está dentro da área de entrega do tenant'),
  distanceKm: z.number().nonnegative().optional(),
  message: z.string().optional(),
});

/**
 * Simulação de Pedido (Checkout Preview)
 */
export const SimulateOrderSchema = z.object({
  items: z
    .array(OrderItemInputSchema)
    .min(1, 'A simulação requer ao menos 1 item selecionado')
    .max(50, 'Máximo de 50 itens por pedido'),
  deliveryAddress: OrderAddressSchema.optional(),
  couponCode: sanitizedString({ max: 30 })
    .transform((val) => val.toUpperCase())
    .optional(),
});

export const SimulatedItemSchema = z.object({
  productId: UuidSchema,
  productName: z.string(),
  sizeName: z.string().optional(),
  selectedFlavors: z.array(z.string()).optional(),
  quantity: z.number().int(),
  unitPrice: z.number(),
  subtotal: z.number(),
});

export const SimulateOrderResponseSchema = z.object({
  items: z.array(SimulatedItemSchema),
  subtotalAmount: PositiveMoneySchema,
  discountAmount: NonNegativeMoneySchema,
  deliveryFee: NonNegativeMoneySchema,
  totalAmount: PositiveMoneySchema,
  estimatedDeliveryMinutes: z.number().int().positive(),
  couponApplied: z.boolean(),
  couponDiscountPercentage: z.number().min(0).max(100).optional(),
});

/**
 * Submissão de Pedido com Idempotency Key (CreateOrderSchema)
 */
export const CreateOrderSchema = z
  .object({
    items: z
      .array(OrderItemInputSchema)
      .min(1, 'O pedido deve conter pelo menos 1 item')
      .max(50, 'O pedido pode conter no máximo 50 itens'),
    deliveryAddress: OrderAddressSchema,
    paymentMethod: PaymentMethodSchema,
    changeFor: PositiveMoneySchema.optional().describe(
      'Troco para quanto em caso de pagamento em dinheiro (cash)',
    ),
    couponCode: sanitizedString({ max: 30 })
      .transform((val) => val.toUpperCase())
      .optional(),
    customerNotes: sanitizedString({
      max: 500,
      message: 'Observações gerais do pedido não podem exceder 500 caracteres',
    }).optional(),
    customerName: sanitizedString({ min: 2, max: 100 }).optional(),
    customerPhone: sanitizedString({ min: 8, max: 20 }).optional(),
  })
  .refine(
    (data) => {
      // Se pagamento em dinheiro e informou troco, changeFor deve ser preenchido coerentemente
      if (data.paymentMethod !== 'cash' && data.changeFor !== undefined) {
        return false;
      }
      return true;
    },
    {
      message: 'Troco só pode ser especificado para pagamentos em dinheiro (cash).',
      path: ['changeFor'],
    },
  );

/**
 * Atualização do Status do Pedido (KDS / Caixa / Atendente)
 */
export const UpdateOrderStatusSchema = z
  .object({
    status: OrderStatusSchema,
    reason: sanitizedString({
      min: 3,
      max: 255,
      message: 'Motivo deve conter entre 3 e 255 caracteres',
    }).optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'canceled' && (!data.reason || data.reason.trim().length === 0)) {
        return false;
      }
      return true;
    },
    {
      message: 'É obrigatório informar o motivo detalhado para cancelamento do pedido.',
      path: ['reason'],
    },
  );

/**
 * Respostas de Pedidos e Acompanhamento em Tempo Real
 */
export const OrderItemResponseSchema = z.object({
  id: UuidSchema,
  orderId: UuidSchema,
  productId: UuidSchema,
  productName: z.string(),
  sizeId: UuidSchema.nullable().optional(),
  sizeName: z.string().nullable().optional(),
  flavorsJson: z.any().nullable().optional(),
  quantity: z.number().int(),
  unitPrice: z.number(),
  subtotal: z.number(),
});

export const OrderStatusHistoryItemSchema = z.object({
  id: UuidSchema.optional(),
  orderId: UuidSchema,
  fromStatus: OrderStatusSchema.nullable(),
  toStatus: OrderStatusSchema,
  changedBy: UuidSchema.nullable().optional(),
  reason: z.string().nullable().optional(),
  createdAt: z.string(),
});

export const OrderResponseSchema = z.object({
  id: UuidSchema,
  tenantId: UuidSchema,
  customerProfileId: UuidSchema.nullable().optional(),
  customerName: z.string().nullable().optional(),
  customerPhone: z.string().nullable().optional(),
  customerNotes: z.string().nullable().optional(),
  status: OrderStatusSchema,
  totalAmount: z.number(),
  deliveryFee: z.number(),
  paymentMethod: PaymentMethodSchema,
  paymentStatus: PaymentStatusSchema,
  deliveryAddress: OrderAddressSchema,
  items: z.array(OrderItemResponseSchema),
  statusHistory: z.array(OrderStatusHistoryItemSchema).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const OrderRealtimeStatusResponseSchema = z.object({
  id: UuidSchema,
  status: OrderStatusSchema,
  estimatedDeliveryMinutes: z.number().int().optional(),
  lastUpdated: z.string().datetime(),
  statusHistory: z.array(OrderStatusHistoryItemSchema),
});

/**
 * Filtro de Fila KDS e Pedidos da Pizzaria
 */
export const KdsOrderFilterSchema = PaginationQuerySchema.extend({
  status: OrderStatusSchema.optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});
