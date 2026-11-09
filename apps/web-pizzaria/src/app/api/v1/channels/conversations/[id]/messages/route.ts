import { NextResponse, type NextRequest } from 'next/server';
import {
  getTenantConversationMessages,
  sendConversationOperatorMessage,
} from '@/lib/channels-service';
import { validateOperationalStaffAuth } from '@/lib/customer-service';
import { SendOperatorMessageSchema } from '@pizzaria/api-contracts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();

    const auth = await validateOperationalStaffAuth(request, requestedTenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const messages = await getTenantConversationMessages(auth.tenantId, id);
    return NextResponse.json(messages);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao buscar mensagens';
    return NextResponse.json({ error: message }, { status: 500 });
  }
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
    const validated = SendOperatorMessageSchema.parse(body);

    const message = await sendConversationOperatorMessage(
      auth.tenantId,
      id,
      auth.userId,
      validated.content,
    );

    return NextResponse.json(message, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro ao enviar mensagem';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
