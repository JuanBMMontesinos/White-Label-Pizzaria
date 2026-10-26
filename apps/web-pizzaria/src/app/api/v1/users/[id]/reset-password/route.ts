import { NextResponse, type NextRequest } from 'next/server';
import { resetTenantStaffPassword, validateTenantAdminAuth } from '@/lib/user-management-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface ResetPasswordPayload {
  newPassword?: string;
  tenantId?: string;
}

/**
 * POST /api/v1/users/[id]/reset-password
 * Resets a staff member's password and returns the temporary credential to the manager.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json(
        { error: 'O identificador do colaborador é obrigatório.' },
        { status: 400 },
      );
    }

    let body: ResetPasswordPayload | null = null;
    try {
      body = (await request.json()) as ResetPasswordPayload;
    } catch {
      body = null;
    }

    const { searchParams } = new URL(request.url);
    const requestedTenantId = body?.tenantId || searchParams.get('tenantId')?.trim();

    const auth = await validateTenantAdminAuth(request, requestedTenantId, 'users.manage');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const ipAddress =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const result = await resetTenantStaffPassword(
      auth.tenantId,
      auth.userId,
      id.trim(),
      body?.newPassword,
      ipAddress,
    );

    return NextResponse.json({
      success: true,
      temporaryPassword: result.temporaryPassword,
      message: result.message,
    });
  } catch (error) {
    console.error('[API /api/v1/users/[id]/reset-password POST] Erro inesperado:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro interno ao redefinir senha do colaborador.',
      },
      { status: 400 },
    );
  }
}
