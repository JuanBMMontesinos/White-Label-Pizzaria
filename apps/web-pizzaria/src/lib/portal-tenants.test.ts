import assert from 'node:assert/strict';
import { isDevPortalDirectoryEnabled, fetchDynamicPortalTenants } from './portal-tenants';
import { PORTAL_TENANTS } from './rbac';

function setProcessEnv(key: string, value: string | undefined) {
  if (value === undefined) {
    Reflect.deleteProperty(process.env, key);
  } else {
    Object.defineProperty(process.env, key, {
      value,
      configurable: true,
      writable: true,
      enumerable: true,
    });
  }
}

async function runTests() {
  console.info('--- Testing isDevPortalDirectoryEnabled ---');

  const originalNodeEnv = process.env.NODE_ENV;
  const originalFlag = process.env.NEXT_PUBLIC_ENABLE_DEV_PORTAL_DIRECTORY;

  try {
    // 1. In production, should return false by default
    setProcessEnv('NODE_ENV', 'production');
    setProcessEnv('NEXT_PUBLIC_ENABLE_DEV_PORTAL_DIRECTORY', undefined);
    assert.equal(
      isDevPortalDirectoryEnabled(),
      false,
      'isDevPortalDirectoryEnabled must be false in production',
    );

    // 2. In production with explicit opt-in flag, should return true
    setProcessEnv('NEXT_PUBLIC_ENABLE_DEV_PORTAL_DIRECTORY', 'true');
    assert.equal(
      isDevPortalDirectoryEnabled(),
      true,
      'isDevPortalDirectoryEnabled must be true when explicit flag is set',
    );

    // 3. In development, should return true
    setProcessEnv('NEXT_PUBLIC_ENABLE_DEV_PORTAL_DIRECTORY', undefined);
    setProcessEnv('NODE_ENV', 'development');
    assert.equal(
      isDevPortalDirectoryEnabled(),
      true,
      'isDevPortalDirectoryEnabled must be true in development',
    );

    console.info('✅ isDevPortalDirectoryEnabled tests passed successfully!');

    console.info('--- Testing fetchDynamicPortalTenants fallback ---');
    const tenants = await fetchDynamicPortalTenants();
    assert.ok(Array.isArray(tenants), 'tenants must be an array');
    assert.ok(
      tenants.length >= PORTAL_TENANTS.length,
      'must include at least fallback seed tenants',
    );

    const hasSeed = tenants.some((t) => t.slug === 'forneria-napoletana');
    assert.ok(hasSeed, 'must include forneria-napoletana');

    console.info('✅ fetchDynamicPortalTenants tests passed successfully!');
  } finally {
    setProcessEnv('NODE_ENV', originalNodeEnv);
    setProcessEnv('NEXT_PUBLIC_ENABLE_DEV_PORTAL_DIRECTORY', originalFlag);
  }
}

void runTests();
