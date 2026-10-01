/**
 * Input sanitization, XSS mitigation, and SQL/NoSQL Injection prevention utilities.
 */

export interface SanitizeOptions {
  /**
   * Escape HTML special characters (&, <, >, ", ', /). Defaults to true.
   */
  escapeHtml?: boolean;
  /**
   * Strip non-printable ASCII control characters and null bytes. Defaults to true.
   */
  stripControlChars?: boolean;
  /**
   * Strip dangerous HTML tags and inline attributes like <script>, <iframe>, onclick. Defaults to true.
   */
  stripDangerousTags?: boolean;
  /**
   * Normalize unicode characters to NFKC form. Defaults to true.
   */
  normalizeUnicode?: boolean;
  /**
   * Trim surrounding whitespace. Defaults to true.
   */
  trim?: boolean;
  /**
   * Maximum allowed string length (truncates if exceeded).
   */
  maxLength?: number;
}

const HTML_ESCAPE_MAP = new Map<string, string>([
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ['"', '&quot;'],
  ["'", '&#x27;'],
  ['/', '&#x2F;'],
  ['`', '&#x60;'],
]);

/**
 * Escapes HTML special characters to prevent cross-site scripting (XSS).
 */
export function escapeHtml(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input.replace(/[&<>"'/`]/g, (match) => HTML_ESCAPE_MAP.get(match) ?? match);
}

/**
 * Strips dangerous ASCII control characters and null bytes (\0).
 * Preserves safe whitespace (\t, \n, \r).
 */
export function stripControlCharacters(input: string): string {
  if (!input || typeof input !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

/**
 * Regular expressions detecting common XSS attack patterns.
 */
const XSS_PATTERNS = [
  /<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi,
  /<\s*(iframe|object|embed|applet|meta|link|style|base|form)[^>]*>/gi,
  /(javascript|vbscript|data\s*:\s*text\/html)\s*:/gi,
  /on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, // onerror=, onload=, onclick=
  /expression\s*\(|alert\s*\(|confirm\s*\(|prompt\s*\(|document\.cookie/gi,
];

/**
 * Regular expressions detecting typical SQL Injection syntax.
 */
const SQLI_PATTERNS = [
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|EXEC|UNION|TRUNCATE)\b\s+)/gi,
  /(--|#|\/\*|\*\/)/g, // SQL comments
  /(\bOR\b\s+['"\d\w]+(\s*=\s*['"\d\w]+|IS\s+NOT\s+NULL))/gi, // OR '1'='1', OR 1=1
  /(\bUNION\s+ALL\s+SELECT\b|\bUNION\s+SELECT\b)/gi,
  /(\bWAITFOR\s+DELAY\b)/gi,
  /(;\s*(DROP|ALTER|DELETE|UPDATE|TRUNCATE)\b)/gi,
];

/**
 * Tests whether a string contains Cross-Site Scripting (XSS) vectors.
 */
export function detectXss(input: string): boolean {
  if (!input || typeof input !== 'string') return false;
  return XSS_PATTERNS.some((pattern) => pattern.test(input));
}

/**
 * Tests whether a string contains SQL Injection patterns.
 */
export function detectSqlInjection(input: string): boolean {
  if (!input || typeof input !== 'string') return false;
  return SQLI_PATTERNS.some((pattern) => pattern.test(input));
}

/**
 * Tests whether an input contains NoSQL injection vectors (e.g. keys starting with $ or containing dots).
 */
export function detectNoSqlInjection(input: unknown): boolean {
  if (input === null || typeof input !== 'object') {
    return false;
  }

  if (Array.isArray(input)) {
    return input.some((item) => detectNoSqlInjection(item));
  }

  for (const [key, value] of Object.entries(input)) {
    // MongoDB / NoSQL query operators like $gt, $ne, $where, $regex
    if (key.startsWith('$') || key.includes('.')) {
      return true;
    }
    if (typeof value === 'object' && value !== null) {
      if (detectNoSqlInjection(value)) return true;
    }
  }

  return false;
}

/**
 * Deep sanitization of a string: strips control chars, removes script/event tags,
 * normalizes Unicode, optionally escapes HTML and enforces max length.
 */
export function sanitizeString(input: string, options: SanitizeOptions = {}): string {
  if (!input || typeof input !== 'string') return '';

  const {
    escapeHtml: shouldEscape = true,
    stripControlChars = true,
    stripDangerousTags = true,
    normalizeUnicode = true,
    trim = true,
    maxLength,
  } = options;

  let sanitized = input;

  // 1. Unicode normalization (NFKC decomposes compatibility and canonical equivalents)
  if (normalizeUnicode) {
    sanitized = sanitized.normalize('NFKC');
  }

  // 2. Strip control characters
  if (stripControlChars) {
    sanitized = stripControlCharacters(sanitized);
  }

  // 3. Strip dangerous tags & event handlers
  if (stripDangerousTags) {
    // Remove script tags and contents
    sanitized = sanitized.replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '');
    // Remove iframe/object/embed/form tags
    sanitized = sanitized.replace(
      /<\s*\/?\s*(iframe|object|embed|applet|meta|link|style|base|form)[^>]*>/gi,
      '',
    );
    // Remove javascript:/vbscript: URIs
    sanitized = sanitized.replace(/(javascript|vbscript|data\s*:\s*text\/html)\s*:[^\s"'>]*/gi, '');
    // Remove inline JS event handlers (onload, onerror, onclick, etc.)
    sanitized = sanitized.replace(/\s+on\w+\s*=\s*(["'][^"']*["']|[^\s>]+)/gi, '');
  }

  // 4. HTML Entity escaping
  if (shouldEscape) {
    sanitized = escapeHtml(sanitized);
  }

  // 5. Trim
  if (trim) {
    sanitized = sanitized.trim();
  }

  // 6. Max length truncation
  if (maxLength !== undefined && maxLength > 0 && sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
  }

  return sanitized;
}

/**
 * Deep recursive sanitization of arbitrary JavaScript objects/arrays.
 * - Protects against Prototype Pollution (__proto__, constructor, prototype)
 * - Strips or neutralizes NoSQL operator keys ($gt, $ne, $where)
 * - Sanitizes all string values against XSS and control characters
 */
export function sanitizeObject<T>(input: T, options: SanitizeOptions = {}): T {
  if (input === null || input === undefined) {
    return input;
  }

  if (typeof input === 'string') {
    return sanitizeString(input, options) as unknown as T;
  }

  if (typeof input !== 'object') {
    return input;
  }

  if (Array.isArray(input)) {
    return input.map((item) => sanitizeObject(item, options)) as unknown as T;
  }

  if (input instanceof Date || input instanceof RegExp) {
    return input;
  }

  const sanitizedEntries: [string, unknown][] = [];

  for (const [key, value] of Object.entries(input)) {
    // Prototype Pollution defense
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }

    // NoSQL Injection defense: reject or strip keys starting with '$'
    if (key.startsWith('$')) {
      continue;
    }

    const cleanKey = key.replace(/\./g, '_');
    let sanitizedValue: unknown = value;

    if (typeof value === 'string') {
      sanitizedValue = sanitizeString(value, options);
    } else if (typeof value === 'object' && value !== null) {
      sanitizedValue = sanitizeObject(value, options);
    }

    sanitizedEntries.push([cleanKey, sanitizedValue]);
  }

  return Object.fromEntries(sanitizedEntries) as T;
}

// Re-export backward compatibility functions
export { maskCreditCard, maskEmail } from './mask.js';
