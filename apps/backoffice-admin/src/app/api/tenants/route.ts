import { NextResponse } from 'next/server';
import { getTenants, createTenant } from '../../../lib/data/store';
import type { CreateTenantInput } from '../../../lib/data/types';

export async function GET() {
  try {
    const tenants = await getTenants();
    return NextResponse.json({ success: true, data: tenants });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao listar pizzarias';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateTenantInput;

    // Basic validation
    if (!body.business_name || !body.cnpj || !body.slug) {
      return NextResponse.json(
        {
          success: false,
          error: 'Campos obrigatórios ausentes: Nome fantasia, CNPJ e Subdomínio/Slug.',
        },
        { status: 400 },
      );
    }

    const created = await createTenant(body);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao criar instância de pizzaria';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
