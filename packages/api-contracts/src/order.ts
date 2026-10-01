import { CreateOrderSchema, OrderItemInputSchema } from './schemas/order.js';
import { CreateOrderRequest, OrderItemInput } from './types/order.js';

export * from './schemas/order.js';
export * from './types/order.js';

// Aliases para compatibilidade reversa
export const CreateOrderInputSchema = CreateOrderSchema;
export type CreateOrderInput = CreateOrderRequest;

export const OrderItemSchema = OrderItemInputSchema;
export type OrderItem = OrderItemInput;
