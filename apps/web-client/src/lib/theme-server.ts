import { createClient } from './supabase/server';
import type { TenantBranding } from './theme';

/**
 * Server-side helper to load tenant branding colors and name.
 */
export async function getTenantBranding(slug = 'forneria-napoletana'): Promise<TenantBranding> {
  const cleanSlug = slug.toLowerCase().trim();

  // Known fallback presets aligned with database seeds
  const isNapoletana = cleanSlug.includes('napoletana');
  const isCorleone = cleanSlug.includes('corleone');
  const isTeste = cleanSlug.includes('teste');

  const fallbackName = isNapoletana
    ? 'Forneria Napoletana Artesanal'
    : isCorleone
      ? 'Don Corleone Pizzaria Gourmet'
      : isTeste
        ? 'Pizzaria Teste'
        : 'Forneria Napoletana Artesanal';

  const fallbackPrimary = isNapoletana ? '#C1121F' : isCorleone ? '#1B4332' : '#FA6F29';
  const fallbackSecondary = isNapoletana ? '#780000' : isCorleone ? '#2D6A4F' : '#23160F';

  try {
    const supabase = await createClient();

    const { data: tenantRow } = await supabase
      .from('tenants')
      .select('id, slug, business_name')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (tenantRow) {
      const { data: settingsRow } = await supabase
        .from('tenant_settings')
        .select('primary_color, secondary_color, logo_url')
        .eq('tenant_id', tenantRow.id)
        .maybeSingle();

      return {
        id: tenantRow.id,
        slug: tenantRow.slug,
        businessName: tenantRow.business_name || fallbackName,
        primaryColor: settingsRow?.primary_color || fallbackPrimary,
        secondaryColor: settingsRow?.secondary_color || fallbackSecondary,
        logoUrl: settingsRow?.logo_url || null,
      };
    }
  } catch {
    // Graceful fallback if database is temporarily offline
  }

  return {
    slug: cleanSlug,
    businessName: fallbackName,
    primaryColor: fallbackPrimary,
    secondaryColor: fallbackSecondary,
    logoUrl: null,
  };
}
