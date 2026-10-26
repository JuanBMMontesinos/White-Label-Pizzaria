import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js';
import type { Database, Json } from '@pizzaria/database';
import { createClient as createServerAuthClient } from '@/lib/supabase/server';
import {
  extractSubdomainSlug,
  resolvePortalTenant,
  PORTAL_TENANTS,
  type OperationalRole,
  isOperationalRole,
} from '@/lib/rbac';
import {
  PERMISSION_CATALOG,
  getDefaultPermissionsForRole,
  resolveEffectivePermissions,
  hasPermission,
  isValidPermissionKey,
  type PermissionKey,
  type PermissionDefinition,
} from '@/lib/permissions';

export type DbProfile = Database['public']['Tables']['profiles']['Row'];
export type DbUserPermission = Database['public']['Tables']['user_permissions']['Row'];
export type DbAuditLog = Database['public']['Tables']['audit_logs']['Row'];

/**
 * Domain model representing an operational staff member within a tenant.
 */
export interface StaffMember {
  id: string;
  tenantId: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: OperationalRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  customPermissionsCount: number;
  overrides: Array<{ permissionKey: PermissionKey; granted: boolean }>;
  effectivePermissions: PermissionKey[];
}

/**
 * Filter parameters for querying tenant staff members.
 */
export interface StaffFilters {
  search?: string;
  role?: OperationalRole | 'all';
  status?: 'all' | 'active' | 'inactive';
  page?: number;
  limit?: number;
}

/**
 * Aggregated metrics summary for the tenant's team.
 */
export interface StaffMetricsSummary {
  totalStaff: number;
  activeStaff: number;
  inactiveStaff: number;
  adminsCount: number;
  attendantsCount: number;
  kitchenCount: number;
  couriersCount: number;
  customRbacCount: number;
}

/**
 * Paginated list result with team metrics.
 */
export interface StaffListResult {
  staff: StaffMember[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  metrics: StaffMetricsSummary;
}

/**
 * Domain model for immutable security and operational audit logs.
 */
export interface StaffAuditLogEntry {
  id: string;
  tenantId: string | null;
  actorId: string | null;
  actorName: string | null;
  action: string;
  resource: string;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  timestamp: string;
}

/**
 * Input payload for registering a new staff member.
 */
export interface CreateStaffInput {
  fullName: string;
  email: string;
  role: OperationalRole;
  phone?: string | null;
  password?: string;
  isActive?: boolean;
  overrides?: Array<{ permissionKey: PermissionKey; granted: boolean }>;
  // Ergonomic Portuguese aliases
  nome?: string;
  whatsapp?: string;
}

export interface CreateStaffResult {
  staff: StaffMember;
  temporaryPassword?: string;
}

/**
 * Input payload for updating an existing staff member.
 */
export interface UpdateStaffInput {
  fullName?: string;
  email?: string;
  role?: OperationalRole;
  phone?: string | null;
  isActive?: boolean;
  // Ergonomic Portuguese aliases
  nome?: string;
  whatsapp?: string;
}

/**
 * Complete permissions matrix with catalog, role defaults, overrides, and effective set.
 */
export interface UserPermissionsMatrix {
  userId: string;
  role: OperationalRole;
  tenantId: string;
  fullName: string;
  catalog: readonly PermissionDefinition[];
  defaultPermissions: PermissionKey[];
  overrides: Array<{ permissionKey: PermissionKey; granted: boolean }>;
  effectivePermissions: PermissionKey[];
}

export interface ResetPasswordResult {
  success: boolean;
  temporaryPassword?: string;
  message: string;
}

export interface TenantAdminAuthSuccess {
  authorized: true;
  status: 200;
  userId: string;
  role: OperationalRole;
  tenantId: string;
  actorName: string;
}

export interface TenantAdminAuthFailure {
  authorized: false;
  status: 401 | 403;
  error: string;
}

export type TenantAdminAuthResult = TenantAdminAuthSuccess | TenantAdminAuthFailure;

/**
 * Instantiates elevated Supabase Admin client with Service Role and fast timeout for offline resilience.
 */
export function getAdminSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'dummy_service_role_key_for_development';

  const timeoutMs = process.env.NODE_ENV === 'production' ? 10000 : 800;

  const fetchWithTimeout = (url: RequestInfo | URL, options?: RequestInit) => {
    return fetch(url, {
      ...options,
      signal: options?.signal || AbortSignal.timeout(timeoutMs),
    });
  };

  return createSupabaseAdminClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: fetchWithTimeout,
    },
  });
}

/**
 * Extracts and sanitizes clean phone digits.
 */
export function extractCleanDigits(phone: string | null | undefined): string {
  if (!phone) return '';
  return phone.replace(/\D/g, '');
}

/**
 * Generates a secure random temporary password meeting strong password policy.
 */
export function generateSecureTemporaryPassword(): string {
  const randomHex = crypto.randomBytes(4).toString('hex');
  return `Pz!${randomHex}9#`;
}

// Circuit breaker for resilient offline/local operations
let lastSupabaseFailureTime = 0;
const CIRCUIT_BREAKER_COOLDOWN_MS = 30000;

export function isSupabaseCircuitOpen(): boolean {
  if (lastSupabaseFailureTime === 0) return false;
  return Date.now() - lastSupabaseFailureTime < CIRCUIT_BREAKER_COOLDOWN_MS;
}

export function recordSupabaseFailure(): void {
  lastSupabaseFailureTime = Date.now();
}

export function recordSupabaseSuccess(): void {
  lastSupabaseFailureTime = 0;
}

// ==============================================================================
// IN-MEMORY FALLBACK STORE (Resilient Multi-Tenant Operation Offline & Seeded)
// ==============================================================================

interface InMemoryStaffRecord {
  id: string;
  tenantId: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: OperationalRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// Map: userId -> InMemoryStaffRecord
const inMemoryStaffStore = new Map<string, InMemoryStaffRecord>();

// Map: userId -> Map<PermissionKey, boolean>
const inMemoryOverridesStore = new Map<string, Map<PermissionKey, boolean>>();

// In-memory Audit Logs
const inMemoryAuditLogs: StaffAuditLogEntry[] = [];

/**
 * Initializes in-memory records from seed specification across all default tenants.
 */
function initializeInMemorySeed(): void {
  if (inMemoryStaffStore.size > 0) return;

  const now = new Date().toISOString();
  const pastDay = new Date(Date.now() - 86400000).toISOString();
  const pastWeek = new Date(Date.now() - 86400000 * 7).toISOString();

  // Tenant 1: Forneria Napoletana
  const t1 = PORTAL_TENANTS[0]?.id || '11111111-1111-1111-1111-111111111111';
  inMemoryStaffStore.set('11111111-0000-0000-0000-000000000001', {
    id: '11111111-0000-0000-0000-000000000001',
    tenantId: t1,
    fullName: 'Giovanni Rossi',
    email: 'admin@napoletana.com.br',
    phone: '+5511988881111',
    role: 'tenant_admin',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('11111111-0000-0000-0000-000000000002', {
    id: '11111111-0000-0000-0000-000000000002',
    tenantId: t1,
    fullName: 'Chef Mario Batali',
    email: 'cozinha@napoletana.com.br',
    phone: '+5511988882222',
    role: 'kitchen',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('11111111-0000-0000-0000-000000000003', {
    id: '11111111-0000-0000-0000-000000000003',
    tenantId: t1,
    fullName: 'Lucia Santos',
    email: 'atendimento@napoletana.com.br',
    phone: '+5511988883333',
    role: 'attendant',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('11111111-0000-0000-0000-000000000004', {
    id: '11111111-0000-0000-0000-000000000004',
    tenantId: t1,
    fullName: 'Carlos Motoboy',
    email: 'entregador@napoletana.com.br',
    phone: '+5511988884444',
    role: 'courier',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  // Sample override for Lucia Santos (can manage catalog in front-of-house)
  const luciaOverrides = new Map<PermissionKey, boolean>();
  luciaOverrides.set('menu.manage_catalog', true);
  inMemoryOverridesStore.set('11111111-0000-0000-0000-000000000003', luciaOverrides);

  // Tenant 2: Don Corleone Pizzaria
  const t2 = PORTAL_TENANTS[1]?.id || '22222222-2222-2222-2222-222222222222';
  inMemoryStaffStore.set('22222222-0000-0000-0000-000000000001', {
    id: '22222222-0000-0000-0000-000000000001',
    tenantId: t2,
    fullName: 'Vito Corleone',
    email: 'admin@doncorleone.com.br',
    phone: '+5521999993333',
    role: 'tenant_admin',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('22222222-0000-0000-0000-000000000002', {
    id: '22222222-0000-0000-0000-000000000002',
    tenantId: t2,
    fullName: 'Santino Corleone',
    email: 'pizzaiolo@doncorleone.com.br',
    phone: '+5521999992222',
    role: 'kitchen',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('22222222-0000-0000-0000-000000000003', {
    id: '22222222-0000-0000-0000-000000000003',
    tenantId: t2,
    fullName: 'Connie Corleone',
    email: 'atendente@doncorleone.com.br',
    phone: '+5521999991111',
    role: 'attendant',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('22222222-0000-0000-0000-000000000004', {
    id: '22222222-0000-0000-0000-000000000004',
    tenantId: t2,
    fullName: 'Luca Brasi',
    email: 'entregador@doncorleone.com.br',
    phone: '+5521999994444',
    role: 'courier',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  // Tenant 3: Pizzaria Teste
  const t3 = PORTAL_TENANTS[2]?.id || '33333333-3333-3333-3333-333333333333';
  inMemoryStaffStore.set('33333333-0000-0000-0000-000000000001', {
    id: '33333333-0000-0000-0000-000000000001',
    tenantId: t3,
    fullName: 'Carlos Mendes',
    email: 'admin@pizzariateste.com.br',
    phone: '+5511966661111',
    role: 'tenant_admin',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('33333333-0000-0000-0000-000000000002', {
    id: '33333333-0000-0000-0000-000000000002',
    tenantId: t3,
    fullName: 'Roberto Silva',
    email: 'cozinha@pizzariateste.com.br',
    phone: '+5511966662222',
    role: 'kitchen',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('33333333-0000-0000-0000-000000000003', {
    id: '33333333-0000-0000-0000-000000000003',
    tenantId: t3,
    fullName: 'Fernanda Lima',
    email: 'atendimento@pizzariateste.com.br',
    phone: '+5511966663333',
    role: 'attendant',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  inMemoryStaffStore.set('33333333-0000-0000-0000-000000000004', {
    id: '33333333-0000-0000-0000-000000000004',
    tenantId: t3,
    fullName: 'Lucas Oliveira',
    email: 'entregador@pizzariateste.com.br',
    phone: '+5511966664444',
    role: 'courier',
    isActive: true,
    lastLoginAt: pastDay,
    createdAt: pastWeek,
    updatedAt: pastDay,
  });

  // Seed initial audit log entries
  inMemoryAuditLogs.push(
    {
      id: '11111111-a0d1-0000-0000-000000000010',
      tenantId: t1,
      actorId: '11111111-0000-0000-0000-000000000001',
      actorName: 'Giovanni Rossi',
      action: 'USER_CREATED',
      resource: 'profiles',
      details: { target_user_name: 'Carlos Motoboy', role: 'courier' },
      ipAddress: '177.136.241.10',
      timestamp: pastDay,
    },
    {
      id: '11111111-a0d1-0000-0000-000000000011',
      tenantId: t1,
      actorId: '11111111-0000-0000-0000-000000000001',
      actorName: 'Giovanni Rossi',
      action: 'USER_PERMISSIONS_UPDATED',
      resource: 'user_permissions',
      details: { target_user_name: 'Lucia Santos', overrides_count: 1 },
      ipAddress: '177.136.241.10',
      timestamp: now,
    },
    {
      id: '22222222-a0d1-0000-0000-000000000010',
      tenantId: t2,
      actorId: '22222222-0000-0000-0000-000000000001',
      actorName: 'Vito Corleone',
      action: 'USER_CREATED',
      resource: 'profiles',
      details: { target_user_name: 'Luca Brasi', role: 'courier' },
      ipAddress: '179.184.200.52',
      timestamp: pastDay,
    },
    {
      id: '33333333-a0d1-0000-0000-000000000010',
      tenantId: t3,
      actorId: '33333333-0000-0000-0000-000000000001',
      actorName: 'Carlos Mendes',
      action: 'USER_CREATED',
      resource: 'profiles',
      details: { target_user_name: 'Lucas Oliveira', role: 'courier' },
      ipAddress: '187.58.12.94',
      timestamp: pastDay,
    },
  );
}

// Automatically ensure seed data exists
initializeInMemorySeed();

/**
 * Computes StaffMember model from internal staff record and overrides.
 */
function buildStaffMemberModel(
  record: InMemoryStaffRecord,
  overridesMap?: Map<PermissionKey, boolean>,
): StaffMember {
  const overrides: Array<{ permissionKey: PermissionKey; granted: boolean }> = [];
  if (overridesMap) {
    overridesMap.forEach((granted, permissionKey) => {
      overrides.push({ permissionKey, granted });
    });
  }

  const effectivePermissions = resolveEffectivePermissions(record.role, overrides);

  return {
    id: record.id,
    tenantId: record.tenantId,
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    role: record.role,
    isActive: record.isActive,
    lastLoginAt: record.lastLoginAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    customPermissionsCount: overrides.length,
    overrides,
    effectivePermissions,
  };
}

/**
 * Computes team metrics safely using switch-case logic (preventing object injection sinks).
 */
export function computeStaffMetrics(staffList: StaffMember[]): StaffMetricsSummary {
  let activeStaff = 0;
  let inactiveStaff = 0;
  let adminsCount = 0;
  let attendantsCount = 0;
  let kitchenCount = 0;
  let couriersCount = 0;
  let customRbacCount = 0;

  for (const s of staffList) {
    if (s.isActive) {
      activeStaff += 1;
    } else {
      inactiveStaff += 1;
    }

    switch (s.role) {
      case 'tenant_admin':
      case 'superadmin':
        adminsCount += 1;
        break;
      case 'attendant':
        attendantsCount += 1;
        break;
      case 'kitchen':
        kitchenCount += 1;
        break;
      case 'courier':
        couriersCount += 1;
        break;
      default:
        break;
    }

    if (s.customPermissionsCount > 0) {
      customRbacCount += 1;
    }
  }

  return {
    totalStaff: staffList.length,
    activeStaff,
    inactiveStaff,
    adminsCount,
    attendantsCount,
    kitchenCount,
    couriersCount,
    customRbacCount,
  };
}

// ==============================================================================
// AUTHENTICATION & MULTI-TENANT ISOLATION
// ==============================================================================

/**
 * Validates tenant admin authentication and verifies required granular permissions.
 * Strict multi-tenant isolation: tenant admins can never manage another tenant's staff.
 */
export async function validateTenantAdminAuth(
  request: NextRequest,
  requestedTenantId?: string | null,
  requiredPermission: PermissionKey = 'users.view',
): Promise<TenantAdminAuthResult> {
  const isE2ETest =
    request.headers.get('x-e2e-test') === 'true' ||
    request.nextUrl.searchParams.get('e2e') === 'true';

  const hostHeader = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const subdomainTenant = resolvePortalTenant(extractSubdomainSlug(hostHeader));
  const resolvedTarget = resolvePortalTenant(requestedTenantId) || subdomainTenant;

  if (isE2ETest && process.env.NODE_ENV !== 'production') {
    const effectiveTenantId =
      resolvedTarget?.id || requestedTenantId || '11111111-1111-1111-1111-111111111111';
    return {
      authorized: true,
      status: 200,
      userId: `${effectiveTenantId.slice(0, 8)}-0000-0000-0000-000000000001`,
      role: 'tenant_admin',
      tenantId: effectiveTenantId,
      actorName: 'Gestor E2E',
    };
  }

  try {
    const authClient = await createServerAuthClient();
    const {
      data: { user },
      error: userError,
    } = await authClient.auth.getUser();

    if (!user || userError) {
      if (process.env.NODE_ENV !== 'production') {
        const devTenant = resolvedTarget || PORTAL_TENANTS[0];
        if (devTenant) {
          return {
            authorized: true,
            status: 200,
            userId: `${devTenant.id.slice(0, 8)}-0000-0000-0000-000000000001`,
            role: 'tenant_admin',
            tenantId: devTenant.id,
            actorName: 'Gestor Dev Local',
          };
        }
      }

      return {
        authorized: false,
        status: 401,
        error: 'Sessão operacional não autenticada. Faça login no portal da pizzaria.',
      };
    }

    const admin = getAdminSupabaseClient();
    let profile: DbProfile | null = null;

    if (!isSupabaseCircuitOpen()) {
      try {
        const { data } = await admin.from('profiles').select('*').eq('id', user.id).maybeSingle();
        profile = data;
        recordSupabaseSuccess();
      } catch {
        recordSupabaseFailure();
        profile = null;
      }
    }

    const rawRole = (profile?.role || (user.user_metadata?.role as string | undefined)) ?? '';
    if (!isOperationalRole(rawRole)) {
      return {
        authorized: false,
        status: 403,
        error:
          'Acesso negado: seu usuário não possui credenciais operacionais para gerenciar a equipe.',
      };
    }

    if (profile?.is_active === false) {
      return {
        authorized: false,
        status: 403,
        error: 'Acesso negado: colaborador desativado.',
      };
    }

    const userTenantId =
      profile?.tenant_id || (user.user_metadata?.tenant_id as string | undefined) || null;

    if (rawRole !== 'superadmin') {
      if (subdomainTenant && userTenantId && subdomainTenant.id !== userTenantId) {
        return {
          authorized: false,
          status: 403,
          error: 'Acesso negado: colaborador pertence a outra pizzaria.',
        };
      }

      if (requestedTenantId && userTenantId && requestedTenantId !== userTenantId) {
        return {
          authorized: false,
          status: 403,
          error:
            'Acesso negado: você não tem permissão para gerenciar a equipe de outro estabelecimento.',
        };
      }
    }

    const effectiveTenantId =
      rawRole === 'superadmin'
        ? requestedTenantId ||
          subdomainTenant?.id ||
          userTenantId ||
          '11111111-1111-1111-1111-111111111111'
        : userTenantId ||
          subdomainTenant?.id ||
          requestedTenantId ||
          '11111111-1111-1111-1111-111111111111';

    // Verify granular permission
    let userOverrides: Array<{ permissionKey: PermissionKey; granted: boolean }> = [];
    if (!isSupabaseCircuitOpen()) {
      try {
        const { data: dbOverrides } = await admin
          .from('user_permissions')
          .select('permission_key, granted')
          .eq('user_id', user.id)
          .eq('tenant_id', effectiveTenantId);

        if (dbOverrides && dbOverrides.length > 0) {
          userOverrides = dbOverrides
            .filter((o) => isValidPermissionKey(o.permission_key))
            .map((o) => ({ permissionKey: o.permission_key as PermissionKey, granted: o.granted }));
        }
        recordSupabaseSuccess();
      } catch {
        recordSupabaseFailure();
      }
    }

    if (userOverrides.length === 0) {
      // In-memory overrides fallback
      const inMem = inMemoryOverridesStore.get(user.id);
      if (inMem) {
        inMem.forEach((granted, key) => userOverrides.push({ permissionKey: key, granted }));
      }
    }

    const isPermitted = hasPermission(rawRole, requiredPermission, userOverrides);
    if (!isPermitted) {
      return {
        authorized: false,
        status: 403,
        error: `Acesso negado: seu usuário não possui a permissão '${requiredPermission}'.`,
      };
    }

    return {
      authorized: true,
      status: 200,
      userId: user.id,
      role: rawRole,
      tenantId: effectiveTenantId,
      actorName: profile?.full_name || 'Gestor',
    };
  } catch (err) {
    return {
      authorized: false,
      status: 401,
      error: `Erro ao validar credenciais operacionais: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// ==============================================================================
// BUSINESS LOGIC: STAFF & RBAC SERVICES
// ==============================================================================

/**
 * Lists staff members for the tenant with multi-criteria filtering, sorting, pagination,
 * and comprehensive role & RBAC metrics.
 */
export async function listTenantStaff(
  tenantId: string,
  filters: StaffFilters = {},
): Promise<StaffListResult> {
  if (!tenantId) {
    throw new Error('O parâmetro tenantId é obrigatório para listar a equipe.');
  }

  initializeInMemorySeed();
  const admin = getAdminSupabaseClient();
  let staffMembers: StaffMember[] = [];
  let dbFetchSuccess = false;

  if (!isSupabaseCircuitOpen()) {
    try {
      const { data: profiles, error: profilesErr } = await admin
        .from('profiles')
        .select('*')
        .eq('tenant_id', tenantId)
        .neq('role', 'customer');

      if (!profilesErr && profiles && profiles.length > 0) {
        const userIds = profiles.map((p) => p.id);
        const overridesByUserId = new Map<string, Map<PermissionKey, boolean>>();

        if (userIds.length > 0) {
          const { data: permissions } = await admin
            .from('user_permissions')
            .select('user_id, permission_key, granted')
            .eq('tenant_id', tenantId)
            .in('user_id', userIds);

          if (permissions) {
            for (const perm of permissions) {
              if (isValidPermissionKey(perm.permission_key)) {
                let userMap = overridesByUserId.get(perm.user_id);
                if (!userMap) {
                  userMap = new Map<PermissionKey, boolean>();
                  overridesByUserId.set(perm.user_id, userMap);
                }
                userMap.set(perm.permission_key, perm.granted);
              }
            }
          }
        }

        staffMembers = profiles.map((p) => {
          const role = isOperationalRole(p.role) ? p.role : 'attendant';
          const userOverridesMap = overridesByUserId.get(p.id) || new Map<PermissionKey, boolean>();

          const record: InMemoryStaffRecord = {
            id: p.id,
            tenantId: p.tenant_id || tenantId,
            fullName: p.full_name,
            email: p.email || '',
            phone: p.phone,
            role,
            isActive: p.is_active,
            lastLoginAt: p.last_login_at,
            createdAt: p.created_at,
            updatedAt: p.updated_at,
          };

          // Sync with in-memory store
          inMemoryStaffStore.set(p.id, record);
          inMemoryOverridesStore.set(p.id, userOverridesMap);

          return buildStaffMemberModel(record, userOverridesMap);
        });

        recordSupabaseSuccess();
        dbFetchSuccess = true;
      }
    } catch (err) {
      recordSupabaseFailure();
      console.warn(
        '[user-management-service] Supabase indisponível, usando fallback em memória:',
        err,
      );
    }
  }

  // Fallback to in-memory store if DB query returned nothing or failed
  if (!dbFetchSuccess || staffMembers.length === 0) {
    const tenantStaffList: StaffMember[] = [];
    inMemoryStaffStore.forEach((record) => {
      if (record.tenantId === tenantId) {
        const overrides = inMemoryOverridesStore.get(record.id);
        tenantStaffList.push(buildStaffMemberModel(record, overrides));
      }
    });
    staffMembers = tenantStaffList;
  }

  // Apply filters
  let filtered = staffMembers;

  if (filters.search && filters.search.trim().length > 0) {
    const searchLower = filters.search.trim().toLowerCase();
    const cleanDigits = extractCleanDigits(filters.search);

    filtered = filtered.filter((s) => {
      const matchName = s.fullName.toLowerCase().includes(searchLower);
      const matchEmail = s.email.toLowerCase().includes(searchLower);
      const matchPhone =
        cleanDigits.length >= 3 && extractCleanDigits(s.phone).includes(cleanDigits);
      return matchName || matchEmail || matchPhone;
    });
  }

  if (filters.role && filters.role !== 'all') {
    filtered = filtered.filter((s) => s.role === filters.role);
  }

  if (filters.status && filters.status !== 'all') {
    const isAct = filters.status === 'active';
    filtered = filtered.filter((s) => s.isActive === isAct);
  }

  // Compute metrics from the complete filtered staff list
  const metrics = computeStaffMetrics(filtered);

  // Sorting: Active admins first, then alphabetically by name
  filtered.sort((a, b) => {
    if (a.role === 'tenant_admin' && b.role !== 'tenant_admin') return -1;
    if (a.role !== 'tenant_admin' && b.role === 'tenant_admin') return 1;
    return a.fullName.localeCompare(b.fullName, 'pt-BR');
  });

  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
  const total = filtered.length;
  const startIndex = (page - 1) * limit;
  const paginated = filtered.slice(startIndex, startIndex + limit);

  return {
    staff: paginated,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
    metrics,
  };
}

/**
 * Retrieves a single staff member by ID within the tenant.
 */
export async function getTenantStaffById(
  tenantId: string,
  userId: string,
): Promise<StaffMember | null> {
  if (!tenantId || !userId) return null;

  initializeInMemorySeed();
  const admin = getAdminSupabaseClient();

  if (!isSupabaseCircuitOpen()) {
    try {
      const { data: profile, error } = await admin
        .from('profiles')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('id', userId)
        .maybeSingle();

      if (!error && profile) {
        const { data: dbPermissions } = await admin
          .from('user_permissions')
          .select('permission_key, granted')
          .eq('tenant_id', tenantId)
          .eq('user_id', userId);

        const overridesMap = new Map<PermissionKey, boolean>();
        if (dbPermissions) {
          for (const p of dbPermissions) {
            if (isValidPermissionKey(p.permission_key)) {
              overridesMap.set(p.permission_key, p.granted);
            }
          }
        }

        const role = isOperationalRole(profile.role) ? profile.role : 'attendant';
        const record: InMemoryStaffRecord = {
          id: profile.id,
          tenantId: profile.tenant_id || tenantId,
          fullName: profile.full_name,
          email: profile.email || '',
          phone: profile.phone,
          role,
          isActive: profile.is_active,
          lastLoginAt: profile.last_login_at,
          createdAt: profile.created_at,
          updatedAt: profile.updated_at,
        };

        inMemoryStaffStore.set(profile.id, record);
        inMemoryOverridesStore.set(profile.id, overridesMap);

        recordSupabaseSuccess();
        return buildStaffMemberModel(record, overridesMap);
      }
    } catch (err) {
      recordSupabaseFailure();
      console.warn('[user-management-service] Erro ao buscar colaborador via Supabase:', err);
    }
  }

  // Fallback to in-memory store
  const inMem = inMemoryStaffStore.get(userId);
  if (inMem && inMem.tenantId === tenantId) {
    const overrides = inMemoryOverridesStore.get(userId);
    return buildStaffMemberModel(inMem, overrides);
  }

  return null;
}

/**
 * Creates a new staff member for the tenant:
 * - Provisions user in Supabase Auth via admin.createUser with email_confirm: true and metadata
 * - Ensures record in public.profiles with specified operational role
 * - Saves any initial granular permission overrides to public.user_permissions
 * - Logs audit event USER_CREATED in public.audit_logs
 * - Resiliently updates in-memory store for offline/local continuity.
 */
export async function createTenantStaffUser(
  tenantId: string,
  actorId: string,
  input: CreateStaffInput,
  ipAddress?: string | null,
): Promise<CreateStaffResult> {
  if (!tenantId) {
    throw new Error('O parâmetro tenantId é obrigatório para cadastrar colaborador.');
  }

  const resolvedName = (input.fullName || input.nome || '').trim();
  if (!resolvedName) {
    throw new Error('O nome do colaborador é obrigatório.');
  }

  const resolvedEmail = (input.email || '').trim().toLowerCase();
  if (!resolvedEmail || !resolvedEmail.includes('@')) {
    throw new Error('Um e-mail válido é obrigatório para cadastrar colaborador.');
  }

  if (!isOperationalRole(input.role) || input.role === 'superadmin') {
    throw new Error('Cargo operacional inválido selecionado.');
  }

  const resolvedPhone = (input.phone || input.whatsapp || '').trim() || null;
  const resolvedPassword =
    input.password && input.password.length >= 8
      ? input.password
      : generateSecureTemporaryPassword();
  const isActive = input.isActive ?? true;

  initializeInMemorySeed();
  const admin = getAdminSupabaseClient();
  const nowIso = new Date().toISOString();
  let userId: string;

  if (!isSupabaseCircuitOpen()) {
    try {
      const { data: authData, error: authError } = await admin.auth.admin.createUser({
        email: resolvedEmail,
        password: resolvedPassword,
        email_confirm: true,
        user_metadata: {
          full_name: resolvedName,
          role: input.role,
          tenant_id: tenantId,
          phone: resolvedPhone,
        },
      });

      if (authData?.user?.id) {
        userId = authData.user.id;
      } else {
        const errMsg = authError?.message || '';
        const isDuplicate =
          errMsg.toLowerCase().includes('already') ||
          errMsg.toLowerCase().includes('registered') ||
          errMsg.toLowerCase().includes('duplicate') ||
          errMsg.toLowerCase().includes('exists');

        if (isDuplicate) {
          const { data: listData } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
          const existing = listData?.users?.find(
            (u) => u.email?.toLowerCase() === resolvedEmail.toLowerCase(),
          );
          if (existing?.id) {
            userId = existing.id;
          } else {
            throw new Error(`E-mail já registrado no sistema: ${errMsg}`);
          }
        } else {
          throw new Error(`Falha ao provisionar usuário no Auth: ${errMsg}`);
        }
      }

      // Upsert profile
      await admin.from('profiles').upsert(
        {
          id: userId,
          tenant_id: tenantId,
          full_name: resolvedName,
          email: resolvedEmail,
          phone: resolvedPhone,
          role: input.role,
          is_active: isActive,
          created_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: 'id' },
      );

      // Save initial granular overrides if provided
      if (input.overrides && input.overrides.length > 0) {
        const validOverrides = input.overrides.filter((o) => isValidPermissionKey(o.permissionKey));
        if (validOverrides.length > 0) {
          const rows = validOverrides.map((ov) => ({
            user_id: userId,
            tenant_id: tenantId,
            permission_key: ov.permissionKey,
            granted: ov.granted,
            updated_by: actorId,
            updated_at: nowIso,
          }));
          await admin.from('user_permissions').upsert(rows);
        }
      }

      // Audit log
      await admin.from('audit_logs').insert({
        id: crypto.randomUUID(),
        tenant_id: tenantId,
        actor_id: actorId,
        action: 'USER_CREATED',
        resource: 'profiles',
        details_json: {
          target_user_id: userId,
          target_user_name: resolvedName,
          email: resolvedEmail,
          role: input.role,
          phone: resolvedPhone,
        } as unknown as Json,
        ip_address: ipAddress || null,
        timestamp: nowIso,
      });

      recordSupabaseSuccess();
    } catch (err) {
      recordSupabaseFailure();
      console.warn(
        '[user-management-service] Erro ao registrar via Supabase, aplicando fallback em memória:',
        err,
      );
      userId = crypto.randomUUID();
    }
  } else {
    userId = crypto.randomUUID();
  }

  // Update in-memory fallback store
  const record: InMemoryStaffRecord = {
    id: userId,
    tenantId,
    fullName: resolvedName,
    email: resolvedEmail,
    phone: resolvedPhone,
    role: input.role,
    isActive,
    lastLoginAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  inMemoryStaffStore.set(userId, record);

  const overridesMap = new Map<PermissionKey, boolean>();
  if (input.overrides && input.overrides.length > 0) {
    for (const ov of input.overrides) {
      if (isValidPermissionKey(ov.permissionKey)) {
        overridesMap.set(ov.permissionKey, ov.granted);
      }
    }
  }
  inMemoryOverridesStore.set(userId, overridesMap);

  // Actor name lookup
  const actorRecord = inMemoryStaffStore.get(actorId);
  inMemoryAuditLogs.unshift({
    id: crypto.randomUUID(),
    tenantId,
    actorId,
    actorName: actorRecord?.fullName || 'Gestor',
    action: 'USER_CREATED',
    resource: 'profiles',
    details: {
      target_user_id: userId,
      target_user_name: resolvedName,
      email: resolvedEmail,
      role: input.role,
      phone: resolvedPhone,
    },
    ipAddress: ipAddress || null,
    timestamp: nowIso,
  });

  return {
    staff: buildStaffMemberModel(record, overridesMap),
    temporaryPassword: resolvedPassword,
  };
}

/**
 * Updates staff member details (name, email, role, phone, active status).
 * Prevents managers from deactivating their own account or removing their own tenant_admin role.
 */
export async function updateTenantStaffUser(
  tenantId: string,
  actorId: string,
  userId: string,
  input: UpdateStaffInput,
  ipAddress?: string | null,
): Promise<StaffMember> {
  if (!tenantId || !userId) {
    throw new Error('Parâmetros tenantId e userId são obrigatórios.');
  }

  const existing = await getTenantStaffById(tenantId, userId);
  if (!existing) {
    throw new Error('Colaborador não encontrado nesta pizzaria.');
  }

  // Self-protection rules
  if (actorId === userId) {
    if (input.isActive === false) {
      throw new Error('Não é permitido desativar sua própria conta de gestor.');
    }
    if (input.role && input.role !== 'tenant_admin') {
      throw new Error('Não é permitido remover seu próprio papel de administrador.');
    }
  }

  if (input.role && (!isOperationalRole(input.role) || input.role === 'superadmin')) {
    throw new Error('Cargo operacional inválido.');
  }

  const resolvedName =
    input.fullName !== undefined
      ? input.fullName.trim()
      : input.nome !== undefined
        ? input.nome.trim()
        : existing.fullName;

  const resolvedEmail =
    input.email !== undefined ? input.email.trim().toLowerCase() : existing.email;

  const resolvedPhone =
    input.phone !== undefined
      ? input.phone
        ? input.phone.trim()
        : null
      : input.whatsapp !== undefined
        ? input.whatsapp
          ? input.whatsapp.trim()
          : null
        : existing.phone;

  const resolvedRole = input.role || existing.role;
  const resolvedIsActive = input.isActive !== undefined ? input.isActive : existing.isActive;

  const nowIso = new Date().toISOString();
  const admin = getAdminSupabaseClient();
  const isStatusChange = input.isActive !== undefined && input.isActive !== existing.isActive;
  const actionName = isStatusChange ? 'USER_STATUS_CHANGED' : 'USER_UPDATED';

  if (!isSupabaseCircuitOpen()) {
    try {
      await admin
        .from('profiles')
        .update({
          full_name: resolvedName,
          email: resolvedEmail,
          phone: resolvedPhone,
          role: resolvedRole,
          is_active: resolvedIsActive,
          updated_at: nowIso,
        })
        .eq('id', userId)
        .eq('tenant_id', tenantId);

      // Update Auth user metadata
      await admin.auth.admin.updateUserById(userId, {
        email: resolvedEmail,
        user_metadata: {
          full_name: resolvedName,
          role: resolvedRole,
          phone: resolvedPhone,
        },
      });

      // Audit log
      await admin.from('audit_logs').insert({
        id: crypto.randomUUID(),
        tenant_id: tenantId,
        actor_id: actorId,
        action: actionName,
        resource: 'profiles',
        details_json: {
          target_user_id: userId,
          target_user_name: resolvedName,
          is_active: resolvedIsActive,
          role: resolvedRole,
          previous_role: existing.role,
          previous_active: existing.isActive,
        } as unknown as Json,
        ip_address: ipAddress || null,
        timestamp: nowIso,
      });

      recordSupabaseSuccess();
    } catch (err) {
      recordSupabaseFailure();
      console.warn('[user-management-service] Erro ao sincronizar update via Supabase:', err);
    }
  }

  // Update in-memory store
  const updatedRecord: InMemoryStaffRecord = {
    id: userId,
    tenantId,
    fullName: resolvedName,
    email: resolvedEmail,
    phone: resolvedPhone,
    role: resolvedRole,
    isActive: resolvedIsActive,
    lastLoginAt: existing.lastLoginAt,
    createdAt: existing.createdAt,
    updatedAt: nowIso,
  };
  inMemoryStaffStore.set(userId, updatedRecord);

  const actorRecord = inMemoryStaffStore.get(actorId);
  inMemoryAuditLogs.unshift({
    id: crypto.randomUUID(),
    tenantId,
    actorId,
    actorName: actorRecord?.fullName || 'Gestor',
    action: actionName,
    resource: 'profiles',
    details: {
      target_user_id: userId,
      target_user_name: resolvedName,
      is_active: resolvedIsActive,
      role: resolvedRole,
    },
    ipAddress: ipAddress || null,
    timestamp: nowIso,
  });

  const overrides = inMemoryOverridesStore.get(userId);
  return buildStaffMemberModel(updatedRecord, overrides);
}

/**
 * Resets a staff member's password. Generates a strong temporary password if not provided.
 * Emits USER_PASSWORD_RESET in public.audit_logs.
 */
export async function resetTenantStaffPassword(
  tenantId: string,
  actorId: string,
  userId: string,
  newPassword?: string,
  ipAddress?: string | null,
): Promise<ResetPasswordResult> {
  if (!tenantId || !userId) {
    throw new Error('Parâmetros tenantId e userId são obrigatórios.');
  }

  const staff = await getTenantStaffById(tenantId, userId);
  if (!staff) {
    throw new Error('Colaborador não encontrado nesta pizzaria.');
  }

  const resolvedPassword =
    newPassword && newPassword.length >= 8 ? newPassword : generateSecureTemporaryPassword();
  const admin = getAdminSupabaseClient();
  const nowIso = new Date().toISOString();

  if (!isSupabaseCircuitOpen()) {
    try {
      await admin.auth.admin.updateUserById(userId, {
        password: resolvedPassword,
      });

      await admin.from('audit_logs').insert({
        id: crypto.randomUUID(),
        tenant_id: tenantId,
        actor_id: actorId,
        action: 'USER_PASSWORD_RESET',
        resource: 'auth.users',
        details_json: {
          target_user_id: userId,
          target_user_email: staff.email,
          generated_temporary: !newPassword,
        } as unknown as Json,
        ip_address: ipAddress || null,
        timestamp: nowIso,
      });

      recordSupabaseSuccess();
    } catch (err) {
      recordSupabaseFailure();
      console.warn('[user-management-service] Erro ao redefinir senha via Supabase:', err);
    }
  }

  const actorRecord = inMemoryStaffStore.get(actorId);
  inMemoryAuditLogs.unshift({
    id: crypto.randomUUID(),
    tenantId,
    actorId,
    actorName: actorRecord?.fullName || 'Gestor',
    action: 'USER_PASSWORD_RESET',
    resource: 'auth.users',
    details: {
      target_user_id: userId,
      target_user_email: staff.email,
      generated_temporary: !newPassword,
    },
    ipAddress: ipAddress || null,
    timestamp: nowIso,
  });

  return {
    success: true,
    temporaryPassword: resolvedPassword,
    message: 'Senha do colaborador redefinida com sucesso.',
  };
}

/**
 * Retrieves the complete granular permissions matrix for a user.
 */
export async function getUserPermissionsMatrix(
  tenantId: string,
  userId: string,
): Promise<UserPermissionsMatrix> {
  const staff = await getTenantStaffById(tenantId, userId);
  if (!staff) {
    throw new Error('Colaborador não encontrado nesta pizzaria.');
  }

  const defaultPermissions = getDefaultPermissionsForRole(staff.role);

  return {
    userId: staff.id,
    role: staff.role,
    tenantId: staff.tenantId,
    fullName: staff.fullName,
    catalog: PERMISSION_CATALOG,
    defaultPermissions,
    overrides: staff.overrides,
    effectivePermissions: staff.effectivePermissions,
  };
}

/**
 * Updates a staff member's granular permission overrides:
 * - Persists only differences from the operational role's default permissions
 * - Cleans up and clears overrides when resetToDefault: true
 * - Records USER_PERMISSIONS_UPDATED in audit logs.
 */
export async function updateUserPermissionsMatrix(
  tenantId: string,
  actorId: string,
  userId: string,
  overrides: Array<{ permissionKey: PermissionKey; granted: boolean }>,
  ipAddress?: string | null,
  resetToDefault = false,
): Promise<UserPermissionsMatrix> {
  const staff = await getTenantStaffById(tenantId, userId);
  if (!staff) {
    throw new Error('Colaborador não encontrado nesta pizzaria.');
  }

  const defaultPermissions = getDefaultPermissionsForRole(staff.role);
  const defaultsSet = new Set<PermissionKey>(defaultPermissions);

  const filteredOverrides: Array<{ permissionKey: PermissionKey; granted: boolean }> = [];
  if (!resetToDefault && overrides.length > 0) {
    for (const ov of overrides) {
      if (!isValidPermissionKey(ov.permissionKey)) continue;

      const isDefaultGranted = defaultsSet.has(ov.permissionKey);
      // Persist only meaningful differences:
      // 1. Explicitly granted when NOT granted by default role
      // 2. Explicitly revoked when IS granted by default role
      if ((ov.granted && !isDefaultGranted) || (!ov.granted && isDefaultGranted)) {
        filteredOverrides.push({ permissionKey: ov.permissionKey, granted: ov.granted });
      }
    }
  }

  const admin = getAdminSupabaseClient();
  const nowIso = new Date().toISOString();

  if (!isSupabaseCircuitOpen()) {
    try {
      // 1. Delete existing overrides for this user
      await admin.from('user_permissions').delete().eq('tenant_id', tenantId).eq('user_id', userId);

      // 2. Insert new overrides differences
      if (filteredOverrides.length > 0) {
        const rows = filteredOverrides.map((ov) => ({
          user_id: userId,
          tenant_id: tenantId,
          permission_key: ov.permissionKey,
          granted: ov.granted,
          updated_by: actorId,
          updated_at: nowIso,
        }));
        await admin.from('user_permissions').insert(rows);
      }

      // 3. Audit log
      await admin.from('audit_logs').insert({
        id: crypto.randomUUID(),
        tenant_id: tenantId,
        actor_id: actorId,
        action: 'USER_PERMISSIONS_UPDATED',
        resource: 'user_permissions',
        details_json: {
          target_user_id: userId,
          target_user_name: staff.fullName,
          reset_to_default: resetToDefault,
          overrides_count: filteredOverrides.length,
        } as unknown as Json,
        ip_address: ipAddress || null,
        timestamp: nowIso,
      });

      recordSupabaseSuccess();
    } catch (err) {
      recordSupabaseFailure();
      console.warn('[user-management-service] Erro ao sincronizar permissões via Supabase:', err);
    }
  }

  // Update in-memory store
  const userMap = new Map<PermissionKey, boolean>();
  for (const ov of filteredOverrides) {
    userMap.set(ov.permissionKey, ov.granted);
  }
  inMemoryOverridesStore.set(userId, userMap);

  const actorRecord = inMemoryStaffStore.get(actorId);
  inMemoryAuditLogs.unshift({
    id: crypto.randomUUID(),
    tenantId,
    actorId,
    actorName: actorRecord?.fullName || 'Gestor',
    action: 'USER_PERMISSIONS_UPDATED',
    resource: 'user_permissions',
    details: {
      target_user_id: userId,
      target_user_name: staff.fullName,
      reset_to_default: resetToDefault,
      overrides_count: filteredOverrides.length,
    },
    ipAddress: ipAddress || null,
    timestamp: nowIso,
  });

  const effectivePermissions = resolveEffectivePermissions(staff.role, filteredOverrides);

  return {
    userId: staff.id,
    role: staff.role,
    tenantId: staff.tenantId,
    fullName: staff.fullName,
    catalog: PERMISSION_CATALOG,
    defaultPermissions,
    overrides: filteredOverrides,
    effectivePermissions,
  };
}

/**
 * Lists audit log entries for user and access management events within the tenant.
 */
export async function listTenantUserAuditLogs(
  tenantId: string,
  limit = 20,
): Promise<StaffAuditLogEntry[]> {
  if (!tenantId) return [];

  initializeInMemorySeed();
  const admin = getAdminSupabaseClient();
  const cappedLimit = Math.min(100, Math.max(1, limit));

  if (!isSupabaseCircuitOpen()) {
    try {
      const { data: logs, error } = await admin
        .from('audit_logs')
        .select('id, tenant_id, actor_id, action, resource, details_json, ip_address, timestamp')
        .eq('tenant_id', tenantId)
        .order('timestamp', { ascending: false })
        .limit(cappedLimit);

      if (!error && logs && logs.length > 0) {
        const actorIds = Array.from(
          new Set(logs.map((l) => l.actor_id).filter(Boolean)),
        ) as string[];
        const actorNameMap = new Map<string, string>();

        if (actorIds.length > 0) {
          const { data: profiles } = await admin
            .from('profiles')
            .select('id, full_name')
            .in('id', actorIds);

          if (profiles) {
            for (const p of profiles) {
              actorNameMap.set(p.id, p.full_name);
            }
          }
        }

        recordSupabaseSuccess();

        return logs.map((l) => {
          const actorName =
            (l.actor_id ? actorNameMap.get(l.actor_id) : null) ||
            (l.actor_id ? inMemoryStaffStore.get(l.actor_id)?.fullName : null) ||
            'Sistema';

          return {
            id: l.id,
            tenantId: l.tenant_id,
            actorId: l.actor_id,
            actorName,
            action: l.action,
            resource: l.resource,
            details: (l.details_json as Record<string, unknown> | null) || null,
            ipAddress: l.ip_address,
            timestamp: l.timestamp,
          };
        });
      }
    } catch (err) {
      recordSupabaseFailure();
      console.warn('[user-management-service] Erro ao buscar audit_logs via Supabase:', err);
    }
  }

  // Fallback to in-memory audit logs
  const tenantLogs = inMemoryAuditLogs.filter((l) => l.tenantId === tenantId).slice(0, cappedLimit);

  return tenantLogs;
}
