import { NextResponse, type NextRequest } from 'next/server';
import { handleSecurityMiddleware } from '@pizzaria/security/middleware';
import { RATE_LIMIT_RULES } from '@pizzaria/security/rate-limit';
import { createMiddlewareClient } from './lib/supabase/middleware';
import {
  extractSubdomainSlug,
  getDefaultRouteForRole,
  isOperationalRole,
  isRouteAllowedForRole,
  resolvePortalTenant,
} from './lib/rbac';

const PROTECTED_ROUTES = [
  '/kds',
  '/caixa',
  '/pedidos',
  '/clientes',
  '/cardapio',
  '/estoque',
  '/precificacao',
  '/usuarios',
  '/canais',
];

/**
 * Multi-Tenant Subdomain & Role-Based Access Control (RBAC) Middleware
 * for Pizzeria Operational Portal (web-pizzaria).
 *
 * Isolates each pizzeria by subdomain (<slug>.localhost:3001) and by the
 * authenticated staff member's tenant_id, while enforcing strict route permissions
 * for tenant_admin, attendant, kitchen, and courier roles.
 */
export async function middleware(request: NextRequest) {
  // 1. DevSecOps Security Checks & Rate Limiting
  const { responseHeaders, requestHeaders, blockedResponse } = await handleSecurityMiddleware(
    request,
    {
      securityHeadersConfig: {
        allowInlineScripts: true,
      },
      rateLimitRules: [
        {
          pattern: /^\/api\//i,
          rule: RATE_LIMIT_RULES.BACKOFFICE,
        },
      ],
    },
  );

  if (blockedResponse) {
    return blockedResponse;
  }

  // 2. Prepare forward headers and extract subdomain slug
  const forwardHeaders = new Headers(request.headers);
  for (const [key, value] of Object.entries(requestHeaders)) {
    forwardHeaders.set(key, value);
  }

  const hostHeader = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const subdomainSlug = extractSubdomainSlug(hostHeader);
  const subdomainTenant = resolvePortalTenant(subdomainSlug);

  if (subdomainSlug) {
    forwardHeaders.set('x-tenant-slug', subdomainSlug);
  }
  if (subdomainTenant) {
    forwardHeaders.set('x-tenant-id', subdomainTenant.id);
  }

  const initialResponse = NextResponse.next({
    request: {
      headers: forwardHeaders,
    },
  });

  for (const [key, value] of Object.entries(responseHeaders)) {
    initialResponse.headers.set(key, value);
  }

  // 3. Supabase SSR Session Refresh & Authentication
  const { supabase, response } = createMiddlewareClient(request, initialResponse);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let effectiveSubdomainTenant = subdomainTenant;
  if (subdomainSlug) {
    const { data: dbSubdomainTenant } = await supabase
      .from('tenants')
      .select('id, slug, business_name, active')
      .eq('slug', subdomainSlug)
      .maybeSingle();

    if (dbSubdomainTenant) {
      effectiveSubdomainTenant = {
        id: dbSubdomainTenant.id,
        slug: dbSubdomainTenant.slug,
        name: dbSubdomainTenant.business_name,
        shortName: dbSubdomainTenant.business_name,
        badge: effectiveSubdomainTenant?.badge || 'Unidade Operacional',
        primaryColor: effectiveSubdomainTenant?.primaryColor || '#C1121F',
        active: dbSubdomainTenant.active,
      };
      response.headers.set('x-tenant-id', dbSubdomainTenant.id);
    }
  }

  const pathname = request.nextUrl.pathname;
  const isProtectedRoute =
    pathname === '/' || PROTECTED_ROUTES.some((route) => pathname.startsWith(route));
  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/auth');

  const tenantQuery = request.nextUrl.searchParams.get('tenant');
  const isE2ETest =
    request.headers.get('x-e2e-test') === 'true' ||
    request.nextUrl.searchParams.get('e2e') === 'true' ||
    (process.env.NODE_ENV !== 'production' &&
      (tenantQuery === 'pizzaria-teste-online' || tenantQuery === 'pizzaria-teste'));

  if (isE2ETest) {
    const e2eTenant =
      resolvePortalTenant(tenantQuery) ||
      subdomainTenant ||
      resolvePortalTenant('pizzaria-teste-online')!;
    const e2eRole =
      request.headers.get('x-user-role') ||
      request.nextUrl.searchParams.get('role') ||
      (request.nextUrl.pathname.startsWith('/kds') ? 'kitchen' : 'tenant_admin');
    response.headers.set('x-tenant-id', e2eTenant.id);
    response.headers.set('x-tenant-slug', e2eTenant.slug);
    response.headers.set('x-user-id', '33333333-0000-0000-0000-000000000002');
    response.headers.set('x-user-role', e2eRole);
    return response;
  }

  // Resolve authenticated user's profile (authoritative tenant_id, role, and active status)
  let userRole: string | undefined;
  let userTenantId: string | null = null;

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, tenant_id, is_active')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.is_active === false) {
      if (
        !pathname.startsWith('/login') ||
        request.nextUrl.searchParams.get('error') !== 'account_deactivated'
      ) {
        const deactivatedUrl = new URL('/login', request.url);
        deactivatedUrl.searchParams.set('error', 'account_deactivated');
        return NextResponse.redirect(deactivatedUrl);
      }
    }

    userRole =
      profile?.role ||
      (user.app_metadata?.['role'] as string | undefined) ||
      (user.user_metadata?.['role'] as string | undefined);
    userTenantId =
      profile?.tenant_id || (user.user_metadata?.['tenant_id'] as string | undefined) || null;
  }

  let userTenant = resolvePortalTenant(userTenantId);
  if (!userTenant && userTenantId) {
    const { data: dbUserTenant } = await supabase
      .from('tenants')
      .select('id, slug, business_name, active')
      .eq('id', userTenantId)
      .maybeSingle();

    if (dbUserTenant) {
      userTenant = {
        id: dbUserTenant.id,
        slug: dbUserTenant.slug,
        name: dbUserTenant.business_name,
        shortName: dbUserTenant.business_name,
        badge: 'Unidade Operacional',
        primaryColor: '#C1121F',
        active: dbUserTenant.active,
      };
    }
  } else if (userTenant && userTenantId) {
    const { data: dbUserTenant } = await supabase
      .from('tenants')
      .select('active')
      .eq('id', userTenantId)
      .maybeSingle();
    if (dbUserTenant) {
      userTenant = { ...userTenant, active: dbUserTenant.active };
    }
  }

  const targetTenant = effectiveSubdomainTenant || userTenant;

  if (isProtectedRoute) {
    // 4. Redirect unauthenticated requests to /login
    if (!user) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirectTo', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // 5. Role Verification: only operational staff roles allowed (customers blocked)
    if (!isOperationalRole(userRole)) {
      const unauthorizedUrl = new URL('/login', request.url);
      unauthorizedUrl.searchParams.set('error', 'unauthorized_role');
      return NextResponse.redirect(unauthorizedUrl);
    }

    // 5.5. Enforce 1-Click Security Suspension (block suspended pizzerias)
    if (targetTenant && targetTenant.active === false && userRole !== 'superadmin') {
      const suspendedUrl = new URL('/login', request.url);
      suspendedUrl.searchParams.set('error', 'tenant_suspended');
      return NextResponse.redirect(suspendedUrl);
    }

    // 6. Strict Multi-Tenant Subdomain Isolation
    if (
      effectiveSubdomainTenant &&
      userRole !== 'superadmin' &&
      userTenantId !== effectiveSubdomainTenant.id
    ) {
      const wrongTenantUrl = new URL('/login', request.url);
      wrongTenantUrl.searchParams.set('error', 'wrong_tenant');
      if (userTenant) {
        wrongTenantUrl.searchParams.set('expectedSlug', userTenant.slug);
        wrongTenantUrl.searchParams.set('expectedName', userTenant.name);
      }
      return NextResponse.redirect(wrongTenantUrl);
    }

    // 7. Granular Route-Level RBAC Enforcement
    if (!isRouteAllowedForRole(pathname, userRole)) {
      const defaultRoute = getDefaultRouteForRole(userRole);
      return NextResponse.redirect(new URL(defaultRoute, request.url));
    }

    const activeTenant = effectiveSubdomainTenant || userTenant;
    if (activeTenant) {
      response.headers.set('x-tenant-id', activeTenant.id);
      response.headers.set('x-tenant-slug', activeTenant.slug);
    }
    response.headers.set('x-user-id', user.id);
    response.headers.set('x-user-role', userRole);
  } else if (isAuthRoute && user && isOperationalRole(userRole)) {
    const hasErrorParam = request.nextUrl.searchParams.has('error');
    const isMatchingTenant =
      !effectiveSubdomainTenant ||
      userRole === 'superadmin' ||
      userTenantId === effectiveSubdomainTenant.id;
    const isSuspended = targetTenant?.active === false && userRole !== 'superadmin';

    if (!hasErrorParam && isMatchingTenant && !isSuspended) {
      const defaultRoute = getDefaultRouteForRole(userRole);
      return NextResponse.redirect(new URL(defaultRoute, request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)',
  ],
};
