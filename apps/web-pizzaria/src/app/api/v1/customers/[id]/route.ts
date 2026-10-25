import { NextResponse, type NextRequest } from 'next/server';
import {
  getCustomerDetails,
  updateTenantCustomer,
  validateOperationalStaffAuth,
  type UpdateCustomerInput,
} from '@/lib/customer-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/v1/customers/[id]
 * Retrieves customer profile and the history of their last 10 orders at this pizzeria.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json(
        { error: 'O identificador do cliente é obrigatório.' },
        { status: 400 },
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();

    const auth = await validateOperationalStaffAuth(request, requestedTenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const customerDetails = await getCustomerDetails(auth.tenantId, id.trim());
    if (!customerDetails) {
      return NextResponse.json(
        { error: 'Cliente não encontrado nesta pizzaria.' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: customerDetails,
    });
  } catch (error) {
    console.error('[API /api/v1/customers/[id] GET] Erro inesperado:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Erro interno ao consultar detalhes do cliente.',
      },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/v1/customers/[id]
 * Updates customer details including name, whatsapp, email, and full delivery address
 * (cep, rua, número, complemento, bairro, cidade, uf, ponto de referência).
 */
export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json(
        { error: 'O identificador do cliente é obrigatório.' },
        { status: 400 },
      );
    }

    const body = (await request.json()) as (UpdateCustomerInput & { tenantId?: string }) | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Corpo da requisição inválido ou ausente.' },
        { status: 400 },
      );
    }

    const auth = await validateOperationalStaffAuth(request, body.tenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const updatedCustomer = await updateTenantCustomer(auth.tenantId, id.trim(), body);

    return NextResponse.json({
      success: true,
      customer: updatedCustomer,
      message: 'Dados do cliente atualizados com sucesso.',
    });
  } catch (error) {
    console.error('[API /api/v1/customers/[id] PUT] Erro inesperado:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Erro interno ao atualizar dados do cliente.',
      },
      { status: 500 },
    );
  }
}
