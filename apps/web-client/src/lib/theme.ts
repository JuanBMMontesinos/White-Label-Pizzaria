export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface TenantBranding {
  id?: string;
  slug: string;
  businessName: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
}

/**
 * Parses a hex color string (#RGB, #RRGGBB) into RGB components.
 */
export function hexToRgb(hex: string): RgbColor | null {
  const cleanHex = hex.replace(/^#/, '').trim();
  if (cleanHex.length === 3) {
    const r = parseInt(cleanHex[0]! + cleanHex[0]!, 16);
    const g = parseInt(cleanHex[1]! + cleanHex[1], 16);
    const b = parseInt(cleanHex[2]! + cleanHex[2], 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  if (cleanHex.length === 6) {
    const r = parseInt(cleanHex.substring(0, 2), 16);
    const g = parseInt(cleanHex.substring(2, 4), 16);
    const b = parseInt(cleanHex.substring(4, 6), 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  return null;
}

/**
 * Returns a darkened RGB color (default factor 0.8 = 20% darker).
 */
export function darkenRgb(rgb: RgbColor, factor = 0.8): RgbColor {
  return {
    r: Math.round(Math.max(0, rgb.r * factor)),
    g: Math.round(Math.max(0, rgb.g * factor)),
    b: Math.round(Math.max(0, rgb.b * factor)),
  };
}

/**
 * Returns a lightened RGB color (default factor 0.25).
 */
export function lightenRgb(rgb: RgbColor, factor = 0.25): RgbColor {
  return {
    r: Math.round(Math.min(255, rgb.r + (255 - rgb.r) * factor)),
    g: Math.round(Math.min(255, rgb.g + (255 - rgb.g) * factor)),
    b: Math.round(Math.min(255, rgb.b + (255 - rgb.b) * factor)),
  };
}

/**
 * Generates dynamic CSS variables for tenant brand colors with space-separated RGB channels.
 */
export function getTenantCssVariables(
  primaryHex = '#FA6F29',
  secondaryHex = '#23160F',
): Record<string, string> {
  const pRgb = hexToRgb(primaryHex) ?? { r: 250, g: 111, b: 41 };
  const sRgb = hexToRgb(secondaryHex) ?? darkenRgb(pRgb, 0.7);
  const lRgb = lightenRgb(pRgb, 0.2);

  return {
    '--pizzaria-color-primary': primaryHex,
    '--pizzaria-color-primary-rgb': `${pRgb.r} ${pRgb.g} ${pRgb.b}`,
    '--pizzaria-color-primary-dark': secondaryHex,
    '--pizzaria-color-primary-dark-rgb': `${sRgb.r} ${sRgb.g} ${sRgb.b}`,
    '--pizzaria-color-primary-light-rgb': `${lRgb.r} ${lRgb.g} ${lRgb.b}`,
    '--pizzaria-color-primary-subtle': `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.1)`,
    '--pizzaria-color-secondary': secondaryHex,
    '--pizzaria-color-secondary-rgb': `${sRgb.r} ${sRgb.g} ${sRgb.b}`,
    '--pizzaria-color-secondary-subtle': `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, 0.08)`,
  };
}

/**
 * Generates CSS rules as a string for injection into a <style> tag.
 */
export function getTenantCssString(primaryHex = '#FA6F29', secondaryHex = '#23160F'): string {
  const vars = getTenantCssVariables(primaryHex, secondaryHex);
  const declarations = Object.entries(vars)
    .map(([key, val]) => `${key}: ${val};`)
    .join(' ');
  return `:root { ${declarations} }`;
}

/**
 * Applies tenant theme CSS variables directly to documentElement in the browser.
 */
export function applyTenantThemeToDom(primaryHex?: string, secondaryHex?: string): void {
  if (typeof window === 'undefined') return;

  const vars = getTenantCssVariables(primaryHex, secondaryHex);
  const root = document.documentElement;
  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }
}
