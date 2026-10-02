import { z } from 'zod';
import { OrderStatusSchema } from './enums.js';
import { UuidSchema, sanitizedString } from './common.js';

export const KdsEventNames = ['NEW_ORDER', 'ORDER_CANCELLED', 'ORDER_PRIORITY'] as const;
export const KdsEventSchema = z.enum(KdsEventNames);
export type KdsEventName = z.infer<typeof KdsEventSchema>;

export const TrackingEventNames = [
  'STATUS_CHANGED',
  'ESTIMATED_TIME_UPDATED',
  'COURIER_ASSIGNED',
] as const;
export const TrackingEventSchema = z.enum(TrackingEventNames);
export type TrackingEventName = z.infer<typeof TrackingEventSchema>;

/**
 * Endereço simplificado para visualização operacional (KDS e Rastreio).
 * Oculta informações pessoais irrelevantes e foca na rota.
 */
export const SimplifiedAddressSchema = z.object({
  street: z.string(),
  number: z.string(),
  neighborhood: z.string(),
  complement: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
});
export type SimplifiedAddress = z.infer<typeof SimplifiedAddressSchema>;

/**
 * Item operacional transmitido para cozinha (KDS) e cliente (Rastreio).
 * Exclui deliberadamente preços unitários, subtotais e valores financeiros.
 */
export const OperationalItemSchema = z.object({
  id: z.string().optional(),
  productId: z.string().optional(),
  productName: z.string(),
  sizeName: z.string().nullable().optional(),
  quantity: z.number().int().positive(),
  notes: z.string().nullable().optional(),
  flavors: z.any().nullable().optional(),
});
export type OperationalItem = z.infer<typeof OperationalItemSchema>;

/**
 * Courier / Entregador atribuído para rastreio operacional
 */
export const CourierInfoSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  phone: z.string().nullable().optional(),
  vehicle: z.string().nullable().optional(),
});
export type CourierInfo = z.infer<typeof CourierInfoSchema>;

/**
 * Payload Seguro e Otimizado para o Canal Cozinha/KDS: tenant:{tenant_id}:kds
 * Contém apenas dados essenciais de produção culinária e entrega.
 * DADOS FINANCEIROS EXCLUÍDOS POR DESIGN.
 */
export const KdsOrderPayloadSchema = z.object({
  orderId: UuidSchema,
  orderNumber: z.string(),
  tenantId: UuidSchema,
  status: OrderStatusSchema,
  priority: z.boolean().default(false),
  priorityReason: z.string().nullable().optional(),
  customerName: z.string().nullable().optional(),
  customerNotes: z.string().nullable().optional(),
  simplifiedAddress: SimplifiedAddressSchema.nullable().optional(),
  items: z.array(OperationalItemSchema),
  cancellationReason: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type KdsOrderPayload = z.infer<typeof KdsOrderPayloadSchema>;

/**
 * Payload Seguro e Otimizado para o Canal Rastreio do Cliente: order:{order_id}:tracking
 * Permite ao cliente acompanhar em tempo real o preparo e deslocamento.
 * DADOS FINANCEIROS E DE OUTROS TENANTS EXCLUÍDOS POR DESIGN.
 */
export const ClientTrackingPayloadSchema = z.object({
  orderId: UuidSchema,
  orderNumber: z.string(),
  tenantId: UuidSchema,
  status: OrderStatusSchema,
  previousStatus: OrderStatusSchema.nullable().optional(),
  statusReason: z.string().nullable().optional(),
  customerNotes: z.string().nullable().optional(),
  simplifiedAddress: SimplifiedAddressSchema.nullable().optional(),
  items: z.array(
    z.object({
      productName: z.string(),
      quantity: z.number().int(),
      sizeName: z.string().nullable().optional(),
    }),
  ),
  estimatedDeliveryMinutes: z.number().int().nullable().optional(),
  estimatedDeliveryAt: z.string().nullable().optional(),
  courier: CourierInfoSchema.nullable().optional(),
  updatedAt: z.string(),
  timestamp: z.string(),
});
export type ClientTrackingPayload = z.infer<typeof ClientTrackingPayloadSchema>;

/**
 * Utilitários para formatação padronizada e segura de nomes de canais Supabase Realtime
 */
export function getKdsChannelName(tenantId: string): string {
  return `tenant:${tenantId}:kds`;
}

export function getTrackingChannelName(orderId: string): string {
  return `order:${orderId}:tracking`;
}

/**
 * Esquema de atualização de prioridade
 */
export const UpdateOrderPrioritySchema = z.object({
  priority: z.boolean(),
  reason: sanitizedString({
    max: 200,
    message: 'Motivo da prioridade até 200 caracteres',
  }).optional(),
});
export type UpdateOrderPriorityRequest = z.infer<typeof UpdateOrderPrioritySchema>;

/**
 * Esquema de atualização de tempo estimado
 */
export const UpdateEstimatedTimeSchema = z.object({
  estimatedMinutes: z.number().int().min(1).max(300),
});
export type UpdateEstimatedTimeRequest = z.infer<typeof UpdateEstimatedTimeSchema>;

/**
 * Esquema de atribuição de entregador
 */
export const AssignCourierSchema = z.object({
  courierId: UuidSchema.optional(),
  name: sanitizedString({ min: 2, max: 100, message: 'Nome do entregador é obrigatório' }),
  phone: sanitizedString({ max: 20 }).optional(),
  vehicle: sanitizedString({ max: 50 }).optional(),
});
export type AssignCourierRequest = z.infer<typeof AssignCourierSchema>;
