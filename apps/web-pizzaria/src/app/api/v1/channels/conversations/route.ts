import { NextResponse, type NextRequest } from 'next/server';
import { listTenantConversations } from '@/lib/channels-service';
import { validateOperationalStaffAuth } from '@/lib/customer-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();
    const channel = searchParams.get('channel')?.trim() || undefined;
    const isHumanHandoffRaw = searchParams.get('isHumanHandoff');
    const limitRaw = searchParams.get('limit');

    const auth = await validateOperationalStaffAuth(request, requestedTenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const conversations = await listTenantConversations(auth.tenantId, {
      channel,
      isHumanHandoff: isHumanHandoffRaw !== null ? isHumanHandoffRaw === 'true' : undefined,
      limit: limitRaw ? Number.parseInt(limitRaw, 10) : undefined,
    });

    return NextResponse.json(conversations);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao listar conversas';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
