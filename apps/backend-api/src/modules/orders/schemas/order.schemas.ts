import { z } from 'zod';
import {
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  CalculateFreightSchema,
  SimulateOrderSchema,
  OrderStatusSchema,
  UpdateOrderPrioritySchema,
  UpdateEstimatedTimeSchema,
  AssignCourierSchema,
} from '@pizzaria/api-contracts';

export {
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  CalculateFreightSchema,
  SimulateOrderSchema,
  OrderStatusSchema,
  UpdateOrderPrioritySchema,
  UpdateEstimatedTimeSchema,
  AssignCourierSchema,
};

export const OrderIdParamSchema = z.object({
  id: z.string().uuid('ID do pedido deve ser um UUID válido.'),
});
export type OrderIdParam = z.infer<typeof OrderIdParamSchema>;

export const KitchenQueueQuerySchema = z.object({
  status: OrderStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  page: z.coerce.number().int().min(1).optional().default(1),
});
export type KitchenQueueQuery = z.infer<typeof KitchenQueueQuerySchema>;

/**
 * UUIDv4 regex for Idempotency-Key header validation
 */
export const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
