/**
 * Sanitizes an input string by escaping HTML special characters to prevent XSS.
 */
export function escapeHtml(input: string): string {
  const htmlEscapes = new Map<string, string>([
    ['&', '&amp;'],
    ['<', '&lt;'],
    ['>', '&gt;'],
    ['"', '&quot;'],
    ["'", '&#x27;'],
    ['/', '&#x2F;'],
  ]);

  return input.replace(/[&<>"'/]/g, (match) => htmlEscapes.get(match) ?? match);
}

/**
 * Strips dangerous control characters and null bytes from input string.
 */
export function stripControlCharacters(input: string): string {
  // Removes ASCII control characters except \t, \n, \r
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

/**
 * Masks credit card numbers, revealing only the last 4 digits.
 */
export function maskCreditCard(cardNumber: string): string {
  const cleaned = cardNumber.replace(/\D/g, '');
  if (cleaned.length < 4) return '****';
  return `**** **** **** ${cleaned.slice(-4)}`;
}

/**
 * Masks an email address for safe display in logs and receipts.
 * e.g., user@example.com -> u***r@example.com
 */
export function maskEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***@***';
  const name = parts[0] ?? '';
  const domain = parts[1] ?? '';
  if (name.length <= 2) {
    return `${name[0] ?? '*'}***@${domain}`;
  }
  return `${name[0]}***${name[name.length - 1]}@${domain}`;
}
