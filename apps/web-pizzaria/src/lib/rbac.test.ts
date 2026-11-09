import assert from 'node:assert/strict';
import {
  ALL_NAV_LINKS,
  ALL_OPERATIONAL_ITEMS,
  getAllowedNavLinksForRole,
  isRouteAllowedForRole,
} from './rbac';
import {
  PERMISSION_CATALOG,
  getDefaultPermissionsForRole,
  getRequiredPermissionForRoute,
  hasPermission,
  isValidPermissionKey,
  resolveEffectivePermissions,
} from './permissions';
import { ALL_OPERATIONAL_ITEMS as EXPORTED_OPERATIONAL_ITEMS } from '../components/OperationalNav';

console.info('--- Testing RBAC Route Permissions for /clientes ---');

// 1. tenant_admin and superadmin should have full access
assert.equal(isRouteAllowedForRole('/clientes', 'tenant_admin'), true);
assert.equal(isRouteAllowedForRole('/clientes/123-abc', 'tenant_admin'), true);
assert.equal(isRouteAllowedForRole('/clientes', 'superadmin'), true);
assert.equal(isRouteAllowedForRole('/clientes/historico', 'superadmin'), true);

// 2. attendant should have access to /clientes and /clientes/*
assert.equal(isRouteAllowedForRole('/clientes', 'attendant'), true);
assert.equal(
  isRouteAllowedForRole('/clientes/33333333-1111-2222-3333-444444444444', 'attendant'),
  true,
);

// 3. kitchen and courier roles should be denied access to /clientes
assert.equal(isRouteAllowedForRole('/clientes', 'kitchen'), false);
assert.equal(isRouteAllowedForRole('/clientes/123', 'kitchen'), false);
assert.equal(isRouteAllowedForRole('/clientes', 'courier'), false);
assert.equal(isRouteAllowedForRole('/clientes/123', 'courier'), false);

// 4. customer and non-operational roles should be denied
assert.equal(isRouteAllowedForRole('/clientes', 'customer'), false);
assert.equal(isRouteAllowedForRole('/clientes', null), false);
assert.equal(isRouteAllowedForRole('/clientes', undefined), false);
assert.equal(isRouteAllowedForRole('/clientes', 'anonymous'), false);

console.info('✅ RBAC route checks for /clientes passed!');

console.info('--- Testing RBAC Route Permissions for /usuarios ---');

// 5. /usuarios and /usuarios/* allowed for tenant_admin and superadmin
assert.equal(isRouteAllowedForRole('/usuarios', 'tenant_admin'), true);
assert.equal(isRouteAllowedForRole('/usuarios/novo', 'tenant_admin'), true);
assert.equal(
  isRouteAllowedForRole('/usuarios/11111111-2222-3333-4444-555555555555', 'tenant_admin'),
  true,
);
assert.equal(isRouteAllowedForRole('/usuarios', 'superadmin'), true);
assert.equal(isRouteAllowedForRole('/usuarios/permissoes', 'superadmin'), true);

// 6. /usuarios and /usuarios/* denied by default for attendant, kitchen, courier, customer, etc.
assert.equal(isRouteAllowedForRole('/usuarios', 'attendant'), false);
assert.equal(isRouteAllowedForRole('/usuarios/123', 'attendant'), false);
assert.equal(isRouteAllowedForRole('/usuarios', 'kitchen'), false);
assert.equal(isRouteAllowedForRole('/usuarios/123', 'kitchen'), false);
assert.equal(isRouteAllowedForRole('/usuarios', 'courier'), false);
assert.equal(isRouteAllowedForRole('/usuarios/123', 'courier'), false);
assert.equal(isRouteAllowedForRole('/usuarios', 'customer'), false);
assert.equal(isRouteAllowedForRole('/usuarios', null), false);
assert.equal(isRouteAllowedForRole('/usuarios', undefined), false);
assert.equal(isRouteAllowedForRole('/usuarios', 'anonymous'), false);

// 7. /usuarios allowed for attendant when overrides grant 'users.view'
assert.equal(
  isRouteAllowedForRole('/usuarios', 'attendant', [{ permissionKey: 'users.view', granted: true }]),
  true,
);
assert.equal(
  isRouteAllowedForRole('/usuarios/novo', 'attendant', [
    { permissionKey: 'users.view', granted: true },
  ]),
  true,
);

// 8. /usuarios denied for tenant_admin when overrides explicitly revoke 'users.view'
assert.equal(
  isRouteAllowedForRole('/usuarios', 'tenant_admin', [
    { permissionKey: 'users.view', granted: false },
  ]),
  false,
);

console.info('✅ RBAC route checks for /usuarios passed!');

console.info('--- Testing Operational Nav Items & Nav Links ---');

// 9. Verify ALL_OPERATIONAL_ITEMS includes Clientes and Usuarios
const clientesOperationalItem = ALL_OPERATIONAL_ITEMS.find((item) => item.href === '/clientes');
assert.ok(clientesOperationalItem, 'ALL_OPERATIONAL_ITEMS deve conter item com href /clientes');
assert.equal(clientesOperationalItem.label, 'Clientes');
assert.equal(clientesOperationalItem.icon, 'groups');

const usuariosOperationalItem = ALL_OPERATIONAL_ITEMS.find((item) => item.href === '/usuarios');
assert.ok(usuariosOperationalItem, 'ALL_OPERATIONAL_ITEMS deve conter item com href /usuarios');
assert.equal(usuariosOperationalItem.label, 'Equipe & Acessos');
assert.equal(usuariosOperationalItem.icon, 'admin_panel_settings');
assert.equal(usuariosOperationalItem.badge, 'RBAC');

// 10. Verify OperationalNav exports ALL_OPERATIONAL_ITEMS containing /usuarios
const exportedUsuariosItem = EXPORTED_OPERATIONAL_ITEMS.find((item) => item.href === '/usuarios');
assert.ok(exportedUsuariosItem, 'OperationalNav deve exportar ALL_OPERATIONAL_ITEMS com /usuarios');
assert.equal(exportedUsuariosItem.label, 'Equipe & Acessos');
assert.equal(exportedUsuariosItem.icon, 'admin_panel_settings');
assert.equal(exportedUsuariosItem.badge, 'RBAC');

// 11. Verify ALL_NAV_LINKS includes Clientes and Usuarios
const clientesNavLink = ALL_NAV_LINKS.find((link) => link.href === '/clientes');
assert.ok(clientesNavLink, 'ALL_NAV_LINKS deve conter link com href /clientes');
assert.equal(clientesNavLink.label, 'Clientes');

const usuariosNavLink = ALL_NAV_LINKS.find((link) => link.href === '/usuarios');
assert.ok(usuariosNavLink, 'ALL_NAV_LINKS deve conter link com href /usuarios');
assert.equal(usuariosNavLink.label, 'Equipe & Acessos');
assert.equal(usuariosNavLink.icon, '🔐');

// 12. Verify getAllowedNavLinksForRole filters /usuarios correctly
const tenantAdminLinks = getAllowedNavLinksForRole('tenant_admin');
assert.ok(
  tenantAdminLinks.some((l) => l.href === '/usuarios'),
  'tenant_admin deve ver /usuarios',
);

const attendantLinks = getAllowedNavLinksForRole('attendant');
assert.equal(
  attendantLinks.some((l) => l.href === '/usuarios'),
  false,
  'attendant não deve ver /usuarios por padrão',
);

const attendantLinksWithOverride = getAllowedNavLinksForRole('attendant', [
  { permissionKey: 'users.view', granted: true },
]);
assert.ok(
  attendantLinksWithOverride.some((l) => l.href === '/usuarios'),
  'attendant com override de users.view deve ver /usuarios',
);

const kitchenLinks = getAllowedNavLinksForRole('kitchen');
assert.equal(
  kitchenLinks.some((l) => l.href === '/usuarios'),
  false,
  'kitchen não deve ver /usuarios',
);

const courierLinks = getAllowedNavLinksForRole('courier');
assert.equal(
  courierLinks.some((l) => l.href === '/usuarios'),
  false,
  'courier não deve ver /usuarios',
);

console.info('✅ Operational Nav & Nav Links tests passed successfully!');

console.info('--- Testing Granular Permissions Engine (permissions.ts) ---');

// 13. Verify PERMISSION_CATALOG has 36 distinct permissions across 12 modules
assert.equal(PERMISSION_CATALOG.length, 36, 'PERMISSION_CATALOG deve possuir 36 permissões');
const moduleIds = new Set(PERMISSION_CATALOG.map((p) => p.moduleId));
assert.equal(
  moduleIds.size,
  12,
  'PERMISSION_CATALOG deve cobrir exatamente 12 módulos operacionais',
);

// 14. Verify isValidPermissionKey
assert.equal(isValidPermissionKey('dashboard.view'), true);
assert.equal(isValidPermissionKey('users.permissions'), true);
assert.equal(isValidPermissionKey('channels.view'), true);
assert.equal(isValidPermissionKey('channels.manage'), true);
assert.equal(isValidPermissionKey('invalid.key'), false);
assert.equal(isValidPermissionKey(''), false);
assert.equal(isValidPermissionKey(null), false);
assert.equal(isValidPermissionKey(undefined), false);

// 15. Verify getDefaultPermissionsForRole
const tenantAdminDefaults = getDefaultPermissionsForRole('tenant_admin');
assert.equal(tenantAdminDefaults.length, 36, 'tenant_admin deve possuir todas as 36 permissões');

const superadminDefaults = getDefaultPermissionsForRole('superadmin');
assert.equal(superadminDefaults.length, 36, 'superadmin deve possuir todas as 36 permissões');

const attendantDefaults = getDefaultPermissionsForRole('attendant');
assert.ok(attendantDefaults.includes('orders.view'), 'attendant deve ter orders.view por padrão');
assert.ok(
  attendantDefaults.includes('customers.view'),
  'attendant deve ter customers.view por padrão',
);
assert.ok(
  attendantDefaults.includes('customers.edit'),
  'attendant deve ter customers.edit por padrão',
);
assert.ok(
  attendantDefaults.includes('channels.view'),
  'attendant deve ter channels.view por padrão',
);
assert.ok(
  attendantDefaults.includes('channels.manage'),
  'attendant deve ter channels.manage por padrão',
);
assert.equal(
  attendantDefaults.includes('orders.cancel'),
  false,
  'attendant NÃO deve ter orders.cancel por padrão',
);
assert.equal(
  attendantDefaults.includes('users.view'),
  false,
  'attendant NÃO deve ter users.view por padrão',
);

const kitchenDefaults = getDefaultPermissionsForRole('kitchen');
assert.ok(kitchenDefaults.includes('kds.view'), 'kitchen deve ter kds.view');
assert.ok(kitchenDefaults.includes('kds.advance_status'), 'kitchen deve ter kds.advance_status');
assert.equal(kitchenDefaults.includes('pos.access'), false, 'kitchen não deve ter pos.access');

const courierDefaults = getDefaultPermissionsForRole('courier');
assert.deepEqual(courierDefaults, ['orders.view', 'expedition.view', 'expedition.dispatch']);

const customerDefaults = getDefaultPermissionsForRole('customer');
assert.deepEqual(customerDefaults, []);

// 16. Verify resolveEffectivePermissions & overrides
// Case A: Manual grant of 'orders.cancel' to an attendant
const attendantWithCancelGranted = resolveEffectivePermissions('attendant', [
  { permissionKey: 'orders.cancel', granted: true },
]);
assert.ok(
  attendantWithCancelGranted.includes('orders.cancel'),
  'resolveEffectivePermissions deve incluir orders.cancel quando concedido manualmente',
);
assert.ok(
  attendantWithCancelGranted.includes('orders.view'),
  'resolveEffectivePermissions deve manter permissões padrão do cargo',
);

// Case B: Manual revocation of 'customers.edit' from an attendant
const attendantWithEditRevoked = resolveEffectivePermissions('attendant', [
  { permissionKey: 'customers.edit', granted: false },
]);
assert.equal(
  attendantWithEditRevoked.includes('customers.edit'),
  false,
  'resolveEffectivePermissions deve remover customers.edit quando revogado manualmente',
);
assert.ok(
  attendantWithEditRevoked.includes('customers.view'),
  'resolveEffectivePermissions deve preservar customers.view mesmo com customers.edit revogado',
);

// 17. Verify hasPermission
// Attendant baseline checks
assert.equal(hasPermission('attendant', 'orders.view'), true);
assert.equal(hasPermission('attendant', 'orders.cancel'), false);
assert.equal(hasPermission('attendant', 'customers.edit'), true);

// Attendant with manual grant of 'orders.cancel'
assert.equal(
  hasPermission('attendant', 'orders.cancel', [{ permissionKey: 'orders.cancel', granted: true }]),
  true,
  'hasPermission deve retornar true quando orders.cancel for concedido por override',
);

// Attendant with manual revocation of 'customers.edit'
assert.equal(
  hasPermission('attendant', 'customers.edit', [
    { permissionKey: 'customers.edit', granted: false },
  ]),
  false,
  'hasPermission deve retornar false quando customers.edit for revogado por override',
);
assert.equal(
  hasPermission('attendant', 'customers.view', [
    { permissionKey: 'customers.edit', granted: false },
  ]),
  true,
  'hasPermission deve continuar retornando true para customers.view',
);

// 18. Verify getRequiredPermissionForRoute
assert.equal(getRequiredPermissionForRoute('/usuarios'), 'users.view');
assert.equal(getRequiredPermissionForRoute('/usuarios/123'), 'users.view');
assert.equal(getRequiredPermissionForRoute('/pedidos'), 'orders.view');
assert.equal(getRequiredPermissionForRoute('/clientes'), 'customers.view');
assert.equal(getRequiredPermissionForRoute('/caixa/pdv'), 'pos.access');
assert.equal(getRequiredPermissionForRoute('/caixa/fechamento'), 'cash.view');
assert.equal(getRequiredPermissionForRoute('/caixa'), 'cash.view');
assert.equal(getRequiredPermissionForRoute('/kds'), 'kds.view');
assert.equal(getRequiredPermissionForRoute('/cardapio/disponibilidade'), 'menu.pause_items');
assert.equal(getRequiredPermissionForRoute('/cardapio/importar-ia'), 'menu.ai_import');
assert.equal(getRequiredPermissionForRoute('/cardapio'), 'menu.view');
assert.equal(getRequiredPermissionForRoute('/estoque'), 'stock.view');
assert.equal(getRequiredPermissionForRoute('/precificacao'), 'pricing.view');
assert.equal(getRequiredPermissionForRoute('/canais'), 'channels.view');
assert.equal(getRequiredPermissionForRoute('/'), 'dashboard.view');
assert.equal(getRequiredPermissionForRoute('/unknown-route'), null);

assert.equal(isRouteAllowedForRole('/canais', 'tenant_admin'), true);
assert.equal(isRouteAllowedForRole('/canais', 'attendant'), true);
assert.equal(isRouteAllowedForRole('/canais', 'kitchen'), false);
assert.equal(isRouteAllowedForRole('/canais', 'courier'), false);

console.info('✅ Granular permissions engine tests passed successfully!');
