export interface SecurityAuditEvent {
  action: string;
  actorId?: string;
  actorRole?: string;
  ipAddress?: string;
  userAgent?: string;
  resourceType: string;
  resourceId?: string;
  status: 'SUCCESS' | 'FAILURE' | 'BLOCKED';
  details?: Record<string, unknown>;
  timestamp?: string;
}

/**
 * Formats a security audit log event with standardized fields for SIEM ingestion.
 */
export function formatSecurityAuditEvent(event: SecurityAuditEvent): string {
  const payload = {
    ...event,
    timestamp: event.timestamp ?? new Date().toISOString(),
    env: process.env.NODE_ENV ?? 'development',
  };

  return JSON.stringify(payload);
}

/**
 * Emits a structured security audit log to stdout for log collectors (Datadog, CloudWatch, etc.).
 */
export function logSecurityAudit(event: SecurityAuditEvent): void {
  const formatted = formatSecurityAuditEvent(event);
  if (event.status === 'FAILURE' || event.status === 'BLOCKED') {
    console.error(`[SECURITY_AUDIT] ${formatted}`);
  } else {
    console.info(`[SECURITY_AUDIT] ${formatted}`);
  }
}
