/**
 * Granular Permissions Engine & Role-Based Access Control Catalog
 * Pizzaria Platform - Multi-Tenant Operational System
 */

export type PermissionKey =
  // 1. Painel
  | 'dashboard.view'
  // 2. PDV
  | 'pos.access'
  | 'pos.create_order'
  | 'pos.apply_discount'
  // 3. Caixa
  | 'cash.view'
  | 'cash.manage_drawer'
  | 'cash.close_session'
  // 4. Pedidos
  | 'orders.view'
  | 'orders.reprint_ticket'
  | 'orders.update_status'
  | 'orders.cancel'
  | 'orders.export_csv'
  // 5. Clientes
  | 'customers.view'
  | 'customers.create'
  | 'customers.edit'
  | 'customers.contact_whatsapp'
  | 'customers.export_lgpd'
  // 6. KDS
  | 'kds.view'
  | 'kds.advance_status'
  | 'kds.prioritize_order'
  // 7. Expedição
  | 'expedition.view'
  | 'expedition.dispatch'
  // 8. Cardápio & IA
  | 'menu.view'
  | 'menu.pause_items'
  | 'menu.manage_catalog'
  | 'menu.ai_import'
  // 9. Estoque & NFe
  | 'stock.view'
  | 'stock.manage_entries'
  | 'stock.import_nfe'
  // 10. Precificação IA
  | 'pricing.view'
  | 'pricing.manage_rules'
  // 11. Equipe & Acessos
  | 'users.view'
  | 'users.manage'
  | 'users.permissions'
  // 12. Canais & IA
  | 'channels.view'
  | 'channels.manage';

export type PermissionModuleId =
  | 'dashboard'
  | 'pos'
  | 'cash'
  | 'orders'
  | 'customers'
  | 'kds'
  | 'expedition'
  | 'menu'
  | 'stock'
  | 'pricing'
  | 'users'
  | 'channels';

export interface PermissionDefinition {
  readonly key: PermissionKey;
  readonly label: string;
  readonly description: string;
  readonly moduleId: PermissionModuleId;
  readonly moduleLabel: string;
  readonly moduleIcon: string;
}

export interface UserPermissionOverride {
  readonly permissionKey: string;
  readonly granted: boolean;
}

export const PERMISSION_CATALOG: readonly PermissionDefinition[] = [
  // 1. Painel
  {
    key: 'dashboard.view',
    label: 'Visualizar Dashboard',
    description: 'Visualizar dashboard e métricas gerais do restaurante',
    moduleId: 'dashboard',
    moduleLabel: 'Painel',
    moduleIcon: 'dashboard',
  },
  // 2. PDV
  {
    key: 'pos.access',
    label: 'Acesso ao PDV',
    description: 'Acessar frente de caixa e PDV',
    moduleId: 'pos',
    moduleLabel: 'PDV',
    moduleIcon: 'point_of_sale',
  },
  {
    key: 'pos.create_order',
    label: 'Criar Pedidos no PDV',
    description: 'Criar e lançar novos pedidos balcão/salão',
    moduleId: 'pos',
    moduleLabel: 'PDV',
    moduleIcon: 'point_of_sale',
  },
  {
    key: 'pos.apply_discount',
    label: 'Aplicar Desconto',
    description: 'Aplicar descontos especiais no pedido',
    moduleId: 'pos',
    moduleLabel: 'PDV',
    moduleIcon: 'point_of_sale',
  },
  // 3. Caixa
  {
    key: 'cash.view',
    label: 'Visualizar Fluxo de Caixa',
    description: 'Visualizar fluxo e movimentações do caixa',
    moduleId: 'cash',
    moduleLabel: 'Caixa',
    moduleIcon: 'account_balance_wallet',
  },
  {
    key: 'cash.manage_drawer',
    label: 'Suprimento e Sangria',
    description: 'Efetuar sangrias, reforços e suprimentos de caixa',
    moduleId: 'cash',
    moduleLabel: 'Caixa',
    moduleIcon: 'account_balance_wallet',
  },
  {
    key: 'cash.close_session',
    label: 'Fechamento de Caixa',
    description: 'Realizar conferência e fechamento de turno do caixa',
    moduleId: 'cash',
    moduleLabel: 'Caixa',
    moduleIcon: 'account_balance_wallet',
  },
  // 4. Pedidos
  {
    key: 'orders.view',
    label: 'Consultar Pedidos',
    description: 'Consultar listagem e histórico de pedidos',
    moduleId: 'orders',
    moduleLabel: 'Pedidos',
    moduleIcon: 'receipt_long',
  },
  {
    key: 'orders.reprint_ticket',
    label: 'Reimprimir Comandas',
    description: 'Reimprimir comandas e vias de entrega',
    moduleId: 'orders',
    moduleLabel: 'Pedidos',
    moduleIcon: 'receipt_long',
  },
  {
    key: 'orders.update_status',
    label: 'Alterar Status do Pedido',
    description: 'Alterar status operacional de pedidos',
    moduleId: 'orders',
    moduleLabel: 'Pedidos',
    moduleIcon: 'receipt_long',
  },
  {
    key: 'orders.cancel',
    label: 'Cancelar Pedidos',
    description: 'Cancelar pedidos e autorizar estornos',
    moduleId: 'orders',
    moduleLabel: 'Pedidos',
    moduleIcon: 'receipt_long',
  },
  {
    key: 'orders.export_csv',
    label: 'Exportar Relatório CSV',
    description: 'Exportar relatórios de pedidos em CSV',
    moduleId: 'orders',
    moduleLabel: 'Pedidos',
    moduleIcon: 'receipt_long',
  },
  // 5. Clientes
  {
    key: 'customers.view',
    label: 'Consultar Clientes',
    description: 'Consultar base e histórico de clientes',
    moduleId: 'customers',
    moduleLabel: 'Clientes',
    moduleIcon: 'groups',
  },
  {
    key: 'customers.create',
    label: 'Cadastrar Cliente',
    description: 'Cadastrar novos clientes',
    moduleId: 'customers',
    moduleLabel: 'Clientes',
    moduleIcon: 'groups',
  },
  {
    key: 'customers.edit',
    label: 'Editar Cliente',
    description: 'Atualizar dados e endereços de clientes',
    moduleId: 'customers',
    moduleLabel: 'Clientes',
    moduleIcon: 'groups',
  },
  {
    key: 'customers.contact_whatsapp',
    label: 'Contato via WhatsApp',
    description: 'Disparar mensagens ou iniciar contato via WhatsApp',
    moduleId: 'customers',
    moduleLabel: 'Clientes',
    moduleIcon: 'groups',
  },
  {
    key: 'customers.export_lgpd',
    label: 'Exportação LGPD',
    description: 'Exportar dados de clientes sob diretrizes LGPD',
    moduleId: 'customers',
    moduleLabel: 'Clientes',
    moduleIcon: 'groups',
  },
  // 6. KDS
  {
    key: 'kds.view',
    label: 'Visualizar KDS',
    description: 'Visualizar tela de produção da cozinha (KDS)',
    moduleId: 'kds',
    moduleLabel: 'KDS',
    moduleIcon: 'local_fire_department',
  },
  {
    key: 'kds.advance_status',
    label: 'Avançar Preparo',
    description: 'Avançar etapas de preparo dos itens',
    moduleId: 'kds',
    moduleLabel: 'KDS',
    moduleIcon: 'local_fire_department',
  },
  {
    key: 'kds.prioritize_order',
    label: 'Priorizar Pedido',
    description: 'Alterar prioridade de produção no KDS',
    moduleId: 'kds',
    moduleLabel: 'KDS',
    moduleIcon: 'local_fire_department',
  },
  // 7. Expedição
  {
    key: 'expedition.view',
    label: 'Visualizar Expedição',
    description: 'Visualizar pedidos prontos e despacho',
    moduleId: 'expedition',
    moduleLabel: 'Expedição',
    moduleIcon: 'two_wheeler',
  },
  {
    key: 'expedition.dispatch',
    label: 'Despachar Entrega',
    description: 'Atribuir entregadores e despachar entregas',
    moduleId: 'expedition',
    moduleLabel: 'Expedição',
    moduleIcon: 'two_wheeler',
  },
  // 8. Cardápio & IA
  {
    key: 'menu.view',
    label: 'Visualizar Cardápio',
    description: 'Visualizar catálogo e cardápio',
    moduleId: 'menu',
    moduleLabel: 'Cardápio & IA',
    moduleIcon: 'menu_book',
  },
  {
    key: 'menu.pause_items',
    label: 'Pausar Itens (86)',
    description: 'Pausar ou reativar produtos esgotados',
    moduleId: 'menu',
    moduleLabel: 'Cardápio & IA',
    moduleIcon: 'menu_book',
  },
  {
    key: 'menu.manage_catalog',
    label: 'Gerenciar Catálogo',
    description: 'Criar e editar produtos, categorias e sabores',
    moduleId: 'menu',
    moduleLabel: 'Cardápio & IA',
    moduleIcon: 'menu_book',
  },
  {
    key: 'menu.ai_import',
    label: 'Importar com IA',
    description: 'Importar cardápio via IA (OCR / PDF)',
    moduleId: 'menu',
    moduleLabel: 'Cardápio & IA',
    moduleIcon: 'menu_book',
  },
  // 9. Estoque & NFe
  {
    key: 'stock.view',
    label: 'Consultar Estoque',
    description: 'Consultar níveis de estoque e insumos',
    moduleId: 'stock',
    moduleLabel: 'Estoque & NFe',
    moduleIcon: 'inventory_2',
  },
  {
    key: 'stock.manage_entries',
    label: 'Lançar Entradas e Perdas',
    description: 'Lançar entradas manuais e perdas de estoque',
    moduleId: 'stock',
    moduleLabel: 'Estoque & NFe',
    moduleIcon: 'inventory_2',
  },
  {
    key: 'stock.import_nfe',
    label: 'Importar XML de NFe',
    description: 'Importar insumos via arquivo XML de NFe',
    moduleId: 'stock',
    moduleLabel: 'Estoque & NFe',
    moduleIcon: 'inventory_2',
  },
  // 10. Precificação IA
  {
    key: 'pricing.view',
    label: 'Visualizar Preço Dinâmico',
    description: 'Visualizar simulações e histórico de preços dinâmicos',
    moduleId: 'pricing',
    moduleLabel: 'Precificação IA',
    moduleIcon: 'trending_up',
  },
  {
    key: 'pricing.manage_rules',
    label: 'Gerenciar Regras de Preço',
    description: 'Configurar multiplicadores e regras de preço dinâmico',
    moduleId: 'pricing',
    moduleLabel: 'Precificação IA',
    moduleIcon: 'trending_up',
  },
  // 11. Equipe & Acessos
  {
    key: 'users.view',
    label: 'Visualizar Equipe',
    description: 'Visualizar membros da equipe e colaboradores',
    moduleId: 'users',
    moduleLabel: 'Equipe & Acessos',
    moduleIcon: 'admin_panel_settings',
  },
  {
    key: 'users.manage',
    label: 'Gerenciar Usuários',
    description: 'Convidar, ativar/desativar e editar colaboradores',
    moduleId: 'users',
    moduleLabel: 'Equipe & Acessos',
    moduleIcon: 'admin_panel_settings',
  },
  {
    key: 'users.permissions',
    label: 'Gerenciar Permissões',
    description: 'Gerenciar permissões granulares dos colaboradores',
    moduleId: 'users',
    moduleLabel: 'Equipe & Acessos',
    moduleIcon: 'admin_panel_settings',
  },
  // 12. Canais & IA
  {
    key: 'channels.view',
    label: 'Visualizar Canais & Live Chat',
    description: 'Visualizar conversas em tempo real e configurações de WhatsApp/Telegram',
    moduleId: 'channels',
    moduleLabel: 'Canais & IA',
    moduleIcon: 'smart_toy',
  },
  {
    key: 'channels.manage',
    label: 'Gerenciar Canais & Transbordo',
    description: 'Conectar WhatsApp, configurar tokens do Telegram e assumir atendimento humano',
    moduleId: 'channels',
    moduleLabel: 'Canais & IA',
    moduleIcon: 'smart_toy',
  },
];

/**
 * Validates whether an arbitrary string matches a valid PermissionKey.
 * Implemented using an exhaustive switch to strictly avoid Object Injection sinks.
 */
export function isValidPermissionKey(value: string | null | undefined): value is PermissionKey {
  if (!value) return false;

  switch (value) {
    case 'dashboard.view':
    case 'pos.access':
    case 'pos.create_order':
    case 'pos.apply_discount':
    case 'cash.view':
    case 'cash.manage_drawer':
    case 'cash.close_session':
    case 'orders.view':
    case 'orders.reprint_ticket':
    case 'orders.update_status':
    case 'orders.cancel':
    case 'orders.export_csv':
    case 'customers.view':
    case 'customers.create':
    case 'customers.edit':
    case 'customers.contact_whatsapp':
    case 'customers.export_lgpd':
    case 'kds.view':
    case 'kds.advance_status':
    case 'kds.prioritize_order':
    case 'expedition.view':
    case 'expedition.dispatch':
    case 'menu.view':
    case 'menu.pause_items':
    case 'menu.manage_catalog':
    case 'menu.ai_import':
    case 'stock.view':
    case 'stock.manage_entries':
    case 'stock.import_nfe':
    case 'pricing.view':
    case 'pricing.manage_rules':
    case 'users.view':
    case 'users.manage':
    case 'users.permissions':
    case 'channels.view':
    case 'channels.manage':
      return true;
    default:
      return false;
  }
}

const ALL_PERMISSION_KEYS: readonly PermissionKey[] = PERMISSION_CATALOG.map((p) => p.key);

const ATTENDANT_DEFAULT_PERMISSIONS: readonly PermissionKey[] = [
  'dashboard.view',
  'pos.access',
  'pos.create_order',
  'pos.apply_discount',
  'cash.view',
  'cash.manage_drawer',
  'cash.close_session',
  'orders.view',
  'orders.reprint_ticket',
  'orders.update_status',
  'customers.view',
  'customers.create',
  'customers.edit',
  'customers.contact_whatsapp',
  'channels.view',
  'channels.manage',
  'kds.view',
  'expedition.view',
  'expedition.dispatch',
  'menu.view',
  'menu.pause_items',
  'stock.view',
];

const KITCHEN_DEFAULT_PERMISSIONS: readonly PermissionKey[] = [
  'orders.view',
  'kds.view',
  'kds.advance_status',
  'kds.prioritize_order',
  'menu.view',
  'menu.pause_items',
  'stock.view',
];

const COURIER_DEFAULT_PERMISSIONS: readonly PermissionKey[] = [
  'orders.view',
  'expedition.view',
  'expedition.dispatch',
];

/**
 * Returns default granular permissions for an operational role as defined in migration 00016.
 * Implemented using switch-case to guarantee safety against object injection sinks.
 */
export function getDefaultPermissionsForRole(role: string | null | undefined): PermissionKey[] {
  switch (role) {
    case 'tenant_admin':
    case 'superadmin':
      return [...ALL_PERMISSION_KEYS];
    case 'attendant':
      return [...ATTENDANT_DEFAULT_PERMISSIONS];
    case 'kitchen':
      return [...KITCHEN_DEFAULT_PERMISSIONS];
    case 'courier':
      return [...COURIER_DEFAULT_PERMISSIONS];
    default:
      return [];
  }
}

/**
 * Computes the effective set of permissions by merging role defaults with explicit user overrides.
 * Uses a typed Set<PermissionKey> without dynamic literal object indexing.
 */
export function resolveEffectivePermissions(
  role: string | null | undefined,
  overrides?: ReadonlyArray<UserPermissionOverride>,
): PermissionKey[] {
  const defaults = getDefaultPermissionsForRole(role);
  const effective = new Set<PermissionKey>(defaults);

  if (overrides && overrides.length > 0) {
    for (const override of overrides) {
      if (isValidPermissionKey(override.permissionKey)) {
        if (override.granted) {
          effective.add(override.permissionKey);
        } else {
          effective.delete(override.permissionKey);
        }
      }
    }
  }

  return Array.from(effective);
}

/**
 * Evaluates whether a role (and its granular overrides) has a specific permission.
 */
export function hasPermission(
  role: string | null | undefined,
  permission: PermissionKey,
  overrides?: ReadonlyArray<UserPermissionOverride>,
): boolean {
  if (!isValidPermissionKey(permission)) {
    return false;
  }

  if (overrides && overrides.length > 0) {
    let overrideMatch: boolean | undefined;
    for (const ov of overrides) {
      if (ov.permissionKey === permission) {
        overrideMatch = ov.granted;
      }
    }
    if (overrideMatch !== undefined) {
      return overrideMatch;
    }
  }

  const defaults = getDefaultPermissionsForRole(role);
  return defaults.includes(permission);
}

/**
 * Resolves the primary required permission key for a given route/pathname.
 * Maps:
 * - /usuarios -> 'users.view'
 * - /pedidos -> 'orders.view'
 * - /clientes -> 'customers.view'
 * - /caixa/pdv -> 'pos.access'
 * - /caixa/fechamento -> 'cash.view'
 * - /kds -> 'kds.view'
 * - /cardapio/disponibilidade -> 'menu.pause_items'
 * - /cardapio/importar-ia -> 'menu.ai_import'
 * - /cardapio -> 'menu.view'
 * - /estoque -> 'stock.view'
 * - /precificacao -> 'pricing.view'
 */
export function getRequiredPermissionForRoute(pathname: string): PermissionKey | null {
  if (!pathname) return null;

  const clean = pathname.split('?')[0]?.split('#')[0] ?? pathname;
  const normalized = clean.length > 1 && clean.endsWith('/') ? clean.slice(0, -1) : clean;

  if (normalized === '/usuarios' || normalized.startsWith('/usuarios/')) {
    return 'users.view';
  }
  if (normalized === '/pedidos' || normalized.startsWith('/pedidos/')) {
    return 'orders.view';
  }
  if (normalized === '/clientes' || normalized.startsWith('/clientes/')) {
    return 'customers.view';
  }
  if (normalized === '/caixa/pdv' || normalized.startsWith('/caixa/pdv/')) {
    return 'pos.access';
  }
  if (normalized === '/caixa/fechamento' || normalized.startsWith('/caixa/fechamento/')) {
    return 'cash.view';
  }
  if (normalized === '/caixa' || normalized.startsWith('/caixa/')) {
    return 'cash.view';
  }
  if (normalized === '/kds' || normalized.startsWith('/kds/')) {
    return 'kds.view';
  }
  if (
    normalized === '/cardapio/disponibilidade' ||
    normalized.startsWith('/cardapio/disponibilidade/')
  ) {
    return 'menu.pause_items';
  }
  if (normalized === '/cardapio/importar-ia' || normalized.startsWith('/cardapio/importar-ia/')) {
    return 'menu.ai_import';
  }
  if (normalized === '/cardapio' || normalized.startsWith('/cardapio/')) {
    return 'menu.view';
  }
  if (normalized === '/estoque' || normalized.startsWith('/estoque/')) {
    return 'stock.view';
  }
  if (normalized === '/precificacao' || normalized.startsWith('/precificacao/')) {
    return 'pricing.view';
  }
  if (normalized === '/canais' || normalized.startsWith('/canais/')) {
    return 'channels.view';
  }
  if (normalized === '/') {
    return 'dashboard.view';
  }

  return null;
}
