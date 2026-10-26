import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { GET as getUsers, POST as postUser } from '../app/api/v1/users/route';
import {
  GET as getUserById,
  PATCH as patchUser,
  DELETE as deleteUser,
} from '../app/api/v1/users/[id]/route';
import {
  GET as getPermissions,
  PUT as putPermissions,
} from '../app/api/v1/users/[id]/permissions/route';
import { POST as resetPassword } from '../app/api/v1/users/[id]/reset-password/route';

async function runRouteTests() {
  console.info('=== Testing Route Handlers /api/v1/users/* ===');

  const tenant1 = '11111111-1111-1111-1111-111111111111';
  const baseUrl = 'http://localhost:3001';

  // 1. GET /api/v1/users
  console.info('--- 1. GET /api/v1/users ---');
  const getReq = new NextRequest(
    `${baseUrl}/api/v1/users?tenantId=${tenant1}&includeAuditLogs=true`,
    {
      headers: { 'x-e2e-test': 'true' },
    },
  );
  const getRes = await getUsers(getReq);
  assert.equal(getRes.status, 200);
  const getData = await getRes.json();
  assert.equal(getData.success, true);
  assert.ok(Array.isArray(getData.staff));
  assert.ok(getData.staff.length >= 4);
  assert.ok(getData.metrics);
  assert.ok(Array.isArray(getData.auditLogs));
  console.info('✅ GET /api/v1/users passed!');

  // 2. POST /api/v1/users
  console.info('--- 2. POST /api/v1/users ---');
  const postReq = new NextRequest(`${baseUrl}/api/v1/users`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-e2e-test': 'true',
    },
    body: JSON.stringify({
      tenantId: tenant1,
      fullName: 'Lucas Garçom',
      email: 'lucas.garcom@napoletana.com.br',
      role: 'attendant',
      phone: '+5511977778888',
    }),
  });
  const postRes = await postUser(postReq);
  assert.equal(postRes.status, 201);
  const postData = await postRes.json();
  assert.equal(postData.success, true);
  assert.equal(postData.staff.fullName, 'Lucas Garçom');
  assert.ok(postData.temporaryPassword);
  const createdUserId = postData.staff.id;
  console.info('✅ POST /api/v1/users passed!');

  // 3. GET /api/v1/users/[id]
  console.info('--- 3. GET /api/v1/users/[id] ---');
  const getByIdReq = new NextRequest(
    `${baseUrl}/api/v1/users/${createdUserId}?tenantId=${tenant1}`,
    {
      headers: { 'x-e2e-test': 'true' },
    },
  );
  const getByIdRes = await getUserById(getByIdReq, {
    params: Promise.resolve({ id: createdUserId }),
  });
  assert.equal(getByIdRes.status, 200);
  const getByIdData = await getByIdRes.json();
  assert.equal(getByIdData.success, true);
  assert.equal(getByIdData.staff.fullName, 'Lucas Garçom');
  console.info('✅ GET /api/v1/users/[id] passed!');

  // 4. PATCH /api/v1/users/[id]
  console.info('--- 4. PATCH /api/v1/users/[id] ---');
  const patchReq = new NextRequest(`${baseUrl}/api/v1/users/${createdUserId}`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      'x-e2e-test': 'true',
    },
    body: JSON.stringify({
      tenantId: tenant1,
      fullName: 'Lucas Garçom Silva',
    }),
  });
  const patchRes = await patchUser(patchReq, {
    params: Promise.resolve({ id: createdUserId }),
  });
  assert.equal(patchRes.status, 200);
  const patchData = await patchRes.json();
  assert.equal(patchData.success, true);
  assert.equal(patchData.staff.fullName, 'Lucas Garçom Silva');
  console.info('✅ PATCH /api/v1/users/[id] passed!');

  // 5. GET /api/v1/users/[id]/permissions
  console.info('--- 5. GET /api/v1/users/[id]/permissions ---');
  const getPermReq = new NextRequest(
    `${baseUrl}/api/v1/users/${createdUserId}/permissions?tenantId=${tenant1}`,
    {
      headers: { 'x-e2e-test': 'true' },
    },
  );
  const getPermRes = await getPermissions(getPermReq, {
    params: Promise.resolve({ id: createdUserId }),
  });
  assert.equal(getPermRes.status, 200);
  const permData = await getPermRes.json();
  assert.equal(permData.success, true);
  assert.ok(Array.isArray(permData.data.catalog));
  assert.ok(Array.isArray(permData.data.defaultPermissions));
  console.info('✅ GET /api/v1/users/[id]/permissions passed!');

  // 6. PUT /api/v1/users/[id]/permissions
  console.info('--- 6. PUT /api/v1/users/[id]/permissions ---');
  const putPermReq = new NextRequest(`${baseUrl}/api/v1/users/${createdUserId}/permissions`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      'x-e2e-test': 'true',
    },
    body: JSON.stringify({
      tenantId: tenant1,
      overrides: [{ permissionKey: 'menu.manage_catalog', granted: true }],
    }),
  });
  const putPermRes = await putPermissions(putPermReq, {
    params: Promise.resolve({ id: createdUserId }),
  });
  assert.equal(putPermRes.status, 200);
  const updatedPermData = await putPermRes.json();
  assert.equal(updatedPermData.success, true);
  assert.ok(updatedPermData.data.effectivePermissions.includes('menu.manage_catalog'));
  console.info('✅ PUT /api/v1/users/[id]/permissions passed!');

  // 7. POST /api/v1/users/[id]/reset-password
  console.info('--- 7. POST /api/v1/users/[id]/reset-password ---');
  const resetReq = new NextRequest(`${baseUrl}/api/v1/users/${createdUserId}/reset-password`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-e2e-test': 'true',
    },
    body: JSON.stringify({
      tenantId: tenant1,
    }),
  });
  const resetRes = await resetPassword(resetReq, {
    params: Promise.resolve({ id: createdUserId }),
  });
  assert.equal(resetRes.status, 200);
  const resetData = await resetRes.json();
  assert.equal(resetData.success, true);
  assert.ok(resetData.temporaryPassword);
  console.info('✅ POST /api/v1/users/[id]/reset-password passed!');

  // 8. DELETE /api/v1/users/[id]
  console.info('--- 8. DELETE /api/v1/users/[id] ---');
  const delReq = new NextRequest(`${baseUrl}/api/v1/users/${createdUserId}?tenantId=${tenant1}`, {
    method: 'DELETE',
    headers: { 'x-e2e-test': 'true' },
  });
  const delRes = await deleteUser(delReq, {
    params: Promise.resolve({ id: createdUserId }),
  });
  assert.equal(delRes.status, 200);
  const delData = await delRes.json();
  assert.equal(delData.success, true);
  console.info('✅ DELETE /api/v1/users/[id] passed!');

  console.info('🎉 ALL /api/v1/users/* ROUTE HANDLER TESTS PASSED!');
}

runRouteTests().catch((err) => {
  console.error('❌ Route tests failed:', err);
  process.exit(1);
});
