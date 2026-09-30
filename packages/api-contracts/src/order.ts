import { z } from 'zod';
import {
  OrderStatusSchema,
  PizzaSizeSchema,
  CrustTypeSchema,
  PaymentMethodSchema,
  PaymentStatusSchema,
} from './enums';

export const OrderAddressSchema = z.object({
  street: z.string().min(3),
  number: z.string().min(1),
  complement: z.string().optional(),
  neighborhood: z.string().min(2),
  city: z.string().min(2),
  state: z.string().length(2),
  zipCode: z.string().regex(/^\d{5}-?\d{3}$/, 'CEP inválido'),
  referencePoint: z.string().optional(),
  coordinates: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
    })
    .optional(),
});
export type OrderAddress = z.infer<typeof OrderAddressSchema>;

export const OrderItemCustomizationSchema = z.object({
  removedIngredientIds: z.array(z.string().uuid()).default([]),
  addedIngredientIds: z.array(z.string().uuid()).default([]),
  notes: z.string().max(250).optional(),
});
export type OrderItemCustomization = z.infer<typeof OrderItemCustomizationSchema>;

export const OrderItemSchema = z.object({
  productId: z.string().uuid(),
  productName: z.string(),
  size: PizzaSizeSchema,
  crust: CrustTypeSchema,
  unitPrice: z.number().positive(),
  quantity: z.number().int().positive(),
  customization: OrderItemCustomizationSchema.optional(),
  subtotal: z.number().positive(),
});
export type OrderItem = z.infer<typeof OrderItemSchema>;

export const CreateOrderInputSchema = z.object({
  restaurantId: z.string().uuid(),
  items: z.array(OrderItemSchema).min(1, 'O pedido deve conter pelo menos 1 item'),
  deliveryAddress: OrderAddressSchema,
  paymentMethod: PaymentMethodSchema,
  changeFor: z.number().positive().optional(),
  couponCode: z.string().optional(),
  notes: z.string().max(500).optional(),
});
export type CreateOrderInput = z.infer<typeof CreateOrderInputSchema>;

export const OrderResponseSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  customerId: z.string().uuid(),
  restaurantId: z.string().uuid(),
  status: OrderStatusSchema,
  items: z.array(OrderItemSchema),
  deliveryAddress: OrderAddressSchema,
  paymentMethod: PaymentMethodSchema,
  paymentStatus: PaymentStatusSchema,
  subtotalAmount: z.number().positive(),
  discountAmount: z.number().nonnegative().default(0),
  deliveryFee: z.number().nonnegative().default(0),
  totalAmount: z.number().positive(),
  estimatedDeliveryMinutes: z.number().int().positive().default(45),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type OrderResponse = z.infer<typeof OrderResponseSchema>;
