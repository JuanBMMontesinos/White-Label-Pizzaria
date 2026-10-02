import { z } from 'zod';

export const OrderStatusSchema = z.enum([
  'PENDING',
  'PREPARING',
  'IN_TRANSIT',
  'DELIVERED',
  'CANCELLED',
  'pending_payment',
  'received',
  'confirmed',
  'preparing',
  'ready_for_pickup',
  'in_transit',
  'delivered',
  'completed',
  'canceled',
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const UserRoleSchema = z.enum(['CUSTOMER', 'RESTAURANT_ADMIN', 'RIDER', 'SUPER_ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const PaymentMethodSchema = z.enum(['CREDIT_CARD', 'DEBIT_CARD', 'PIX', 'CASH_ON_DELIVERY']);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const PaymentStatusSchema = z.enum(['PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'REFUNDED']);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const PizzaSizeSchema = z.enum(['SMALL', 'MEDIUM', 'LARGE', 'FAMILY']);
export type PizzaSize = z.infer<typeof PizzaSizeSchema>;

export const CrustTypeSchema = z.enum([
  'TRADITIONAL',
  'THIN',
  'PAN',
  'STUFFED_CATUPIRY',
  'STUFFED_CHEDDAR',
]);
export type CrustType = z.infer<typeof CrustTypeSchema>;
