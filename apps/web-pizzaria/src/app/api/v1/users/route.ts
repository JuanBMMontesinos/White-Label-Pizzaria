import { NextResponse, type NextRequest } from 'next/server';
import {
  listTenantStaff,
  createTenantStaffUser,
  listTenantUserAuditLogs,
  validateTenantAdminAuth,
  type StaffFilters,
  type CreateStaffInput,
} from '@/lib/user-management-service';
import { isOperationalRole, type OperationalRole } from '@/lib/rbac';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/users
 * Lists staff members belonging to the active tenant with search, role and status filters,
 * pagination, and aggregated team metrics. Optionally includes recent audit logs.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();
    const searchParam = searchParams.get('search')?.trim();
    const roleParamRaw = searchParams.get('role')?.trim().toLowerCase();
    const statusParamRaw = searchParams.get('status')?.trim().toLowerCase();
    const pageRaw = searchParams.get('page');
    const limitRaw = searchParams.get('limit');
    const includeAuditLogsParam = searchParams.get('includeAuditLogs')?.trim().toLowerCase();

    const auth = await validateTenantAdminAuth(request, requestedTenantId, 'users.view');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let role: OperationalRole | 'all' | undefined;
    switch (roleParamRaw) {
      case 'all':
        role = 'all';
        break;
      case 'tenant_admin':
      case 'attendant':
      case 'kitchen':
      case 'courier':
      case 'superadmin':
        role = roleParamRaw;
        break;
      default:
        role = undefined;
        break;
    }

    let status: 'all' | 'active' | 'inactive' | undefined;
    switch (statusParamRaw) {
      case 'all':
        status = 'all';
        break;
      case 'active':
        status = 'active';
        break;
      case 'inactive':
        status = 'inactive';
        break;
      default:
        status = undefined;
        break;
    }

    const page = pageRaw ? parseInt(pageRaw, 10) : undefined;
    const limit = limitRaw ? parseInt(limitRaw, 10) : undefined;

    const filters: StaffFilters = {
      search: searchParam || undefined,
      role,
      status,
      page: Number.isNaN(page) ? undefined : page,
      limit: Number.isNaN(limit) ? undefined : limit,
    };

    const result = await listTenantStaff(auth.tenantId, filters);

    let auditLogs = undefined;
    if (includeAuditLogsParam === 'true' || includeAuditLogsParam === '1') {
      auditLogs = await listTenantUserAuditLogs(auth.tenantId, 10);
    }

    return NextResponse.json({
      success: true,
      staff: result.staff,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
      metrics: result.metrics,
      auditLogs,
    });
  } catch (error) {
    console.error('[API /api/v1/users GET] Erro inesperado:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Erro interno ao consultar equipe da pizzaria.',
      },
      { status: 500 },
    );
  }
}

/**
 * POST /api/v1/users
 * Registers a new operational staff member within the tenant with role and permissions.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as (CreateStaffInput & { tenantId?: string }) | null;

    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Corpo da requisição inválido ou ausente.' },
        { status: 400 },
      );
    }

    const auth = await validateTenantAdminAuth(request, body.tenantId, 'users.manage');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const resolvedName = (body.fullName || body.nome || '').trim();
    if (!resolvedName) {
      return NextResponse.json(
        { error: 'O nome completo do colaborador é obrigatório.' },
        { status: 400 },
      );
    }

    const resolvedEmail = (body.email || '').trim().toLowerCase();
    if (!resolvedEmail || !resolvedEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Um e-mail válido é obrigatório para o colaborador.' },
        { status: 400 },
      );
    }

    if (!isOperationalRole(body.role) || body.role === 'superadmin') {
      return NextResponse.json(
        { error: 'Cargo operacional inválido selecionado.' },
        { status: 400 },
      );
    }

    const ipAddress =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const result = await createTenantStaffUser(auth.tenantId, auth.userId, body, ipAddress);

    return NextResponse.json(
      {
        success: true,
        staff: result.staff,
        temporaryPassword: result.temporaryPassword,
        message: 'Colaborador cadastrado com sucesso.',
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('[API /api/v1/users POST] Erro inesperado:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Erro interno ao cadastrar colaborador.',
      },
      { status: 500 },
    );
  }
}
