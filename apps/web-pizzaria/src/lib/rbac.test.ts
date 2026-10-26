import assert from 'node:assert/strict';
import {
  ALL_NAV_LINKS,
  ALL_OPERATIONAL_ITEMS,
  getAllowedNavLinksForRole,
  isRouteAllowedForRole,
} from './rbac';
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

console.info('--- Testing Operational Nav Items & Nav Links ---');

// 5. Verify ALL_OPERATIONAL_ITEMS includes the new Clientes item
const clientesOperationalItem = ALL_OPERATIONAL_ITEMS.find((item) => item.href === '/clientes');
assert.ok(clientesOperationalItem, 'ALL_OPERATIONAL_ITEMS deve conter item com href /clientes');
assert.equal(clientesOperationalItem.label, 'Clientes');
assert.equal(clientesOperationalItem.icon, 'groups');

// 6. Verify OperationalNav exports ALL_OPERATIONAL_ITEMS containing /clientes
const exportedItem = EXPORTED_OPERATIONAL_ITEMS.find((item) => item.href === '/clientes');
assert.ok(exportedItem, 'OperationalNav deve exportar ALL_OPERATIONAL_ITEMS com /clientes');
assert.equal(exportedItem.label, 'Clientes');
assert.equal(exportedItem.icon, 'groups');

// 7. Verify ALL_NAV_LINKS includes Clientes
const clientesNavLink = ALL_NAV_LINKS.find((link) => link.href === '/clientes');
assert.ok(clientesNavLink, 'ALL_NAV_LINKS deve conter link com href /clientes');
assert.equal(clientesNavLink.label, 'Clientes');

// 8. Verify getAllowedNavLinksForRole filters correctly
const tenantAdminLinks = getAllowedNavLinksForRole('tenant_admin');
assert.ok(
  tenantAdminLinks.some((l) => l.href === '/clientes'),
  'tenant_admin deve ver /clientes',
);

const attendantLinks = getAllowedNavLinksForRole('attendant');
assert.ok(
  attendantLinks.some((l) => l.href === '/clientes'),
  'attendant deve ver /clientes',
);

const kitchenLinks = getAllowedNavLinksForRole('kitchen');
assert.equal(
  kitchenLinks.some((l) => l.href === '/clientes'),
  false,
  'kitchen não deve ver /clientes',
);

const courierLinks = getAllowedNavLinksForRole('courier');
assert.equal(
  courierLinks.some((l) => l.href === '/clientes'),
  false,
  'courier não deve ver /clientes',
);

console.info('✅ Operational Nav & Nav Links tests passed successfully!');
