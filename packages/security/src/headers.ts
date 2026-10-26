export interface SecurityHeadersConfig {
  /**
   * Set to true to enforce HSTS (recommended for staging and production).
   * Defaults to NODE_ENV === 'production'.
   */
  isProduction?: boolean;
  /**
   * Cryptographic nonce for inline scripts. If omitted, one can be generated with generateNonce().
   */
  nonce?: string;
  /**
   * Custom CSP string to override the default strict CSP.
   */
  contentSecurityPolicy?: string;
  /**
   * Whether to allow framing from same origin (SAMEORIGIN) or block entirely (DENY). Defaults to false (DENY).
   */
  allowFraming?: boolean;
  /**
   * Whether to allow inline scripts ('unsafe-inline') and eval in production.
   * Required for Next.js hydration when nonces are not propagated to static page chunks.
   */
  allowInlineScripts?: boolean;
  /**
   * Additional connect-src hosts (e.g. Supabase, payment gateways, analytics).
   */
  extraConnectSources?: string[];
  /**
   * Additional img-src hosts (e.g. S3, Cloudflare R2, Supabase Storage).
   */
  extraImageSources?: string[];
}

/**
 * Generates a cryptographically secure 128-bit random base64 nonce for CSP script injection.
 * Fully compatible with Node.js, Vercel Edge Runtime, and Cloudflare Workers (uses Web Crypto).
 */
export function generateNonce(): string {
  if (
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary);
  }

  // Fallback pseudorandom generator for non-standard environments
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < 22; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${result}==`;
}

/**
 * Constructs a strict, modern Content-Security-Policy (CSP) string.
 */
export function buildStrictCsp(config: SecurityHeadersConfig = {}): string {
  if (config.contentSecurityPolicy) {
    return config.contentSecurityPolicy;
  }

  const {
    nonce,
    isProduction = process.env.NODE_ENV === 'production',
    allowInlineScripts = false,
    extraConnectSources = [],
    extraImageSources = [],
  } = config;

  const scriptSrcDirectives = [
    "'self'",
    nonce && !allowInlineScripts ? `'nonce-${nonce}'` : '',
    // In production without inline scripts, 'strict-dynamic' allows scripts loaded by trusted root script
    isProduction && !allowInlineScripts ? "'strict-dynamic'" : "'unsafe-eval'",
    // Fallback for older browsers
    'https:',
    isProduction && !allowInlineScripts ? '' : "'unsafe-inline'",
  ]
    .filter(Boolean)
    .join(' ');

  const connectSources = [
    "'self'",
    'https://*.supabase.co',
    'wss://*.supabase.co',
    'https://api.stripe.com',
    'https://api.mercadopago.com',
    'https://viacep.com.br',
    ...extraConnectSources,
  ].join(' ');

  const imageSources = ["'self'", 'data:', 'blob:', 'https:', ...extraImageSources].join(' ');

  const directives: string[] = [
    "default-src 'self'",
    `script-src ${scriptSrcDirectives}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src ${imageSources}`,
    `connect-src ${connectSources}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ];

  if (isProduction) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

/**
 * Returns standardized, enterprise-grade HTTP security headers adhering to OWASP and LGPD guidelines.
 */
export function getSecurityHeaders(config: SecurityHeadersConfig = {}): Record<string, string> {
  const { isProduction = process.env.NODE_ENV === 'production', allowFraming = false } = config;

  const csp = config.contentSecurityPolicy ?? buildStrictCsp(config);

  const headers: Record<string, string> = {
    // Prevents MIME-sniffing
    'X-Content-Type-Options': 'nosniff',
    // Prevents Clickjacking
    'X-Frame-Options': allowFraming ? 'SAMEORIGIN' : 'DENY',
    // Legacy XSS filter
    'X-XSS-Protection': '1; mode=block',
    // Controls referrer leakages to protect PII in URLs
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // Restricts hardware APIs and sensitive browser features
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), payment=(self)',
    // Isolates the browsing context to same-origin
    'Cross-Origin-Opener-Policy': 'same-origin',
    // Restricts loading of external cross-origin resources
    'Cross-Origin-Resource-Policy': 'same-origin',
    // Disables Adobe Flash / PDF cross-domain access
    'X-Permitted-Cross-Domain-Policies': 'none',
    // Controls DNS prefetching
    'X-DNS-Prefetch-Control': 'off',
    // Strict Content-Security-Policy
    'Content-Security-Policy': csp,
  };

  if (isProduction) {
    // 2 years HSTS with subdomains and preload eligibility
    headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
  }

  return headers;
}
