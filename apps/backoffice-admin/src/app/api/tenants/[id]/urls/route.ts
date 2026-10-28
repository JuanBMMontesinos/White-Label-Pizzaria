import { NextResponse } from 'next/server';
import { updateTenantCustomUrls } from '../../../../../lib/data/store';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await request.json()) as {
      store_url?: string | null;
      admin_url?: string | null;
    };

    const result = await updateTenantCustomUrls(id, {
      store_url: body.store_url,
      admin_url: body.admin_url,
    });

    return NextResponse.json({ success: true, data: result.tenant });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Erro ao atualizar links remotos da pizzaria';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
