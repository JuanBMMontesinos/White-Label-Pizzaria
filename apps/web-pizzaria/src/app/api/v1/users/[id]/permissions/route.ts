import { NextResponse, type NextRequest } from 'next/server';
import {
  getUserPermissionsMatrix,
  updateUserPermissionsMatrix,
  validateTenantAdminAuth,
} from '@/lib/user-management-service';
import type { PermissionKey } from '@/lib/permissions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface UpdatePermissionsPayload {
  overrides?: Array<{ permissionKey: PermissionKey; granted: boolean }>;
  resetToDefault?: boolean;
  tenantId?: string;
}

/**
 * GET /api/v1/users/[id]/permissions
 * Returns permissions catalog, default role permissions, overrides, and effective permissions.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json(
        { error: 'O identificador do colaborador é obrigatório.' },
        { status: 400 },
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();

    const auth = await validateTenantAdminAuth(request, requestedTenantId, 'users.permissions');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const matrix = await getUserPermissionsMatrix(auth.tenantId, id.trim());

    return NextResponse.json({
      success: true,
      data: matrix,
    });
  } catch (error) {
    console.error('[API /api/v1/users/[id]/permissions GET] Erro inesperado:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro interno ao consultar permissões do colaborador.',
      },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/v1/users/[id]/permissions
 * Updates custom granular permissions for a staff member or resets to cargo default.
 */
export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json(
        { error: 'O identificador do colaborador é obrigatório.' },
        { status: 400 },
      );
    }

    const body = (await request.json()) as UpdatePermissionsPayload | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Corpo da requisição inválido ou ausente.' },
        { status: 400 },
      );
    }

    const auth = await validateTenantAdminAuth(request, body.tenantId, 'users.permissions');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const ipAddress =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const isReset = Boolean(body.resetToDefault);
    const overrides = body.overrides || [];

    const updatedMatrix = await updateUserPermissionsMatrix(
      auth.tenantId,
      auth.userId,
      id.trim(),
      overrides,
      ipAddress,
      isReset,
    );

    return NextResponse.json({
      success: true,
      data: updatedMatrix,
      message: isReset
        ? 'Permissões do colaborador restauradas para o padrão do cargo.'
        : 'Permissões granulares salvas com sucesso.',
    });
  } catch (error) {
    console.error('[API /api/v1/users/[id]/permissions PUT] Erro inesperado:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro interno ao atualizar permissões do colaborador.',
      },
      { status: 400 },
    );
  }
}
