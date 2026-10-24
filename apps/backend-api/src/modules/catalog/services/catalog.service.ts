import { NotFoundError, BadRequestError } from '../../../lib/errors.js';
import type { ICatalogRepository, ProductRecord } from '../repositories/catalog.repository.js';
import { catalogRepository } from '../repositories/catalog.repository.js';
import { validateImageMagicBytes } from '../utils/magic-bytes.js';
import { PizzaPricingCalculator, DEFAULT_CRUST_OPTIONS } from '../domain/pizza-calculator.js';
import type {
  CreateProductInput,
  PublicCatalogResponse,
  CalculatePizzaInput,
  UploadImageResponse,
} from '../schemas/catalog.schemas.js';
import type { PizzaAssemblyCalculation, PizzaFlavorSelection } from '../domain/pizza.types.js';

interface CachedCatalog {
  data: PublicCatalogResponse;
  expiresAt: number;
}

export interface ICatalogService {
  getCatalog(tenantId: string): Promise<PublicCatalogResponse>;
  createProduct(
    tenantId: string,
    input: CreateProductInput,
  ): Promise<{ product: ProductRecord; flavorId?: string }>;
  toggleStock(tenantId: string, productId: string, active?: boolean): Promise<ProductRecord>;
  uploadImage(tenantId: string, buffer: Buffer): Promise<UploadImageResponse>;
  calculatePizza(tenantId: string, input: CalculatePizzaInput): Promise<PizzaAssemblyCalculation>;
  invalidateCatalogCache(tenantId: string): void;
}

export class CatalogService implements ICatalogService {
  private repository: ICatalogRepository;
  // High-performance in-memory cache with per-tenant isolation & invalidation
  private cache = new Map<string, CachedCatalog>();
  private readonly ttlMs = 60 * 1000; // 60 seconds

  constructor(repository: ICatalogRepository = catalogRepository) {
    this.repository = repository;
  }

  public async getCatalog(tenantId: string): Promise<PublicCatalogResponse> {
    const cacheKey = `catalog:${tenantId}`;
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const catalogData = await this.repository.getCatalogData(tenantId);
    if (!catalogData) {
      throw new NotFoundError(
        'Cardápio não encontrado ou estabelecimento inativo.',
        'CATALOG_NOT_FOUND',
      );
    }

    this.cache.set(cacheKey, {
      data: catalogData,
      expiresAt: Date.now() + this.ttlMs,
    });

    return catalogData;
  }

  public async createProduct(
    tenantId: string,
    input: CreateProductInput,
  ): Promise<{ product: ProductRecord; flavorId?: string }> {
    // 1. Validate that the category belongs to the tenant
    const category = await this.repository.findCategoryById(tenantId, input.categoryId);
    if (!category) {
      throw new BadRequestError(
        `Categoria com ID '${input.categoryId}' não pertence ao seu estabelecimento.`,
        'INVALID_CATEGORY_ID',
      );
    }

    // 2. Create product and linked flavor if pizza
    const { product, flavor } = await this.repository.createProduct(tenantId, input);

    // 3. Invalidate catalog cache for this tenant immediately
    this.invalidateCatalogCache(tenantId);

    return {
      product,
      flavorId: flavor?.id,
    };
  }

  public async toggleStock(
    tenantId: string,
    productId: string,
    active?: boolean,
  ): Promise<ProductRecord> {
    const updated = await this.repository.toggleProductStock(tenantId, productId, active);

    if (!updated) {
      throw new NotFoundError(
        `Produto com ID '${productId}' não foi encontrado no cardápio deste estabelecimento.`,
        'PRODUCT_NOT_FOUND',
      );
    }

    // Invalidate catalog cache for tenant immediately
    this.invalidateCatalogCache(tenantId);

    return updated;
  }

  public async uploadImage(tenantId: string, buffer: Buffer): Promise<UploadImageResponse> {
    // 1. Validate Magic Bytes (JPEG/PNG/WebP) and Size (max 2MB)
    const validation = validateImageMagicBytes(buffer);

    // 2. Upload to Supabase Storage bucket 'catalog-images'
    const { url, path } = await this.repository.uploadImageToStorage(
      tenantId,
      buffer,
      validation.mimeType,
      validation.safeFileName,
    );

    // 3. Invalidate tenant catalog cache
    this.invalidateCatalogCache(tenantId);

    return {
      url,
      path,
      fileName: validation.safeFileName,
      size: validation.sizeBytes,
      mimeType: validation.mimeType,
    };
  }

  public async calculatePizza(
    tenantId: string,
    input: CalculatePizzaInput,
  ): Promise<PizzaAssemblyCalculation> {
    // 1. Fetch Size for tenant
    const size = await this.repository.findPizzaSizeById(tenantId, input.sizeId);
    if (!size) {
      throw new NotFoundError(
        `Tamanho de pizza com ID '${input.sizeId}' não encontrado para este estabelecimento.`,
        'PIZZA_SIZE_NOT_FOUND',
      );
    }

    // 2. Fetch Flavors for tenant
    const requestedFlavorIds = input.flavors.map((f) => f.flavorId);
    const dbFlavors = await this.repository.findPizzaFlavorsByIds(tenantId, requestedFlavorIds);

    const dbFlavorMap = new Map<string, PizzaFlavorSelection>();
    for (const f of dbFlavors) {
      dbFlavorMap.set(f.flavorId, f);
    }

    // Combine input extras, slices, fractions, notes with DB additional price & status
    const combinedFlavors: PizzaFlavorSelection[] = input.flavors.map((flavorInput) => {
      const dbFlavor = dbFlavorMap.get(flavorInput.flavorId);
      if (!dbFlavor) {
        throw new NotFoundError(
          `Sabor de pizza com ID '${flavorInput.flavorId}' não pertence ao cardápio ativo deste estabelecimento.`,
          'PIZZA_FLAVOR_NOT_FOUND',
        );
      }

      return {
        flavorId: dbFlavor.flavorId,
        name: dbFlavor.name,
        additionalPrice: dbFlavor.additionalPrice,
        active: dbFlavor.active,
        slices: flavorInput.slices,
        fraction: flavorInput.fraction,
        notes: flavorInput.notes,
        extras: flavorInput.extras,
      };
    });

    // 3. Fetch available crusts for tenant
    const availableCrusts = this.repository.findPizzaCrusts
      ? await this.repository.findPizzaCrusts(tenantId)
      : DEFAULT_CRUST_OPTIONS;

    // 4. Execute domain calculation
    return PizzaPricingCalculator.calculate({
      size,
      flavors: combinedFlavors,
      crust: input.crustType,
      availableCrusts,
      pricingModel: input.pricingModel,
    });
  }

  public invalidateCatalogCache(tenantId: string): void {
    this.cache.delete(`catalog:${tenantId}`);
  }
}

export const catalogService = new CatalogService();
