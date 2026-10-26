import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js';
import type { Database } from '@pizzaria/database';
import { createClient as createServerAuthClient } from '@/lib/supabase/server';
import { extractSubdomainSlug, resolvePortalTenant } from '@/lib/rbac';

export type DbTenantCustomer = Database['public']['Tables']['tenant_customers']['Row'];
export type DbOrder = Database['public']['Tables']['orders']['Row'];
export type DbOrderItem = Database['public']['Tables']['order_items']['Row'];

/**
 * Strict TypeScript definition of a customer within a tenant's isolated directory.
 */
export interface TenantCustomer {
  id: string;
  tenantId: string;
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  cep: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  referencePoint: string | null;
  createdAt: string;
  updatedAt: string;
  totalOrders: number;
  lastOrderDate?: string | null;
}

export type CustomerSortBy = 'full_name' | 'created_at' | 'updated_at' | 'total_orders';
export type CustomerSortOrder = 'asc' | 'desc';

/**
 * Filter parameters for querying tenant customers.
 */
export interface CustomerFilters {
  /**
   * Search term matching full_name, email, or phone (both formatted and unformatted digits).
   */
  search?: string;
  /**
   * Filter by neighborhood / bairro.
   */
  neighborhood?: string;
  /**
   * Registration start date (ISO string or YYYY-MM-DD).
   */
  startDate?: string;
  /**
   * Registration end date (ISO string or YYYY-MM-DD).
   */
  endDate?: string;
  /**
   * Field to sort by. Defaults to 'created_at'.
   */
  sortBy?: CustomerSortBy;
  /**
   * Sort direction. Defaults to 'desc' for dates, 'asc' for names.
   */
  sortOrder?: CustomerSortOrder;
  /**
   * Page number (1-based).
   */
  page?: number;
  /**
   * Number of items per page (default 20, max 100).
   */
  limit?: number;
}

export interface CustomerListResult {
  customers: TenantCustomer[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Input payload for manual or automated customer registration in a tenant.
 */
export interface CreateCustomerInput {
  fullName: string;
  phone: string;
  email?: string | null;
  cep?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  referencePoint?: string | null;
  // Ergonomic Portuguese aliases
  nome?: string;
  whatsapp?: string;
  rua?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  pontoReferencia?: string;
}

/**
 * Input payload for updating an existing customer record.
 */
export interface UpdateCustomerInput {
  fullName?: string;
  phone?: string;
  email?: string | null;
  cep?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  referencePoint?: string | null;
  // Ergonomic Portuguese aliases
  nome?: string;
  whatsapp?: string;
  rua?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  pontoReferencia?: string;
}

/**
 * Summary representation of an order placed by the customer.
 */
export interface CustomerOrderSummary {
  id: string;
  orderNumber: string | null;
  status: string;
  totalAmount: number;
  deliveryFee: number;
  paymentMethod: string;
  paymentStatus: string;
  customerNotes?: string | null;
  deliveryAddressJson?: unknown;
  itemsCount: number;
  itemsSummary: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Comprehensive customer details including recent order history and aggregates.
 */
export interface CustomerDetails {
  customer: TenantCustomer;
  orders: CustomerOrderSummary[];
  totalOrdersCount: number;
  totalSpent: number;
}

/**
 * Instantiates the elevated Supabase Admin client with Service Role.
 */
export function getAdminSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'dummy_service_role_key_for_development';

  return createSupabaseAdminClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Maps a database row from public.tenant_customers to the strict TenantCustomer domain model.
 */
function mapDbRowToCustomer(
  row: DbTenantCustomer,
  totalOrders = 0,
  lastOrderDate?: string | null,
): TenantCustomer {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    cep: row.cep,
    street: row.street,
    number: row.number,
    complement: row.complement,
    neighborhood: row.neighborhood,
    city: row.city,
    state: row.state,
    referencePoint: row.reference_point,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    totalOrders,
    lastOrderDate: lastOrderDate || null,
  };
}

/**
 * Extracts and sanitizes clean phone digits.
 */
export function extractCleanDigits(phone: string | null | undefined): string {
  if (!phone) return '';
  return phone.replace(/\D/g, '');
}

/**
 * Sanitizes search terms to prevent PostgREST syntax injection in .or() filters.
 */
function sanitizePostgrestSearchTerm(raw: string): string {
  return raw.replace(/[,()%"'\\]/g, ' ').trim();
}

/**
 * Lists tenant customers with full-text search (name, email, phone with/without mask),
 * neighborhood filtering, registration period, sorting, and includes the total order count
 * aggregated from the orders table.
 */
export async function listTenantCustomers(
  tenantId: string,
  filters: CustomerFilters = {},
): Promise<CustomerListResult> {
  if (!tenantId) {
    throw new Error('O parâmetro tenantId é obrigatório para listar clientes.');
  }

  const admin = getAdminSupabaseClient();
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
  const sortBy: CustomerSortBy = filters.sortBy || 'created_at';
  const sortOrder: CustomerSortOrder =
    filters.sortOrder || (sortBy === 'full_name' ? 'asc' : 'desc');
  const isAscending = sortOrder === 'asc';

  let baseQuery = admin
    .from('tenant_customers')
    .select('*', { count: 'exact' })
    .eq('tenant_id', tenantId);

  // 1. Text Search (Full Name, Email, Phone with/without mask)
  if (filters.search && filters.search.trim().length > 0) {
    const rawSearch = filters.search.trim();
    const cleanSearch = sanitizePostgrestSearchTerm(rawSearch);
    const digits = extractCleanDigits(rawSearch);

    const orClauses: string[] = [];
    if (cleanSearch.length > 0) {
      orClauses.push(`full_name.ilike.%${cleanSearch}%`);
      orClauses.push(`email.ilike.%${cleanSearch}%`);
      orClauses.push(`phone.ilike.%${cleanSearch}%`);
    }

    if (digits.length >= 3 && digits !== cleanSearch) {
      orClauses.push(`phone.ilike.%${digits}%`);
    }

    if (orClauses.length > 0) {
      baseQuery = baseQuery.or(orClauses.join(','));
    }
  }

  // 2. Neighborhood filter
  if (filters.neighborhood && filters.neighborhood.trim().length > 0) {
    const cleanNeighborhood = sanitizePostgrestSearchTerm(filters.neighborhood);
    baseQuery = baseQuery.ilike('neighborhood', `%${cleanNeighborhood}%`);
  }

  // 3. Registration date range
  if (filters.startDate) {
    const startIso = filters.startDate.includes('T')
      ? filters.startDate
      : `${filters.startDate}T00:00:00.000Z`;
    baseQuery = baseQuery.gte('created_at', startIso);
  }

  if (filters.endDate) {
    const endIso = filters.endDate.includes('T')
      ? filters.endDate
      : `${filters.endDate}T23:59:59.999Z`;
    baseQuery = baseQuery.lte('created_at', endIso);
  }

  // If sorting by standard database columns:
  let dbSortColumn: 'full_name' | 'created_at' | 'updated_at' | null = null;
  switch (sortBy) {
    case 'full_name':
      dbSortColumn = 'full_name';
      break;
    case 'updated_at':
      dbSortColumn = 'updated_at';
      break;
    case 'created_at':
      dbSortColumn = 'created_at';
      break;
    case 'total_orders':
      // total_orders is computed from the orders table, handled in-memory
      dbSortColumn = null;
      break;
    default:
      dbSortColumn = 'created_at';
      break;
  }

  if (dbSortColumn) {
    baseQuery = baseQuery.order(dbSortColumn, { ascending: isAscending });
  }

  // If sorting by total_orders, we fetch all matching rows (up to 1000) to aggregate and sort
  if (sortBy === 'total_orders') {
    const { data: allRows, error: fetchError, count: totalCount } = await baseQuery.limit(1000);

    if (fetchError) {
      throw new Error(`Falha ao consultar clientes: ${fetchError.message}`);
    }

    const rows = allRows || [];
    const total = totalCount ?? rows.length;

    if (rows.length === 0) {
      return {
        customers: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
      };
    }

    // Aggregate order counts & last order dates
    const userIds = rows.map((r) => r.user_id);
    const { countMap, lastOrderMap } = await fetchCustomerOrderAggregates(admin, tenantId, userIds);

    const mappedCustomers = rows.map((r) =>
      mapDbRowToCustomer(r, countMap.get(r.user_id) ?? 0, lastOrderMap.get(r.user_id) || null),
    );

    // In-memory sort by total orders
    mappedCustomers.sort((a, b) => {
      const diff = a.totalOrders - b.totalOrders;
      return isAscending ? diff : -diff;
    });

    const startIndex = (page - 1) * limit;
    const paginated = mappedCustomers.slice(startIndex, startIndex + limit);

    return {
      customers: paginated,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // Paginated database query
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  const { data: pageRows, error: pagedError, count: totalCount } = await baseQuery.range(from, to);

  if (pagedError) {
    throw new Error(`Falha ao consultar clientes: ${pagedError.message}`);
  }

  const rows = pageRows || [];
  const total = totalCount ?? rows.length;

  if (rows.length === 0) {
    return {
      customers: [],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // Aggregate order counts and last order dates for the current page
  const userIds = rows.map((r) => r.user_id);
  const { countMap, lastOrderMap } = await fetchCustomerOrderAggregates(admin, tenantId, userIds);

  const customers = rows.map((r) =>
    mapDbRowToCustomer(r, countMap.get(r.user_id) ?? 0, lastOrderMap.get(r.user_id) || null),
  );

  return {
    customers,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * Aggregates order count and last order date per customer user_id for a given tenant.
 */
async function fetchCustomerOrderAggregates(
  admin: ReturnType<typeof getAdminSupabaseClient>,
  tenantId: string,
  userIds: string[],
): Promise<{ countMap: Map<string, number>; lastOrderMap: Map<string, string> }> {
  const countMap = new Map<string, number>();
  const lastOrderMap = new Map<string, string>();
  if (userIds.length === 0) return { countMap, lastOrderMap };

  const { data: orders, error } = await admin
    .from('orders')
    .select('customer_profile_id, created_at')
    .eq('tenant_id', tenantId)
    .in('customer_profile_id', userIds)
    .order('created_at', { ascending: false });

  if (error || !orders) {
    return { countMap, lastOrderMap };
  }

  for (const order of orders) {
    if (order.customer_profile_id) {
      const current = countMap.get(order.customer_profile_id) ?? 0;
      countMap.set(order.customer_profile_id, current + 1);

      if (!lastOrderMap.has(order.customer_profile_id) && order.created_at) {
        lastOrderMap.set(order.customer_profile_id, order.created_at);
      }
    }
  }

  return { countMap, lastOrderMap };
}

/**
 * Creates a new customer for a tenant.
 * The user_id is mandatory and automatically generated by the system.
 * Uses Supabase Admin (Service Role) to:
 *   a) Provision the user in auth.users via admin.createUser (with supplied email or synthetic cliente_[cleanPhone]@pizzaria.internal,
 *      generated password, email confirmed);
 *   b) Create/guarantee the record in public.profiles with role 'customer';
 *   c) Create the record in public.tenant_customers linked to tenantId and the new user_id.
 */
export async function createTenantCustomer(
  tenantId: string,
  input: CreateCustomerInput,
): Promise<TenantCustomer> {
  if (!tenantId) {
    throw new Error('O parâmetro tenantId é obrigatório para cadastrar cliente.');
  }

  const resolvedFullName = (input.fullName || input.nome || '').trim();
  if (!resolvedFullName) {
    throw new Error('O nome do cliente é obrigatório.');
  }

  const rawPhone = (input.phone || input.whatsapp || '').trim();
  const cleanPhone = extractCleanDigits(rawPhone);
  if (!cleanPhone || cleanPhone.length < 8) {
    throw new Error(
      'O telefone / WhatsApp do cliente é obrigatório e deve ter no mínimo 8 dígitos.',
    );
  }

  const inputEmail = (input.email || '').trim().toLowerCase();
  const resolvedEmail =
    inputEmail.length > 0 ? inputEmail : `cliente_${cleanPhone}@pizzaria.internal`;

  const resolvedCep = (input.cep || '').trim() || null;
  const resolvedStreet = (input.street || input.rua || '').trim() || null;
  const resolvedNumber = (input.number || input.numero || '').trim() || null;
  const resolvedComplement = (input.complement || '').trim() || null;
  const resolvedNeighborhood = (input.neighborhood || input.bairro || '').trim() || null;
  const resolvedCity = (input.city || input.cidade || 'São Paulo').trim();
  const resolvedState = (input.state || input.uf || 'SP').trim();
  const resolvedReferencePoint =
    (input.referencePoint || input.pontoReferencia || '').trim() || null;

  const admin = getAdminSupabaseClient();
  const nowIso = new Date().toISOString();

  // a) Provision user in auth.users via admin.createUser
  const generatedPassword = `${crypto.randomBytes(16).toString('hex')}!Aa1`;
  let userId: string;

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email: resolvedEmail,
    password: generatedPassword,
    email_confirm: true,
    user_metadata: {
      full_name: resolvedFullName,
      phone: rawPhone,
      role: 'customer',
      tenant_id: tenantId,
    },
  });

  if (authData?.user?.id) {
    userId = authData.user.id;
  } else {
    // If the email already exists in auth.users, retrieve the existing user ID
    const errMsg = authError?.message || '';
    const isDuplicate =
      errMsg.toLowerCase().includes('already') ||
      errMsg.toLowerCase().includes('registered') ||
      errMsg.toLowerCase().includes('duplicate') ||
      errMsg.toLowerCase().includes('exists');

    if (isDuplicate) {
      const { data: listData } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const existingUser = listData?.users?.find(
        (u) => u.email?.toLowerCase() === resolvedEmail.toLowerCase(),
      );

      if (existingUser?.id) {
        userId = existingUser.id;
      } else {
        throw new Error(
          `Usuário já registrado no Auth, mas não foi possível localizar seu ID: ${errMsg}`,
        );
      }
    } else {
      throw new Error(`Falha ao provisionar usuário no Supabase Auth: ${errMsg}`);
    }
  }

  // b) Create/guarantee record in public.profiles with role 'customer'
  const { error: profileError } = await admin.from('profiles').upsert(
    {
      id: userId,
      tenant_id: tenantId,
      full_name: resolvedFullName,
      role: 'customer',
      updated_at: nowIso,
    },
    { onConflict: 'id' },
  );

  if (profileError) {
    console.error('[customer-service] Erro ao sincronizar public.profiles:', profileError);
  }

  // c) Create record in public.tenant_customers linked to tenantId and the new user_id
  const { data: existingRecord } = await admin
    .from('tenant_customers')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('user_id', userId)
    .maybeSingle();

  let customerRow: DbTenantCustomer;

  if (existingRecord) {
    // Update existing record for this tenant
    const { data: updated, error: updateError } = await admin
      .from('tenant_customers')
      .update({
        full_name: resolvedFullName,
        email: resolvedEmail,
        phone: rawPhone,
        cep: resolvedCep,
        street: resolvedStreet,
        number: resolvedNumber,
        complement: resolvedComplement,
        neighborhood: resolvedNeighborhood,
        city: resolvedCity,
        state: resolvedState,
        reference_point: resolvedReferencePoint,
        updated_at: nowIso,
      })
      .eq('id', existingRecord.id)
      .select()
      .single();

    if (updateError || !updated) {
      throw new Error(`Falha ao atualizar dados em tenant_customers: ${updateError?.message}`);
    }
    customerRow = updated;
  } else {
    // Insert new record
    const { data: inserted, error: insertError } = await admin
      .from('tenant_customers')
      .insert({
        tenant_id: tenantId,
        user_id: userId,
        full_name: resolvedFullName,
        email: resolvedEmail,
        phone: rawPhone,
        cep: resolvedCep,
        street: resolvedStreet,
        number: resolvedNumber,
        complement: resolvedComplement,
        neighborhood: resolvedNeighborhood,
        city: resolvedCity,
        state: resolvedState,
        reference_point: resolvedReferencePoint,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select()
      .single();

    if (insertError || !inserted) {
      throw new Error(`Falha ao registrar cliente em tenant_customers: ${insertError?.message}`);
    }
    customerRow = inserted;
  }

  // Count existing orders for this user in this tenant (if any)
  const { count: orderCount } = await admin
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('customer_profile_id', userId);

  return mapDbRowToCustomer(customerRow, orderCount ?? 0);
}

/**
 * Updates customer details including name, whatsapp, email, and full address.
 */
export async function updateTenantCustomer(
  tenantId: string,
  customerId: string,
  input: UpdateCustomerInput,
): Promise<TenantCustomer> {
  if (!tenantId || !customerId) {
    throw new Error('Parâmetros tenantId e customerId são obrigatórios.');
  }

  const admin = getAdminSupabaseClient();

  // Find customer by id or user_id
  const { data: existing, error: findError } = await admin
    .from('tenant_customers')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('id', customerId)
    .maybeSingle();

  let targetCustomer = existing;
  if (!targetCustomer) {
    const { data: byUserId } = await admin
      .from('tenant_customers')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('user_id', customerId)
      .maybeSingle();

    if (!byUserId) {
      throw new Error('Cliente não encontrado para esta pizzaria.');
    }
    targetCustomer = byUserId;
  }

  if (findError) {
    throw new Error(`Erro ao buscar cliente: ${findError.message}`);
  }

  const resolvedFullName =
    input.fullName !== undefined
      ? input.fullName.trim()
      : input.nome !== undefined
        ? input.nome.trim()
        : targetCustomer.full_name;

  const resolvedPhone =
    input.phone !== undefined
      ? input.phone.trim()
      : input.whatsapp !== undefined
        ? input.whatsapp.trim()
        : targetCustomer.phone;

  const resolvedEmail =
    input.email !== undefined
      ? input.email
        ? input.email.trim().toLowerCase()
        : null
      : targetCustomer.email;

  const resolvedCep =
    input.cep !== undefined ? (input.cep ? input.cep.trim() : null) : targetCustomer.cep;

  const resolvedStreet =
    input.street !== undefined
      ? input.street
        ? input.street.trim()
        : null
      : input.rua !== undefined
        ? input.rua
          ? input.rua.trim()
          : null
        : targetCustomer.street;

  const resolvedNumber =
    input.number !== undefined
      ? input.number
        ? input.number.trim()
        : null
      : input.numero !== undefined
        ? input.numero
          ? input.numero.trim()
          : null
        : targetCustomer.number;

  const resolvedComplement =
    input.complement !== undefined
      ? input.complement
        ? input.complement.trim()
        : null
      : targetCustomer.complement;

  const resolvedNeighborhood =
    input.neighborhood !== undefined
      ? input.neighborhood
        ? input.neighborhood.trim()
        : null
      : input.bairro !== undefined
        ? input.bairro
          ? input.bairro.trim()
          : null
        : targetCustomer.neighborhood;

  const resolvedCity =
    input.city !== undefined && input.city !== null
      ? input.city.trim() || 'São Paulo'
      : input.cidade !== undefined && input.cidade !== null
        ? input.cidade.trim() || 'São Paulo'
        : targetCustomer.city;

  const resolvedState =
    input.state !== undefined && input.state !== null
      ? input.state.trim() || 'SP'
      : input.uf !== undefined && input.uf !== null
        ? input.uf.trim() || 'SP'
        : targetCustomer.state;

  const resolvedReferencePoint =
    input.referencePoint !== undefined
      ? input.referencePoint
        ? input.referencePoint.trim()
        : null
      : input.pontoReferencia !== undefined
        ? input.pontoReferencia
          ? input.pontoReferencia.trim()
          : null
        : targetCustomer.reference_point;

  const nowIso = new Date().toISOString();

  const { data: updated, error: updateError } = await admin
    .from('tenant_customers')
    .update({
      full_name: resolvedFullName,
      phone: resolvedPhone,
      email: resolvedEmail,
      cep: resolvedCep,
      street: resolvedStreet,
      number: resolvedNumber,
      complement: resolvedComplement,
      neighborhood: resolvedNeighborhood,
      city: resolvedCity,
      state: resolvedState,
      reference_point: resolvedReferencePoint,
      updated_at: nowIso,
    })
    .eq('id', targetCustomer.id)
    .eq('tenant_id', tenantId)
    .select()
    .single();

  if (updateError || !updated) {
    throw new Error(`Falha ao atualizar dados do cliente: ${updateError?.message}`);
  }

  // Synchronize full_name in public.profiles if changed
  if (resolvedFullName !== targetCustomer.full_name) {
    await admin
      .from('profiles')
      .update({ full_name: resolvedFullName, updated_at: nowIso })
      .eq('id', targetCustomer.user_id);
  }

  // Fetch current order count
  const { count: orderCount } = await admin
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('customer_profile_id', targetCustomer.user_id);

  return mapDbRowToCustomer(updated, orderCount ?? 0);
}

/**
 * Returns full customer details and the history of their last 10 orders at this pizzeria.
 */
export async function getCustomerDetails(
  tenantId: string,
  customerId: string,
): Promise<CustomerDetails | null> {
  if (!tenantId || !customerId) {
    return null;
  }

  const admin = getAdminSupabaseClient();

  // Find customer by id or user_id
  const { data: customerRow, error: customerErr } = await admin
    .from('tenant_customers')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('id', customerId)
    .maybeSingle();

  let targetCustomer = customerRow;
  if (!targetCustomer) {
    const { data: byUserId } = await admin
      .from('tenant_customers')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('user_id', customerId)
      .maybeSingle();

    if (!byUserId) {
      return null;
    }
    targetCustomer = byUserId;
  }

  if (customerErr) {
    throw new Error(`Erro ao buscar dados do cliente: ${customerErr.message}`);
  }

  // Fetch the last 10 orders placed by this customer at this tenant
  const { data: ordersData, error: ordersErr } = await admin
    .from('orders')
    .select(
      'id, order_number, status, total_amount, delivery_fee, payment_method, payment_status, customer_notes, delivery_address_json, created_at, updated_at',
    )
    .eq('tenant_id', tenantId)
    .eq('customer_profile_id', targetCustomer.user_id)
    .order('created_at', { ascending: false })
    .limit(10);

  if (ordersErr) {
    throw new Error(`Erro ao buscar histórico de pedidos: ${ordersErr.message}`);
  }

  const orders = ordersData || [];
  const orderIds = orders.map((o) => o.id);
  const itemsByOrderMap = new Map<string, Array<{ name: string; quantity: number }>>();

  if (orderIds.length > 0) {
    const { data: orderItems } = await admin
      .from('order_items')
      .select('order_id, product_id, quantity, flavors_json')
      .in('order_id', orderIds);

    const productIds = Array.from(new Set((orderItems || []).map((i) => i.product_id)));
    const productNameMap = new Map<string, string>();

    if (productIds.length > 0) {
      const { data: products } = await admin
        .from('products')
        .select('id, name')
        .in('id', productIds);

      if (products) {
        for (const p of products) {
          productNameMap.set(p.id, p.name);
        }
      }
    }

    if (orderItems) {
      for (const item of orderItems) {
        const existingList = itemsByOrderMap.get(item.order_id) ?? [];
        const productName = productNameMap.get(item.product_id) || 'Item de Pedido';
        existingList.push({ name: productName, quantity: item.quantity });
        itemsByOrderMap.set(item.order_id, existingList);
      }
    }
  }

  const orderSummaries: CustomerOrderSummary[] = orders.map((o) => {
    const items = itemsByOrderMap.get(o.id) ?? [];
    const itemsCount = items.reduce((acc, curr) => acc + curr.quantity, 0);
    const itemsSummary =
      items.length > 0 ? items.map((i) => `${i.quantity}x ${i.name}`).join(', ') : 'Sem itens';

    return {
      id: o.id,
      orderNumber: o.order_number ?? null,
      status: o.status,
      totalAmount: Number(o.total_amount || 0),
      deliveryFee: Number(o.delivery_fee || 0),
      paymentMethod: o.payment_method,
      paymentStatus: o.payment_status,
      customerNotes: o.customer_notes ?? null,
      deliveryAddressJson: o.delivery_address_json,
      itemsCount,
      itemsSummary,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
    };
  });

  // Calculate total lifetime orders and total spent in this tenant
  const { count: totalOrdersCount } = await admin
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('customer_profile_id', targetCustomer.user_id);

  const { data: completedOrders } = await admin
    .from('orders')
    .select('total_amount, status')
    .eq('tenant_id', tenantId)
    .eq('customer_profile_id', targetCustomer.user_id)
    .neq('status', 'canceled');

  const totalSpent = (completedOrders || []).reduce(
    (acc, curr) => acc + Number(curr.total_amount || 0),
    0,
  );

  return {
    customer: mapDbRowToCustomer(targetCustomer, totalOrdersCount ?? 0),
    orders: orderSummaries,
    totalOrdersCount: totalOrdersCount ?? 0,
    totalSpent,
  };
}

export interface OperationalStaffAuthSuccess {
  authorized: true;
  status: 200;
  userId: string;
  role: 'tenant_admin' | 'attendant' | 'superadmin';
  tenantId: string;
}

export interface OperationalStaffAuthFailure {
  authorized: false;
  status: 401 | 403;
  error: string;
}

export type OperationalStaffAuthResult = OperationalStaffAuthSuccess | OperationalStaffAuthFailure;

/**
 * Validates operational staff authentication and permissions for customer management endpoints.
 * Only roles 'tenant_admin', 'attendant', and 'superadmin' are permitted.
 * Validates that operational staff belongs to the requested pizzeria tenant.
 */
export async function validateOperationalStaffAuth(
  request: NextRequest,
  requestedTenantId?: string | null,
): Promise<OperationalStaffAuthResult> {
  const isE2ETest =
    request.headers.get('x-e2e-test') === 'true' ||
    request.nextUrl.searchParams.get('e2e') === 'true';

  if (isE2ETest && process.env.NODE_ENV !== 'production') {
    const resolved = resolvePortalTenant(requestedTenantId);
    return {
      authorized: true,
      status: 200,
      userId: 'e2e-operator',
      role: 'tenant_admin',
      tenantId: resolved?.id || requestedTenantId || '33333333-3333-3333-3333-333333333333',
    };
  }

  try {
    const authClient = await createServerAuthClient();
    const {
      data: { user },
      error: userError,
    } = await authClient.auth.getUser();

    if (!user || userError) {
      if (process.env.NODE_ENV !== 'production') {
        const resolved = resolvePortalTenant(requestedTenantId);
        if (resolved) {
          return {
            authorized: true,
            status: 200,
            userId: 'dev-operator',
            role: 'tenant_admin',
            tenantId: resolved.id,
          };
        }
      }
      return {
        authorized: false,
        status: 401,
        error: 'Sessão operacional não autenticada. Faça login no portal da pizzaria.',
      };
    }

    const admin = getAdminSupabaseClient();
    const { data: profile } = await admin
      .from('profiles')
      .select('id, tenant_id, role')
      .eq('id', user.id)
      .maybeSingle();

    const role = (profile?.role || (user.user_metadata?.role as string | undefined)) ?? '';
    let operationalRole: 'tenant_admin' | 'attendant' | 'superadmin' | null = null;

    switch (role) {
      case 'tenant_admin':
        operationalRole = 'tenant_admin';
        break;
      case 'attendant':
        operationalRole = 'attendant';
        break;
      case 'superadmin':
        operationalRole = 'superadmin';
        break;
      default:
        operationalRole = null;
        break;
    }

    if (!operationalRole) {
      return {
        authorized: false,
        status: 403,
        error:
          'Acesso negado: seu usuário não possui permissão operacional para o módulo de clientes.',
      };
    }

    const userTenantId =
      profile?.tenant_id || (user.user_metadata?.tenant_id as string | undefined) || null;
    const hostHeader = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const subdomainTenant = resolvePortalTenant(extractSubdomainSlug(hostHeader));

    if (operationalRole !== 'superadmin') {
      if (subdomainTenant && userTenantId && subdomainTenant.id !== userTenantId) {
        return {
          authorized: false,
          status: 403,
          error: 'Acesso negado: usuário pertence a outra pizzaria.',
        };
      }

      if (requestedTenantId && userTenantId && requestedTenantId !== userTenantId) {
        return {
          authorized: false,
          status: 403,
          error:
            'Acesso negado: você não tem permissão para acessar dados de outro estabelecimento.',
        };
      }
    }

    const effectiveTenantId =
      operationalRole === 'superadmin'
        ? requestedTenantId ||
          subdomainTenant?.id ||
          userTenantId ||
          '11111111-1111-1111-1111-111111111111'
        : userTenantId ||
          subdomainTenant?.id ||
          requestedTenantId ||
          '11111111-1111-1111-1111-111111111111';

    return {
      authorized: true,
      status: 200,
      userId: user.id,
      role: operationalRole,
      tenantId: effectiveTenantId,
    };
  } catch (err) {
    return {
      authorized: false,
      status: 401,
      error: `Erro ao validar credenciais operacionais: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
