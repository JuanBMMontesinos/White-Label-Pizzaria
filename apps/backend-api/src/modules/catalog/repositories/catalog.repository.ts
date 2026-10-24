import type { TypedSupabaseClient } from '@pizzaria/database';
import { supabaseAdmin } from '../../../lib/supabase.js';
import type { CreateProductInput, PublicCatalogResponse } from '../schemas/catalog.schemas.js';
import { DEFAULT_CRUST_OPTIONS } from '../domain/pizza-calculator.js';
import type {
  PizzaSizeDomain,
  PizzaFlavorSelection,
  PizzaPricingModel,
  StuffedCrustOption,
  CrustType,
} from '../domain/pizza.types.js';

export interface ProductRecord {
  id: string;
  tenant_id: string;
  category_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_pizza: boolean;
  active: boolean;
  base_price?: number;
  created_at: string;
  updated_at: string;
}

export interface FlavorRecord {
  id: string;
  tenant_id: string;
  product_id: string;
  additional_price: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ICatalogRepository {
  getCatalogData(tenantId: string): Promise<PublicCatalogResponse | null>;
  findCategoryById(
    tenantId: string,
    categoryId: string,
  ): Promise<{ id: string; name: string } | null>;
  findProductById(tenantId: string, productId: string): Promise<ProductRecord | null>;
  createProduct(
    tenantId: string,
    input: CreateProductInput,
  ): Promise<{ product: ProductRecord; flavor?: FlavorRecord }>;
  toggleProductStock(
    tenantId: string,
    productId: string,
    active?: boolean,
  ): Promise<ProductRecord | null>;
  findPizzaSizeById(tenantId: string, sizeId: string): Promise<PizzaSizeDomain | null>;
  findPizzaFlavorsByIds(tenantId: string, flavorIds: string[]): Promise<PizzaFlavorSelection[]>;
  findPizzaCrusts?(tenantId: string): Promise<StuffedCrustOption[]>;
  uploadImageToStorage(
    tenantId: string,
    buffer: Buffer,
    mimeType: string,
    safeFileName: string,
  ): Promise<{ url: string; path: string }>;
}

export class CatalogRepository implements ICatalogRepository {
  private client: TypedSupabaseClient;

  constructor(client: TypedSupabaseClient = supabaseAdmin) {
    this.client = client;
  }

  public async getCatalogData(tenantId: string): Promise<PublicCatalogResponse | null> {
    // 1. Fetch Tenant and Branding Settings (Strictly scoped by tenant_id)
    const { data: tenant, error: tenantErr } = await this.client
      .from('tenants')
      .select('id, slug, business_name, active')
      .eq('id', tenantId)
      .maybeSingle();

    if (tenantErr || !tenant) {
      return null;
    }

    const { data: settings } = await this.client
      .from('tenant_settings')
      .select('primary_color, secondary_color, logo_url, delivery_fee_base, open_hours_json')
      .eq('tenant_id', tenantId)
      .maybeSingle();

    // 2. Fetch Active Categories for Tenant (ordered by sort_order)
    const { data: categories, error: catErr } = await this.client
      .from('categories')
      .select('id, name, sort_order, active')
      .eq('tenant_id', tenantId)
      .eq('active', true)
      .order('sort_order', { ascending: true });

    if (catErr) {
      throw new Error(`Erro ao consultar categorias do catálogo: ${catErr.message}`);
    }

    // 3. Fetch Active Products for Tenant
    const { data: products, error: prodErr } = await this.client
      .from('products')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('active', true);

    if (prodErr) {
      throw new Error(`Erro ao consultar produtos do catálogo: ${prodErr.message}`);
    }

    // 4. Fetch Active Pizza Sizes for Tenant
    const { data: sizes, error: sizeErr } = await this.client
      .from('pizza_sizes')
      .select('id, name, slices, max_flavors, base_price, active')
      .eq('tenant_id', tenantId)
      .eq('active', true)
      .order('base_price', { ascending: true });

    if (sizeErr) {
      throw new Error(`Erro ao consultar tamanhos de pizza: ${sizeErr.message}`);
    }

    // 5. Fetch Active Pizza Flavors for Tenant
    const { data: flavors, error: flavErr } = await this.client
      .from('pizza_flavors')
      .select('id, product_id, additional_price, active')
      .eq('tenant_id', tenantId)
      .eq('active', true);

    if (flavErr) {
      throw new Error(`Erro ao consultar sabores de pizza: ${flavErr.message}`);
    }

    // 6. Fetch Active Pizza Crusts for Tenant
    const { data: crusts } = await this.client
      .from('pizza_crusts')
      .select('id, slug, name, additional_price, is_default, sort_order, active')
      .eq('tenant_id', tenantId)
      .eq('active', true)
      .order('sort_order', { ascending: true });

    const mappedCrusts: StuffedCrustOption[] =
      crusts && crusts.length > 0
        ? crusts.map((c) => ({
            id: c.id,
            slug: c.slug,
            type: c.slug as CrustType,
            name: c.name,
            additionalPrice: Number(c.additional_price),
            isDefault: Boolean(c.is_default),
          }))
        : DEFAULT_CRUST_OPTIONS;

    // Map flavors by product_id
    const flavorByProduct = new Map<string, FlavorRecord>();
    for (const flavor of flavors ?? []) {
      flavorByProduct.set(flavor.product_id, flavor as FlavorRecord);
    }

    // Map product names for flavors list
    const productById = new Map<string, ProductRecord>();
    for (const prod of products ?? []) {
      productById.set(prod.id, prod as ProductRecord);
    }

    // Build Categories with nested Products
    const mappedCategories = (categories ?? []).map((cat) => {
      const categoryProducts = (products ?? [])
        .filter((p) => p.category_id === cat.id)
        .map((p) => {
          const flavor = flavorByProduct.get(p.id);
          const basePriceNum =
            'base_price' in p && typeof p.base_price === 'number' ? Number(p.base_price) : 0;

          return {
            id: p.id,
            categoryId: p.category_id,
            name: p.name,
            description: p.description,
            imageUrl: p.image_url,
            isPizza: p.is_pizza,
            active: p.active,
            basePrice: basePriceNum,
            flavor: flavor
              ? {
                  id: flavor.id,
                  additionalPrice: Number(flavor.additional_price),
                  active: flavor.active,
                }
              : null,
          };
        });

      return {
        id: cat.id,
        name: cat.name,
        sortOrder: cat.sort_order,
        products: categoryProducts,
      };
    });

    // Determine Pricing Model from Tenant Settings if configured, otherwise default to 'highest'
    const openHours = (settings?.open_hours_json as Record<string, unknown>) ?? {};
    const pricingModel: PizzaPricingModel =
      openHours.pizza_pricing_model === 'weighted_average' ? 'weighted_average' : 'highest';

    return {
      tenant: {
        id: tenant.id,
        slug: tenant.slug,
        businessName: tenant.business_name,
        primaryColor: settings?.primary_color ?? '#E63946',
        secondaryColor: settings?.secondary_color ?? '#1D3557',
        logoUrl: settings?.logo_url ?? null,
        deliveryFeeBase: Number(settings?.delivery_fee_base ?? 0),
        pricingModel,
        isOpen: tenant.active,
      },
      categories: mappedCategories,
      pizzaSizes: (sizes ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        slices: s.slices,
        maxFlavors: s.max_flavors,
        basePrice: Number(s.base_price),
        active: s.active,
      })),
      pizzaFlavors: (flavors ?? []).map((f) => {
        const product = productById.get(f.product_id);
        return {
          id: f.id,
          productId: f.product_id,
          name: product?.name ?? 'Sabor',
          additionalPrice: Number(f.additional_price),
          active: f.active,
        };
      }),
      crusts: mappedCrusts,
      pricingModel,
    };
  }

  public async findCategoryById(
    tenantId: string,
    categoryId: string,
  ): Promise<{ id: string; name: string } | null> {
    const { data, error } = await this.client
      .from('categories')
      .select('id, name')
      .eq('id', categoryId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return data;
  }

  public async findProductById(tenantId: string, productId: string): Promise<ProductRecord | null> {
    const { data, error } = await this.client
      .from('products')
      .select('*')
      .eq('id', productId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return data as ProductRecord;
  }

  public async createProduct(
    tenantId: string,
    input: CreateProductInput,
  ): Promise<{ product: ProductRecord; flavor?: FlavorRecord }> {
    const insertPayload: Record<string, unknown> = {
      tenant_id: tenantId,
      category_id: input.categoryId,
      name: input.name,
      description: input.description ?? null,
      image_url: input.imageUrl ?? null,
      is_pizza: input.isPizza,
      active: input.active,
      base_price: input.basePrice,
    };

    const { data: product, error: prodErr } = await this.client
      .from('products')
      .insert(insertPayload as never)
      .select()
      .single();

    if (prodErr || !product) {
      throw new Error(`Falha ao criar produto no banco de dados: ${prodErr?.message}`);
    }

    let flavorRecord: FlavorRecord | undefined;

    if (input.isPizza) {
      const flavorPrice = input.flavorAdditionalPrice ?? 0;
      const { data: flavor, error: flavErr } = await this.client
        .from('pizza_flavors')
        .insert({
          tenant_id: tenantId,
          product_id: product.id,
          additional_price: flavorPrice,
          active: input.active,
        } as never)
        .select()
        .single();

      if (flavErr) {
        throw new Error(`Falha ao registrar sabor de pizza associado: ${flavErr.message}`);
      }
      flavorRecord = flavor as FlavorRecord;
    }

    return {
      product: product as ProductRecord,
      flavor: flavorRecord,
    };
  }

  public async toggleProductStock(
    tenantId: string,
    productId: string,
    active?: boolean,
  ): Promise<ProductRecord | null> {
    const existing = await this.findProductById(tenantId, productId);
    if (!existing) {
      return null;
    }

    const nextActive = typeof active === 'boolean' ? active : !existing.active;

    const { data: updated, error } = await this.client
      .from('products')
      .update({ active: nextActive } as never)
      .eq('id', productId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error || !updated) {
      throw new Error(`Erro ao atualizar disponibilidade do produto: ${error?.message}`);
    }

    // If product is a pizza, sync corresponding pizza_flavor availability
    if (existing.is_pizza) {
      await this.client
        .from('pizza_flavors')
        .update({ active: nextActive } as never)
        .eq('product_id', productId)
        .eq('tenant_id', tenantId);
    }

    return updated as ProductRecord;
  }

  public async findPizzaSizeById(
    tenantId: string,
    sizeId: string,
  ): Promise<PizzaSizeDomain | null> {
    const { data, error } = await this.client
      .from('pizza_sizes')
      .select('id, name, slices, max_flavors, base_price, active')
      .eq('id', sizeId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      id: data.id,
      name: data.name,
      slices: data.slices,
      maxFlavors: data.max_flavors,
      basePrice: Number(data.base_price),
      active: data.active,
    };
  }

  public async findPizzaFlavorsByIds(
    tenantId: string,
    flavorIds: string[],
  ): Promise<PizzaFlavorSelection[]> {
    if (flavorIds.length === 0) {
      return [];
    }

    const { data: flavors, error: flavErr } = await this.client
      .from('pizza_flavors')
      .select('id, product_id, additional_price, active')
      .eq('tenant_id', tenantId)
      .in('id', flavorIds);

    if (flavErr || !flavors) {
      return [];
    }

    const productIds = flavors.map((f) => f.product_id);
    const { data: products } = await this.client
      .from('products')
      .select('id, name')
      .eq('tenant_id', tenantId)
      .in('id', productIds);

    const productNameMap = new Map<string, string>();
    for (const p of products ?? []) {
      productNameMap.set(p.id, p.name);
    }

    return flavors.map((f) => ({
      flavorId: f.id,
      name: productNameMap.get(f.product_id) ?? 'Sabor',
      additionalPrice: Number(f.additional_price),
      active: f.active,
    }));
  }

  public async findPizzaCrusts(tenantId: string): Promise<StuffedCrustOption[]> {
    const { data: crusts, error } = await this.client
      .from('pizza_crusts')
      .select('id, slug, name, additional_price, is_default, sort_order, active')
      .eq('tenant_id', tenantId)
      .eq('active', true)
      .order('sort_order', { ascending: true });

    if (error || !crusts || crusts.length === 0) {
      return DEFAULT_CRUST_OPTIONS;
    }

    return crusts.map((c) => ({
      id: c.id,
      slug: c.slug,
      type: c.slug as CrustType,
      name: c.name,
      additionalPrice: Number(c.additional_price),
      isDefault: Boolean(c.is_default),
    }));
  }

  public async uploadImageToStorage(
    tenantId: string,
    buffer: Buffer,
    mimeType: string,
    safeFileName: string,
  ): Promise<{ url: string; path: string }> {
    const storagePath = `${tenantId}/${safeFileName}`;

    const { error: uploadError } = await this.client.storage
      .from('catalog-images')
      .upload(storagePath, buffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Falha no upload para o Supabase Storage: ${uploadError.message}`);
    }

    const { data: publicUrlData } = this.client.storage
      .from('catalog-images')
      .getPublicUrl(storagePath);

    return {
      url: publicUrlData.publicUrl,
      path: storagePath,
    };
  }
}

export const catalogRepository = new CatalogRepository();
