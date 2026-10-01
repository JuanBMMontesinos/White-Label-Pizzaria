import { createHmac, createHash } from 'crypto';

/**
 * Configuration options for PII masking.
 */
export interface MaskOptions {
  /**
   * Character used to replace sensitive characters. Defaults to '*'.
   */
  maskChar?: string;
}

/**
 * Masks a Brazilian phone number according to LGPD privacy standards:
 * e.g., (11) 98765-4321 -> (11) 9****-4321
 *       (11) 3456-7890  -> (11) ****-7890
 *       +5511987654321  -> +55 (11) 9****-4321
 */
export function maskPhone(phone: string): string {
  if (!phone || typeof phone !== 'string') {
    return '****-****';
  }

  const hasPlus = phone.trim().startsWith('+');
  const digits = phone.replace(/\D/g, '');

  if (digits.length === 0) {
    return '****-****';
  }

  // Country code check: if starts with 55 and has 12 or 13 digits
  let countryCode = '';
  let nationalDigits = digits;

  if (hasPlus && digits.length >= 12 && digits.startsWith('55')) {
    countryCode = '+55 ';
    nationalDigits = digits.slice(2);
  } else if (
    !hasPlus &&
    (digits.length === 12 || digits.length === 13) &&
    digits.startsWith('55')
  ) {
    // 5511987654321
    countryCode = '+55 ';
    nationalDigits = digits.slice(2);
  }

  // Mobile: 11 digits (DDD + 9 digits) -> (XX) 9****-XXXX
  if (nationalDigits.length === 11) {
    const ddd = nationalDigits.slice(0, 2);
    const ninthDigit = nationalDigits.slice(2, 3);
    const lastFour = nationalDigits.slice(-4);
    return `${countryCode}(${ddd}) ${ninthDigit}****-${lastFour}`;
  }

  // Landline: 10 digits (DDD + 8 digits) -> (XX) ****-XXXX
  if (nationalDigits.length === 10) {
    const ddd = nationalDigits.slice(0, 2);
    const lastFour = nationalDigits.slice(-4);
    return `${countryCode}(${ddd}) ****-${lastFour}`;
  }

  // Generic or international fallback: preserve country or last 4 digits
  if (nationalDigits.length >= 7) {
    const lastFour = nationalDigits.slice(-4);
    return `${countryCode ? countryCode : ''}***-****-${lastFour}`;
  }

  return '****-****';
}

/**
 * Masks an email address for safe display in logs, receipts, and user dashboards.
 * e.g., usuario@empresa.com.br -> u***o@empresa.com.br
 *       joao@exemplo.com       -> j***o@exemplo.com
 *       ab@exemplo.com         -> a*@exemplo.com
 */
export function maskEmail(email: string): string {
  if (!email || typeof email !== 'string') {
    return '***@***';
  }

  const parts = email.trim().split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return '***@***';
  }

  const [username, domain] = parts;

  if (username.length === 1) {
    return `*@${domain}`;
  }

  if (username.length === 2) {
    return `${username[0]}*@${domain}`;
  }

  if (username.length === 3) {
    return `${username[0]}*${username[2]}@${domain}`;
  }

  const firstChar = username[0];
  const lastChar = username[username.length - 1];
  return `${firstChar}***${lastChar}@${domain}`;
}

/**
 * Masks a Brazilian CPF (11 digits):
 * Standard: ***.***.789-** (safe for receipts and order status tracking)
 * Partial:  123.***.***-01 (safe for identity verification confirmations)
 */
export function maskCpf(cpf: string, format: 'standard' | 'partial' = 'standard'): string {
  if (!cpf || typeof cpf !== 'string') {
    return '***.***.***-**';
  }

  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) {
    return '***.***.***-**';
  }

  if (format === 'partial') {
    const first3 = digits.slice(0, 3);
    const last2 = digits.slice(9, 11);
    return `${first3}.***.***-${last2}`;
  }

  // standard: reveals 3 middle digits
  const middle3 = digits.slice(6, 9);
  return `***.***.${middle3}-**`;
}

/**
 * Masks a credit card number, complying with PCI-DSS:
 * Displays only the last 4 digits.
 * e.g., 4532 1178 9012 3456 -> **** **** **** 3456
 */
export function maskCreditCard(cardNumber: string): string {
  if (!cardNumber || typeof cardNumber !== 'string') {
    return '**** **** **** ****';
  }

  const cleaned = cardNumber.replace(/\D/g, '');
  if (cleaned.length < 4) {
    return '****';
  }

  const lastFour = cleaned.slice(-4);
  return `**** **** **** ${lastFour}`;
}

/**
 * Masks full names for privacy in dispatch displays, kitchen monitors, and logs.
 * e.g., Maria Clara dos Santos -> Maria C. d. S.
 */
export function maskName(fullName: string): string {
  if (!fullName || typeof fullName !== 'string') {
    return '***';
  }

  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return '***';
  }

  if (tokens.length === 1) {
    const first = tokens[0] ?? '';
    if (first.length <= 2) return `${first}*`;
    return `${first.slice(0, 2)}***`;
  }

  const firstName = tokens[0];
  const maskedTokens = tokens.slice(1).map((part) => {
    const lower = part.toLowerCase();
    // Connectors like 'de', 'da', 'do', 'dos', 'das', 'e'
    if (['de', 'da', 'do', 'dos', 'das', 'e'].includes(lower)) {
      return lower;
    }
    return `${part[0]?.toUpperCase()}.`;
  });

  return `${firstName} ${maskedTokens.join(' ')}`;
}

/**
 * Masks Brazilian Postal Code (CEP):
 * e.g., 01310-100 -> 01310-***
 */
export function maskZipCode(cep: string): string {
  if (!cep || typeof cep !== 'string') {
    return '*****-***';
  }

  const digits = cep.replace(/\D/g, '');
  if (digits.length !== 8) {
    return '*****-***';
  }

  const prefix = digits.slice(0, 5);
  return `${prefix}-***`;
}

/**
 * Masks street address, keeping the street name but redacting house numbers and apartment units:
 * e.g., Avenida Paulista, 1578, Apto 42 -> Avenida Paulista, [NÚMERO RESTRITO]
 */
export function maskAddress(address: string): string {
  if (!address || typeof address !== 'string') {
    return '[ENDEREÇO RESTRITO]';
  }

  const parts = address.split(',');
  if (parts.length > 1 && parts[0]) {
    return `${parts[0].trim()}, [NÚMERO RESTRITO]`;
  }

  return address.replace(/\d+/g, '***');
}

/**
 * Known sensitive field names that should be automatically redacted or masked.
 */
const SENSITIVE_KEY_PATTERNS = {
  REDACT:
    /^(password|senha|secret|token|apikey|api_key|cvv|cvc|security_code|auth|authorization)$/i,
  PHONE: /(phone|telefone|celular|whatsapp|mobile)/i,
  EMAIL: /(email|e_mail|mail)/i,
  CPF: /(cpf|document|documento|tax_id)/i,
  CARD: /(credit_card|creditcard|card_number|cardnumber|pan)/i,
  CEP: /(cep|zip_code|zipcode|postal_code)/i,
};

/**
 * Recursively sanitizes and masks PII in an object or array for safe logging,
 * telemetry, or presentation views.
 */
export function maskObjectPii<T>(data: T, customRedactKeys: string[] = []): T {
  if (data === null || data === undefined) {
    return data;
  }

  if (typeof data !== 'object') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => maskObjectPii(item, customRedactKeys)) as unknown as T;
  }

  if (data instanceof Date || data instanceof RegExp) {
    return data;
  }

  const customSet = new Set(customRedactKeys.map((k) => k.toLowerCase()));
  const maskedEntries: [string, unknown][] = [];

  for (const [key, value] of Object.entries(data)) {
    // Avoid Prototype Pollution
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }

    const lowerKey = key.toLowerCase();
    let maskedValue: unknown = value;

    if (customSet.has(lowerKey) || SENSITIVE_KEY_PATTERNS.REDACT.test(lowerKey)) {
      maskedValue = '[REDACTED]';
    } else if (typeof value === 'string') {
      if (SENSITIVE_KEY_PATTERNS.PHONE.test(lowerKey)) {
        maskedValue = maskPhone(value);
      } else if (SENSITIVE_KEY_PATTERNS.EMAIL.test(lowerKey)) {
        maskedValue = maskEmail(value);
      } else if (SENSITIVE_KEY_PATTERNS.CPF.test(lowerKey)) {
        maskedValue = maskCpf(value);
      } else if (SENSITIVE_KEY_PATTERNS.CARD.test(lowerKey)) {
        maskedValue = maskCreditCard(value);
      } else if (SENSITIVE_KEY_PATTERNS.CEP.test(lowerKey)) {
        maskedValue = maskZipCode(value);
      } else {
        maskedValue = value;
      }
    } else if (typeof value === 'object' && value !== null) {
      maskedValue = maskObjectPii(value, customRedactKeys);
    }

    maskedEntries.push([key, maskedValue]);
  }

  return Object.fromEntries(maskedEntries) as T;
}

/**
 * Deterministic blind indexing / tokenization under LGPD.
 * Creates an HMAC-SHA256 hash using a cryptographic salt/pepper to allow exact search
 * in the database (e.g. phone_hash, cnpj_hash) without exposing plaintext PII.
 */
export function tokenizePii(value: string, secret?: string): string {
  const pepper = secret ?? process.env.PII_PEPPER_SECRET ?? 'pizzaria-default-secure-pepper-2026';
  // Normalize: lower case and strip formatting characters (spaces, hyphens, dots, parentheses, slashes)
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[\s().\-/]/g, '');
  return createHmac('sha256', pepper).update(normalized, 'utf8').digest('hex');
}

/**
 * Generates an irreversible pseudonymous identifier for LGPD telemetry/analytics:
 * e.g., ANON_e3b0c44298fc1c14
 */
export function pseudonymize(value: string, prefix = 'ANON'): string {
  const hash = createHash('sha256').update(value, 'utf8').digest('hex').slice(0, 16);
  return `${prefix}_${hash}`;
}
