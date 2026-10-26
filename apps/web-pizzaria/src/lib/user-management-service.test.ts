import assert from 'node:assert/strict';
import {
  listTenantStaff,
  getTenantStaffById,
  createTenantStaffUser,
  updateTenantStaffUser,
  resetTenantStaffPassword,
  getUserPermissionsMatrix,
  updateUserPermissionsMatrix,
  listTenantUserAuditLogs,
  computeStaffMetrics,
  type StaffMember,
} from './user-management-service';

async function runTests() {
  console.info('--- 1. Testing listTenantStaff & Metrics ---');

  const tenant1 = '11111111-1111-1111-1111-111111111111';
  const tenant2 = '22222222-2222-2222-2222-222222222222';

  const listRes = await listTenantStaff(tenant1);
  assert.ok(listRes.staff.length >= 4, 'Should list seeded staff for Tenant 1');
  assert.equal(listRes.metrics.adminsCount, 1);
  assert.equal(listRes.metrics.kitchenCount, 1);
  assert.equal(listRes.metrics.attendantsCount, 1);
  assert.equal(listRes.metrics.couriersCount, 1);
  assert.ok(listRes.metrics.customRbacCount >= 1, 'Lucia Santos has custom overrides seeded');

  const listRes2 = await listTenantStaff(tenant2);
  assert.ok(listRes2.staff.length >= 4, 'Should list seeded staff for Tenant 2');

  // Search filter
  const searchMario = await listTenantStaff(tenant1, { search: 'Mario' });
  assert.equal(searchMario.staff.length, 1);
  assert.equal(searchMario.staff[0]?.fullName, 'Chef Mario Batali');

  // Role filter
  const onlyKitchen = await listTenantStaff(tenant1, { role: 'kitchen' });
  assert.equal(onlyKitchen.staff.length, 1);
  assert.equal(onlyKitchen.staff[0]?.role, 'kitchen');

  console.info('✅ listTenantStaff passed!');

  console.info('--- 2. Testing getTenantStaffById & Multi-Tenant Isolation ---');

  const adminT1 = await getTenantStaffById(tenant1, '11111111-0000-0000-0000-000000000001');
  assert.ok(adminT1, 'Should find Giovanni Rossi');
  assert.equal(adminT1?.fullName, 'Giovanni Rossi');
  assert.equal(adminT1?.role, 'tenant_admin');

  // Isolation: Looking up Tenant 2 user under Tenant 1 must return null
  const crossTenantLookup = await getTenantStaffById(
    tenant1,
    '22222222-0000-0000-0000-000000000001',
  );
  assert.equal(crossTenantLookup, null, 'Must isolate tenants strictly');

  console.info('✅ getTenantStaffById passed!');

  console.info('--- 3. Testing createTenantStaffUser ---');

  const newStaff = await createTenantStaffUser(
    tenant1,
    '11111111-0000-0000-0000-000000000001',
    {
      fullName: 'Fabio Barista',
      email: 'fabio.barista@napoletana.com.br',
      role: 'attendant',
      phone: '+5511999998888',
    },
    '192.168.1.10',
  );

  assert.ok(newStaff.staff.id, 'Should generate an ID');
  assert.equal(newStaff.staff.fullName, 'Fabio Barista');
  assert.equal(newStaff.staff.role, 'attendant');
  assert.ok(newStaff.temporaryPassword, 'Should generate a temporary password');

  const verified = await getTenantStaffById(tenant1, newStaff.staff.id);
  assert.equal(verified?.fullName, 'Fabio Barista');

  console.info('✅ createTenantStaffUser passed!');

  console.info('--- 4. Testing updateTenantStaffUser & Self-Protection ---');

  // Self-protection: Admin cannot deactivate themselves
  await assert.rejects(
    async () => {
      await updateTenantStaffUser(
        tenant1,
        '11111111-0000-0000-0000-000000000001',
        '11111111-0000-0000-0000-000000000001',
        { isActive: false },
      );
    },
    { message: 'Não é permitido desativar sua própria conta de gestor.' },
  );

  // Self-protection: Admin cannot demote their role
  await assert.rejects(
    async () => {
      await updateTenantStaffUser(
        tenant1,
        '11111111-0000-0000-0000-000000000001',
        '11111111-0000-0000-0000-000000000001',
        { role: 'attendant' },
      );
    },
    { message: 'Não é permitido remover seu próprio papel de administrador.' },
  );

  // Normal update on another staff member
  const updatedFabio = await updateTenantStaffUser(
    tenant1,
    '11111111-0000-0000-0000-000000000001',
    newStaff.staff.id,
    { fullName: 'Fabio Barista Jr.', phone: '+5511999997777' },
  );
  assert.equal(updatedFabio.fullName, 'Fabio Barista Jr.');
  assert.equal(updatedFabio.phone, '+5511999997777');

  console.info('✅ updateTenantStaffUser passed!');

  console.info('--- 5. Testing resetTenantStaffPassword ---');

  const resetRes = await resetTenantStaffPassword(
    tenant1,
    '11111111-0000-0000-0000-000000000001',
    newStaff.staff.id,
  );
  assert.equal(resetRes.success, true);
  assert.ok(resetRes.temporaryPassword && resetRes.temporaryPassword.length >= 8);

  console.info('✅ resetTenantStaffPassword passed!');

  console.info('--- 6. Testing getUserPermissionsMatrix & updateUserPermissionsMatrix ---');

  const matrixBefore = await getUserPermissionsMatrix(tenant1, newStaff.staff.id);
  assert.equal(matrixBefore.role, 'attendant');
  assert.ok(matrixBefore.defaultPermissions.includes('pos.access'));
  assert.ok(!matrixBefore.defaultPermissions.includes('users.manage'));

  // Grant an extra permission (users.view) and revoke an existing default (pos.apply_discount)
  const updatedMatrix = await updateUserPermissionsMatrix(
    tenant1,
    '11111111-0000-0000-0000-000000000001',
    newStaff.staff.id,
    [
      { permissionKey: 'users.view', granted: true },
      { permissionKey: 'pos.apply_discount', granted: false },
    ],
  );

  assert.equal(updatedMatrix.overrides.length, 2);
  assert.ok(
    updatedMatrix.effectivePermissions.includes('users.view'),
    'Granted override should be present',
  );
  assert.ok(
    !updatedMatrix.effectivePermissions.includes('pos.apply_discount'),
    'Revoked override should be removed',
  );

  // Reset to default
  const resetMatrix = await updateUserPermissionsMatrix(
    tenant1,
    '11111111-0000-0000-0000-000000000001',
    newStaff.staff.id,
    [],
    null,
    true, // resetToDefault
  );
  assert.equal(resetMatrix.overrides.length, 0);
  assert.ok(resetMatrix.effectivePermissions.includes('pos.apply_discount'));
  assert.ok(!resetMatrix.effectivePermissions.includes('users.view'));

  console.info('✅ Permissions matrix and overrides passed!');

  console.info('--- 7. Testing listTenantUserAuditLogs ---');

  const auditLogs = await listTenantUserAuditLogs(tenant1, 10);
  assert.ok(auditLogs.length > 0, 'Audit logs must contain recorded events');
  const createdLog = auditLogs.find((l) => l.action === 'USER_CREATED');
  assert.ok(createdLog, 'Must find USER_CREATED in audit logs');
  assert.equal(createdLog?.actorName, 'Giovanni Rossi');

  console.info('✅ listTenantUserAuditLogs passed!');

  console.info('--- 8. Testing computeStaffMetrics utility ---');

  const mockStaff: StaffMember[] = [
    {
      id: '1',
      tenantId: tenant1,
      fullName: 'A',
      email: 'a@test.com',
      phone: null,
      role: 'tenant_admin',
      isActive: true,
      lastLoginAt: null,
      createdAt: '',
      updatedAt: '',
      customPermissionsCount: 0,
      overrides: [],
      effectivePermissions: [],
    },
    {
      id: '2',
      tenantId: tenant1,
      fullName: 'B',
      email: 'b@test.com',
      phone: null,
      role: 'courier',
      isActive: false,
      lastLoginAt: null,
      createdAt: '',
      updatedAt: '',
      customPermissionsCount: 1,
      overrides: [{ permissionKey: 'orders.view', granted: true }],
      effectivePermissions: ['orders.view'],
    },
  ];

  const metrics = computeStaffMetrics(mockStaff);
  assert.equal(metrics.totalStaff, 2);
  assert.equal(metrics.activeStaff, 1);
  assert.equal(metrics.inactiveStaff, 1);
  assert.equal(metrics.adminsCount, 1);
  assert.equal(metrics.couriersCount, 1);
  assert.equal(metrics.customRbacCount, 1);

  console.info('✅ computeStaffMetrics passed!');
  console.info('🎉 ALL USER MANAGEMENT SERVICE TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
