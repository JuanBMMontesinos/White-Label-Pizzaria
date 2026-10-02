import { z } from 'zod';

/**
 * Papéis de usuário (RBAC) - 100% alinhado com o PostgreSQL enum `user_role`
 */
export const UserRoleSchema = z.enum(
  ['superadmin', 'tenant_admin', 'kitchen', 'attendant', 'courier', 'customer'],
  {
    errorMap: () => ({
      message:
        'Papel inválido. Deve ser: superadmin, tenant_admin, kitchen, attendant, courier ou customer.',
    }),
  },
);
export type UserRole = z.infer<typeof UserRoleSchema>;

/**
 * Ciclo de vida do pedido - 100% alinhado com o PostgreSQL enum `order_status`
 */
export const OrderStatusSchema = z.enum(
  [
    'pending_payment',
    'received',
    'confirmed',
    'preparing',
    'ready_for_pickup',
    'in_transit',
    'delivered',
    'completed',
    'canceled',
  ],
  {
    errorMap: () => ({
      message:
        'Status do pedido inválido. Deve ser: pending_payment, received, confirmed, preparing, ready_for_pickup, in_transit, delivered, completed ou canceled.',
    }),
  },
);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

/**
 * Formas de pagamento suportadas - 100% alinhado com o PostgreSQL enum `payment_method`
 */
export const PaymentMethodSchema = z.enum(['credit_card', 'debit_card', 'pix', 'cash'], {
  errorMap: () => ({
    message: 'Forma de pagamento inválida. Opções: credit_card, debit_card, pix ou cash.',
  }),
});
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

/**
 * Situação do pagamento - 100% alinhado com o PostgreSQL enum `payment_status`
 */
export const PaymentStatusSchema = z.enum(['pending', 'authorized', 'paid', 'failed', 'refunded'], {
  errorMap: () => ({
    message: 'Status do pagamento inválido. Opções: pending, authorized, paid, failed ou refunded.',
  }),
});
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

/**
 * Tamanhos de pizza padronizados
 */
export const PizzaSizeSchema = z.enum(
  ['broto', 'media', 'grande', 'gigante', 'small', 'medium', 'large', 'family'],
  {
    errorMap: () => ({
      message: 'Tamanho de pizza inválido.',
    }),
  },
);
export type PizzaSize = z.infer<typeof PizzaSizeSchema>;

/**
 * Tipos de massa e borda
 */
export const CrustTypeSchema = z.enum(
  ['traditional', 'thin', 'pan', 'stuffed_catupiry', 'stuffed_cheddar', 'stuffed_chocolate'],
  {
    errorMap: () => ({
      message: 'Tipo de borda/massa inválido.',
    }),
  },
);
export type CrustType = z.infer<typeof CrustTypeSchema>;

/**
 * Planos SaaS White-Label
 */
export const TenantPlanSchema = z.enum(['starter', 'pro', 'enterprise'], {
  errorMap: () => ({
    message: 'Plano do tenant inválido. Deve ser starter, pro ou enterprise.',
  }),
});
export type TenantPlan = z.infer<typeof TenantPlanSchema>;
