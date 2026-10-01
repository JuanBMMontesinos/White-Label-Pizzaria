import { z } from 'zod';

/**
 * Expressão regular para sanitização preventiva contra XSS e injeção de código HTML/JavaScript.
 * Rejeita tags HTML (<tag>, </tag>), pseudoprotocolos (javascript:, data:, vbscript:) e manipuladores inline (onload=, onerror=).
 */
export const noHtmlOrScriptRegex = /<[^>]*>|javascript:|data:\s*text\/html|vbscript:|on\w+\s*=/i;

/**
 * Cria um schema de string com sanitização rigorosa contra HTML/scripts e aparagem de espaços em branco (trim).
 */
export const sanitizedString = (options?: { min?: number; max?: number; message?: string }) => {
  let schema = z
    .string({
      required_error: options?.message || 'Campo obrigatório',
      invalid_type_error: 'Valor deve ser um texto',
    })
    .trim();

  if (options?.min !== undefined) {
    schema = schema.min(
      options.min,
      options.message || `O campo deve ter no mínimo ${options.min} caracteres.`,
    );
  }

  if (options?.max !== undefined) {
    schema = schema.max(
      options.max,
      options.message || `O campo deve ter no máximo ${options.max} caracteres.`,
    );
  }

  return schema.refine((val) => !noHtmlOrScriptRegex.test(val), {
    message: 'Não é permitido o uso de tags HTML, scripts ou manipuladores de eventos.',
  });
};

/**
 * Expressão regular para validação de CEP brasileiro (formatado ou apenas dígitos).
 */
export const cepRegex = /^\d{5}-?\d{3}$/;

export const CepSchema = z
  .string({ required_error: 'CEP é obrigatório' })
  .trim()
  .regex(cepRegex, 'CEP deve estar no formato 00000-000 ou 00000000')
  .transform((val) => val.replace(/\D/g, ''));

/**
 * Algoritmo oficial de validação de dígitos verificadores de CNPJ brasileiro (Módulo 11).
 */
export function isValidCNPJ(cnpjInput: string): boolean {
  const cnpj = cnpjInput.replace(/\D/g, '');
  if (cnpj.length !== 14) return false;

  // Rejeita sequências de dígitos idênticos conhecidas
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  // Validação do 1º dígito verificador
  let tamanho = cnpj.length - 2;
  let numeros = cnpj.substring(0, tamanho);
  const digitos = cnpj.substring(tamanho);
  let soma = 0;
  let pos = tamanho - 7;

  for (let i = tamanho; i >= 1; i--) {
    soma += Number(numeros.charAt(tamanho - i)) * pos--;
    if (pos < 2) pos = 9;
  }

  let resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (resultado !== Number(digitos.charAt(0))) return false;

  // Validação do 2º dígito verificador
  tamanho = tamanho + 1;
  numeros = cnpj.substring(0, tamanho);
  soma = 0;
  pos = tamanho - 7;

  for (let i = tamanho; i >= 1; i--) {
    soma += Number(numeros.charAt(tamanho - i)) * pos--;
    if (pos < 2) pos = 9;
  }

  resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (resultado !== Number(digitos.charAt(1))) return false;

  return true;
}

export const cnpjRegex = /^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/;

export const CnpjSchema = z
  .string({ required_error: 'CNPJ é obrigatório' })
  .trim()
  .regex(cnpjRegex, 'CNPJ deve estar no formato 00.000.000/0000-00 ou 14 dígitos numéricos')
  .refine(isValidCNPJ, { message: 'CNPJ inválido (dígitos verificadores incorretos)' })
  .transform((val) => val.replace(/\D/g, ''));

/**
 * Expressão regular linear e segura contra ReDoS para telefone com DDD brasileiro ou internacional (+55...).
 */
export const phoneRegex = /^\+?[0-9\s().-]{8,20}$/;

export const PhoneSchema = z
  .string({ required_error: 'Telefone é obrigatório' })
  .trim()
  .regex(phoneRegex, 'Número de telefone contém caracteres inválidos. Ex: +55 (11) 98765-4321')
  .refine(
    (val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    },
    { message: 'Número de telefone deve conter entre 10 e 15 dígitos numéricos.' },
  );

/**
 * Expressão regular linear e segura contra ReDoS para slugs (letras minúsculas, números e hífens).
 */
export const slugRegex = /^[a-z0-9-]+$/;

export const SlugSchema = z
  .string({ required_error: 'Slug é obrigatório' })
  .trim()
  .toLowerCase()
  .min(2, 'Slug deve ter pelo menos 2 caracteres')
  .max(60, 'Slug deve ter no máximo 60 caracteres')
  .regex(slugRegex, 'Slug deve conter apenas letras minúsculas, números e hífens')
  .refine((val) => !val.startsWith('-') && !val.endsWith('-') && !val.includes('--'), {
    message: 'Slug não pode iniciar, terminar com hífen ou conter hífens consecutivos',
  });

/**
 * Expressão regular para cores hexadecimais (#RGB ou #RRGGBB).
 */
export const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

export const HexColorSchema = z
  .string({ required_error: 'Cor hexadecimal é obrigatória' })
  .trim()
  .regex(hexColorRegex, 'A cor deve estar em formato hexadecimal válido (ex: #E11D48 ou #FFF)');

/**
 * Identificador UUID v4 universal.
 */
export const UuidSchema = z
  .string({ required_error: 'ID é obrigatório' })
  .uuid('Identificador deve ser um UUID v4 válido');

/**
 * Valores monetários estritos.
 */
export const PositiveMoneySchema = z
  .number({
    required_error: 'Valor monetário é obrigatório',
    invalid_type_error: 'Valor deve ser numérico',
  })
  .positive('O valor monetário deve ser maior que zero')
  .max(99999.99, 'Valor monetário excede o limite máximo permitido');

export const NonNegativeMoneySchema = z
  .number({
    required_error: 'Valor monetário é obrigatório',
    invalid_type_error: 'Valor deve ser numérico',
  })
  .nonnegative('O valor monetário não pode ser negativo')
  .max(99999.99, 'Valor monetário excede o limite máximo permitido');

/**
 * RFC 7807 Problem Details Schemas
 */
export const InvalidParamSchema = z.object({
  name: z.string().describe('Nome da propriedade ou parâmetro com erro'),
  reason: z.string().describe('Descrição clara do motivo da invalidação'),
});

export const ProblemDetailsSchema = z.object({
  type: z
    .string()
    .url()
    .describe(
      'URI que identifica o tipo de erro segundo RFC 7807 (ex: https://api.pizzaria.com/errors/validation)',
    ),
  title: z.string().describe('Resumo legível e curto sobre o problema ocorrido'),
  status: z
    .number()
    .int()
    .min(100)
    .max(599)
    .describe('Código de status HTTP da resposta (ex: 400, 404, 422)'),
  detail: z
    .string()
    .describe('Explicação detalhada humana específica para esta ocorrência do erro'),
  instance: z.string().describe('Caminho ou URI relativo da requisição onde o erro aconteceu'),
  code: z
    .string()
    .describe('Código de máquina do erro para consumo programático do frontend/mobile'),
  invalidParams: z
    .array(InvalidParamSchema)
    .optional()
    .describe('Lista detalhada de violações nos campos enviados na requisição'),
  timestamp: z
    .string()
    .datetime()
    .describe('Data e hora no formato ISO-8601 da ocorrência do erro'),
});

/**
 * Cabeçalhos HTTP padronizados
 */
export const IdempotencyKeyHeaderSchema = z
  .string({ required_error: 'Cabeçalho X-Idempotency-Key é obrigatório para operações mutáveis' })
  .uuid('X-Idempotency-Key deve ser um UUID v4 válido');

export const TenantSlugHeaderSchema = SlugSchema.describe(
  'Slug do tenant para identificação de contexto multi-tenant',
);

/**
 * Esquema de Paginação Padrão
 */
export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Página mínima é 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limite mínimo é 1')
    .max(100, 'Limite máximo é 100')
    .default(20),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const PaginatedMetaSchema = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  totalCount: z.number().int(),
  totalPages: z.number().int(),
  hasNextPage: z.boolean(),
  hasPrevPage: z.boolean(),
});
