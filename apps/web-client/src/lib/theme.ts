import type { CSSProperties } from 'react';

const DEFAULT_PRIMARY_HEX = '#FA6F29';
const DEFAULT_SECONDARY_HEX = '#23160F';

/**
 * Converts a hex color (#RRGGBB or #RGB) into space-separated RGB channels (e.g. "193 18 31")
 * compatible with Tailwind CSS `rgb(var(--color-rgb) / <alpha-value>)`.
 */
export function hexToRgbChannels(hex: string | undefined | null, fallback = '250 111 41'): string {
  if (!hex) return fallback;
  const cleaned = hex.trim().replace(/^#/, '');

  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt((cleaned[0] ?? 'f') + (cleaned[0] ?? 'f'), 16);
    const g = parseInt((cleaned[1] ?? 'a') + (cleaned[1] ?? 'a'), 16);
    const b = parseInt((cleaned[2] ?? '0') + (cleaned[2] ?? '0'), 16);
    return `${r} ${g} ${b}`;
  }

  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return `${r} ${g} ${b}`;
  }

  return fallback;
}

/**
 * Builds the CSS custom properties object for a tenant's primary and secondary colors.
 */
export function buildTenantThemeStyle(
  primaryColor?: string | null,
  secondaryColor?: string | null,
): CSSProperties {
  const safePrimary = primaryColor?.trim() || DEFAULT_PRIMARY_HEX;
  const safeSecondary = secondaryColor?.trim() || DEFAULT_SECONDARY_HEX;

  const primaryRgb = hexToRgbChannels(safePrimary, '250 111 41');
  const secondaryRgb = hexToRgbChannels(safeSecondary, '224 90 24');

  return {
    '--pizzaria-color-primary': safePrimary,
    '--pizzaria-color-primary-rgb': primaryRgb,
    '--pizzaria-color-primary-dark': safeSecondary,
    '--pizzaria-color-primary-subtle': `rgb(${primaryRgb} / 0.1)`,
    '--pizzaria-color-secondary': safeSecondary,
    '--pizzaria-color-secondary-rgb': secondaryRgb,
  } as CSSProperties;
}

/**
 * Synchronizes the tenant's theme CSS variables onto `document.documentElement` and localStorage.
 */
export function applyTenantThemeToDocument(
  primaryColor?: string | null,
  secondaryColor?: string | null,
): void {
  if (typeof document === 'undefined') return;

  const styleObj = buildTenantThemeStyle(primaryColor, secondaryColor) as Record<string, string>;
  const root = document.documentElement;

  for (const [key, value] of Object.entries(styleObj)) {
    root.style.setProperty(key, value);
  }
}
