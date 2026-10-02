import { z } from 'zod';

export const CreatePaymentChargeSchema = z.object({
  orderId: z.string().uuid('Identificador do pedido (orderId) deve ser um UUID válido.'),
  paymentMethod: z.enum(['pix', 'credit_card', 'debit_card', 'cash'], {
    required_error: 'Forma de pagamento é obrigatória (pix, credit_card, debit_card ou cash).',
  }),
  gateway: z.enum(['mercadopago', 'stripe', 'offline']).optional(),
  cardToken: z
    .string()
    .min(1, 'Token do cartão gerado no SDK front-end é obrigatório para pagamento com cartão.')
    .optional(),
  cardBrand: z.string().optional(),
  cardLast4: z
    .string()
    .regex(/^\d{4}$/, 'Últimos 4 dígitos do cartão devem conter exatamente 4 números.')
    .optional(),
  installments: z.number().int().min(1).max(12).optional().default(1),
  changeFor: z.number().positive('Valor para troco deve ser maior que zero.').optional(),
  payer: z
    .object({
      name: z.string().optional(),
      email: z.string().email('E-mail do pagador inválido.').optional(),
      cpf: z.string().optional(),
      phone: z.string().optional(),
    })
    .optional(),
});

export type CreatePaymentChargeInput = z.infer<typeof CreatePaymentChargeSchema>;

export const WebhookParamsSchema = z.object({
  gateway: z.enum(['mercadopago', 'stripe'], {
    required_error: 'O parâmetro de gateway (:gateway) é obrigatório na URL do webhook.',
  }),
});

export type WebhookParams = z.infer<typeof WebhookParamsSchema>;

export const SimulateFeeSchema = z.object({
  amount: z.coerce.number().positive('O valor para simulação de split deve ser positivo.'),
});

export type SimulateFeeInput = z.infer<typeof SimulateFeeSchema>;

export const OrderIdParamSchema = z.object({
  orderId: z.string().uuid('Identificador do pedido deve ser um UUID válido.'),
});

export type OrderIdParam = z.infer<typeof OrderIdParamSchema>;

export const UpdateTenantPaymentSettingsSchema = z.object({
  saasFeeType: z.enum(['fixed', 'percentage', 'hybrid']).optional(),
  saasFeeFixed: z.number().min(0, 'Taxa fixa não pode ser negativa.').optional(),
  saasFeePercent: z
    .number()
    .min(0)
    .max(1, 'Taxa percentual deve estar entre 0 e 1 (ex: 0.02 para 2%).')
    .optional(),
  mpAccessToken: z.string().nullable().optional(),
  mpPublicKey: z.string().nullable().optional(),
  stripeAccountId: z.string().nullable().optional(),
  paymentGatewayPreferred: z.enum(['mercadopago', 'stripe', 'offline']).optional(),
  gatewaySettingsJson: z.record(z.unknown()).optional(),
});

export type UpdateTenantPaymentSettingsInput = z.infer<typeof UpdateTenantPaymentSettingsSchema>;
