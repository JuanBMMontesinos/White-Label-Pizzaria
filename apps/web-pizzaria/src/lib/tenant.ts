import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import {
  extractSubdomainSlug,
  isOperationalRole,
  PORTAL_TENANTS,
  resolvePortalTenant,
  type OperationalRole,
  type PortalTenantInfo,
} from '@/lib/rbac';
import {
  isValidPermissionKey,
  resolveEffectivePermissions,
  type PermissionKey,
} from '@/lib/permissions';

export interface StaffUserInfo {
  id: string;
  email: string;
  fullName: string;
  role: OperationalRole;
  tenantId: string | null;
  permissions?: PermissionKey[];
}

export interface OperationalSession {
  tenant: PortalTenantInfo;
  user: StaffUserInfo | null;
  hasSubdomain: boolean;
}

/**
 * Resolves the active pizzeria tenant and authenticated operational user on the server.
 */
export async function getOperationalSession(): Promise<OperationalSession> {
  const headerList = await headers();
  const hostHeader = headerList.get('x-forwarded-host') || headerList.get('host');
  const subdomainSlug = headerList.get('x-tenant-slug') || extractSubdomainSlug(hostHeader) || null;
  const headerTenantId = headerList.get('x-tenant-id');
  const headerUserRole = headerList.get('x-user-role');
  const headerUserId = headerList.get('x-user-id');

  let resolvedTenant: PortalTenantInfo | null =
    resolvePortalTenant(headerTenantId) || resolvePortalTenant(subdomainSlug);

  let staffUser: StaffUserInfo | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('id, tenant_id, full_name, role')
        .eq('id', user.id)
        .maybeSingle();

      if (profile && isOperationalRole(profile.role)) {
        let effectivePermissions: PermissionKey[] = [];
        try {
          const { data: overridesData } = await supabase
            .from('user_permissions')
            .select('permission_key, granted')
            .eq('user_id', user.id);

          const overrides = overridesData
            ? overridesData
                .filter((o) => isValidPermissionKey(o.permission_key))
                .map((o) => ({
                  permissionKey: o.permission_key as PermissionKey,
                  granted: o.granted,
                }))
            : [];
          effectivePermissions = resolveEffectivePermissions(profile.role, overrides);
        } catch {
          effectivePermissions = resolveEffectivePermissions(profile.role, []);
        }

        staffUser = {
          id: user.id,
          email: user.email || '',
          fullName: profile.full_name || user.email || 'Operador',
          role: profile.role,
          tenantId: profile.tenant_id,
          permissions: effectivePermissions,
        };

        if (!resolvedTenant && profile.tenant_id) {
          resolvedTenant = resolvePortalTenant(profile.tenant_id);
          if (!resolvedTenant) {
            const { data: dbTenant } = await supabase
              .from('tenants')
              .select('id, slug, business_name')
              .eq('id', profile.tenant_id)
              .maybeSingle();

            if (dbTenant) {
              resolvedTenant = {
                id: dbTenant.id,
                slug: dbTenant.slug,
                name: dbTenant.business_name,
                shortName: dbTenant.business_name,
                badge: 'Unidade Operacional',
                primaryColor: '#C1121F',
              };
            }
          }
        }
      }
    }

    if (!resolvedTenant && subdomainSlug) {
      const { data: dbTenant } = await supabase
        .from('tenants')
        .select('id, slug, business_name')
        .eq('slug', subdomainSlug)
        .maybeSingle();

      if (dbTenant) {
        resolvedTenant = {
          id: dbTenant.id,
          slug: dbTenant.slug,
          name: dbTenant.business_name,
          shortName: dbTenant.business_name,
          badge: 'Unidade Operacional',
          primaryColor: '#C1121F',
        };
      }
    }
  } catch {
    // Fallback if database connection is unavailable during static build
  }

  if (!staffUser && headerUserRole && isOperationalRole(headerUserRole)) {
    staffUser = {
      id: headerUserId || '33333333-0000-0000-0000-000000000002',
      email: 'operador@pizzaria-teste.com.br',
      fullName: 'Operador Teste E2E',
      role: headerUserRole,
      tenantId: resolvedTenant?.id || headerTenantId || null,
      permissions: resolveEffectivePermissions(headerUserRole, []),
    };
  }

  return {
    tenant: resolvedTenant || PORTAL_TENANTS[0]!,
    user: staffUser,
    hasSubdomain: Boolean(subdomainSlug),
  };
}
