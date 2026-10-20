import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@pizzaria/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getServerSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy';

  return createClient<Database>(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body?.id || !body?.tenant_id || !body?.payment_method) {
      return NextResponse.json(
        { error: 'Dados obrigatórios do pedido ausentes.' },
        { status: 400 },
      );
    }

    const supabase = getServerSupabase();
    const customerProfileId =
      typeof body.customer_profile_id === 'string' && body.customer_profile_id.trim()
        ? body.customer_profile_id.trim()
        : null;

    if (customerProfileId) {
      // Ensure global public.profiles row exists to satisfy orders.customer_profile_id FK
      await supabase.from('profiles').upsert(
        {
          id: customerProfileId,
          tenant_id: body.tenant_id,
          full_name: body.customer_name || 'Cliente',
          role: 'customer',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      );

      // Also persist customer details and delivery address in public.tenant_customers
      const addrObj =
        body.delivery_address_json && typeof body.delivery_address_json === 'object'
          ? (body.delivery_address_json as Record<string, unknown>)
          : {};

      await supabase.from('tenant_customers').upsert(
        {
          tenant_id: body.tenant_id,
          user_id: customerProfileId,
          full_name: body.customer_name || 'Cliente',
          phone: body.customer_phone || null,
          cep: typeof addrObj.cep === 'string' ? addrObj.cep : null,
          street: typeof addrObj.street === 'string' ? addrObj.street : null,
          number: typeof addrObj.number === 'string' ? addrObj.number : null,
          complement: typeof addrObj.complement === 'string' ? addrObj.complement : null,
          neighborhood: typeof addrObj.neighborhood === 'string' ? addrObj.neighborhood : null,
          city: typeof addrObj.city === 'string' ? addrObj.city : 'São Paulo',
          state: typeof addrObj.state === 'string' ? addrObj.state : 'SP',
          reference_point:
            typeof addrObj.referencePoint === 'string' ? addrObj.referencePoint : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'tenant_id,user_id' },
      );
    }

    const { data, error } = await supabase
      .from('orders')
      .insert({
        id: body.id,
        tenant_id: body.tenant_id,
        customer_profile_id: customerProfileId,
        order_number: body.order_number || null,
        customer_name: body.customer_name || null,
        customer_phone: body.customer_phone || null,
        status: body.status || 'received',
        total_amount: typeof body.total_amount === 'number' ? body.total_amount : 0,
        delivery_fee: typeof body.delivery_fee === 'number' ? body.delivery_fee : 0,
        payment_method: body.payment_method,
        payment_status: body.payment_status || 'pending',
        customer_notes: body.customer_notes || null,
        estimated_delivery_minutes: body.estimated_delivery_minutes || 40,
        estimated_delivery_at: body.estimated_delivery_at || null,
        delivery_address_json: body.delivery_address_json || {},
        created_at: body.created_at || new Date().toISOString(),
        updated_at: body.updated_at || new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ order: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno ao criar pedido.' },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get('id');
    const phoneParam = searchParams.get('phone');
    const orderNumberParam = searchParams.get('orderNumber');
    const customerProfileIdParam = searchParams.get('customerProfileId');
    const tenantIdParam = searchParams.get('tenantId');

    const supabase = getServerSupabase();
    const selectFields =
      'id, order_number, tenant_id, customer_profile_id, status, payment_method, payment_status, total_amount, delivery_fee, customer_name, customer_phone, customer_notes, delivery_address_json, courier_name, courier_phone, courier_vehicle, estimated_delivery_minutes, estimated_delivery_at, created_at, updated_at';

    // 1. Lookup by customerProfileId, customer phone, or order number (strictly isolated by tenantId when provided)
    if (!orderId && (customerProfileIdParam || phoneParam || orderNumberParam)) {
      let query = supabase
        .from('orders')
        .select(selectFields)
        .order('created_at', { ascending: false })
        .limit(50);

      if (tenantIdParam) {
        query = query.eq('tenant_id', tenantIdParam);
      }

      const { data: rows, error } = await query;
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const cleanPhoneQuery = (phoneParam || '').replace(/\D/g, '');
      const cleanOrderNumQuery = (orderNumberParam || '').replace(/[^0-9]/g, '');
      const cleanProfileIdQuery = (customerProfileIdParam || '').trim();

      const matched = (rows || []).filter((row) => {
        if (cleanProfileIdQuery && row.customer_profile_id === cleanProfileIdQuery) {
          return true;
        }
        if (cleanOrderNumQuery) {
          const rowNum = (row.order_number || '').replace(/[^0-9]/g, '');
          if (rowNum === cleanOrderNumQuery) return true;
        }
        if (cleanPhoneQuery && cleanPhoneQuery.length >= 8) {
          const rowPhone = (row.customer_phone || '').replace(/\D/g, '');
          if (
            rowPhone &&
            (rowPhone.includes(cleanPhoneQuery) || cleanPhoneQuery.includes(rowPhone))
          ) {
            return true;
          }
        }
        return false;
      });

      return NextResponse.json(
        { orders: matched },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store, max-age=0' },
        },
      );
    }

    // 2. Lookup single order by UUID
    if (!orderId) {
      return NextResponse.json(
        { error: 'Informe id, phone ou orderNumber para consultar o pedido.' },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from('orders')
      .select(selectFields)
      .eq('id', orderId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 });
    }

    return NextResponse.json(
      { order: data },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno ao buscar pedido.' },
      { status: 500 },
    );
  }
}
