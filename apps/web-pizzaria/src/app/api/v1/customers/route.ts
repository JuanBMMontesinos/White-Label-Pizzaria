import { NextResponse, type NextRequest } from 'next/server';
import {
  listTenantCustomers,
  createTenantCustomer,
  validateOperationalStaffAuth,
  type CustomerFilters,
  type CustomerSortBy,
  type CustomerSortOrder,
  type CreateCustomerInput,
} from '@/lib/customer-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/customers
 * Lists customers belonging to the active tenant with filters (search by name/email/phone,
 * neighborhood, registration date range, sorting, and pagination), including total order counts.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId')?.trim();
    const searchParam = searchParams.get('search')?.trim();
    const neighborhoodParam =
      searchParams.get('neighborhood')?.trim() || searchParams.get('bairro')?.trim();
    const startDateParam =
      searchParams.get('startDate')?.trim() || searchParams.get('start_date')?.trim();
    const endDateParam =
      searchParams.get('endDate')?.trim() || searchParams.get('end_date')?.trim();
    const sortByRaw =
      searchParams.get('sortBy')?.trim().toLowerCase() ||
      searchParams.get('sort_by')?.trim().toLowerCase();
    const sortOrderRaw =
      searchParams.get('sortOrder')?.trim().toLowerCase() ||
      searchParams.get('sort_order')?.trim().toLowerCase();
    const pageRaw = searchParams.get('page');
    const limitRaw = searchParams.get('limit');

    const auth = await validateOperationalStaffAuth(request, requestedTenantId);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let sortBy: CustomerSortBy | undefined;
    switch (sortByRaw) {
      case 'full_name':
        sortBy = 'full_name';
        break;
      case 'created_at':
        sortBy = 'created_at';
        break;
      case 'updated_at':
        sortBy = 'updated_at';
        break;
      case 'total_orders':
        sortBy = 'total_orders';
        break;
      default:
        sortBy = undefined;
        break;
    }

    let sortOrder: CustomerSortOrder | undefined;
    switch (sortOrderRaw) {
      case 'asc':
        sortOrder = 'asc';
        break;
      case 'desc':
        sortOrder = 'desc';
        break;
      default:
        sortOrder = undefined;
        break;
    }

    const page = pageRaw ? parseInt(pageRaw, 10) : undefined;
    const limit = limitRaw ? parseInt(limitRaw, 10) : undefined;

    const filters: CustomerFilters = {
      search: searchParam || undefined,
      neighborhood: neighborhoodParam || undefined,
      startDate: startDateParam || undefined,
      endDate: endDateParam || undefined,
      sortBy,
      sortOrder,
      page: Number.isNaN(page) ? undefined : page,
      limit: Number.isNaN(limit) ? undefined : limit,
    };

    const result = await listTenantCustomers(auth.tenantId, filters);

    return NextResponse.json({
      success: true,
      data: result.customers,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    });
  } catch (error) {
    console.error('[API /api/v1/customers GET] Erro inesperado:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Erro interno ao consultar clientes.',
      },
      { status: 500 },
    );
  }
}

/**
 * POST /api/v1/customers
 * Registers a new customer manually. Automatically generates user_id in auth.users,
 * ensures a customer profile in public.profiles, and creates the tenant customer record.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as (CreateCustomerInput & { tenantId?: string }) | null;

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

    const resolvedName = (body.fullName || body.nome || '').trim();
    if (!resolvedName) {
      return NextResponse.json({ error: 'O nome do cliente é obrigatório.' }, { status: 400 });
    }

    const resolvedPhone = (body.phone || body.whatsapp || '').trim();
    if (!resolvedPhone) {
      return NextResponse.json(
        { error: 'O telefone / WhatsApp do cliente é obrigatório.' },
        { status: 400 },
      );
    }

    const customer = await createTenantCustomer(auth.tenantId, body);

    return NextResponse.json(
      {
        success: true,
        customer,
        message: 'Cliente cadastrado com sucesso.',
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('[API /api/v1/customers POST] Erro inesperado:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Erro interno ao cadastrar cliente.',
      },
      { status: 500 },
    );
  }
}
