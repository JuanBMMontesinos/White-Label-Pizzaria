/**
 * RFC 7807 - Problem Details for HTTP APIs
 * https://datatracker.ietf.org/doc/html/rfc7807
 */
export interface InvalidParamDetail {
  name: string;
  reason: string;
  code?: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  code?: string;
  invalidParams?: InvalidParamDetail[];
  stack?: string;
  timestamp: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly title: string;
  public readonly type: string;
  public readonly invalidParams?: InvalidParamDetail[];

  constructor(options: {
    message: string;
    statusCode?: number;
    code?: string;
    title?: string;
    type?: string;
    invalidParams?: InvalidParamDetail[];
  }) {
    super(options.message);
    this.name = this.constructor.name;
    this.statusCode = options.statusCode ?? 500;
    this.code = options.code ?? 'INTERNAL_SERVER_ERROR';
    this.title = options.title ?? 'Internal Server Error';
    this.type =
      options.type ??
      `https://api.pizzaria.com/errors/${this.code.toLowerCase().replace(/_/g, '-')}`;
    this.invalidParams = options.invalidParams;
    Error.captureStackTrace(this, this.constructor);
  }

  public toProblemDetails(instance?: string, includeStack = false): ProblemDetails {
    return {
      type: this.type,
      title: this.title,
      status: this.statusCode,
      detail: this.message,
      code: this.code,
      instance,
      invalidParams: this.invalidParams,
      stack: includeStack ? this.stack : undefined,
      timestamp: new Date().toISOString(),
    };
  }
}

export class BadRequestError extends AppError {
  constructor(
    message = 'A requisição possui parâmetros inválidos.',
    code = 'BAD_REQUEST',
    invalidParams?: InvalidParamDetail[],
  ) {
    super({
      message,
      statusCode: 400,
      code,
      title: 'Bad Request',
      invalidParams,
    });
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    message = 'Credenciais de autenticação ausentes ou inválidas.',
    code = 'UNAUTHORIZED',
  ) {
    super({
      message,
      statusCode: 401,
      code,
      title: 'Unauthorized',
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = 'Você não possui permissão para acessar este recurso.',
    code = 'FORBIDDEN',
  ) {
    super({
      message,
      statusCode: 403,
      code,
      title: 'Forbidden',
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'O recurso solicitado não foi encontrado.', code = 'NOT_FOUND') {
    super({
      message,
      statusCode: 404,
      code,
      title: 'Not Found',
    });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflito com o estado atual do recurso.', code = 'CONFLICT') {
    super({
      message,
      statusCode: 409,
      code,
      title: 'Conflict',
    });
  }
}

export class ValidationError extends AppError {
  constructor(
    message = 'Falha na validação dos dados de entrada.',
    invalidParams: InvalidParamDetail[] = [],
  ) {
    super({
      message,
      statusCode: 422,
      code: 'UNPROCESSABLE_ENTITY',
      title: 'Validation Error',
      invalidParams,
    });
  }
}

export class TooManyRequestsError extends AppError {
  constructor(
    message = 'Limite de requisições excedido. Tente novamente mais tarde.',
    code = 'TOO_MANY_REQUESTS',
  ) {
    super({
      message,
      statusCode: 429,
      code,
      title: 'Too Many Requests',
    });
  }
}

export class InternalServerError extends AppError {
  constructor(
    message = 'Ocorreu um erro interno inesperado no servidor.',
    code = 'INTERNAL_SERVER_ERROR',
  ) {
    super({
      message,
      statusCode: 500,
      code,
      title: 'Internal Server Error',
    });
  }
}
