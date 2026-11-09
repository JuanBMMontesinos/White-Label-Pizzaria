import { NextResponse, type NextRequest } from 'next/server';
import { setConversationHandoff } from '@/lib/channels-service';
import { validateOperationalStaffAuth } from '@/lib/customer-service';
import { SetHandoffStatusSchema } from '@pizzaria/api-contracts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();

    const auth = await validateOperationalStaffAuth(request, requestedTenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const validated = SetHandoffStatusSchema.parse(body);

    const updated = await setConversationHandoff(
      auth.tenantId,
      id,
      validated.isHumanHandoff,
      auth.userId,
    );

    return NextResponse.json(updated);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao alterar transbordo';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
