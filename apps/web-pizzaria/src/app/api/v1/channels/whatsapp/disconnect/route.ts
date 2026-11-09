import { NextResponse, type NextRequest } from 'next/server';
import { disconnectWhatsApp } from '@/lib/channels-service';
import { validateOperationalStaffAuth } from '@/lib/customer-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();

    const auth = await validateOperationalStaffAuth(request, requestedTenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    if (auth.role !== 'tenant_admin' && auth.role !== 'superadmin') {
      return NextResponse.json(
        { error: 'Apenas administradores podem desconectar o WhatsApp.' },
        { status: 403 },
      );
    }

    const result = await disconnectWhatsApp(auth.tenantId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao desconectar WhatsApp';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
