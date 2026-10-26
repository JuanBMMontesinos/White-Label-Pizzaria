import { NextResponse, type NextRequest } from 'next/server';
import {
  getTenantStaffById,
  updateTenantStaffUser,
  validateTenantAdminAuth,
  type UpdateStaffInput,
} from '@/lib/user-management-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/v1/users/[id]
 * Retrieves full details and effective permissions of a single staff member.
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

    const auth = await validateTenantAdminAuth(request, requestedTenantId, 'users.view');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const staff = await getTenantStaffById(auth.tenantId, id.trim());
    if (!staff) {
      return NextResponse.json(
        { error: 'Colaborador não encontrado nesta pizzaria.' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      staff,
    });
  } catch (error) {
    console.error('[API /api/v1/users/[id] GET] Erro inesperado:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro interno ao consultar detalhes do colaborador.',
      },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/v1/users/[id]
 * Updates staff member details, operational role, or active status.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json(
        { error: 'O identificador do colaborador é obrigatório.' },
        { status: 400 },
      );
    }

    const body = (await request.json()) as (UpdateStaffInput & { tenantId?: string }) | null;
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

    const ipAddress =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const updatedStaff = await updateTenantStaffUser(
      auth.tenantId,
      auth.userId,
      id.trim(),
      body,
      ipAddress,
    );

    return NextResponse.json({
      success: true,
      staff: updatedStaff,
      message: 'Dados do colaborador atualizados com sucesso.',
    });
  } catch (error) {
    console.error('[API /api/v1/users/[id] PATCH] Erro inesperado:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro interno ao atualizar dados do colaborador.',
      },
      { status: 400 },
    );
  }
}

/**
 * DELETE /api/v1/users/[id]
 * Deactivates/blocks a staff member with strict self-deactivation protection.
 */
export async function DELETE(request: NextRequest, context: RouteContext) {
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

    const auth = await validateTenantAdminAuth(request, requestedTenantId, 'users.manage');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const targetUserId = id.trim();
    if (targetUserId === auth.userId) {
      return NextResponse.json(
        { error: 'Não é permitido desativar sua própria conta de gestor.' },
        { status: 400 },
      );
    }

    const ipAddress =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const updated = await updateTenantStaffUser(
      auth.tenantId,
      auth.userId,
      targetUserId,
      { isActive: false },
      ipAddress,
    );

    return NextResponse.json({
      success: true,
      staff: updated,
      message: 'Colaborador desativado com sucesso.',
    });
  } catch (error) {
    console.error('[API /api/v1/users/[id] DELETE] Erro inesperado:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Erro interno ao desativar colaborador.',
      },
      { status: 400 },
    );
  }
}
