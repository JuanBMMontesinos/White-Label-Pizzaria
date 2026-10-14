/**
 * Utilitários de Validação e Detecção de Cartão de Crédito
 * Implementa Algoritmo de Luhn (Módulo 10), detecção de BINs brasileiros e formatação inteligente.
 */

export type CardBrandKey = 'elo' | 'hipercard' | 'amex' | 'visa' | 'mastercard' | 'unknown';

export interface CardBrandDetails {
  key: CardBrandKey;
  name: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  iconName: string;
  maxLength: number;
  formatPattern: 'amex' | 'standard';
  cvvLength: number;
}

/**
 * Validação do número do cartão via Algoritmo de Luhn (Módulo 10).
 * Rejeita números com tamanho incorreto, sequências zeradas e checksums inválidos.
 */
export function validateLuhn(cardNumber: string): boolean {
  const clean = cardNumber.replace(/\D/g, '');
  if (clean.length < 13 || clean.length > 19) return false;
  if (/^0+$/.test(clean)) return false;

  let sum = 0;
  let alternate = false;

  for (let i = clean.length - 1; i >= 0; i--) {
    let n = parseInt(clean.charAt(i), 10);
    if (isNaN(n)) return false;
    if (alternate) {
      n *= 2;
      if (n > 9) {
        n -= 9;
      }
    }
    sum += n;
    alternate = !alternate;
  }

  return sum % 10 === 0;
}

/**
 * Detecção da bandeira por BIN.
 * IMPORTANTE: Elo e Hipercard devem ser checados antes de Visa e Mastercard,
 * pois faixas de BIN Elo utilizam prefixos como 4011, 4389 e 4514.
 */
export function detectCardBrand(cardNumber: string): CardBrandDetails {
  const clean = cardNumber.replace(/\D/g, '');

  // 1. Elo: Ampla cobertura de BINs brasileiros
  const eloPrefixes = [
    '4011',
    '4389',
    '4514',
    '4576',
    '5041',
    '5067',
    '5090',
    '6277',
    '6362',
    '6363',
    '6504',
    '6509',
    '506699',
    '6550',
    '6516',
    '431274',
  ];

  const isElo =
    eloPrefixes.some((p) => clean.startsWith(p)) ||
    /^(506699|5067[0-7]\d|5090\d{2})/.test(clean) ||
    /^(65003[1-3]|65003[5-9]|65004\d|65005[0-1]|65040[5-9]|6504[1-3]\d|65048[5-9]|65049\d|6505[0-2]\d|65053[0-8]|65054[1-9]|6505[5-8]\d|65059[0-8]|65070\d|65071[0-8]|65072[0-7]|65090[1-9]|65091\d|650920|6516[5-7]\d|6550[0-1]\d|6550[2-5]\d)/.test(
      clean,
    );

  if (isElo) {
    return {
      key: 'elo',
      name: 'Elo',
      badgeBg: 'bg-amber-500/15',
      badgeText: 'text-amber-600 dark:text-amber-400',
      badgeBorder: 'border-amber-500/40',
      iconName: 'credit_card',
      maxLength: 16,
      formatPattern: 'standard',
      cvvLength: 3,
    };
  }

  // 2. Hipercard: 606282 ou 3841
  if (clean.startsWith('606282') || clean.startsWith('3841')) {
    return {
      key: 'hipercard',
      name: 'Hipercard',
      badgeBg: 'bg-red-600/15',
      badgeText: 'text-red-600 dark:text-red-400',
      badgeBorder: 'border-red-600/40',
      iconName: 'credit_card',
      maxLength: 16,
      formatPattern: 'standard',
      cvvLength: 3,
    };
  }

  // 3. American Express: 34 ou 37 (15 dígitos, CVV de 4 dígitos)
  if (clean.startsWith('34') || clean.startsWith('37')) {
    return {
      key: 'amex',
      name: 'Amex',
      badgeBg: 'bg-sky-500/15',
      badgeText: 'text-sky-600 dark:text-sky-400',
      badgeBorder: 'border-sky-500/40',
      iconName: 'credit_card',
      maxLength: 15,
      formatPattern: 'amex',
      cvvLength: 4,
    };
  }

  // 4. Visa: Começa com 4 (e não é Elo)
  if (clean.startsWith('4')) {
    return {
      key: 'visa',
      name: 'Visa',
      badgeBg: 'bg-blue-600/15',
      badgeText: 'text-blue-600 dark:text-blue-400',
      badgeBorder: 'border-blue-600/40',
      iconName: 'credit_card',
      maxLength: 16,
      formatPattern: 'standard',
      cvvLength: 3,
    };
  }

  // 5. Mastercard: 51-55 ou 2221-2720
  if (clean.length >= 2) {
    const p2 = parseInt(clean.substring(0, 2), 10);
    if (p2 >= 51 && p2 <= 55) {
      return {
        key: 'mastercard',
        name: 'Mastercard',
        badgeBg: 'bg-rose-500/15',
        badgeText: 'text-rose-600 dark:text-rose-400',
        badgeBorder: 'border-rose-500/40',
        iconName: 'credit_card',
        maxLength: 16,
        formatPattern: 'standard',
        cvvLength: 3,
      };
    }
  }
  if (clean.length >= 4) {
    const p4 = parseInt(clean.substring(0, 4), 10);
    if (p4 >= 2221 && p4 <= 2720) {
      return {
        key: 'mastercard',
        name: 'Mastercard',
        badgeBg: 'bg-rose-500/15',
        badgeText: 'text-rose-600 dark:text-rose-400',
        badgeBorder: 'border-rose-500/40',
        iconName: 'credit_card',
        maxLength: 16,
        formatPattern: 'standard',
        cvvLength: 3,
      };
    }
  }

  // Fallback genérico
  return {
    key: 'unknown',
    name: 'Cartão',
    badgeBg: 'bg-zinc-500/10',
    badgeText: 'text-zinc-500 dark:text-zinc-400',
    badgeBorder: 'border-zinc-500/30',
    iconName: 'credit_card',
    maxLength: 16,
    formatPattern: 'standard',
    cvvLength: 3,
  };
}

/**
 * Formata o número do cartão com espaçamento inteligente.
 * - Amex: 4-6-5 dígitos (XXXX XXXXXX XXXXX)
 * - Padrão: 4-4-4-4 dígitos (XXXX XXXX XXXX XXXX)
 */
export function formatCardNumber(val: string): { formatted: string; brand: CardBrandDetails } {
  const brand = detectCardBrand(val);
  const raw = val.replace(/\D/g, '').slice(0, brand.maxLength);

  if (brand.formatPattern === 'amex') {
    // 4-6-5
    const part1 = raw.slice(0, 4);
    const part2 = raw.slice(4, 10);
    const part3 = raw.slice(10, 15);

    let res = part1;
    if (part2) res += ` ${part2}`;
    if (part3) res += ` ${part3}`;

    return { formatted: res, brand };
  }

  // Padrão 4-4-4-4
  const chunks = raw.match(/.{1,4}/g);
  return { formatted: chunks ? chunks.join(' ') : raw, brand };
}

/**
 * Formata a validade do cartão para MM/AA.
 */
export function formatCardExpiry(val: string): string {
  const raw = val.replace(/\D/g, '').slice(0, 4);
  if (raw.length >= 3) {
    return `${raw.slice(0, 2)}/${raw.slice(2)}`;
  }
  return raw;
}

/**
 * Validação rigorosa da data de validade (MM/AA).
 * Verifica se o mês está entre 01 e 12 e se o ano/mês não estão no passado.
 */
export function validateCardExpiry(expiry: string): boolean {
  const clean = expiry.replace(/\D/g, '');
  if (clean.length !== 4) return false;

  const month = parseInt(clean.slice(0, 2), 10);
  const year2Digits = parseInt(clean.slice(2, 4), 10);
  const fullYear = 2000 + year2Digits;

  if (month < 1 || month > 12) return false;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-12

  if (fullYear < currentYear) return false;
  if (fullYear === currentYear && month < currentMonth) return false;
  if (fullYear > currentYear + 25) return false;

  return true;
}

/**
 * Validação do código de segurança CVV.
 * Amex exige 4 dígitos; demais bandeiras 3 ou 4 dígitos.
 */
export function validateCardCvv(cvv: string, brandKey: CardBrandKey): boolean {
  const clean = cvv.replace(/\D/g, '');
  if (brandKey === 'amex') {
    return clean.length === 4;
  }
  return clean.length >= 3 && clean.length <= 4;
}
