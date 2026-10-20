import { NextResponse, type NextRequest } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import type { Database } from '@pizzaria/database';
import { createClient as createServerSupabase } from '../../../lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getAdminSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy';

  return createSupabaseAdmin<Database>(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * GET /api/customer-profile?tenantId=<uuid>
 * Returns the authenticated customer's profile and delivery address isolated for the active pizzeria.
 * If this is the customer's first login in this pizzeria, automatically initializes their record in
 * `public.tenant_customers` using their Google OAuth name and email.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantId = searchParams.get('tenantId')?.trim();

    if (!tenantId) {
      return NextResponse.json({ error: 'O parâmetro tenantId é obrigatório.' }, { status: 400 });
    }

    const serverSupabase = await createServerSupabase();
    const {
      data: { user },
    } = await serverSupabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ profile: null }, { status: 200 });
    }

    const adminSupabase = getAdminSupabase();

    const defaultName =
      (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
      (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
      (user.email ? user.email.split('@')[0] : '') ||
      'Cliente';

    // 1. Query tenant_customers for (tenant_id, user_id)
    const { data: customerRow, error: customerError } = await adminSupabase
      .from('tenant_customers')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!customerError && customerRow) {
      return NextResponse.json(
        {
          profile: {
            tenantId: customerRow.tenant_id,
            userId: customerRow.user_id,
            name: customerRow.full_name || defaultName,
            email: customerRow.email || user.email || undefined,
            phone: customerRow.phone || '',
            address:
              customerRow.cep || customerRow.street || customerRow.number
                ? {
                    cep: customerRow.cep || '',
                    street: customerRow.street || '',
                    number: customerRow.number || '',
                    neighborhood: customerRow.neighborhood || '',
                    city: customerRow.city || 'São Paulo',
                    state: customerRow.state || 'SP',
                    complement: customerRow.complement || undefined,
                    referencePoint: customerRow.reference_point || undefined,
                  }
                : undefined,
            updatedAt: customerRow.updated_at,
          },
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store, max-age=0' },
        },
      );
    }

    // 2. Check if customer has any previous order in this tenant to recover phone/address
    const { data: latestOrder } = await adminSupabase
      .from('orders')
      .select('customer_name, customer_phone, delivery_address_json, updated_at')
      .eq('tenant_id', tenantId)
      .eq('customer_profile_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const addrJson =
      latestOrder?.delivery_address_json && typeof latestOrder.delivery_address_json === 'object'
        ? (latestOrder.delivery_address_json as Record<string, unknown>)
        : {};

    const recoveredAddress =
      typeof addrJson.street === 'string' && addrJson.street
        ? {
            cep: String(addrJson.cep || addrJson.postalCode || ''),
            street: String(addrJson.street || ''),
            number: String(addrJson.number || ''),
            neighborhood: String(addrJson.neighborhood || ''),
            city: String(addrJson.city || 'São Paulo'),
            state: String(addrJson.state || 'SP'),
            complement: addrJson.complement ? String(addrJson.complement) : undefined,
            referencePoint: addrJson.referencePoint ? String(addrJson.referencePoint) : undefined,
          }
        : undefined;

    const initialName = latestOrder?.customer_name || defaultName;
    const initialPhone = latestOrder?.customer_phone || user.phone || '';

    // 3. Auto-seed initial record in public.tenant_customers on first login in this pizzeria
    if (!customerError) {
      await adminSupabase.from('tenant_customers').upsert(
        {
          tenant_id: tenantId,
          user_id: user.id,
          full_name: initialName,
          email: user.email || null,
          phone: initialPhone || null,
          cep: recoveredAddress?.cep || null,
          street: recoveredAddress?.street || null,
          number: recoveredAddress?.number || null,
          complement: recoveredAddress?.complement || null,
          neighborhood: recoveredAddress?.neighborhood || null,
          city: recoveredAddress?.city || 'São Paulo',
          state: recoveredAddress?.state || 'SP',
          reference_point: recoveredAddress?.referencePoint || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'tenant_id,user_id' },
      );
    }

    return NextResponse.json(
      {
        profile: {
          tenantId,
          userId: user.id,
          name: initialName,
          email: user.email || undefined,
          phone: initialPhone,
          address: recoveredAddress,
          updatedAt: new Date().toISOString(),
        },
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar perfil do cliente.' },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/customer-profile
 * Persists or updates the authenticated customer's Name, Phone, Email and Delivery Address
 * strictly isolated by `tenantId` in `public.tenant_customers`.
 */
export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      tenantId?: string;
      name?: string;
      email?: string;
      phone?: string;
      address?: {
        cep?: string;
        street?: string;
        number?: string;
        neighborhood?: string;
        city?: string;
        state?: string;
        complement?: string;
        referencePoint?: string;
      };
    };

    const tenantId = body?.tenantId?.trim();
    if (!tenantId) {
      return NextResponse.json({ error: 'O parâmetro tenantId é obrigatório.' }, { status: 400 });
    }

    const serverSupabase = await createServerSupabase();
    const {
      data: { user },
    } = await serverSupabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Cliente não autenticado.' }, { status: 401 });
    }

    const adminSupabase = getAdminSupabase();

    const cleanName =
      body.name?.trim() ||
      (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
      (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
      'Cliente';

    const cleanEmail = body.email?.trim() || user.email || null;
    const cleanPhone = body.phone?.trim() || null;
    const addr = body.address;
    const nowIso = new Date().toISOString();

    // Ensure global public.profiles row exists so orders.customer_profile_id FK is always valid
    await adminSupabase.from('profiles').upsert(
      {
        id: user.id,
        tenant_id: tenantId,
        full_name: cleanName,
        role: 'customer',
        updated_at: nowIso,
      },
      { onConflict: 'id' },
    );

    // Upsert tenant-isolated customer profile in public.tenant_customers
    const { data: savedRow, error: upsertError } = await adminSupabase
      .from('tenant_customers')
      .upsert(
        {
          tenant_id: tenantId,
          user_id: user.id,
          full_name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          cep: addr?.cep?.trim() || null,
          street: addr?.street?.trim() || null,
          number: addr?.number?.trim() || null,
          complement: addr?.complement?.trim() || null,
          neighborhood: addr?.neighborhood?.trim() || null,
          city: addr?.city?.trim() || 'São Paulo',
          state: addr?.state?.trim() || 'SP',
          reference_point: addr?.referencePoint?.trim() || null,
          updated_at: nowIso,
        },
        { onConflict: 'tenant_id,user_id' },
      )
      .select()
      .maybeSingle();

    if (upsertError && process.env.NODE_ENV === 'development') {
      console.warn('tenant_customers upsert notice:', upsertError.message);
    }

    return NextResponse.json(
      {
        profile: {
          tenantId,
          userId: user.id,
          name: savedRow?.full_name || cleanName,
          email: savedRow?.email || cleanEmail || undefined,
          phone: savedRow?.phone || cleanPhone || '',
          address:
            addr?.cep || addr?.street || addr?.number
              ? {
                  cep: savedRow?.cep ?? addr?.cep ?? '',
                  street: savedRow?.street ?? addr?.street ?? '',
                  number: savedRow?.number ?? addr?.number ?? '',
                  neighborhood: savedRow?.neighborhood ?? addr?.neighborhood ?? '',
                  city: savedRow?.city ?? addr?.city ?? 'São Paulo',
                  state: savedRow?.state ?? addr?.state ?? 'SP',
                  complement: savedRow?.complement ?? addr?.complement ?? undefined,
                  referencePoint: savedRow?.reference_point ?? addr?.referencePoint ?? undefined,
                }
              : undefined,
          updatedAt: savedRow?.updated_at || nowIso,
        },
      },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao salvar perfil do cliente.' },
      { status: 500 },
    );
  }
}
