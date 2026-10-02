import pino, { LoggerOptions } from 'pino';
import { env } from '../config/env.js';

export const REDACTED_PATHS = [
  // HTTP Headers & Auth
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-supabase-auth"]',
  'headers.authorization',
  'headers.cookie',

  // Passwords and Secrets
  '*.password',
  '*.senha',
  '*.adminPassword',
  '*.secret',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.access_token',
  '*.refresh_token',

  // LGPD & Financial Sensitive Data (PII & PCI-DSS)
  '*.cpf',
  '*.tax_id',
  '*.documento',
  '*.cnpj',
  '*.cnpj_hash',
  '*.phone_hash',
  '*.creditCard',
  '*.credit_card',
  '*.cardNumber',
  '*.card_number',
  '*.cvv',
  '*.cvc',
  '*.security_code',
  '*.securityCode',
];

const pinoOptions: LoggerOptions = {
  level: env.LOG_LEVEL,
  redact: {
    paths: REDACTED_PATHS,
    censor: '[REDACTED]',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  serializers: {
    req(req) {
      return {
        id: req.id,
        method: req.method,
        url: req.url,
        hostname: req.hostname,
        remoteAddress: req.ip,
        tenantSlug: req.headers ? req.headers['x-tenant-slug'] : undefined,
      };
    },
    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
    err(err) {
      return {
        type: err.name,
        message: err.message,
        stack: env.NODE_ENV === 'production' ? undefined : err.stack,
      };
    },
  },
  ...(env.NODE_ENV === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss Z',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
};

export const logger = pino(pinoOptions);
