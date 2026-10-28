import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sha256, logSecurityAudit } from '@pizzaria/security';
import type {
  TenantWithDetails,
  ExecutiveMetrics,
  AuditLogItem,
  CreateTenantInput,
  PlanPricingModel,
  SubscriptionStatus,
  WeeklyTrendData,
  TenantMobileBuildRecord,
} from './types';

function getSupabaseAdminClient(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('placeholder')) {
    return null;
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// Canonical pre-seeded tenants aligned with Supabase seed.sql & 00010_operational_rbac_and_teste_seed.sql
const initialTenants: TenantWithDetails[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'forneria-napoletana',
    business_name: 'Forneria Napoletana Artesanal LTDA',
    cnpj: '12.345.678/0001-90',
    cnpj_hash: sha256('12.345.678/0001-90'),
    phone: '(11) 98888-1111',
    owner_name: 'Giovanni Rossi',
    owner_email: 'admin@napoletana.com.br',
    active: true,
    subscription_status: 'active',
    plan: 'Plano Pro Híbrido',
    plan_type: 'hybrid',
    saas_monthly_fee: 99.0,
    saas_fee_fixed: 0.0,
    saas_fee_percent: 0.02,
    primary_color: '#C1121F',
    secondary_color: '#780000',
    logo_url:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 306.0,
    orders_count: 3,
    renewal_date: '2026-11-15',
    days_until_renewal: 20,
    created_at: '2026-01-15T10:00:00.000Z',
    updated_at: '2026-10-26T10:00:00.000Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    slug: 'don-corleone-pizzaria',
    business_name: 'Don Corleone Pizzaria Gourmet ME',
    cnpj: '98.765.432/0001-10',
    cnpj_hash: sha256('98.765.432/0001-10'),
    phone: '(21) 99999-3333',
    owner_name: 'Vito Corleone',
    owner_email: 'admin@doncorleone.com.br',
    active: true,
    subscription_status: 'active',
    plan: 'Taxa por Pedido',
    plan_type: 'order_fee',
    saas_monthly_fee: 0.0,
    saas_fee_fixed: 0.75,
    saas_fee_percent: 0.0,
    primary_color: '#1B4332',
    secondary_color: '#2D6A4F',
    logo_url:
      'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 196.0,
    orders_count: 2,
    renewal_date: '2026-11-20',
    days_until_renewal: 25,
    created_at: '2026-02-10T14:20:00.000Z',
    updated_at: '2026-10-26T10:00:00.000Z',
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    slug: 'pizzaria-teste-online',
    business_name: 'Pizzaria Teste',
    cnpj: '45.123.789/0001-55',
    cnpj_hash: sha256('45.123.789/0001-55'),
    phone: '(11) 96666-1111',
    owner_name: 'Carlos Mendes',
    owner_email: 'admin@pizzariateste.com.br',
    active: true,
    subscription_status: 'active',
    plan: 'Mensalidade Fixa',
    plan_type: 'fixed',
    saas_monthly_fee: 149.0,
    saas_fee_fixed: 0.0,
    saas_fee_percent: 0.0,
    primary_color: '#D97706',
    secondary_color: '#92400E',
    logo_url:
      'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 215.5,
    orders_count: 3,
    renewal_date: '2026-11-25',
    days_until_renewal: 30,
    created_at: '2026-03-01T09:00:00.000Z',
    updated_at: '2026-10-26T10:00:00.000Z',
  },
];

const canonicalDefaultsById = new Map<string, TenantWithDetails>(
  initialTenants.map((tenant) => [tenant.id, tenant]),
);

const initialAuditLogs: AuditLogItem[] = [
  {
    id: 'log-001',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    tenant_name: 'Forneria Napoletana Artesanal LTDA',
    actor_id: '00000000-0000-0000-0000-000000000001',
    actor_name: 'Superadmin Global (Dono do SaaS)',
    action: 'UPDATE_SPLIT_GATEWAY_CONFIG',
    resource: 'tenant_settings',
    details: {
      gateway: 'mercadopago',
      split_rate_percent: 2.0,
      saas_monthly_fee: 99.0,
    },
    ip_address: '177.136.241.10',
    timestamp: '2026-10-01T14:30:00.000Z',
  },
  {
    id: 'log-002',
    tenant_id: '33333333-3333-3333-3333-333333333333',
    tenant_name: 'Pizzaria Teste',
    actor_id: '00000000-0000-0000-0000-000000000001',
    actor_name: 'Superadmin Global (Dono do SaaS)',
    action: 'CREATE_TENANT_ONBOARDING',
    resource: 'tenants',
    details: {
      plan_type: 'fixed',
      primary_color: '#D97706',
      slug: 'pizzaria-teste-online',
      owner_email: 'admin@pizzariateste.com.br',
    },
    ip_address: '200.189.112.5',
    timestamp: '2026-09-26T15:00:00.000Z',
  },
];

// Fallback in-memory stores if Supabase is offline
const tenantsStore = [...initialTenants];
const auditLogsStore = [...initialAuditLogs];

interface DbTenantRow {
  id: string;
  slug: string;
  business_name: string;
  cnpj_hash: string;
  cnpj?: string | null;
  phone?: string | null;
  owner_name?: string | null;
  owner_email?: string | null;
  active: boolean;
  plan: string;
  subscription_status?: string | null;
  plan_type?: string | null;
  saas_monthly_fee?: number | string | null;
  renewal_date?: string | null;
  suspension_reason?: string | null;
  suspended_at?: string | null;
  created_at: string;
  updated_at: string;
}

interface SaasContractMeta {
  cnpj?: string;
  phone?: string;
  owner_name?: string;
  owner_email?: string;
  subscription_status?: string;
  plan_type?: string;
  plan_label?: string;
  saas_monthly_fee?: number;
  renewal_date?: string;
  suspension_reason?: string | null;
  suspended_at?: string | null;
}

interface DbTenantSettingsRow {
  tenant_id: string;
  primary_color: string;
  secondary_color: string;
  logo_url: string | null;
  delivery_fee_base: number | string;
  saas_fee_type: 'fixed' | 'percentage' | 'hybrid';
  saas_fee_fixed: number | string;
  saas_fee_percent: number | string;
  gateway_settings_json?: {
    saas_contract?: SaasContractMeta;
    custom_urls?: {
      store_url?: string | null;
      admin_url?: string | null;
    };
    [key: string]: unknown;
  } | null;
}

interface DbOrderRow {
  id: string;
  tenant_id: string;
  total_amount: number | string;
  status: string;
  payment_method: string;
  created_at: string;
}

function computeDaysUntilRenewal(renewalDateStr: string): number {
  const parsed = new Date(`${renewalDateStr}T23:59:59`);
  if (Number.isNaN(parsed.getTime())) {
    return 30;
  }
  const diffMs = parsed.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function normalizeSubscriptionStatus(
  active: boolean,
  rawStatus?: string | null,
): SubscriptionStatus {
  if (!active) {
    return 'suspended_overdue';
  }
  switch (rawStatus) {
    case 'trial':
      return 'trial';
    case 'pending_setup':
      return 'pending_setup';
    case 'past_due':
    case 'suspended':
    case 'suspended_overdue':
      return 'suspended_overdue';
    default:
      return 'active';
  }
}

function resolvePlanModelAndFees(
  row: DbTenantRow,
  settings: DbTenantSettingsRow | undefined,
  contract: SaasContractMeta | undefined,
  fallback: TenantWithDetails | undefined,
): {
  planType: PlanPricingModel;
  planLabel: string;
  saasMonthlyFee: number;
  saasFeeFixed: number;
  saasFeePercent: number;
} {
  const rawPlanType = row.plan_type || contract?.plan_type;
  const dbFeeFixed =
    settings !== undefined ? Number(settings.saas_fee_fixed) : (fallback?.saas_fee_fixed ?? 0);
  const dbFeePercent =
    settings !== undefined ? Number(settings.saas_fee_percent) : (fallback?.saas_fee_percent ?? 0);

  let planType: PlanPricingModel;
  if (rawPlanType === 'fixed' || rawPlanType === 'order_fee' || rawPlanType === 'hybrid') {
    planType = rawPlanType;
  } else if (settings?.saas_fee_type === 'hybrid' || (dbFeePercent > 0 && row.plan === 'premium')) {
    planType = 'hybrid';
  } else if (settings?.saas_fee_type === 'percentage' || dbFeeFixed > 0) {
    planType = fallback?.plan_type ?? 'order_fee';
  } else {
    planType = fallback?.plan_type ?? 'fixed';
  }

  const rawMonthly =
    row.saas_monthly_fee !== undefined && row.saas_monthly_fee !== null
      ? Number(row.saas_monthly_fee)
      : contract?.saas_monthly_fee !== undefined
        ? Number(contract.saas_monthly_fee)
        : fallback?.saas_monthly_fee;

  let saasMonthlyFee = 0;
  let saasFeeFixed = dbFeeFixed;
  let saasFeePercent = dbFeePercent;
  let planLabel = contract?.plan_label || fallback?.plan || 'Mensalidade Fixa';

  if (planType === 'fixed') {
    saasMonthlyFee = rawMonthly !== undefined && rawMonthly > 0 ? rawMonthly : 149.0;
    saasFeeFixed = 0.0;
    saasFeePercent = 0.0;
    planLabel = contract?.plan_label || 'Mensalidade Fixa';
  } else if (planType === 'order_fee') {
    saasMonthlyFee = 0.0;
    saasFeeFixed = dbFeeFixed > 0 ? dbFeeFixed : 0.75;
    saasFeePercent = dbFeePercent;
    planLabel = contract?.plan_label || 'Taxa por Pedido';
  } else {
    saasMonthlyFee = rawMonthly !== undefined && rawMonthly > 0 ? rawMonthly : 99.0;
    saasFeeFixed = 0.0;
    saasFeePercent = dbFeePercent > 0 ? dbFeePercent : 0.02;
    planLabel = contract?.plan_label || 'Plano Pro Híbrido';
  }

  return {
    planType,
    planLabel,
    saasMonthlyFee,
    saasFeeFixed,
    saasFeePercent,
  };
}

export async function getTenants(): Promise<TenantWithDetails[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return [...tenantsStore];
  }

  try {
    const [tenantsRes, settingsRes, ordersRes, profilesRes] = await Promise.all([
      supabase.from('tenants').select('*').order('created_at', { ascending: false }),
      supabase.from('tenant_settings').select('*'),
      supabase.from('orders').select('id, tenant_id, total_amount, status'),
      supabase
        .from('profiles')
        .select('tenant_id, full_name, email, phone, role')
        .eq('role', 'tenant_admin'),
    ]);

    if (tenantsRes.error || !tenantsRes.data || tenantsRes.data.length === 0) {
      return [...tenantsStore];
    }

    const settingsByTenantId = new Map<string, DbTenantSettingsRow>();
    for (const s of (settingsRes.data ?? []) as DbTenantSettingsRow[]) {
      settingsByTenantId.set(s.tenant_id, s);
    }

    const adminProfileByTenantId = new Map<
      string,
      { full_name: string; email: string | null; phone: string | null }
    >();
    for (const p of (profilesRes.data ?? []) as Array<{
      tenant_id: string | null;
      full_name: string;
      email: string | null;
      phone: string | null;
    }>) {
      if (p.tenant_id && !adminProfileByTenantId.has(p.tenant_id)) {
        adminProfileByTenantId.set(p.tenant_id, p);
      }
    }

    const orderAggByTenantId = new Map<string, { gmv: number; count: number }>();
    for (const o of (ordersRes.data ?? []) as Array<{
      tenant_id: string;
      total_amount: number | string;
      status: string;
    }>) {
      if (o.status === 'canceled') continue;
      const current = orderAggByTenantId.get(o.tenant_id) ?? { gmv: 0, count: 0 };
      current.gmv += Number(o.total_amount ?? 0);
      current.count += 1;
      orderAggByTenantId.set(o.tenant_id, current);
    }

    const result: TenantWithDetails[] = (tenantsRes.data as DbTenantRow[]).map((row) => {
      const fallback = canonicalDefaultsById.get(row.id);
      const settings = settingsByTenantId.get(row.id);
      const contract = settings?.gateway_settings_json?.saas_contract;
      const adminProfile = adminProfileByTenantId.get(row.id);
      const orderStats = orderAggByTenantId.get(row.id) ?? { gmv: 0, count: 0 };

      const { planType, planLabel, saasMonthlyFee, saasFeeFixed, saasFeePercent } =
        resolvePlanModelAndFees(row, settings, contract, fallback);

      const defaultRenewal = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0]!;
      const renewalDate =
        row.renewal_date || contract?.renewal_date || fallback?.renewal_date || defaultRenewal;

      const subscriptionStatus = normalizeSubscriptionStatus(
        row.active,
        row.subscription_status || contract?.subscription_status || fallback?.subscription_status,
      );

      return {
        id: row.id,
        slug: row.slug,
        business_name: row.business_name,
        cnpj: row.cnpj || contract?.cnpj || fallback?.cnpj || '00.000.000/0001-00',
        cnpj_hash: row.cnpj_hash,
        phone:
          row.phone ||
          contract?.phone ||
          adminProfile?.phone ||
          fallback?.phone ||
          '(11) 99999-0000',
        owner_name:
          row.owner_name ||
          contract?.owner_name ||
          adminProfile?.full_name ||
          fallback?.owner_name ||
          row.business_name,
        owner_email:
          row.owner_email ||
          contract?.owner_email ||
          adminProfile?.email ||
          fallback?.owner_email ||
          `admin@${row.slug}.com.br`,
        active: row.active,
        subscription_status: subscriptionStatus,
        plan: planLabel,
        plan_type: planType,
        saas_monthly_fee: saasMonthlyFee,
        saas_fee_fixed: saasFeeFixed,
        saas_fee_percent: saasFeePercent,
        primary_color: settings?.primary_color || fallback?.primary_color || '#C1121F',
        secondary_color: settings?.secondary_color || fallback?.secondary_color || '#780000',
        logo_url:
          settings?.logo_url ||
          fallback?.logo_url ||
          'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
        accumulated_gmv: Number(orderStats.gmv.toFixed(2)),
        orders_count: orderStats.count,
        renewal_date: renewalDate,
        days_until_renewal: computeDaysUntilRenewal(renewalDate),
        suspension_reason: row.suspension_reason ?? contract?.suspension_reason ?? null,
        suspended_at: row.suspended_at ?? contract?.suspended_at ?? null,
        custom_store_url:
          settings?.gateway_settings_json?.custom_urls?.store_url ||
          fallback?.custom_store_url ||
          null,
        custom_admin_url:
          settings?.gateway_settings_json?.custom_urls?.admin_url ||
          fallback?.custom_admin_url ||
          null,
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    });

    // Keep in-memory fallback synchronized
    tenantsStore.splice(0, tenantsStore.length, ...result);
    return result;
  } catch (err) {
    console.error('[Backoffice Store] Erro ao buscar tenants no Supabase:', err);
    return [...tenantsStore];
  }
}

export async function getTenantById(id: string): Promise<TenantWithDetails | null> {
  const tenants = await getTenants();
  const found = tenants.find((t) => t.id === id);
  return found ? { ...found } : null;
}

async function seedNewTenantBaseCatalogAndInventory(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<void> {
  const catTradId = crypto.randomUUID();
  const catEspId = crypto.randomUUID();
  const catDocesId = crypto.randomUUID();
  const catBebidasId = crypto.randomUUID();

  // 1. Seed 4 Base Categories
  await supabase.from('categories').insert([
    {
      id: catTradId,
      tenant_id: tenantId,
      name: 'Pizzas Tradicionais',
      sort_order: 1,
      active: true,
    },
    { id: catEspId, tenant_id: tenantId, name: 'Pizzas Especiais', sort_order: 2, active: true },
    { id: catDocesId, tenant_id: tenantId, name: 'Pizzas Doces', sort_order: 3, active: true },
    { id: catBebidasId, tenant_id: tenantId, name: 'Bebidas', sort_order: 4, active: true },
  ]);

  // 2. Seed 4 Standard Pizza Sizes
  await supabase.from('pizza_sizes').insert([
    {
      tenant_id: tenantId,
      name: 'Broto',
      slices: 4,
      max_flavors: 1,
      base_price: 35.0,
      active: true,
    },
    {
      tenant_id: tenantId,
      name: 'Média',
      slices: 6,
      max_flavors: 2,
      base_price: 48.0,
      active: true,
    },
    {
      tenant_id: tenantId,
      name: 'Grande',
      slices: 8,
      max_flavors: 3,
      base_price: 62.0,
      active: true,
    },
    {
      tenant_id: tenantId,
      name: 'Gigante',
      slices: 12,
      max_flavors: 4,
      base_price: 82.0,
      active: true,
    },
  ]);

  // 3. Seed 4 Pizza Crusts
  await supabase.from('pizza_crusts').insert([
    {
      tenant_id: tenantId,
      slug: 'tradicional',
      name: 'Massa Tradicional Artesanal',
      additional_price: 0.0,
      is_default: true,
      sort_order: 1,
      active: true,
    },
    {
      tenant_id: tenantId,
      slug: 'catupiry',
      name: 'Borda Recheada de Catupiry Original',
      additional_price: 10.0,
      is_default: false,
      sort_order: 2,
      active: true,
    },
    {
      tenant_id: tenantId,
      slug: 'cheddar',
      name: 'Borda Recheada de Cheddar Cremoso',
      additional_price: 10.0,
      is_default: false,
      sort_order: 3,
      active: true,
    },
    {
      tenant_id: tenantId,
      slug: 'chocolate',
      name: 'Borda Recheada de Chocolate ao Leite',
      additional_price: 12.0,
      is_default: false,
      sort_order: 4,
      active: true,
    },
  ]);

  // 4. Seed 5 Base Products (4 Pizzas + 1 Beverage)
  const prodMargheritaId = crypto.randomUUID();
  const prodCalabresaId = crypto.randomUUID();
  const prodQuatroQueijosId = crypto.randomUUID();
  const prodChocolateId = crypto.randomUUID();
  const prodGuaranaId = crypto.randomUUID();

  await supabase.from('products').insert([
    {
      id: prodMargheritaId,
      tenant_id: tenantId,
      category_id: catTradId,
      name: 'Margherita Tradizionale',
      description:
        'Molho de tomate pelati italiano, muçarela especial derretida, tomates frescos e folhas de manjericão.',
      image_url:
        'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=600&q=80',
      is_pizza: true,
      active: true,
      base_price: 0.0,
    },
    {
      id: prodCalabresaId,
      tenant_id: tenantId,
      category_id: catTradId,
      name: 'Calabresa Artesanal Acebolada',
      description:
        'Molho de tomate da casa, muçarela selecionada, calabresa defumada fatiada e cebola roxa fresca.',
      image_url:
        'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=600&q=80',
      is_pizza: true,
      active: true,
      base_price: 0.0,
    },
    {
      id: prodQuatroQueijosId,
      tenant_id: tenantId,
      category_id: catEspId,
      name: 'Quatro Queijos Especial',
      description:
        'Combinação cremosa de muçarela, catupiry legítimo, gorgonzola e parmesão maturado.',
      image_url:
        'https://images.unsplash.com/photo-1573821663912-569905455b1a?auto=format&fit=crop&w=600&q=80',
      is_pizza: true,
      active: true,
      base_price: 0.0,
    },
    {
      id: prodChocolateId,
      tenant_id: tenantId,
      category_id: catDocesId,
      name: 'Chocolate com Morangos Frescos',
      description:
        'Ganache de chocolate ao leite nobre coberto com morangos frescos selecionados e raspas.',
      image_url:
        'https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=600&q=80',
      is_pizza: true,
      active: true,
      base_price: 0.0,
    },
    {
      id: prodGuaranaId,
      tenant_id: tenantId,
      category_id: catBebidasId,
      name: 'Guaraná Antarctica 2L',
      description: 'Refrigerante Guaraná Antarctica garrafa 2 litros bem gelado.',
      image_url:
        'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=600&q=80',
      is_pizza: false,
      active: true,
      base_price: 14.0,
    },
  ]);

  // 5. Seed Pizza Flavors for the 4 Pizzas
  await supabase.from('pizza_flavors').insert([
    {
      tenant_id: tenantId,
      product_id: prodMargheritaId,
      additional_price: 0.0,
      active: true,
    },
    {
      tenant_id: tenantId,
      product_id: prodCalabresaId,
      additional_price: 0.0,
      active: true,
    },
    {
      tenant_id: tenantId,
      product_id: prodQuatroQueijosId,
      additional_price: 6.0,
      active: true,
    },
    {
      tenant_id: tenantId,
      product_id: prodChocolateId,
      additional_price: 4.0,
      active: true,
    },
  ]);

  // 6. Seed Base Inventory Items
  await supabase.from('inventory_items').upsert(
    [
      {
        tenant_id: tenantId,
        key: 'cheese',
        name: 'Queijo Muçarela',
        unit: 'kg',
        current_stock: 40.0,
        minimum_stock: 25.0,
        cost_per_unit: 38.5,
      },
      {
        tenant_id: tenantId,
        key: 'flour',
        name: 'Farinha de Trigo Especial 00',
        unit: 'kg',
        current_stock: 50.0,
        minimum_stock: 30.0,
        cost_per_unit: 5.2,
      },
      {
        tenant_id: tenantId,
        key: 'sauce',
        name: 'Molho de Tomate Pelati Artesanal',
        unit: 'litros',
        current_stock: 25.0,
        minimum_stock: 15.0,
        cost_per_unit: 8.5,
      },
      {
        tenant_id: tenantId,
        key: 'boxes_total',
        name: 'Caixas de Pizza Oitavadas',
        unit: 'unidades',
        current_stock: 150.0,
        minimum_stock: 80.0,
        cost_per_unit: 2.8,
      },
      {
        tenant_id: tenantId,
        key: 'calabresa',
        name: 'Calabresa Artesanal Defumada',
        unit: 'kg',
        current_stock: 20.0,
        minimum_stock: 10.0,
        cost_per_unit: 29.9,
      },
    ],
    { onConflict: 'tenant_id,key' },
  );
}

async function provisionTenantAdminAccount(
  supabase: SupabaseClient,
  tenantId: string,
  ownerName: string,
  ownerEmail: string,
  ownerPassword: string,
  phone: string,
): Promise<string | null> {
  const normalizedEmail = ownerEmail.trim().toLowerCase();
  const passwordToUse =
    ownerPassword.trim().length >= 6 ? ownerPassword.trim() : 'PizzariaPass123!';

  const userMetadata = {
    full_name: ownerName,
    role: 'tenant_admin',
    tenant_id: tenantId,
    phone,
    is_active: true,
  };

  let userId: string | null = null;

  const createRes = await supabase.auth.admin.createUser({
    email: normalizedEmail,
    password: passwordToUse,
    email_confirm: true,
    user_metadata: userMetadata,
  });

  if (createRes.data?.user?.id) {
    userId = createRes.data.user.id;
  } else {
    // If user already exists in Auth, locate and update their tenant_id and password
    const listRes = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    const existingUser = listRes.data?.users?.find(
      (u) => u.email?.toLowerCase() === normalizedEmail,
    );
    if (existingUser) {
      userId = existingUser.id;
      await supabase.auth.admin.updateUserById(existingUser.id, {
        password: passwordToUse,
        email_confirm: true,
        user_metadata: userMetadata,
      });
    }
  }

  if (userId) {
    await supabase.from('profiles').upsert(
      {
        id: userId,
        tenant_id: tenantId,
        full_name: ownerName,
        email: normalizedEmail,
        phone,
        phone_hash: sha256(phone.replace(/\D/g, '')),
        role: 'tenant_admin',
        is_active: true,
      },
      { onConflict: 'id' },
    );
  }

  return userId;
}

export async function createTenant(input: CreateTenantInput): Promise<TenantWithDetails> {
  const cleanSlug = input.slug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-');

  const currentTenants = await getTenants();
  if (currentTenants.some((t) => t.slug === cleanSlug)) {
    throw new Error(`O subdomínio/slug "${cleanSlug}" já está em uso por outra pizzaria.`);
  }

  const newId = crypto.randomUUID();
  const now = new Date().toISOString();

  // Renewal 30 days from now
  const renewal = new Date();
  renewal.setDate(renewal.getDate() + 30);
  const renewalDateStr = renewal.toISOString().split('T')[0] ?? '';

  const cnpjClean = input.cnpj.trim();
  const cnpjHash = sha256(cnpjClean.replace(/\D/g, ''));
  const ownerName = input.owner_name.trim() || input.business_name.trim();
  const ownerEmail = input.owner_email.trim().toLowerCase();
  const ownerPassword = input.owner_password?.trim() || 'PizzariaPass123!';
  const phoneClean = input.phone.trim();
  const primaryColor = input.primary_color || '#C1121F';
  const secondaryColor = input.secondary_color || '#780000';
  const logoUrl =
    input.logo_url?.trim() ||
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80';

  let saasMonthlyFee = 149.0;
  let saasFeeFixed = 0.0;
  let saasFeePercent = 0.0;
  let dbFeeType: 'fixed' | 'percentage' | 'hybrid' = 'fixed';
  let planLabel = 'Mensalidade Fixa';
  let dbPlanTier = 'standard';

  if (input.plan_type === 'fixed') {
    saasMonthlyFee =
      input.saas_monthly_fee !== undefined && input.saas_monthly_fee > 0
        ? input.saas_monthly_fee
        : input.saas_fee_fixed > 0
          ? input.saas_fee_fixed
          : 149.0;
    saasFeeFixed = 0.0;
    saasFeePercent = 0.0;
    dbFeeType = 'fixed';
    planLabel = input.plan_name || 'Mensalidade Fixa';
    dbPlanTier = 'standard';
  } else if (input.plan_type === 'order_fee') {
    saasMonthlyFee = 0.0;
    saasFeeFixed = input.saas_fee_fixed > 0 ? input.saas_fee_fixed : 0.75;
    saasFeePercent = input.saas_fee_percent ?? 0.0;
    dbFeeType = 'fixed';
    planLabel = input.plan_name || 'Taxa por Pedido';
    dbPlanTier = 'standard';
  } else {
    saasMonthlyFee =
      input.saas_monthly_fee !== undefined && input.saas_monthly_fee > 0
        ? input.saas_monthly_fee
        : input.saas_fee_fixed > 0
          ? input.saas_fee_fixed
          : 99.0;
    saasFeeFixed = 0.0;
    saasFeePercent = input.saas_fee_percent > 0 ? input.saas_fee_percent : 0.02;
    dbFeeType = 'hybrid';
    planLabel = input.plan_name || 'Plano Pro Híbrido';
    dbPlanTier = 'premium';
  }

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    // 1. Insert into public.tenants (try with 00017 extended columns first, fallback to base columns)
    const extendedInsert = await supabase.from('tenants').insert({
      id: newId,
      slug: cleanSlug,
      business_name: input.business_name.trim(),
      cnpj_hash: cnpjHash,
      cnpj: cnpjClean,
      phone: phoneClean,
      owner_name: ownerName,
      owner_email: ownerEmail,
      active: true,
      plan: dbPlanTier,
      subscription_status: 'active',
      plan_type: input.plan_type,
      saas_monthly_fee: saasMonthlyFee,
      renewal_date: renewalDateStr,
    });

    if (extendedInsert.error) {
      const baseInsert = await supabase.from('tenants').insert({
        id: newId,
        slug: cleanSlug,
        business_name: input.business_name.trim(),
        cnpj_hash: cnpjHash,
        active: true,
        plan: dbPlanTier,
      });

      if (baseInsert.error) {
        throw new Error(`Falha ao registrar pizzaria no banco: ${baseInsert.error.message}`);
      }
    }

    // 2. Insert into public.tenant_settings with open_hours_json open all day and saas_contract metadata
    const openHoursAllDay = {
      timezone: 'America/Sao_Paulo',
      monday: { open: '00:00', close: '23:59', isOpen: true },
      tuesday: { open: '00:00', close: '23:59', isOpen: true },
      wednesday: { open: '00:00', close: '23:59', isOpen: true },
      thursday: { open: '00:00', close: '23:59', isOpen: true },
      friday: { open: '00:00', close: '23:59', isOpen: true },
      saturday: { open: '00:00', close: '23:59', isOpen: true },
      sunday: { open: '00:00', close: '23:59', isOpen: true },
    };

    const saasContract: SaasContractMeta = {
      cnpj: cnpjClean,
      phone: phoneClean,
      owner_name: ownerName,
      owner_email: ownerEmail,
      subscription_status: 'active',
      plan_type: input.plan_type,
      plan_label: planLabel,
      saas_monthly_fee: saasMonthlyFee,
      renewal_date: renewalDateStr,
      suspension_reason: null,
      suspended_at: null,
    };

    await supabase.from('tenant_settings').upsert(
      {
        tenant_id: newId,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        logo_url: logoUrl,
        delivery_fee_base: 7.5,
        open_hours_json: openHoursAllDay,
        saas_fee_type: dbFeeType,
        saas_fee_fixed: saasFeeFixed,
        saas_fee_percent: saasFeePercent,
        gateway_settings_json: {
          saas_contract: saasContract,
          custom_urls: {
            store_url: input.custom_store_url?.trim() || null,
            admin_url: input.custom_admin_url?.trim() || null,
          },
        },
      },
      { onConflict: 'tenant_id' },
    );

    // 3. Provision Owner Auth User (tenant_admin) so they can immediately log into :3001
    await provisionTenantAdminAccount(
      supabase,
      newId,
      ownerName,
      ownerEmail,
      ownerPassword,
      phoneClean,
    );

    // 4. Seed Initial Base Menu & Inventory so :3001 and :3000 have a complete editable catalog
    await seedNewTenantBaseCatalogAndInventory(supabase, newId);

    // 5. Record Audit Log in public.audit_logs
    await supabase.from('audit_logs').insert({
      tenant_id: newId,
      actor_id: '00000000-0000-0000-0000-000000000001',
      action: 'CREATE_TENANT_ONBOARDING',
      resource: 'tenants',
      details_json: {
        tenant_name: input.business_name.trim(),
        slug: cleanSlug,
        plan_type: input.plan_type,
        saas_monthly_fee: saasMonthlyFee,
        saas_fee_fixed: saasFeeFixed,
        saas_fee_percent: saasFeePercent,
        primary_color: primaryColor,
        owner_name: ownerName,
        owner_email: ownerEmail,
        base_menu_provisioned: true,
      },
      ip_address: '127.0.0.1',
    });
  }

  const newTenant: TenantWithDetails = {
    id: newId,
    slug: cleanSlug,
    business_name: input.business_name.trim(),
    cnpj: cnpjClean,
    cnpj_hash: cnpjHash,
    phone: phoneClean,
    owner_name: ownerName,
    owner_email: ownerEmail,
    active: true,
    subscription_status: 'active',
    plan: planLabel,
    plan_type: input.plan_type,
    saas_monthly_fee: saasMonthlyFee,
    saas_fee_fixed: saasFeeFixed,
    saas_fee_percent: saasFeePercent,
    primary_color: primaryColor,
    secondary_color: secondaryColor,
    logo_url: logoUrl,
    accumulated_gmv: 0.0,
    orders_count: 0,
    renewal_date: renewalDateStr,
    days_until_renewal: 30,
    custom_store_url: input.custom_store_url?.trim() || null,
    custom_admin_url: input.custom_admin_url?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  tenantsStore.unshift(newTenant);

  const auditItem: AuditLogItem = {
    id: `log-${Date.now()}`,
    tenant_id: newTenant.id,
    tenant_name: newTenant.business_name,
    actor_id: '00000000-0000-0000-0000-000000000001',
    actor_name: 'Superadmin Global (Dono do SaaS)',
    action: 'CREATE_TENANT_ONBOARDING',
    resource: 'tenants',
    details: {
      slug: cleanSlug,
      plan_type: input.plan_type,
      saas_monthly_fee: saasMonthlyFee,
      saas_fee_fixed: saasFeeFixed,
      saas_fee_percent: saasFeePercent,
      primary_color: primaryColor,
      owner_name: ownerName,
      owner_email: ownerEmail,
      base_menu_provisioned: true,
    },
    ip_address: '127.0.0.1',
    timestamp: now,
  };

  auditLogsStore.unshift(auditItem);

  logSecurityAudit({
    action: 'CREATE_TENANT_ONBOARDING',
    actorId: '00000000-0000-0000-0000-000000000001',
    actorRole: 'superadmin',
    resourceType: 'tenants',
    resourceId: newTenant.id,
    status: 'SUCCESS',
    details: {
      tenant_slug: cleanSlug,
      business_name: newTenant.business_name,
    },
  });

  return newTenant;
}

export async function setTenantActiveStatus(
  id: string,
  active: boolean,
  reason?: string,
): Promise<{ success: boolean; tenant: TenantWithDetails }> {
  const tenants = await getTenants();
  const current = tenants.find((t) => t.id === id);
  if (!current) {
    throw new Error('Instância de pizzaria não encontrada.');
  }

  const now = new Date().toISOString();
  const suspensionReason = active
    ? null
    : (reason ?? 'Bloqueio de segurança e suspensão por inadimplência');
  const suspendedAt = active ? null : now;
  const newSubStatus: SubscriptionStatus = active ? 'active' : 'suspended_overdue';

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const extUpdate = await supabase
      .from('tenants')
      .update({
        active,
        subscription_status: active ? 'active' : 'suspended',
        suspension_reason: suspensionReason,
        suspended_at: suspendedAt,
        updated_at: now,
      })
      .eq('id', id);

    if (extUpdate.error) {
      await supabase
        .from('tenants')
        .update({
          active,
          updated_at: now,
        })
        .eq('id', id);
    }

    // Persist suspension status in tenant_settings.gateway_settings_json.saas_contract as well
    const settingsRes = await supabase
      .from('tenant_settings')
      .select('gateway_settings_json')
      .eq('tenant_id', id)
      .maybeSingle();

    const currentGatewayJson =
      (settingsRes.data?.gateway_settings_json as Record<string, unknown> | null) ?? {};
    const currentContract = (currentGatewayJson.saas_contract as SaasContractMeta | undefined) ?? {
      cnpj: current.cnpj,
      phone: current.phone,
      owner_name: current.owner_name,
      owner_email: current.owner_email,
      plan_type: current.plan_type,
      plan_label: current.plan,
      saas_monthly_fee: current.saas_monthly_fee,
      renewal_date: current.renewal_date,
    };

    await supabase
      .from('tenant_settings')
      .update({
        gateway_settings_json: {
          ...currentGatewayJson,
          saas_contract: {
            ...currentContract,
            subscription_status: active ? 'active' : 'suspended',
            suspension_reason: suspensionReason,
            suspended_at: suspendedAt,
          },
        },
        updated_at: now,
      })
      .eq('tenant_id', id);

    const auditAction = active ? 'TENANT_REACTIVATION' : 'TENANT_SECURITY_SUSPENSION';
    await supabase.from('audit_logs').insert({
      tenant_id: id,
      actor_id: '00000000-0000-0000-0000-000000000001',
      action: auditAction,
      resource: 'tenants',
      details_json: {
        tenant_name: current.business_name,
        reason:
          suspensionReason ||
          (active ? 'Reativação e regularização financeira' : 'Suspensão por inadimplência'),
        previous_status: current.subscription_status,
        new_status: newSubStatus,
        public_menu_disabled: !active,
        backoffice_access_blocked: !active,
        slug: current.slug,
        actor: 'superadmin@pizzaria.platform',
      },
      ip_address: '127.0.0.1',
    });
  }

  const updated: TenantWithDetails = {
    ...current,
    active,
    subscription_status: newSubStatus,
    suspension_reason: suspensionReason,
    suspended_at: suspendedAt,
    updated_at: now,
  };

  const updatedList = tenantsStore.map((t) => (t.id === id ? updated : t));
  tenantsStore.splice(0, tenantsStore.length, ...updatedList);

  const auditAction = active ? 'TENANT_REACTIVATION' : 'TENANT_SECURITY_SUSPENSION';
  const auditItem: AuditLogItem = {
    id: `log-${Date.now()}`,
    tenant_id: updated.id,
    tenant_name: updated.business_name,
    actor_id: '00000000-0000-0000-0000-000000000001',
    actor_name: 'Superadmin Global (Dono do SaaS)',
    action: auditAction,
    resource: 'tenants',
    details: {
      reason:
        updated.suspension_reason ||
        (active ? 'Reativação e regularização financeira' : 'Suspensão por inadimplência'),
      previous_status: current.subscription_status,
      new_status: updated.subscription_status,
      public_menu_disabled: !active,
      backoffice_access_blocked: !active,
      slug: updated.slug,
      actor: 'superadmin@pizzaria.platform',
    },
    ip_address: '127.0.0.1',
    timestamp: now,
  };

  auditLogsStore.unshift(auditItem);

  logSecurityAudit({
    action: auditAction,
    actorId: '00000000-0000-0000-0000-000000000001',
    actorRole: 'superadmin',
    resourceType: 'tenants',
    resourceId: updated.id,
    status: 'SUCCESS',
    details: {
      active,
      reason: updated.suspension_reason,
      tenant_slug: updated.slug,
    },
  });

  return { success: true, tenant: updated };
}

export async function updateTenantCustomUrls(
  id: string,
  urls: { store_url?: string | null; admin_url?: string | null },
): Promise<{ success: boolean; tenant: TenantWithDetails }> {
  const tenants = await getTenants();
  const current = tenants.find((t) => t.id === id);
  if (!current) {
    throw new Error('Instância de pizzaria não encontrada.');
  }

  const cleanStoreUrl = urls.store_url?.trim() ? urls.store_url.trim() : null;
  const cleanAdminUrl = urls.admin_url?.trim() ? urls.admin_url.trim() : null;
  const now = new Date().toISOString();

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const settingsRes = await supabase
      .from('tenant_settings')
      .select('gateway_settings_json')
      .eq('tenant_id', id)
      .maybeSingle();

    const currentGatewayJson =
      (settingsRes.data?.gateway_settings_json as Record<string, unknown> | null) ?? {};

    await supabase
      .from('tenant_settings')
      .update({
        gateway_settings_json: {
          ...currentGatewayJson,
          custom_urls: {
            store_url: cleanStoreUrl,
            admin_url: cleanAdminUrl,
          },
        },
        updated_at: now,
      })
      .eq('tenant_id', id);

    await supabase.from('audit_logs').insert({
      tenant_id: id,
      actor_id: '00000000-0000-0000-0000-000000000001',
      action: 'UPDATE_TENANT_CUSTOM_URLS',
      resource: 'tenant_settings',
      details_json: {
        tenant_name: current.business_name,
        previous_store_url: current.custom_store_url,
        previous_admin_url: current.custom_admin_url,
        new_store_url: cleanStoreUrl,
        new_admin_url: cleanAdminUrl,
        slug: current.slug,
        actor: 'superadmin@pizzaria.platform',
      },
      ip_address: '127.0.0.1',
    });
  }

  const updated: TenantWithDetails = {
    ...current,
    custom_store_url: cleanStoreUrl,
    custom_admin_url: cleanAdminUrl,
    updated_at: now,
  };

  const updatedList = tenantsStore.map((t) => (t.id === id ? updated : t));
  tenantsStore.splice(0, tenantsStore.length, ...updatedList);

  const auditItem: AuditLogItem = {
    id: `log-${Date.now()}`,
    tenant_id: updated.id,
    tenant_name: updated.business_name,
    actor_id: '00000000-0000-0000-0000-000000000001',
    actor_name: 'Superadmin Global (Dono do SaaS)',
    action: 'UPDATE_TENANT_CUSTOM_URLS',
    resource: 'tenant_settings',
    details: {
      tenant_name: current.business_name,
      previous_store_url: current.custom_store_url,
      previous_admin_url: current.custom_admin_url,
      new_store_url: cleanStoreUrl,
      new_admin_url: cleanAdminUrl,
      slug: updated.slug,
    },
    ip_address: '127.0.0.1',
    timestamp: now,
  };

  auditLogsStore.unshift(auditItem);

  logSecurityAudit({
    action: 'UPDATE_TENANT_CUSTOM_URLS',
    actorId: '00000000-0000-0000-0000-000000000001',
    actorRole: 'superadmin',
    resourceType: 'tenant_settings',
    resourceId: updated.id,
    status: 'SUCCESS',
    details: {
      tenant_slug: updated.slug,
      store_url: cleanStoreUrl,
      admin_url: cleanAdminUrl,
    },
  });

  return { success: true, tenant: updated };
}

export async function getExecutiveMetrics(): Promise<ExecutiveMetrics> {
  const tenants = await getTenants();
  const supabase = getSupabaseAdminClient();

  const gmvTotal = Number(tenants.reduce((acc, t) => acc + t.accumulated_gmv, 0).toFixed(2));
  const totalOrders = tenants.reduce((acc, t) => acc + t.orders_count, 0);
  const activeTenants = tenants.filter(
    (t) => t.active && t.subscription_status === 'active',
  ).length;
  const suspendedTenants = tenants.filter(
    (t) => !t.active || t.subscription_status === 'suspended_overdue',
  ).length;
  const trialTenants = tenants.filter((t) => t.subscription_status === 'trial').length;

  // Fixed monthly SaaS subscriptions from active fixed/hybrid tenants
  const saasFixedTotal = Number(
    tenants
      .filter((t) => t.active)
      .reduce(
        (acc, t) =>
          acc + (t.plan_type === 'fixed' || t.plan_type === 'hybrid' ? t.saas_monthly_fee : 0),
        0,
      )
      .toFixed(2),
  );

  // Split fees calculated from real payments or tenant contract rules on real orders
  let saasSplitFromTenants = Number(
    tenants
      .filter((t) => t.active)
      .reduce((acc, t) => {
        if (t.plan_type === 'order_fee') {
          return (
            acc +
            t.orders_count * (t.saas_fee_fixed > 0 ? t.saas_fee_fixed : 0.75) +
            t.accumulated_gmv * t.saas_fee_percent
          );
        }
        if (t.plan_type === 'hybrid') {
          return acc + t.accumulated_gmv * t.saas_fee_percent;
        }
        return acc;
      }, 0)
      .toFixed(2),
  );

  let totalPizzasSold = Math.max(totalOrders, Math.round(totalOrders * 1.4));
  let pixVolume = gmvTotal * 0.6;
  let creditVolume = gmvTotal * 0.3;
  let debitCashVolume = gmvTotal * 0.1;

  let weeklyTrends: WeeklyTrendData[] = [];

  if (supabase) {
    try {
      const [ordersRes, itemsRes, paymentsRes] = await Promise.all([
        supabase
          .from('orders')
          .select('id, tenant_id, total_amount, status, payment_method, created_at')
          .neq('status', 'canceled'),
        supabase.from('order_items').select('order_id, quantity'),
        supabase.from('payments').select('amount, saas_fee_amount, status'),
      ]);

      const validOrders = (ordersRes.data ?? []) as DbOrderRow[];
      const validOrderIds = new Set(validOrders.map((o) => o.id));

      if (itemsRes.data && itemsRes.data.length > 0) {
        const itemsSum = (itemsRes.data as Array<{ order_id: string; quantity: number }>)
          .filter((item) => validOrderIds.has(item.order_id))
          .reduce((acc, item) => acc + Number(item.quantity ?? 1), 0);
        if (itemsSum > 0) {
          totalPizzasSold = itemsSum;
        }
      }

      if (paymentsRes.data && paymentsRes.data.length > 0) {
        const recordedSplit = (
          paymentsRes.data as Array<{ saas_fee_amount: number | string; status: string }>
        )
          .filter((p) => p.status !== 'failed' && p.status !== 'refunded')
          .reduce((acc, p) => acc + Number(p.saas_fee_amount ?? 0), 0);

        if (recordedSplit > saasSplitFromTenants) {
          saasSplitFromTenants = Number(recordedSplit.toFixed(2));
        }
      }

      if (validOrders.length > 0) {
        let pixSum = 0;
        let creditSum = 0;
        let debitCashSum = 0;

        for (const o of validOrders) {
          const amt = Number(o.total_amount ?? 0);
          if (o.payment_method === 'pix') {
            pixSum += amt;
          } else if (o.payment_method === 'credit_card') {
            creditSum += amt;
          } else {
            debitCashSum += amt;
          }
        }

        pixVolume = Number(pixSum.toFixed(2));
        creditVolume = Number(creditSum.toFixed(2));
        debitCashVolume = Number(debitCashSum.toFixed(2));
      }

      // Build 5-week trend buckets from real orders
      const tenantMap = new Map(tenants.map((t) => [t.id, t]));
      const nowMs = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      const weeklyFixedShare = Number((saasFixedTotal / 4).toFixed(2));

      for (let w = 4; w >= 0; w--) {
        const endMs = nowMs - w * 7 * dayMs;
        const startMs = endMs - 7 * dayMs;
        const startDate = new Date(startMs);
        const endDate = new Date(endMs);

        const weekOrders = validOrders.filter((o) => {
          const createdMs = new Date(o.created_at).getTime();
          if (w === 4) {
            // Include older orders in the first bucket so total GMV is visible on chart
            return createdMs <= endMs;
          }
          return createdMs > startMs && createdMs <= endMs;
        });

        const weekGmv = Number(
          weekOrders.reduce((acc, o) => acc + Number(o.total_amount ?? 0), 0).toFixed(2),
        );
        const weekSplit = Number(
          weekOrders
            .reduce((acc, o) => {
              const t = tenantMap.get(o.tenant_id);
              if (!t) return acc;
              if (t.plan_type === 'order_fee') {
                return (
                  acc +
                  (t.saas_fee_fixed > 0 ? t.saas_fee_fixed : 0.75) +
                  Number(o.total_amount ?? 0) * t.saas_fee_percent
                );
              }
              if (t.plan_type === 'hybrid') {
                return acc + Number(o.total_amount ?? 0) * t.saas_fee_percent;
              }
              return acc;
            }, 0)
            .toFixed(2),
        );

        const fmtDay = (d: Date) =>
          d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');

        weeklyTrends.push({
          week: w === 0 ? 'Semana Atual' : `Semana ${5 - w}`,
          date_label: `${fmtDay(startDate)} a ${fmtDay(endDate)}`,
          orders_count: weekOrders.length,
          gmv: weekGmv,
          saas_revenue: Number((weeklyFixedShare + weekSplit).toFixed(2)),
          split_revenue: weekSplit,
          fixed_revenue: weeklyFixedShare,
        });
      }
    } catch (err) {
      console.error('[Backoffice Store] Erro ao agregar métricas executivas:', err);
    }
  }

  const saasRevenueTotal = Number((saasFixedTotal + saasSplitFromTenants).toFixed(2));
  const avgTicket = totalOrders > 0 ? Number((gmvTotal / totalOrders).toFixed(2)) : 0;
  const takeRatePct = gmvTotal > 0 ? Number(((saasRevenueTotal / gmvTotal) * 100).toFixed(2)) : 0;

  const totalPaymentVol = pixVolume + creditVolume + debitCashVolume;
  const pixPct = totalPaymentVol > 0 ? Math.round((pixVolume / totalPaymentVol) * 100) : 60;
  const creditPct = totalPaymentVol > 0 ? Math.round((creditVolume / totalPaymentVol) * 100) : 30;
  const debitCashPct = Math.max(0, 100 - pixPct - creditPct);

  if (weeklyTrends.length === 0) {
    weeklyTrends = [
      {
        week: 'Semana Atual',
        date_label: ' Últimos 7 dias',
        orders_count: totalOrders,
        gmv: gmvTotal,
        saas_revenue: saasRevenueTotal,
        split_revenue: saasSplitFromTenants,
        fixed_revenue: saasFixedTotal,
      },
    ];
  }

  return {
    gmv_total_month: gmvTotal,
    gmv_growth_pct: 18.4,
    total_pizzas_sold: totalPizzasSold,
    average_ticket: avgTicket,
    saas_revenue_total: saasRevenueTotal,
    saas_revenue_growth_pct: 15.2,
    saas_revenue_fixed_total: saasFixedTotal,
    saas_revenue_split_total: saasSplitFromTenants,
    average_take_rate_pct: takeRatePct,
    active_tenants_count: activeTenants,
    total_tenants_count: tenants.length,
    suspended_tenants_count: suspendedTenants,
    trial_tenants_count: trialTenants,
    platform_uptime_pct: 99.98,
    weekly_trends: weeklyTrends,
    payment_distribution: [
      {
        method: 'pix',
        label: 'Pix Instantâneo (Split D+0)',
        percentage: pixPct,
        volume: pixVolume,
        color: '#10B981',
      },
      {
        method: 'credit_card',
        label: 'Cartão de Crédito Online',
        percentage: creditPct,
        volume: creditVolume,
        color: '#6366F1',
      },
      {
        method: 'debit_pos',
        label: 'Débito / Dinheiro na Entrega',
        percentage: debitCashPct,
        volume: debitCashVolume,
        color: '#F59E0B',
      },
    ],
  };
}

export async function getAuditLogs(): Promise<AuditLogItem[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return [...auditLogsStore];
  }

  try {
    const [logsRes, tenants] = await Promise.all([
      supabase.from('audit_logs').select('*').order('timestamp', { ascending: false }).limit(50),
      getTenants(),
    ]);

    if (logsRes.error || !logsRes.data || logsRes.data.length === 0) {
      return [...auditLogsStore];
    }

    const tenantNameById = new Map(tenants.map((t) => [t.id, t.business_name]));

    return (
      logsRes.data as Array<{
        id: string;
        tenant_id: string | null;
        actor_id: string | null;
        action: string;
        resource: string;
        details_json: Record<string, unknown> | null;
        ip_address: string | null;
        timestamp: string;
      }>
    ).map((row) => {
      const details = row.details_json ?? {};
      const tenantNameFromDetails =
        typeof details.tenant_name === 'string' ? details.tenant_name : undefined;

      return {
        id: row.id,
        tenant_id: row.tenant_id,
        tenant_name:
          (row.tenant_id ? tenantNameById.get(row.tenant_id) : undefined) ||
          tenantNameFromDetails ||
          'Plataforma Global',
        actor_id: row.actor_id || '00000000-0000-0000-0000-000000000001',
        actor_name: 'Superadmin Global (Dono do SaaS)',
        action: row.action,
        resource: row.resource,
        details,
        ip_address: row.ip_address || '127.0.0.1',
        timestamp: row.timestamp,
      };
    });
  } catch (err) {
    console.error('[Backoffice Store] Erro ao buscar audit_logs no Supabase:', err);
    return [...auditLogsStore];
  }
}

// ==============================================================================
// White-Label Mobile Builds Store
// ==============================================================================

const initialMobileBuilds: TenantMobileBuildRecord[] = [
  {
    id: 'mb-001',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    tenant_slug: 'forneria-napoletana',
    platform: 'android',
    build_type: 'Release',
    package_format: 'aab',
    status: 'completed',
    version: '1.0.0 (Build #100)',
    auto_publish: false,
    workflow_url: 'https://github.com/org/pizzaria/actions/runs/12345678',
    download_url_android: '/builds/android/forneria-napoletana-release.aab',
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    completed_at: new Date(Date.now() - 3600000 * 24 + 180000).toISOString(),
  },
  {
    id: 'mb-002',
    tenant_id: '22222222-2222-2222-2222-222222222222',
    tenant_slug: 'don-corleone-pizzaria',
    platform: 'both',
    build_type: 'Release',
    package_format: 'aab',
    status: 'completed',
    version: '1.0.0 (Build #101)',
    auto_publish: true,
    workflow_url: 'https://github.com/org/pizzaria/actions/runs/12345679',
    download_url_android: '/builds/android/don-corleone-pizzaria-release.aab',
    download_url_ios: '/builds/ios/don-corleone-pizzaria-release.ipa',
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    completed_at: new Date(Date.now() - 3600000 * 12 + 240000).toISOString(),
  },
];

const mobileBuildsMap = new Map<string, TenantMobileBuildRecord>(
  initialMobileBuilds.map((b) => [b.id, b]),
);

export async function getMobileBuilds(tenantSlug: string): Promise<TenantMobileBuildRecord[]> {
  const records = Array.from(mobileBuildsMap.values());
  return records
    .filter((b) => b.tenant_slug === tenantSlug)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function createMobileBuild(
  input: Omit<TenantMobileBuildRecord, 'id' | 'created_at'>,
): Promise<TenantMobileBuildRecord> {
  const newRecord: TenantMobileBuildRecord = {
    ...input,
    id: `mb-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    created_at: new Date().toISOString(),
  };

  mobileBuildsMap.set(newRecord.id, newRecord);
  return newRecord;
}

export async function updateMobileBuildStatus(
  buildIdOrTenantSlug: string,
  updates: Partial<TenantMobileBuildRecord>,
): Promise<TenantMobileBuildRecord | null> {
  const existingById = mobileBuildsMap.get(buildIdOrTenantSlug);
  if (existingById) {
    const updated = { ...existingById, ...updates };
    mobileBuildsMap.set(existingById.id, updated);
    return updated;
  }

  // Fallback por tenant_slug
  for (const record of mobileBuildsMap.values()) {
    if (record.tenant_slug === buildIdOrTenantSlug && record.status === 'building') {
      const updated = { ...record, ...updates };
      mobileBuildsMap.set(record.id, updated);
      return updated;
    }
  }

  return null;
}
