import { NextResponse, type NextRequest } from 'next/server';
import { getChannelsSettings, updateChannelsSettings } from '@/lib/channels-service';
import { validateOperationalStaffAuth } from '@/lib/customer-service';
import { UpdateTenantChannelSettingsSchema } from '@pizzaria/api-contracts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();

    const auth = await validateOperationalStaffAuth(request, requestedTenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const settings = await getChannelsSettings(auth.tenantId);
    return NextResponse.json(settings);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao buscar configurações de canais';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();

    const auth = await validateOperationalStaffAuth(request, requestedTenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    if (auth.role !== 'tenant_admin' && auth.role !== 'superadmin') {
      return NextResponse.json(
        { error: 'Apenas administradores podem alterar configurações de canais.' },
        { status: 403 },
      );
    }

    const body = await request.json();
    const validated = UpdateTenantChannelSettingsSchema.parse(body);
    const updated = await updateChannelsSettings(auth.tenantId, validated);
    return NextResponse.json(updated);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Erro ao atualizar configurações de canais';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
