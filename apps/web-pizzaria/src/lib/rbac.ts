import type { OrderStatus } from '@pizzaria/database';
import {
  getRequiredPermissionForRoute,
  hasPermission,
  type UserPermissionOverride,
} from './permissions';

export type { UserPermissionOverride };

export type OperationalRole = 'tenant_admin' | 'attendant' | 'kitchen' | 'courier' | 'superadmin';

export interface PortalTenantInfo {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  badge: string;
  primaryColor: string;
  secondaryColor?: string;
  logoUrl?: string | null;
  active?: boolean;
  suspensionReason?: string | null;
}

export const PORTAL_TENANTS: readonly PortalTenantInfo[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'forneria-napoletana',
    name: 'Forneria Napoletana Artesanal LTDA',
    shortName: 'Forneria Napoletana',
    badge: 'Unidade Matriz (Moema)',
    primaryColor: '#C1121F',
    secondaryColor: '#780000',
    logoUrl:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    active: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    slug: 'don-corleone-pizzaria',
    name: 'Don Corleone Pizzaria Gourmet ME',
    shortName: 'Don Corleone Pizzaria',
    badge: 'Unidade Jardins',
    primaryColor: '#1B4332',
    secondaryColor: '#2D6A4F',
    logoUrl:
      'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=400&q=80',
    active: true,
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    slug: 'pizzaria-teste-online',
    name: 'Pizzaria Teste',
    shortName: 'Pizzaria Teste',
    badge: 'Unidade Teste Online',
    primaryColor: '#D97706',
    secondaryColor: '#92400E',
    logoUrl:
      'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&q=80',
    active: true,
  },
];

const OPERATIONAL_SUFFIXES = [
  '-gestao',
  '-admin',
  '-painel',
  '-kds',
  '-operacao',
  '-operacional',
  '-portal',
] as const;

const OPERATIONAL_PREFIXES = ['gestao-', 'admin-', 'painel-', 'kds-', 'portal-'] as const;

export function normalizeOperationalSlug(rawSlug: string): string {
  let clean = rawSlug.trim().toLowerCase();

  for (const suffix of OPERATIONAL_SUFFIXES) {
    if (clean.endsWith(suffix) && clean.length > suffix.length) {
      clean = clean.slice(0, -suffix.length);
      break;
    }
  }

  for (const prefix of OPERATIONAL_PREFIXES) {
    if (clean.startsWith(prefix) && clean.length > prefix.length) {
      clean = clean.slice(prefix.length);
      break;
    }
  }

  return clean;
}

export function resolvePortalTenant(slugOrId: string | null | undefined): PortalTenantInfo | null {
  if (!slugOrId) return null;
  const normalized = normalizeOperationalSlug(slugOrId);

  switch (normalized) {
    case '11111111-1111-1111-1111-111111111111':
    case 'forneria-napoletana':
    case 'napoletana':
      return PORTAL_TENANTS[0] ?? null;
    case '22222222-2222-2222-2222-222222222222':
    case 'don-corleone-pizzaria':
    case 'don-corleone':
      return PORTAL_TENANTS[1] ?? null;
    case '33333333-3333-3333-3333-333333333333':
    case 'pizzaria-teste-online':
    case 'pizzaria-teste':
      return PORTAL_TENANTS[2] ?? null;
    default:
      return null;
  }
}

export function extractSubdomainSlug(hostHeader: string | null | undefined): string | null {
  if (!hostHeader) return null;
  const hostname = (hostHeader.split(':')[0] || '').trim().toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1') {
    return null;
  }

  if (hostname.endsWith('.localhost')) {
    const sub = hostname.slice(0, -'.localhost'.length);
    if (sub && sub !== 'www') {
      return normalizeOperationalSlug(sub);
    }
    return null;
  }

  const parts = hostname.split('.');
  if (parts.length >= 3) {
    const sub = parts[0];
    if (sub && sub !== 'www') {
      return normalizeOperationalSlug(sub);
    }
  }

  return null;
}

export function formatPortalTenantHost(tenantSlug: string, currentHost?: string | null): string {
  const host = (currentHost || '').trim().toLowerCase();
  const hostname = host.split(':')[0] || '';

  if (hostname.endsWith('.vercel.app')) {
    const sub = hostname.slice(0, -'.vercel.app'.length);
    const detectedSuffix = OPERATIONAL_SUFFIXES.find((suffix) => sub.endsWith(suffix)) ?? '-gestao';
    return `${tenantSlug}${detectedSuffix}.vercel.app`;
  }

  const port = host.includes(':') ? `:${host.split(':')[1]}` : ':3001';
  return `${tenantSlug}.localhost${port}`;
}

export function buildPortalTenantUrl(
  tenantSlug: string,
  currentHost?: string | null,
  path = '/',
): string {
  const targetHost = formatPortalTenantHost(tenantSlug, currentHost);
  const protocol = targetHost.endsWith('.vercel.app') ? 'https' : 'http';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${protocol}://${targetHost}${normalizedPath}`;
}

export function isOperationalRole(role: string | null | undefined): role is OperationalRole {
  switch (role) {
    case 'tenant_admin':
    case 'attendant':
    case 'kitchen':
    case 'courier':
    case 'superadmin':
      return true;
    default:
      return false;
  }
}

export function getRoleLabel(role: string | null | undefined): string {
  switch (role) {
    case 'superadmin':
      return 'Superadmin';
    case 'tenant_admin':
      return 'Gestor / Admin';
    case 'attendant':
      return 'Atendimento / Caixa';
    case 'kitchen':
      return 'Cozinha / Pizzaiolo';
    case 'courier':
      return 'Entregador / Expedição';
    case 'customer':
      return 'Cliente';
    default:
      return 'Operador';
  }
}

export function getRoleBadgeClass(role: string | null | undefined): string {
  switch (role) {
    case 'superadmin':
    case 'tenant_admin':
      return 'bg-red-950/60 text-red-300 border-red-800/60';
    case 'attendant':
      return 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60';
    case 'kitchen':
      return 'bg-amber-950/60 text-amber-300 border-amber-800/60';
    case 'courier':
      return 'bg-sky-950/60 text-sky-300 border-sky-800/60';
    default:
      return 'bg-zinc-800 text-zinc-300 border-zinc-700';
  }
}

export function getDefaultRouteForRole(role: string | null | undefined): string {
  switch (role) {
    case 'superadmin':
    case 'tenant_admin':
    case 'attendant':
      return '/';
    case 'kitchen':
    case 'courier':
      return '/kds';
    default:
      return '/login';
  }
}

/**
 * Enforces strict route-level RBAC according to the operational role matrix:
 * - tenant_admin / superadmin: Full access (/, /kds, /caixa/*, /pedidos, /clientes/*, /cardapio/*, /estoque, /precificacao, /usuarios/*)
 * - attendant: Front-of-house & operations (/, /kds, /caixa, /caixa/pdv, /caixa/fechamento, /pedidos, /clientes/*, /cardapio, /cardapio/disponibilidade)
 * - kitchen: Kitchen & 86 availability (/kds, /cardapio/disponibilidade)
 * - courier: Expedition / Delivery view only (/kds)
 *
 * If overrides are provided, route access is evaluated using the route's required permission via hasPermission.
 */
export function isRouteAllowedForRole(
  pathname: string,
  role: string | null | undefined,
  overrides?: ReadonlyArray<UserPermissionOverride>,
): boolean {
  if (!isOperationalRole(role)) {
    return false;
  }

  // If overrides are provided, check route permission via hasPermission
  if (overrides !== undefined) {
    const requiredPermission = getRequiredPermissionForRoute(pathname);
    if (requiredPermission) {
      return hasPermission(role, requiredPermission, overrides);
    }
  }

  if (role === 'tenant_admin' || role === 'superadmin') {
    return true;
  }

  // /usuarios and /usuarios/* are restricted to tenant_admin and superadmin by default
  if (pathname === '/usuarios' || pathname.startsWith('/usuarios/')) {
    return false;
  }

  if (role === 'attendant') {
    if (pathname === '/') return true;
    if (pathname === '/kds' || pathname.startsWith('/kds/')) return true;
    if (pathname === '/caixa' || pathname.startsWith('/caixa/')) return true;
    if (pathname === '/pedidos' || pathname.startsWith('/pedidos/')) return true;
    if (pathname === '/clientes' || pathname.startsWith('/clientes/')) return true;
    if (pathname === '/cardapio' || pathname === '/cardapio/disponibilidade') return true;
    if (pathname === '/canais' || pathname.startsWith('/canais/')) return true;
    return false;
  }

  if (role === 'kitchen') {
    if (pathname === '/kds' || pathname.startsWith('/kds/')) return true;
    if (pathname === '/cardapio/disponibilidade') return true;
    return false;
  }

  if (role === 'courier') {
    if (pathname === '/kds' || pathname.startsWith('/kds/')) return true;
    return false;
  }

  return false;
}

export function canRoleTransitionOrderStatus(
  role: string | null | undefined,
  targetStatus: OrderStatus,
): boolean {
  if (!isOperationalRole(role)) return false;

  if (role === 'tenant_admin' || role === 'superadmin' || role === 'attendant') {
    return true;
  }

  if (role === 'kitchen') {
    return (
      targetStatus === 'preparing' ||
      targetStatus === 'ready_for_pickup' ||
      targetStatus === 'in_transit'
    );
  }

  if (role === 'courier') {
    return (
      targetStatus === 'in_transit' || targetStatus === 'delivered' || targetStatus === 'completed'
    );
  }

  return false;
}

export interface OperationalNavLink {
  href: string;
  label: string;
  icon: string;
  shortcut?: string;
  badge?: string;
}

export const ALL_NAV_LINKS: readonly OperationalNavLink[] = [
  { href: '/', label: 'Painel', icon: '🏠' },
  { href: '/kds', label: 'KDS Cozinha', icon: '🔥' },
  { href: '/caixa', label: 'PDV & Caixa', icon: '💵' },
  { href: '/pedidos', label: 'Consulta de Pedidos', icon: '📋' },
  { href: '/clientes', label: 'Clientes', icon: '👥' },
  { href: '/cardapio', label: 'Cardápio', icon: '🍕' },
  { href: '/cardapio/disponibilidade', label: 'Pausar (86)', icon: '⏸️' },
  { href: '/estoque', label: 'Estoque IA', icon: '📦' },
  { href: '/precificacao', label: 'Precificação IA', icon: '📈' },
  { href: '/canais', label: 'Canais & IA', icon: '🤖' },
  { href: '/usuarios', label: 'Equipe & Acessos', icon: '🔐' },
];

export interface OperationalItem {
  href: string;
  label: string;
  icon: string;
  badge?: string;
  shortcut?: string;
}

export const ALL_OPERATIONAL_ITEMS: readonly OperationalItem[] = [
  { href: '/kds', label: 'KDS Cozinha', icon: 'local_fire_department', badge: 'Live' },
  { href: '/caixa/pdv', label: 'PDV Balcão', icon: 'point_of_sale', shortcut: 'F2' },
  { href: '/caixa/fechamento', label: 'Fechamento de Caixa', icon: 'account_balance_wallet' },
  { href: '/pedidos', label: 'Consulta de Pedidos', icon: 'receipt_long', shortcut: 'F8' },
  { href: '/clientes', label: 'Clientes', icon: 'groups' },
  {
    href: '/cardapio/disponibilidade',
    label: 'Pausa de Cardápio',
    icon: 'pause_circle',
    badge: 'Estoque',
  },
  { href: '/estoque', label: 'Estoque IA', icon: 'insights', badge: 'Predição' },
  { href: '/precificacao', label: 'Preço Dinâmico', icon: 'trending_up', badge: 'Yield' },
  { href: '/cardapio/importar-ia', label: 'Importar com IA', icon: 'auto_awesome', badge: 'IA' },
  { href: '/canais', label: 'Canais & Live Chat', icon: 'smart_toy', badge: 'IA' },
  { href: '/cardapio', label: 'Cardápio Geral', icon: 'menu_book' },
  {
    href: '/usuarios',
    label: 'Equipe & Acessos',
    icon: 'admin_panel_settings',
    badge: 'RBAC',
  },
];

export function getAllowedNavLinksForRole(
  role: string | null | undefined,
  overrides?: ReadonlyArray<UserPermissionOverride>,
): OperationalNavLink[] {
  if (!isOperationalRole(role)) return [];

  if (role === 'courier' && (!overrides || overrides.length === 0)) {
    return [{ href: '/kds', label: 'Expedição & Entregas', icon: '🛵' }];
  }

  return ALL_NAV_LINKS.filter((link) => isRouteAllowedForRole(link.href, role, overrides));
}
