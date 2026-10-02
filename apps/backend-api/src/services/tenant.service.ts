import type { ITenantRepository } from '../repositories/tenant.repository.js';
import { tenantRepository } from '../repositories/tenant.repository.js';
import type { TenantContext, TenantSettingsContext } from '../types/tenant.js';
import { NotFoundError, ForbiddenError } from '../lib/errors.js';

export interface ITenantService {
  resolveTenant(slug: string): Promise<TenantContext>;
  getTenantById(id: string): Promise<TenantContext>;
  getTenantDetails(slug: string): Promise<{
    tenant: TenantContext;
    settings: TenantSettingsContext | null;
  }>;
}

export class TenantService implements ITenantService {
  private repository: ITenantRepository;

  constructor(repository: ITenantRepository = tenantRepository) {
    this.repository = repository;
  }

  public async resolveTenant(slug: string): Promise<TenantContext> {
    const cleanSlug = slug.trim().toLowerCase();
    const tenant = await this.repository.findBySlug(cleanSlug);

    if (!tenant) {
      throw new NotFoundError(
        `Estabelecimento com identificador '${cleanSlug}' não foi encontrado.`,
        'TENANT_NOT_FOUND',
      );
    }

    if (!tenant.active) {
      throw new ForbiddenError(
        `O estabelecimento '${tenant.businessName}' está temporariamente suspenso ou inativo.`,
        'TENANT_INACTIVE',
      );
    }

    return tenant;
  }

  public async getTenantById(id: string): Promise<TenantContext> {
    const tenant = await this.repository.findById(id);

    if (!tenant) {
      throw new NotFoundError(
        `Estabelecimento com ID '${id}' não foi encontrado.`,
        'TENANT_NOT_FOUND',
      );
    }

    if (!tenant.active) {
      throw new ForbiddenError(
        `O estabelecimento '${tenant.businessName}' está temporariamente inativo.`,
        'TENANT_INACTIVE',
      );
    }

    return tenant;
  }

  public async getTenantDetails(slug: string): Promise<{
    tenant: TenantContext;
    settings: TenantSettingsContext | null;
  }> {
    const tenant = await this.resolveTenant(slug);
    const settings = await this.repository.findSettingsByTenantId(tenant.id);

    return {
      tenant,
      settings,
    };
  }
}

export const tenantService = new TenantService();
