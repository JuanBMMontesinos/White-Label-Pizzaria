import { buildApp } from '../../src/app.js';
import { tenantRepository } from '../../src/repositories/tenant.repository.js';
import { authRepository } from '../../src/repositories/auth.repository.js';
import { healthRepository } from '../../src/repositories/health.repository.js';
import type { TenantContext } from '../../src/types/tenant.js';

export const MOCK_ACTIVE_TENANT: TenantContext = {
  id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  slug: 'bella-napoli',
  businessName: 'Pizzaria Bella Napoli',
  cnpjHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  active: true,
  plan: 'pro',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const MOCK_INACTIVE_TENANT: TenantContext = {
  id: 'b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22',
  slug: 'suspended-pizza',
  businessName: 'Suspended Pizza Bar',
  cnpjHash: 'f4c0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b866',
  active: false,
  plan: 'starter',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const MOCK_OTHER_TENANT: TenantContext = {
  id: 'c2eebc99-9c0b-4ef8-bb6d-6bb9bd380c33',
  slug: 'mamma-mia',
  businessName: 'Mamma Mia Trattoria',
  cnpjHash: 'a5c0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b877',
  active: true,
  plan: 'starter',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export async function createTestApp() {
  // Setup repository mocks for unit testing
  tenantRepository.findBySlug = async (slug: string) => {
    if (slug === 'bella-napoli') return MOCK_ACTIVE_TENANT;
    if (slug === 'suspended-pizza') return MOCK_INACTIVE_TENANT;
    if (slug === 'mamma-mia') return MOCK_OTHER_TENANT;
    return null;
  };

  tenantRepository.findById = async (id: string) => {
    if (id === MOCK_ACTIVE_TENANT.id) return MOCK_ACTIVE_TENANT;
    if (id === MOCK_INACTIVE_TENANT.id) return MOCK_INACTIVE_TENANT;
    if (id === MOCK_OTHER_TENANT.id) return MOCK_OTHER_TENANT;
    return null;
  };

  tenantRepository.findSettingsByTenantId = async (tenantId: string) => {
    if (tenantId === MOCK_ACTIVE_TENANT.id) {
      return {
        tenantId: MOCK_ACTIVE_TENANT.id,
        primaryColor: '#E11D48',
        secondaryColor: '#1E293B',
        logoUrl: 'https://cdn.pizzaria.com.br/logo.png',
        deliveryFeeBase: 7.5,
        openHoursJson: { monday: { isOpen: true, openTime: '18:00', closeTime: '23:30' } },
      };
    }
    return null;
  };

  const mockTokenStore = new Map<string, { userId: string; email: string }>([
    [
      'valid_user_token_tenant_bella',
      { userId: 'usr-bella-admin-1', email: 'admin@bellanapoli.com.br' },
    ],
    [
      'valid_kitchen_token_tenant_bella',
      { userId: 'usr-bella-kitchen-1', email: 'cozinha@bellanapoli.com.br' },
    ],
    [
      'valid_customer_token_tenant_bella',
      { userId: 'usr-bella-customer-1', email: 'cliente@gmail.com' },
    ],
    [
      'valid_attendant_token_tenant_bella',
      { userId: 'usr-bella-attendant-1', email: 'atendente@bellanapoli.com.br' },
    ],
    [
      'valid_courier_token_tenant_bella',
      { userId: 'usr-bella-courier-1', email: 'motoboy@bellanapoli.com.br' },
    ],
    ['valid_superadmin_token', { userId: 'usr-superadmin-9', email: 'super@pizzaria.com.br' }],
    [
      'valid_user_token_tenant_mamma',
      { userId: 'usr-mamma-admin-2', email: 'admin@mammamia.com.br' },
    ],
  ]);

  authRepository.verifyToken = async (bearerToken: string) => {
    return mockTokenStore.get(bearerToken) ?? null;
  };

  authRepository.getUserProfile = async (userId: string) => {
    if (userId === 'usr-bella-admin-1') {
      return {
        id: userId,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        full_name: 'Giovanni Rossi',
        phone_hash: 'phone_hash_1',
        role: 'tenant_admin' as const,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      };
    }
    if (userId === 'usr-bella-kitchen-1') {
      return {
        id: userId,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        full_name: 'Chef Mario',
        phone_hash: null,
        role: 'kitchen' as const,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      };
    }
    if (userId === 'usr-bella-attendant-1') {
      return {
        id: userId,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        full_name: 'Atendente Clara',
        phone_hash: null,
        role: 'attendant' as const,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      };
    }
    if (userId === 'usr-bella-courier-1') {
      return {
        id: userId,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        full_name: 'Entregador Beto',
        phone_hash: null,
        role: 'courier' as const,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      };
    }
    if (userId === 'usr-bella-customer-1') {
      return {
        id: userId,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        full_name: 'Cliente Silva',
        phone_hash: null,
        role: 'customer' as const,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      };
    }
    if (userId === 'usr-superadmin-9') {
      return {
        id: userId,
        tenant_id: null,
        full_name: 'SaaS Platform Superadmin',
        phone_hash: null,
        role: 'superadmin' as const,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      };
    }
    if (userId === 'usr-mamma-admin-2') {
      return {
        id: userId,
        tenant_id: MOCK_OTHER_TENANT.id,
        full_name: 'Luigi Verdi',
        phone_hash: 'phone_hash_2',
        role: 'tenant_admin' as const,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      };
    }
    return null;
  };

  healthRepository.checkDatabaseHealth = async () => ({
    status: 'up' as const,
    latencyMs: 12,
  });

  return await buildApp();
}
