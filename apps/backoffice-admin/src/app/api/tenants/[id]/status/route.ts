import { NextResponse } from 'next/server';
import { setTenantActiveStatus } from '../../../../../lib/data/store';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { active, reason } = body as { active: boolean; reason?: string };

    if (typeof active !== 'boolean') {
      return NextResponse.json(
        { success: false, error: 'Parâmetro "active" booleano obrigatório.' },
        { status: 400 },
      );
    }

    const result = await setTenantActiveStatus(id, active, reason);
    return NextResponse.json({ success: true, data: result.tenant });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Erro ao alterar status de suspensão da pizzaria';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
