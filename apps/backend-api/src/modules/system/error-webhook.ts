import { createHash } from 'node:crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { logger } from '../../lib/logger.js';

// ============================================================================
// Schemas Zod para múltiplos formatos de captura de erro
// ============================================================================

export const SentryExceptionValueSchema = z.object({
  type: z.string().optional(),
  value: z.string().optional(),
  stacktrace: z
    .object({
      frames: z
        .array(
          z.object({
            filename: z.string().optional(),
            abs_path: z.string().optional(),
            function: z.string().optional(),
            lineno: z.number().optional(),
            colno: z.number().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
});

export const SentryWebhookPayloadSchema = z.object({
  event: z
    .object({
      event_id: z.string().optional(),
      message: z.string().optional(),
      culprit: z.string().optional(),
      level: z.string().optional(),
      release: z.string().optional(),
      environment: z.string().optional(),
      exception: z
        .object({
          values: z.array(SentryExceptionValueSchema).optional(),
        })
        .optional(),
      tags: z.record(z.string()).optional(),
    })
    .optional(),
  issue: z
    .object({
      id: z.string().or(z.number()).optional(),
      title: z.string().optional(),
      culprit: z.string().optional(),
      level: z.string().optional(),
    })
    .optional(),
});

export const StructuredLogPayloadSchema = z.object({
  level: z.union([z.number(), z.string()]),
  err: z
    .object({
      type: z.string().optional(),
      name: z.string().optional(),
      message: z.string().optional(),
      stack: z.string().optional(),
      code: z.string().optional(),
      statusCode: z.number().optional(),
    })
    .optional(),
  msg: z.string().optional(),
  commitSha: z.string().optional(),
  tenantSlug: z.string().optional(),
  environment: z.string().optional(),
});

export const DirectErrorPayloadSchema = z.object({
  errorMessage: z.string().min(1, 'errorMessage é obrigatório'),
  errorType: z.string().optional(),
  stackTrace: z.string().optional(),
  sourceFile: z.string().optional(),
  lineNumber: z.number().optional(),
  commitSha: z.string().optional(),
  severity: z.enum(['FATAL', 'ERROR']).default('ERROR'),
  environment: z.string().default('production'),
  tenantSlug: z.string().optional(),
});

export type SentryWebhookPayload = z.infer<typeof SentryWebhookPayloadSchema>;
export type StructuredLogPayload = z.infer<typeof StructuredLogPayloadSchema>;
export type DirectErrorPayload = z.infer<typeof DirectErrorPayloadSchema>;

export interface NormalizedErrorEvent {
  errorMessage: string;
  errorType: string;
  stackTrace: string;
  sourceFile: string;
  lineNumber: number;
  commitSha: string;
  severity: 'FATAL' | 'ERROR';
  environment: string;
  rawOrigin: 'sentry' | 'structured_log' | 'direct';
}

export interface TriageResult {
  eligible: boolean;
  reason?: string;
}

export interface DeduplicationResult {
  isDuplicate: boolean;
  fingerprint: string;
  issueId: string;
  occurrences: number;
}

// ============================================================================
// Utilitários de Extração de Stack Trace e Origem no Monorepo
// ============================================================================

/**
 * Normaliza caminhos de arquivo absolutos ou de contêiner para o caminho relativo do monorepo.
 */
export function normalizeRepositoryFilePath(rawPath: string): string {
  let clean = rawPath.replace(/\\/g, '/');

  // Remove prefixos file:///
  if (clean.startsWith('file:///')) {
    clean = clean.replace('file:///', '');
  }

  // Encontra marcadores de monorepo: apps/ ou packages/ ou infrastructure/
  const repoMarkerMatch = clean.match(/(?:^|\/)((apps|packages|infrastructure)\/[^:]+)/);
  if (repoMarkerMatch && repoMarkerMatch[1]) {
    return repoMarkerMatch[1];
  }

  // Remove letras de drive do Windows de forma segura (ex: D:/.../apps/... -> apps/...)
  if (/^[A-Za-z]:\//.test(clean)) {
    const appsIdx = clean.indexOf('/apps/');
    const pkgsIdx = clean.indexOf('/packages/');
    const srcIdx = clean.indexOf('/src/');
    if (appsIdx !== -1) return clean.slice(appsIdx + 1);
    if (pkgsIdx !== -1) return clean.slice(pkgsIdx + 1);
    if (srcIdx !== -1) return clean.slice(srcIdx + 1);
  }

  return clean;
}

/**
 * Extrai o primeiro frame relevante do código do projeto do stack trace.
 */
export function extractSourceFileAndLine(
  stackTrace: string,
  defaultFile = 'apps/backend-api/src/server.ts',
  defaultLine = 1,
): { sourceFile: string; lineNumber: number } {
  if (!stackTrace) {
    return { sourceFile: defaultFile, lineNumber: defaultLine };
  }

  const lines = stackTrace.split('\n');
  for (const line of lines) {
    // Ignora frames internos do Node e node_modules
    if (
      line.includes('node:internal') ||
      line.includes('node_modules') ||
      line.includes('vitest') ||
      line.includes('pnpm')
    ) {
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed.startsWith('at ')) {
      continue;
    }

    let target = trimmed.slice(3).trim();
    if (target.endsWith(')')) {
      const openParen = target.lastIndexOf('(');
      if (openParen !== -1) {
        target = target.slice(openParen + 1, -1).trim();
      }
    }

    // Formatos: "path/file.ts:123:45" ou "path/file.ts:123" ou "D:/.../file.ts:123:45"
    const colonParts = target.split(':');
    if (colonParts.length >= 2) {
      // O penúltimo ou último elemento com número é a linha
      let lineNum = defaultLine;
      let rawPath = '';

      if (colonParts.length >= 3) {
        const candidateCol = parseInt(colonParts[colonParts.length - 1] ?? '', 10);
        const candidateLine = parseInt(colonParts[colonParts.length - 2] ?? '', 10);
        if (!isNaN(candidateLine) && !isNaN(candidateCol)) {
          lineNum = candidateLine;
          rawPath = colonParts.slice(0, colonParts.length - 2).join(':');
        } else if (!isNaN(candidateLine)) {
          lineNum = candidateLine;
          rawPath = colonParts.slice(0, colonParts.length - 1).join(':');
        }
      } else {
        const candidateLine = parseInt(colonParts[colonParts.length - 1] ?? '', 10);
        if (!isNaN(candidateLine)) {
          lineNum = candidateLine;
          rawPath = colonParts[0] ?? '';
        }
      }

      if (rawPath) {
        const normalizedPath = normalizeRepositoryFilePath(rawPath);
        if (
          normalizedPath.startsWith('apps/') ||
          normalizedPath.startsWith('packages/') ||
          normalizedPath.startsWith('infrastructure/')
        ) {
          return {
            sourceFile: normalizedPath,
            lineNumber: lineNum,
          };
        }
      }
    }
  }

  return { sourceFile: defaultFile, lineNumber: defaultLine };
}

// ============================================================================
// Triagem e Filtro de Infraestrutura Externa e Ruído de Cliente
// ============================================================================

/**
 * Padrões de infraestrutura externa transitória ou erros de cliente (4xx) que NÃO devem disparar self-healing
 */
const EXTERNAL_INFRA_AND_CLIENT_PATTERNS = [
  // Conexões de rede transitórias / abortadas
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
  'ClientClosedRequest',
  'AbortError',
  'ERR_STREAM_PREMATURE_CLOSE',
  'HPE_INVALID_HEADER_TOKEN',
  'fetch failed',
  'network connection lost',
  'socket hang up',
  'Client network socket disconnected',

  // Erros operacionais de cliente (RFC 7807 4xx) e validações Zod
  'BadRequestError',
  'NotFoundError',
  'UnauthorizedError',
  'ForbiddenError',
  'ConflictError',
  'ZodError',
  'Validation failed',
  'AppError 400',
  'AppError 401',
  'AppError 403',
  'AppError 404',
  'AppError 422',

  // Rate Limiting de clientes ou terceiros
  '429 Too Many Requests',
  'Rate limit exceeded',
  'RateLimitError',
];

export function triageErrorEligibility(error: NormalizedErrorEvent): TriageResult {
  // 1. Severidade obrigatória: apenas FATAL ou ERROR
  if (error.severity !== 'FATAL' && error.severity !== 'ERROR') {
    return {
      eligible: false,
      reason: `Severidade '${error.severity}' não atende ao limiar crítico (FATAL ou ERROR).`,
    };
  }

  // 2. Filtro de infraestrutura externa e falhas transitórias de cliente
  const textToScan = `${error.errorType} ${error.errorMessage} ${error.stackTrace}`.toLowerCase();
  for (const pattern of EXTERNAL_INFRA_AND_CLIENT_PATTERNS) {
    if (textToScan.includes(pattern.toLowerCase())) {
      return {
        eligible: false,
        reason: `Ignorado por política de triagem: erro classificado como infraestrutura externa transitória ou cliente ('${pattern}').`,
      };
    }
  }

  // 3. O arquivo causador deve residir dentro do monorepo (não em dependências externas)
  const isInternalCode =
    error.sourceFile.startsWith('apps/') ||
    error.sourceFile.startsWith('packages/') ||
    error.sourceFile.startsWith('infrastructure/');

  if (!isInternalCode) {
    return {
      eligible: false,
      reason: `Arquivo de origem '${error.sourceFile}' está fora do código interno do monorepo.`,
    };
  }

  return { eligible: true };
}

// ============================================================================
// Normalizador de Erros Multi-Origem
// ============================================================================

export function normalizeErrorPayload(payload: unknown): NormalizedErrorEvent | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  // 1. Tenta formato Direto
  const directParse = DirectErrorPayloadSchema.safeParse(payload);
  if (directParse.success) {
    const data = directParse.data;
    const stack =
      data.stackTrace ||
      `Error: ${data.errorMessage}\n    at ${data.sourceFile || 'apps/backend-api/src/server.ts'}:${data.lineNumber || 1}:1`;
    const location = extractSourceFileAndLine(stack, data.sourceFile, data.lineNumber);

    return {
      errorMessage: data.errorMessage,
      errorType: data.errorType || 'Error',
      stackTrace: stack,
      sourceFile: data.sourceFile
        ? normalizeRepositoryFilePath(data.sourceFile)
        : location.sourceFile,
      lineNumber: data.lineNumber || location.lineNumber,
      commitSha: data.commitSha || process.env.COMMIT_SHA || process.env.GITHUB_SHA || 'HEAD',
      severity: data.severity,
      environment: data.environment,
      rawOrigin: 'direct',
    };
  }

  // 2. Tenta formato Sentry Webhook
  const sentryParse = SentryWebhookPayloadSchema.safeParse(payload);
  if (sentryParse.success && (sentryParse.data.event || sentryParse.data.issue)) {
    const event = sentryParse.data.event;
    const issue = sentryParse.data.issue;

    const exceptionVal = event?.exception?.values?.[0];
    const errorMessage =
      exceptionVal?.value || event?.message || issue?.title || 'Unknown Sentry Error';
    const errorType = exceptionVal?.type || 'SentryException';

    // Monta stack trace sintético a partir dos frames do Sentry se disponíveis
    let syntheticStack = `${errorType}: ${errorMessage}\n`;
    let topFile = '';
    let topLine = 1;

    if (exceptionVal?.stacktrace?.frames && exceptionVal.stacktrace.frames.length > 0) {
      for (const frame of exceptionVal.stacktrace.frames) {
        const filePath = frame.filename || frame.abs_path || '';
        const line = frame.lineno || 1;
        syntheticStack += `    at ${frame.function || 'anonymous'} (${filePath}:${line}:1)\n`;
        if (filePath.includes('apps/') || filePath.includes('packages/')) {
          topFile = filePath;
          topLine = line;
        }
      }
    }

    const location = extractSourceFileAndLine(syntheticStack, topFile || undefined, topLine);
    const rawLevel = (event?.level || issue?.level || 'error').toUpperCase();
    const severity: 'FATAL' | 'ERROR' = rawLevel === 'FATAL' ? 'FATAL' : 'ERROR';

    return {
      errorMessage,
      errorType,
      stackTrace: syntheticStack,
      sourceFile: location.sourceFile,
      lineNumber: location.lineNumber,
      commitSha: event?.release || process.env.COMMIT_SHA || 'HEAD',
      severity,
      environment: event?.environment || 'production',
      rawOrigin: 'sentry',
    };
  }

  // 3. Tenta formato Pino / Structured Logs
  const structuredParse = StructuredLogPayloadSchema.safeParse(payload);
  if (structuredParse.success) {
    const data = structuredParse.data;
    const isFatal =
      data.level === 60 || (typeof data.level === 'string' && data.level.toLowerCase() === 'fatal');
    const isError =
      data.level === 50 || (typeof data.level === 'string' && data.level.toLowerCase() === 'error');

    if (!isFatal && !isError) {
      return null;
    }

    const errorMessage = data.err?.message || data.msg || 'Unknown Structured Log Error';
    const errorType = data.err?.type || data.err?.name || 'Error';
    const stackTrace =
      data.err?.stack || `${errorType}: ${errorMessage}\n    at apps/backend-api/src/server.ts:1:1`;
    const location = extractSourceFileAndLine(stackTrace);

    return {
      errorMessage,
      errorType,
      stackTrace,
      sourceFile: location.sourceFile,
      lineNumber: location.lineNumber,
      commitSha: data.commitSha || process.env.COMMIT_SHA || 'HEAD',
      severity: isFatal ? 'FATAL' : 'ERROR',
      environment: data.environment || 'production',
      rawOrigin: 'structured_log',
    };
  }

  return null;
}

// ============================================================================
// Deduplicador e Agrupador de Erros Idênticos (Cooldown / Fingerprint)
// ============================================================================

interface CacheEntry {
  firstSeen: number;
  lastSeen: number;
  occurrences: number;
  dispatched: boolean;
}

export class ErrorDeduplicator {
  private cache = new Map<string, CacheEntry>();
  private readonly cooldownMs: number;

  constructor(cooldownMinutes = 15) {
    this.cooldownMs = cooldownMinutes * 60 * 1000;
  }

  /**
   * Normaliza a mensagem para remover UUIDs, timestamps, endereços de memória e números dinâmicos
   */
  public normalizeMessage(message: string): string {
    return message
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<UUID>')
      .replace(/0x[0-9a-f]+/gi, '<HEX>')
      .replace(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/g, '<TIMESTAMP>')
      .replace(/\b\d{5,}\b/g, '<ID>')
      .trim();
  }

  /**
   * Calcula o fingerprint SHA-256 único do erro
   */
  public generateFingerprint(error: NormalizedErrorEvent): {
    fingerprint: string;
    issueId: string;
  } {
    const normalizedMsg = this.normalizeMessage(error.errorMessage);
    const key = `${error.errorType}::${normalizedMsg}::${error.sourceFile}::${error.lineNumber}`;
    const hash = createHash('sha256').update(key).digest('hex');
    const issueId = `auto-heal-${hash.slice(0, 10)}`;
    return { fingerprint: hash, issueId };
  }

  /**
   * Registra a ocorrência e verifica se deve deduplicar ou autorizar novo disparo
   */
  public process(error: NormalizedErrorEvent): DeduplicationResult {
    const { fingerprint, issueId } = this.generateFingerprint(error);
    const now = Date.now();
    const existing = this.cache.get(fingerprint);

    if (existing) {
      existing.occurrences += 1;
      existing.lastSeen = now;

      // Se ainda estiver dentro da janela de cooldown, deduplica
      if (now - existing.firstSeen < this.cooldownMs) {
        return {
          isDuplicate: true,
          fingerprint,
          issueId,
          occurrences: existing.occurrences,
        };
      }

      // Janela expirada, renova ciclo
      existing.firstSeen = now;
      existing.dispatched = true;
      return {
        isDuplicate: false,
        fingerprint,
        issueId,
        occurrences: existing.occurrences,
      };
    }

    // Primeira ocorrência
    this.cache.set(fingerprint, {
      firstSeen: now,
      lastSeen: now,
      occurrences: 1,
      dispatched: true,
    });

    return {
      isDuplicate: false,
      fingerprint,
      issueId,
      occurrences: 1,
    };
  }

  /**
   * Limpa cache (usado em testes ou manutenção)
   */
  public clear(): void {
    this.cache.clear();
  }
}

// Instância compartilhada singleton
export const errorDeduplicator = new ErrorDeduplicator(15);

// ============================================================================
// Acionamento do GitHub Actions (repository_dispatch)
// ============================================================================

export interface DispatchClientPayload {
  issueId: string;
  errorMessage: string;
  stackTrace: string;
  sourceFile: string;
  lineNumber: number;
  commitSha: string;
  severity: 'FATAL' | 'ERROR';
  occurrences: number;
  environment: string;
  timestamp: string;
}

export interface DispatchResult {
  dispatched: boolean;
  dryRun: boolean;
  status: number;
  message: string;
  payload?: DispatchClientPayload;
}

export async function triggerGitHubSelfHealDispatch(
  error: NormalizedErrorEvent,
  issueId: string,
  occurrences = 1,
  options: { dryRun?: boolean; fetchFn?: typeof fetch } = {},
): Promise<DispatchResult> {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO || 'JuanBMMontesinos/White-Label-Pizzaria';
  const isDryRun = options.dryRun ?? (!token || process.env.NODE_ENV === 'test');

  const clientPayload: DispatchClientPayload = {
    issueId,
    errorMessage: error.errorMessage,
    stackTrace: error.stackTrace,
    sourceFile: error.sourceFile,
    lineNumber: error.lineNumber,
    commitSha: error.commitSha,
    severity: error.severity,
    occurrences,
    environment: error.environment,
    timestamp: new Date().toISOString(),
  };

  if (isDryRun) {
    logger.info(
      { issueId, sourceFile: error.sourceFile, dryRun: true },
      '[Self-Healing Webhook] Simulação ativa (DRY_RUN): pipeline GitHub Actions não disparado externamente.',
    );
    return {
      dispatched: false,
      dryRun: true,
      status: 200,
      message: 'Dry-run mode: event would trigger repository_dispatch [ai-self-heal]',
      payload: clientPayload,
    };
  }

  try {
    const fetchImpl = options.fetchFn ?? fetch;
    const url = `https://api.github.com/repos/${repo}/dispatches`;

    const response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'Pizzaria-Self-Healing-Webhook',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event_type: 'ai-self-heal',
        client_payload: clientPayload,
      }),
    });

    if (response.status === 204) {
      logger.info(
        { issueId, repo, event: 'ai-self-heal' },
        '[Self-Healing Webhook] repository_dispatch acionado com sucesso no GitHub Actions.',
      );
      return {
        dispatched: true,
        dryRun: false,
        status: 204,
        message: 'Successfully triggered repository_dispatch',
        payload: clientPayload,
      };
    }

    const responseText = await response.text();
    logger.error(
      { issueId, status: response.status, body: responseText },
      '[Self-Healing Webhook] Falha ao acionar repository_dispatch no GitHub.',
    );
    return {
      dispatched: false,
      dryRun: false,
      status: response.status,
      message: `GitHub API error: ${responseText}`,
      payload: clientPayload,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.error(
      { issueId, error: errMsg },
      '[Self-Healing Webhook] Exceção de rede ao contatar GitHub API.',
    );
    return {
      dispatched: false,
      dryRun: false,
      status: 500,
      message: errMsg,
      payload: clientPayload,
    };
  }
}

// ============================================================================
// Handler HTTP Fastify
// ============================================================================

export async function handleErrorWebhook(request: FastifyRequest, reply: FastifyReply) {
  const rawBody = request.body;

  // 1. Normalização do payload
  const normalizedError = normalizeErrorPayload(rawBody);
  if (!normalizedError) {
    return reply.status(400).send({
      success: false,
      status: 'rejected',
      message:
        'Payload inválido. Envie um formato suportado (Sentry Alert, Structured Log ou Direct Exception).',
    });
  }

  // 2. Triagem e Filtragem de Infraestrutura / 4xx
  const triage = triageErrorEligibility(normalizedError);
  if (!triage.eligible) {
    logger.info(
      { errorType: normalizedError.errorType, reason: triage.reason },
      '[Self-Healing Webhook] Erro descartado pela triagem de infraestrutura.',
    );
    return reply.status(200).send({
      success: true,
      status: 'ignored',
      reason: triage.reason,
      sourceFile: normalizedError.sourceFile,
    });
  }

  // 3. Deduplicação e Agrupamento
  const dedup = errorDeduplicator.process(normalizedError);
  if (dedup.isDuplicate) {
    logger.info(
      { issueId: dedup.issueId, occurrences: dedup.occurrences },
      '[Self-Healing Webhook] Erro idêntico agrupado (janela de cooldown ativa).',
    );
    return reply.status(200).send({
      success: true,
      status: 'deduplicated',
      issueId: dedup.issueId,
      occurrences: dedup.occurrences,
      message: 'Erro idêntico em processamento ou aguardando resolução.',
    });
  }

  // 4. Disparo do GitHub Actions
  const dispatchResult = await triggerGitHubSelfHealDispatch(
    normalizedError,
    dedup.issueId,
    dedup.occurrences,
  );

  return reply.status(202).send({
    success: true,
    status: dispatchResult.dispatched ? 'dispatched' : 'accepted',
    issueId: dedup.issueId,
    sourceFile: normalizedError.sourceFile,
    lineNumber: normalizedError.lineNumber,
    occurrences: dedup.occurrences,
    dispatchResult,
  });
}
