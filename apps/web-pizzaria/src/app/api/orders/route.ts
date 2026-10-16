import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import type { Database, OrderStatus, PaymentStatus } from '@pizzaria/database';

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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantId = searchParams.get('tenantId') || '11111111-1111-1111-1111-111111111111';

    const supabase = getServerSupabase();
    const { data: orders, error } = await supabase
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .in('status', [
        'pending_payment',
        'received',
        'confirmed',
        'preparing',
        'ready_for_pickup',
        'in_transit',
      ])
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const orderIds = (orders || []).map((o) => o.id);
    let orderItems: Database['public']['Tables']['order_items']['Row'][] = [];

    if (orderIds.length > 0) {
      const { data: items } = await supabase
        .from('order_items')
        .select('*')
        .in('order_id', orderIds);
      orderItems = items || [];
    }

    return NextResponse.json(
      { orders: orders || [], orderItems },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno ao listar pedidos.' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const orderId = body?.orderId as string | undefined;
    if (!orderId) {
      return NextResponse.json({ error: 'orderId é obrigatório.' }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const updatePayload: Database['public']['Tables']['orders']['Update'] = {
      updated_at: nowIso,
    };

    if (body.status) {
      updatePayload.status = body.status as OrderStatus;
    }
    if (body.paymentStatus) {
      updatePayload.payment_status = body.paymentStatus as PaymentStatus;
    }
    if (body.courierName !== undefined) {
      updatePayload.courier_name = body.courierName;
    }
    if (body.courierPhone !== undefined) {
      updatePayload.courier_phone = body.courierPhone;
    }
    if (body.courierVehicle !== undefined) {
      updatePayload.courier_vehicle = body.courierVehicle;
    }
    if (body.priority !== undefined) {
      updatePayload.priority = Boolean(body.priority);
    }
    if (body.priorityReason !== undefined) {
      updatePayload.priority_reason = body.priorityReason;
    }

    const supabase = getServerSupabase();
    const { data, error } = await supabase
      .from('orders')
      .update(updatePayload)
      .eq('id', orderId)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ order: data }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno ao atualizar pedido.' },
      { status: 500 },
    );
  }
}
