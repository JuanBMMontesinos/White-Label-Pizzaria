import { z } from 'zod';
import { sanitizedString, PhoneSchema } from './schemas/common.js';

export * from './schemas/auth.js';
export * from './types/auth.js';

/**
 * Registro de novo cliente final
 */
export const RegisterRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password: z
    .string()
    .min(8, 'Senha deve ter no mínimo 8 caracteres')
    .regex(/[A-Z]/, 'Deve conter pelo menos uma letra maiúscula')
    .regex(/[0-9]/, 'Deve conter pelo menos um número')
    .regex(/[^A-Za-z0-9]/, 'Deve conter pelo menos um caractere especial'),
  fullName: sanitizedString({ min: 2, max: 100, message: 'Nome deve ter no mínimo 2 caracteres' }),
  phone: PhoneSchema,
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
