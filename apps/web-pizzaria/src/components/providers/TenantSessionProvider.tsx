'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  extractSubdomainSlug,
  isOperationalRole,
  PORTAL_TENANTS,
  resolvePortalTenant,
  type OperationalRole,
  type PortalTenantInfo,
} from '@/lib/rbac';
import type { StaffUserInfo } from '@/lib/tenant';

export interface TenantSessionContextValue {
  tenant: PortalTenantInfo;
  user: StaffUserInfo | null;
  hasSubdomain: boolean;
  isLoading: boolean;
  signOut: () => Promise<void>;
}

const defaultTenant = PORTAL_TENANTS[0]!;

const TenantSessionContext = createContext<TenantSessionContextValue>({
  tenant: defaultTenant,
  user: null,
  hasSubdomain: false,
  isLoading: false,
  signOut: async () => {},
});

interface TenantSessionProviderProps {
  initialTenant: PortalTenantInfo;
  initialUser: StaffUserInfo | null;
  initialHasSubdomain: boolean;
  children: React.ReactNode;
}

export function TenantSessionProvider({
  initialTenant,
  initialUser,
  initialHasSubdomain,
  children,
}: TenantSessionProviderProps) {
  const [tenant, setTenant] = useState<PortalTenantInfo>(initialTenant);
  const [user, setUser] = useState<StaffUserInfo | null>(initialUser);
  const [hasSubdomain, setHasSubdomain] = useState<boolean>(initialHasSubdomain);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    setTenant(initialTenant);
    setUser(initialUser);
    setHasSubdomain(initialHasSubdomain);
  }, [initialTenant, initialUser, initialHasSubdomain]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Clean up legacy global tenant selector key from localStorage so it never leaks
    try {
      localStorage.removeItem('kds_selected_tenant_id');
    } catch {
      // Ignore storage access errors
    }

    // Check URL query param for E2E compatibility (?tenant=pizzaria-teste) or subdomain
    const params = new URLSearchParams(window.location.search);
    const queryTenant = params.get('tenant');
    const hostSubdomain = extractSubdomainSlug(window.location.host);

    if (queryTenant) {
      const resolved = resolvePortalTenant(queryTenant);
      if (resolved) {
        setTenant(resolved);
      }
    } else if (hostSubdomain) {
      setHasSubdomain(true);
      const resolved = resolvePortalTenant(hostSubdomain);
      if (resolved) {
        setTenant(resolved);
      }
    }

    const supabase = createClient();

    const syncProfile = async (authUserId: string, authEmail: string) => {
      setIsLoading(true);
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, tenant_id, full_name, role')
          .eq('id', authUserId)
          .maybeSingle();

        if (profile && isOperationalRole(profile.role)) {
          const staff: StaffUserInfo = {
            id: authUserId,
            email: authEmail,
            fullName: profile.full_name || authEmail || 'Operador',
            role: profile.role as OperationalRole,
            tenantId: profile.tenant_id,
          };
          setUser(staff);

          if (profile.tenant_id) {
            const resolvedByProfile = resolvePortalTenant(profile.tenant_id);
            if (resolvedByProfile) {
              setTenant(resolvedByProfile);
            }
          }
        } else {
          setUser(null);
        }
      } finally {
        setIsLoading(false);
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
        void syncProfile(session.user.id, session.user.email || '');
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }, []);

  return (
    <TenantSessionContext.Provider value={{ tenant, user, hasSubdomain, isLoading, signOut }}>
      {children}
    </TenantSessionContext.Provider>
  );
}

export function useTenantSession(): TenantSessionContextValue {
  return useContext(TenantSessionContext);
}
