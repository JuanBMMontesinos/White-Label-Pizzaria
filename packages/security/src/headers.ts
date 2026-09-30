export interface SecurityHeadersConfig {
  isProduction?: boolean;
  contentSecurityPolicy?: string;
  allowFraming?: boolean;
}

/**
 * Returns standardized security headers adhering to OWASP recommendations.
 */
export function getSecurityHeaders(config: SecurityHeadersConfig = {}): Record<string, string> {
  const { isProduction = process.env.NODE_ENV === 'production', allowFraming = false } = config;

  const defaultCsp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https: blob:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': allowFraming ? 'SAMEORIGIN' : 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
    'Content-Security-Policy': config.contentSecurityPolicy ?? defaultCsp,
  };

  if (isProduction) {
    // 2 years HSTS with subdomains and preload
    headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
  }

  return headers;
}
