import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AppError, type ProblemDetails, type InvalidParamDetail } from '../lib/errors.js';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';

/**
 * Maps Zod validation issues to RFC 7807 invalidParams list
 */
function mapZodIssues(error: ZodError): InvalidParamDetail[] {
  return error.issues.map((issue) => ({
    name: issue.path.join('.'),
    reason: issue.message,
    code: issue.code,
  }));
}

/**
 * Global Fastify error handler strictly adhering to RFC 7807 (Problem Details)
 */
export function errorHandler(
  error: FastifyError | Error,
  req: FastifyRequest,
  reply: FastifyReply,
): void {
  const isProduction = env.NODE_ENV === 'production';
  const instance = req.url;

  // 1. Domain / Application Custom Errors (AppError)
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logger.error({ err: error, instance }, `[AppError ${error.statusCode}] ${error.message}`);
    } else {
      logger.warn({ err: error, instance }, `[AppError ${error.statusCode}] ${error.message}`);
    }

    const problem = error.toProblemDetails(instance, !isProduction);
    reply.status(error.statusCode).header('content-type', 'application/problem+json').send(problem);
    return;
  }

  // 2. Direct Zod Validation Errors
  if (error instanceof ZodError) {
    const invalidParams = mapZodIssues(error);
    const problem: ProblemDetails = {
      type: 'https://api.pizzaria.com/errors/validation-error',
      title: 'Validation Error',
      status: 422,
      detail:
        'Um ou mais campos da requisição falharam na validação de formato e regras de negócio.',
      code: 'VALIDATION_FAILED',
      instance,
      invalidParams,
      stack: isProduction ? undefined : error.stack,
      timestamp: new Date().toISOString(),
    };

    logger.warn({ invalidParams, instance }, '[ZodError] Erro de validação de payload');
    reply.status(422).header('content-type', 'application/problem+json').send(problem);
    return;
  }

  // 3. Fastify Schema Validation Errors
  const fastifyError = error as FastifyError;
  if (fastifyError.validation) {
    const invalidParams: InvalidParamDetail[] = fastifyError.validation.map((v) => ({
      name: v.instancePath || 'body',
      reason: v.message || 'Parâmetro inválido',
      code: v.keyword,
    }));

    const problem: ProblemDetails = {
      type: 'https://api.pizzaria.com/errors/schema-validation-error',
      title: 'Bad Request',
      status: 400,
      detail: fastifyError.message || 'Falha na validação dos parâmetros da requisição.',
      code: 'SCHEMA_VALIDATION_ERROR',
      instance,
      invalidParams,
      stack: isProduction ? undefined : fastifyError.stack,
      timestamp: new Date().toISOString(),
    };

    logger.warn({ invalidParams, instance }, '[FastifyValidation] Erro de validação de schema');
    reply.status(400).header('content-type', 'application/problem+json').send(problem);
    return;
  }

  // 4. Rate Limit Errors (@fastify/rate-limit)
  if (fastifyError.statusCode === 429) {
    const problem: ProblemDetails = {
      type: 'https://api.pizzaria.com/errors/too-many-requests',
      title: 'Too Many Requests',
      status: 429,
      detail: 'Taxa máxima de requisições por minuto excedida para este cliente.',
      code: 'RATE_LIMIT_EXCEEDED',
      instance,
      timestamp: new Date().toISOString(),
    };

    reply.status(429).header('content-type', 'application/problem+json').send(problem);
    return;
  }

  // 5. Generic Fastify HTTP Errors (e.g. 404, 400, 405)
  if (fastifyError.statusCode && fastifyError.statusCode < 500) {
    const problem: ProblemDetails = {
      type: `https://api.pizzaria.com/errors/${fastifyError.code?.toLowerCase().replace(/_/g, '-') || 'client-error'}`,
      title: fastifyError.name || 'Client Error',
      status: fastifyError.statusCode,
      detail: fastifyError.message,
      code: fastifyError.code || 'CLIENT_ERROR',
      instance,
      stack: isProduction ? undefined : fastifyError.stack,
      timestamp: new Date().toISOString(),
    };

    reply
      .status(fastifyError.statusCode)
      .header('content-type', 'application/problem+json')
      .send(problem);
    return;
  }

  // 6. Unhandled / Unexpected Server Errors (500)
  logger.error(
    {
      err: error,
      instance,
      method: req.method,
      tenantId: req.tenant?.id,
      userId: req.user?.id,
    },
    `[UnhandledException] ${error.message}`,
  );

  const problem: ProblemDetails = {
    type: 'https://api.pizzaria.com/errors/internal-server-error',
    title: 'Internal Server Error',
    status: 500,
    detail: isProduction
      ? 'Ocorreu um erro interno inesperado. A equipe técnica já foi notificada.'
      : error.message || 'Erro interno no servidor.',
    code: 'INTERNAL_SERVER_ERROR',
    instance,
    stack: isProduction ? undefined : error.stack,
    timestamp: new Date().toISOString(),
  };

  reply.status(500).header('content-type', 'application/problem+json').send(problem);
}

/**
 * 404 Not Found handler in RFC 7807 format
 */
export function notFoundHandler(req: FastifyRequest, reply: FastifyReply): void {
  const problem: ProblemDetails = {
    type: 'https://api.pizzaria.com/errors/route-not-found',
    title: 'Route Not Found',
    status: 404,
    detail: `A rota '${req.method} ${req.url}' não existe nesta API.`,
    code: 'ROUTE_NOT_FOUND',
    instance: req.url,
    timestamp: new Date().toISOString(),
  };

  reply.status(404).header('content-type', 'application/problem+json').send(problem);
}
