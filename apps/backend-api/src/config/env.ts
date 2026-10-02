import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';

// Load .env.local first if available, fallback to .env
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
// Also attempt monorepo root .env.local
dotenv.config({ path: path.resolve(process.cwd(), '../../.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3333),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  // Supabase Configuration
  SUPABASE_URL: z.string().url('SUPABASE_URL deve ser uma URL válida'),
  SUPABASE_ANON_KEY: z.string().min(1, 'SUPABASE_ANON_KEY é obrigatória'),
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(1, 'SUPABASE_SERVICE_ROLE_KEY é obrigatória para o backend'),

  // Auth & Security
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET deve ter no mínimo 32 caracteres para segurança criptográfica')
    .default('super_secret_jwt_random_token_min_32_characters_long'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:3001,http://localhost:3002'),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_TIME_WINDOW_MS: z.coerce.number().int().positive().default(60000),

  // Redis (opcional, com fallback para memória local)
  REDIS_URL: z.string().url().optional().or(z.literal('')),

  // Payment Gateways & Webhooks
  PAYMENT_WEBHOOK_SECRET: z.string().default('whsec_dummy_webhook_secret_key'),
  MERCADO_PAGO_ACCESS_TOKEN: z.string().optional().default(''),
  MERCADO_PAGO_WEBHOOK_SECRET: z.string().default('mp_whsec_dummy_secret_key'),
  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().default('whsec_stripe_dummy_secret_key'),
  PLATFORM_ENCRYPTION_KEY: z
    .string()
    .min(32, 'PLATFORM_ENCRYPTION_KEY deve ter no mínimo 32 caracteres')
    .default('aes_platform_encryption_key_32c!'),
});

export type Env = z.infer<typeof EnvSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = EnvSchema.safeParse(process.env);

  if (!parsed.success) {
    const formattedErrors = parsed.error.issues
      .map((issue) => ` - [${issue.path.join('.')}] ${issue.message}`)
      .join('\n');

    console.error(
      `\x1b[31m[Config Error] Falha crítica na validação das variáveis de ambiente:\n${formattedErrors}\x1b[0m`,
    );

    if (process.env.NODE_ENV !== 'test') {
      process.exit(1);
    }
    throw new Error(`Configuração inválida de ambiente:\n${formattedErrors}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export const env = getEnv();
