import { z } from 'zod';
import {
  OrderAddressSchema,
  OrderItemInputSchema,
  CalculateFreightSchema,
  CalculateFreightResponseSchema,
  SimulateOrderSchema,
  SimulateOrderResponseSchema,
  SimulatedItemSchema,
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  OrderItemResponseSchema,
  OrderStatusHistoryItemSchema,
  OrderResponseSchema,
  OrderRealtimeStatusResponseSchema,
  KdsOrderFilterSchema,
} from '../schemas/order.js';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '../schemas/enums.js';

export type OrderAddress = z.infer<typeof OrderAddressSchema>;
export type OrderItemInput = z.infer<typeof OrderItemInputSchema>;
export type CalculateFreightRequest = z.infer<typeof CalculateFreightSchema>;
export type CalculateFreightResponse = z.infer<typeof CalculateFreightResponseSchema>;
export type SimulateOrderRequest = z.infer<typeof SimulateOrderSchema>;
export type SimulateOrderResponse = z.infer<typeof SimulateOrderResponseSchema>;
export type SimulatedItem = z.infer<typeof SimulatedItemSchema>;
export type CreateOrderRequest = z.infer<typeof CreateOrderSchema>;
export type UpdateOrderStatusRequest = z.infer<typeof UpdateOrderStatusSchema>;
export type OrderItemResponse = z.infer<typeof OrderItemResponseSchema>;
export type OrderStatusHistoryItem = z.infer<typeof OrderStatusHistoryItemSchema>;
export type OrderResponse = z.infer<typeof OrderResponseSchema>;
export type OrderRealtimeStatusResponse = z.infer<typeof OrderRealtimeStatusResponseSchema>;
export type KdsOrderFilter = z.infer<typeof KdsOrderFilterSchema>;

export interface CreateOrderResponse {
  order: OrderResponse;
  paymentAction?: {
    type: 'pix_qrcode' | 'redirect_url' | 'manual_settlement';
    pixQrCode?: string;
    pixCopiaECola?: string;
    expiresAt?: string;
  };
}

export interface UpdateOrderStatusResponse {
  orderId: string;
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  updatedAt: string;
}

export type { OrderStatus, PaymentMethod, PaymentStatus };
