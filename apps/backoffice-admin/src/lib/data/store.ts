import { sha256, logSecurityAudit } from '@pizzaria/security';
import type { TenantWithDetails, ExecutiveMetrics, AuditLogItem, CreateTenantInput } from './types';

// Initial pre-seeded tenants representing active, overdue and trial operations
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
    plan: 'Premium Pro',
    plan_type: 'hybrid',
    saas_fee_fixed: 149.0,
    saas_fee_percent: 0.02,
    primary_color: '#C1121F',
    secondary_color: '#780000',
    logo_url:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 148920.0,
    orders_count: 2150,
    renewal_date: '2026-10-25',
    days_until_renewal: 22,
    created_at: '2026-01-15T10:00:00.000Z',
    updated_at: '2026-10-02T19:30:00.000Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    slug: 'don-corleone-pizzaria',
    business_name: 'Don Corleone Pizzaria Gourmet ME',
    cnpj: '98.765.432/0001-10',
    cnpj_hash: sha256('98.765.432/0001-10'),
    phone: '(21) 97777-2222',
    owner_name: 'Vito Andolini',
    owner_email: 'contato@doncorleone.com.br',
    active: true,
    subscription_status: 'active',
    plan: 'Taxa por Pedido',
    plan_type: 'order_fee',
    saas_fee_fixed: 0.0,
    saas_fee_percent: 0.035, // 3.5% ou R$ 0.75 por pedido
    primary_color: '#1B4332',
    secondary_color: '#2D6A4F',
    logo_url:
      'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 96450.0,
    orders_count: 1420,
    renewal_date: '2026-10-18',
    days_until_renewal: 15,
    created_at: '2026-02-10T14:20:00.000Z',
    updated_at: '2026-10-01T18:00:00.000Z',
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    slug: 'bella-napoli',
    business_name: 'Bella Napoli Forneria Tradicional',
    cnpj: '45.123.789/0001-55',
    cnpj_hash: sha256('45.123.789/0001-55'),
    phone: '(31) 96666-3333',
    owner_name: 'Marcello Mastroianni',
    owner_email: 'financeiro@bellanapoli.com.br',
    active: false,
    subscription_status: 'suspended_overdue',
    plan: 'Mensalidade Fixa',
    plan_type: 'fixed',
    saas_fee_fixed: 149.0,
    saas_fee_percent: 0.0,
    primary_color: '#DC2626',
    secondary_color: '#991B1B',
    logo_url:
      'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 42100.0,
    orders_count: 610,
    renewal_date: '2026-09-20',
    days_until_renewal: -13,
    suspension_reason: 'Inadimplência financeira de mensalidade vencida há mais de 12 dias',
    suspended_at: '2026-09-22T08:00:00.000Z',
    created_at: '2026-03-01T09:00:00.000Z',
    updated_at: '2026-09-22T08:00:00.000Z',
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    slug: 'la-vera-pizza',
    business_name: 'La Vera Pizza Napoletana SP',
    cnpj: '33.987.654/0001-44',
    cnpj_hash: sha256('33.987.654/0001-44'),
    phone: '(11) 95555-4444',
    owner_name: 'Chiara Ferragni',
    owner_email: 'chiara@laverapizza.com.br',
    active: true,
    subscription_status: 'active',
    plan: 'Premium Pro',
    plan_type: 'hybrid',
    saas_fee_fixed: 149.0,
    saas_fee_percent: 0.02,
    primary_color: '#D97706',
    secondary_color: '#92400E',
    logo_url:
      'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 114380.0,
    orders_count: 1680,
    renewal_date: '2026-10-30',
    days_until_renewal: 27,
    created_at: '2026-03-20T11:30:00.000Z',
    updated_at: '2026-10-02T12:00:00.000Z',
  },
  {
    id: '55555555-5555-5555-5555-555555555555',
    slug: 'forno-di-pietro',
    business_name: 'Forno di Pietro Pizzas & Focaccias',
    cnpj: '71.234.567/0001-88',
    cnpj_hash: sha256('71.234.567/0001-88'),
    phone: '(41) 94444-5555',
    owner_name: 'Pietro Bernini',
    owner_email: 'contato@fornodipietro.com.br',
    active: true,
    subscription_status: 'trial',
    plan: 'Trial 14 Dias',
    plan_type: 'fixed',
    saas_fee_fixed: 149.0,
    saas_fee_percent: 0.0,
    primary_color: '#4F46E5',
    secondary_color: '#3730A3',
    logo_url:
      'https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 18450.0,
    orders_count: 270,
    renewal_date: '2026-10-10',
    days_until_renewal: 7,
    created_at: '2026-09-26T15:00:00.000Z',
    updated_at: '2026-09-26T15:00:00.000Z',
  },
  {
    id: '66666666-6666-6666-6666-666666666666',
    slug: 'pizzaria-do-pedro',
    business_name: 'Pizzaria do Pedro Artesanal',
    cnpj: '58.456.123/0001-77',
    cnpj_hash: sha256('58.456.123/0001-77'),
    phone: '(19) 93333-6666',
    owner_name: 'Pedro Alvares',
    owner_email: 'pedro@pizzariadopedro.com.br',
    active: true,
    subscription_status: 'active',
    plan: 'Taxa por Pedido',
    plan_type: 'order_fee',
    saas_fee_fixed: 0.0,
    saas_fee_percent: 0.025,
    primary_color: '#059669',
    secondary_color: '#065F46',
    logo_url:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 67050.0,
    orders_count: 980,
    renewal_date: '2026-10-14',
    days_until_renewal: 11,
    created_at: '2026-04-12T16:45:00.000Z',
    updated_at: '2026-10-02T17:15:00.000Z',
  },
];

// Initial audit logs for tracking security events
const initialAuditLogs: AuditLogItem[] = [
  {
    id: 'log-001',
    tenant_id: '33333333-3333-3333-3333-333333333333',
    tenant_name: 'Bella Napoli Forneria Tradicional',
    actor_id: '00000000-0000-0000-0000-000000000001',
    actor_name: 'Superadmin Global (Dono do SaaS)',
    action: 'TENANT_SECURITY_SUSPENSION',
    resource: 'tenants',
    details: {
      reason: 'Inadimplência financeira de mensalidade vencida há mais de 12 dias',
      previous_status: 'active',
      new_status: 'suspended_overdue',
      public_menu_disabled: true,
      backoffice_access_blocked: true,
      affected_slug: 'bella-napoli',
    },
    ip_address: '189.102.44.18',
    timestamp: '2026-09-22T08:00:00.000Z',
  },
  {
    id: 'log-002',
    tenant_id: '55555555-5555-5555-5555-555555555555',
    tenant_name: 'Forno di Pietro Pizzas & Focaccias',
    actor_id: '00000000-0000-0000-0000-000000000001',
    actor_name: 'Superadmin Global (Dono do SaaS)',
    action: 'CREATE_TENANT_ONBOARDING',
    resource: 'tenants',
    details: {
      plan_type: 'trial_14d',
      primary_color: '#4F46E5',
      slug: 'forno-di-pietro',
      owner_email: 'contato@fornodipietro.com.br',
    },
    ip_address: '200.189.112.5',
    timestamp: '2026-09-26T15:00:00.000Z',
  },
  {
    id: 'log-003',
    tenant_id: '11111111-1111-1111-1111-111111111111',
    tenant_name: 'Forneria Napoletana Artesanal LTDA',
    actor_id: '00000000-0000-0000-0000-000000000001',
    actor_name: 'Superadmin Global (Dono do SaaS)',
    action: 'UPDATE_SPLIT_GATEWAY_CONFIG',
    resource: 'tenant_settings',
    details: {
      gateway: 'mercadopago',
      split_rate_percent: 2.0,
      fixed_fee_saas: 149.0,
    },
    ip_address: '177.136.241.10',
    timestamp: '2026-10-01T14:30:00.000Z',
  },
];

// In-memory store singletons
const tenantsStore = [...initialTenants];
const auditLogsStore = [...initialAuditLogs];

export async function getTenants(): Promise<TenantWithDetails[]> {
  return [...tenantsStore];
}

export async function getTenantById(id: string): Promise<TenantWithDetails | null> {
  const found = tenantsStore.find((t) => t.id === id);
  return found ? { ...found } : null;
}

export async function createTenant(input: CreateTenantInput): Promise<TenantWithDetails> {
  // Sanitize slug
  const cleanSlug = input.slug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-');

  // Check slug uniqueness
  if (tenantsStore.some((t) => t.slug === cleanSlug)) {
    throw new Error(`O subdomínio/slug "${cleanSlug}" já está em uso por outra pizzaria.`);
  }

  const newId = crypto.randomUUID();
  const now = new Date().toISOString();

  // Renewal 30 days from now
  const renewal = new Date();
  renewal.setDate(renewal.getDate() + 30);
  const renewalDateStr = renewal.toISOString().split('T')[0] ?? '';

  const newTenant: TenantWithDetails = {
    id: newId,
    slug: cleanSlug,
    business_name: input.business_name.trim(),
    cnpj: input.cnpj.trim(),
    cnpj_hash: sha256(input.cnpj.replace(/\D/g, '')),
    phone: input.phone.trim(),
    owner_name: input.owner_name.trim(),
    owner_email: input.owner_email.trim(),
    active: true,
    subscription_status: 'active',
    plan:
      input.plan_name ||
      (input.plan_type === 'fixed'
        ? `Mensalidade Fixa (R$ ${input.saas_fee_fixed.toFixed(2)}/mês)`
        : input.plan_type === 'order_fee'
          ? `Taxa por Pedido (R$ ${input.saas_fee_fixed > 0 ? input.saas_fee_fixed.toFixed(2) : (input.saas_fee_percent * 100).toFixed(1) + '%'})`
          : 'Plano Híbrido Pro'),
    plan_type: input.plan_type,
    saas_fee_fixed: input.saas_fee_fixed,
    saas_fee_percent: input.saas_fee_percent,
    primary_color: input.primary_color || '#C1121F',
    secondary_color: input.secondary_color || '#780000',
    logo_url:
      input.logo_url?.trim() ||
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    accumulated_gmv: 0.0,
    orders_count: 0,
    renewal_date: renewalDateStr,
    days_until_renewal: 30,
    created_at: now,
    updated_at: now,
  };

  tenantsStore.unshift(newTenant);

  // Record Audit Log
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
      saas_fee_fixed: input.saas_fee_fixed,
      saas_fee_percent: input.saas_fee_percent,
      primary_color: input.primary_color,
      owner_name: input.owner_name,
      owner_email: input.owner_email,
    },
    ip_address: '127.0.0.1',
    timestamp: now,
  };

  auditLogsStore.unshift(auditItem);

  // Security SIEM logging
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
  const current = tenantsStore.find((t) => t.id === id);
  if (!current) {
    throw new Error('Instância de pizzaria não encontrada.');
  }

  const now = new Date().toISOString();

  const updated: TenantWithDetails = {
    ...current,
    active,
    subscription_status: active ? 'active' : 'suspended_overdue',
    suspension_reason: active
      ? null
      : (reason ?? 'Bloqueio de segurança e suspensão por inadimplência'),
    suspended_at: active ? null : now,
    updated_at: now,
  };

  const updatedList = tenantsStore.map((t) => (t.id === id ? updated : t));
  tenantsStore.splice(0, tenantsStore.length, ...updatedList);

  // Add detailed audit log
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

  // Security SIEM logging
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

export async function getExecutiveMetrics(): Promise<ExecutiveMetrics> {
  const tenants = await getTenants();

  // Aggregate GMV and SaaS Revenue from tenants
  const gmvTotal = tenants.reduce((acc, t) => acc + t.accumulated_gmv, 0);
  const totalOrders = tenants.reduce((acc, t) => acc + t.orders_count, 0);
  const activeTenants = tenants.filter(
    (t) => t.active && t.subscription_status === 'active',
  ).length;
  const suspendedTenants = tenants.filter(
    (t) => !t.active || t.subscription_status === 'suspended_overdue',
  ).length;
  const trialTenants = tenants.filter((t) => t.subscription_status === 'trial').length;

  // Monthly SaaS Revenue breakdown:
  // Fixed fees: sum of fixed monthly subscriptions from active tenants
  const saasFixedTotal = tenants
    .filter((t) => t.active)
    .reduce(
      (acc, t) =>
        acc + (t.plan_type === 'fixed' || t.plan_type === 'hybrid' ? t.saas_fee_fixed : 0),
      0,
    );

  // Split fees: automated split calculated on orders
  const saasSplitTotal = tenants
    .filter((t) => t.active)
    .reduce((acc, t) => {
      if (t.plan_type === 'order_fee') {
        return acc + t.orders_count * 0.75 + t.accumulated_gmv * t.saas_fee_percent;
      }
      if (t.plan_type === 'hybrid') {
        return acc + t.accumulated_gmv * t.saas_fee_percent;
      }
      return acc;
    }, 0);

  const saasRevenueTotal = saasFixedTotal + saasSplitTotal;
  const avgTicket = totalOrders > 0 ? gmvTotal / totalOrders : 72.5;
  const totalPizzasSold = Math.round(totalOrders * 1.4); // average 1.4 pizzas per order

  return {
    gmv_total_month: gmvTotal,
    gmv_growth_pct: 23.8,
    total_pizzas_sold: totalPizzasSold,
    average_ticket: avgTicket,
    saas_revenue_total: saasRevenueTotal,
    saas_revenue_growth_pct: 19.4,
    saas_revenue_fixed_total: saasFixedTotal,
    saas_revenue_split_total: saasSplitTotal,
    average_take_rate_pct: gmvTotal > 0 ? (saasRevenueTotal / gmvTotal) * 100 : 5.85,
    active_tenants_count: activeTenants,
    total_tenants_count: tenants.length,
    suspended_tenants_count: suspendedTenants,
    trial_tenants_count: trialTenants,
    platform_uptime_pct: 99.98,
    weekly_trends: [
      {
        week: 'Semana 1',
        date_label: '01 a 07 Set',
        orders_count: 1140,
        gmv: 82500,
        saas_revenue: 5120,
        split_revenue: 2840,
        fixed_revenue: 2280,
      },
      {
        week: 'Semana 2',
        date_label: '08 a 14 Set',
        orders_count: 1380,
        gmv: 101200,
        saas_revenue: 6240,
        split_revenue: 3490,
        fixed_revenue: 2750,
      },
      {
        week: 'Semana 3',
        date_label: '15 a 21 Set',
        orders_count: 1620,
        gmv: 118400,
        saas_revenue: 7350,
        split_revenue: 4120,
        fixed_revenue: 3230,
      },
      {
        week: 'Semana 4',
        date_label: '22 a 28 Set',
        orders_count: 1890,
        gmv: 139800,
        saas_revenue: 8680,
        split_revenue: 4890,
        fixed_revenue: 3790,
      },
      {
        week: 'Semana Atual',
        date_label: '29 Set a 02 Out',
        orders_count: 1020,
        gmv: 75100,
        saas_revenue: 4710,
        split_revenue: 2650,
        fixed_revenue: 2060,
      },
    ],
    payment_distribution: [
      {
        method: 'pix',
        label: 'Pix Instantâneo (Split D+0)',
        percentage: 67,
        volume: gmvTotal * 0.67,
        color: '#10B981',
      },
      {
        method: 'credit_card',
        label: 'Cartão de Crédito Online',
        percentage: 26,
        volume: gmvTotal * 0.26,
        color: '#6366F1',
      },
      {
        method: 'debit_pos',
        label: 'Débito / Cartão na Entrega',
        percentage: 7,
        volume: gmvTotal * 0.07,
        color: '#F59E0B',
      },
    ],
  };
}

export async function getAuditLogs(): Promise<AuditLogItem[]> {
  return [...auditLogsStore];
}
