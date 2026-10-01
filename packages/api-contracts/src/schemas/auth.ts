import { z } from 'zod';
import { UserRoleSchema } from './enums.js';
import { sanitizedString, PhoneSchema, UuidSchema, SlugSchema } from './common.js';

/**
 * Perfil público do usuário autenticado
 */
export const UserProfileSchema = z.object({
  id: UuidSchema,
  email: z.string().email('E-mail em formato inválido'),
  fullName: sanitizedString({
    min: 2,
    max: 100,
    message: 'Nome deve ter entre 2 e 100 caracteres',
  }),
  phone: PhoneSchema.nullable().optional(),
  role: UserRoleSchema,
  tenantId: UuidSchema.nullable().optional(),
  avatarUrl: z.string().url('URL do avatar inválida').nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime().optional(),
});

/**
 * Requisição de Login com e-mail e senha
 */
export const LoginRequestSchema = z.object({
  email: z
    .string({ required_error: 'E-mail é obrigatório' })
    .trim()
    .toLowerCase()
    .email('E-mail informado é inválido'),
  password: z
    .string({ required_error: 'Senha é obrigatória' })
    .min(6, 'A senha deve conter no mínimo 6 caracteres')
    .max(128, 'A senha excede o limite de caracteres permitido'),
});

/**
 * Resposta de sucesso de autenticação (Tokens Supabase / JWT)
 */
export const AuthTokenResponseSchema = z.object({
  accessToken: z.string({ required_error: 'Access Token ausente' }),
  refreshToken: z.string({ required_error: 'Refresh Token ausente' }),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number().int().positive('Tempo de expiração deve ser positivo em segundos'),
  user: UserProfileSchema,
});

/**
 * Renovação de Token (Refresh Token)
 */
export const RefreshTokenRequestSchema = z.object({
  refreshToken: z
    .string({ required_error: 'Refresh token é obrigatório' })
    .min(10, 'Refresh token inválido'),
});

/**
 * Solicitação de recuperação de senha (envio de link/código por e-mail)
 */
export const ForgotPasswordRequestSchema = z.object({
  email: z
    .string({ required_error: 'E-mail é obrigatório' })
    .trim()
    .toLowerCase()
    .email('E-mail inválido para envio de instruções'),
});

/**
 * Redefinição de senha com token de recuperação
 */
export const ResetPasswordRequestSchema = z
  .object({
    token: z
      .string({ required_error: 'Token de redefinição é obrigatório' })
      .min(1, 'Token de recuperação não pode ser vazio'),
    password: z
      .string({ required_error: 'Nova senha é obrigatória' })
      .min(8, 'Nova senha deve ter no mínimo 8 caracteres')
      .regex(/[A-Z]/, 'Nova senha deve conter pelo menos uma letra maiúscula')
      .regex(/[0-9]/, 'Nova senha deve conter pelo menos um número')
      .regex(/[^A-Za-z0-9]/, 'Nova senha deve conter pelo menos um caractere especial'),
    confirmPassword: z.string({ required_error: 'Confirmação de senha é obrigatória' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas informadas não coincidem',
    path: ['confirmPassword'],
  });

/**
 * Atualização dos dados do perfil do usuário logado
 */
export const UpdateProfileSchema = z.object({
  fullName: sanitizedString({
    min: 2,
    max: 100,
    message: 'Nome deve ter entre 2 e 100 caracteres',
  }).optional(),
  phone: PhoneSchema.optional(),
  avatarUrl: z.string().url('URL do avatar inválida').nullable().optional(),
});

/**
 * Alternância de tenant (context switch) para operadores com múltiplos estabelecimentos
 */
export const SwitchTenantSchema = z
  .object({
    tenantId: UuidSchema.optional(),
    tenantSlug: SlugSchema.optional(),
  })
  .refine((data) => data.tenantId || data.tenantSlug, {
    message: 'Informe ao menos tenantId ou tenantSlug para alternar de loja',
  });
