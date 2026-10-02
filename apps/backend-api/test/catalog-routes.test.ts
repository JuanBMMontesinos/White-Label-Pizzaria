import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createTestApp, MOCK_ACTIVE_TENANT, MOCK_OTHER_TENANT } from './helpers/test-app.js';
import {
  catalogRepository,
  type ProductRecord,
  type FlavorRecord,
} from '../src/modules/catalog/repositories/catalog.repository.js';
import { catalogService } from '../src/modules/catalog/services/catalog.service.js';
import { DEFAULT_CRUST_OPTIONS } from '../src/modules/catalog/domain/pizza-calculator.js';
import type { PublicCatalogResponse } from '../src/modules/catalog/schemas/catalog.schemas.js';

const ID_CAT_BELLA_PIZZAS = '11111111-ca01-0000-0000-000000000001';
const ID_CAT_BELLA_BEBIDAS = '11111111-ca04-0000-0000-000000000004';
const ID_CAT_MAMMA_PIZZAS = '22222222-ca01-0000-0000-000000000001';

const ID_PROD_MARGHERITA = '11111111-b001-0000-0000-000000000001';
const ID_PROD_DIAVOLA = '11111111-b001-0000-0000-000000000002';
const ID_PROD_COCA = '11111111-b001-0000-0000-000000000005';
const ID_PROD_MAMMA_SECRET = '22222222-b001-0000-0000-000000000001';

const ID_SIZE_GRANDE = '11111111-512e-0000-0000-000000000003';

const ID_FLAV_MARGHERITA = '11111111-f1a0-0000-0000-000000000001';
const ID_FLAV_DIAVOLA = '11111111-f1a0-0000-0000-000000000002';
const ID_FLAV_MAMMA = '22222222-f1a0-0000-0000-000000000001';

describe('Routes: Catalog & Pizza Assembly (/api/v1/catalog)', () => {
  let mockProducts: ProductRecord[];
  let mockFlavors: FlavorRecord[];

  beforeEach(() => {
    // Clear catalog service cache before each test
    catalogService.invalidateCatalogCache(MOCK_ACTIVE_TENANT.id);
    catalogService.invalidateCatalogCache(MOCK_OTHER_TENANT.id);

    mockProducts = [
      {
        id: ID_PROD_MARGHERITA,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        category_id: ID_CAT_BELLA_PIZZAS,
        name: 'Margherita Verace',
        description: 'Molho San Marzano, mozzarella e manjericão',
        image_url: 'https://cdn.pizzaria.com/margherita.jpg',
        is_pizza: true,
        active: true,
        base_price: 0,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      {
        id: ID_PROD_DIAVOLA,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        category_id: ID_CAT_BELLA_PIZZAS,
        name: 'Diavola Calabrese Piccante',
        description: 'Calabresa artesanal picante',
        image_url: 'https://cdn.pizzaria.com/diavola.jpg',
        is_pizza: true,
        active: true,
        base_price: 0,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      {
        id: ID_PROD_COCA,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        category_id: ID_CAT_BELLA_BEBIDAS,
        name: 'Coca-Cola 2L',
        description: 'Refrigerante garrafa 2 litros',
        image_url: 'https://cdn.pizzaria.com/coca.jpg',
        is_pizza: false,
        active: true,
        base_price: 12.0,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      // Product belonging to OTHER tenant
      {
        id: ID_PROD_MAMMA_SECRET,
        tenant_id: MOCK_OTHER_TENANT.id,
        category_id: ID_CAT_MAMMA_PIZZAS,
        name: 'Pizza Secreta da Mamma',
        description: 'Receita de família',
        image_url: null,
        is_pizza: true,
        active: true,
        base_price: 0,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ];

    mockFlavors = [
      {
        id: ID_FLAV_MARGHERITA,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        product_id: ID_PROD_MARGHERITA,
        additional_price: 0.0,
        active: true,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      {
        id: ID_FLAV_DIAVOLA,
        tenant_id: MOCK_ACTIVE_TENANT.id,
        product_id: ID_PROD_DIAVOLA,
        additional_price: 6.0,
        active: true,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      {
        id: ID_FLAV_MAMMA,
        tenant_id: MOCK_OTHER_TENANT.id,
        product_id: ID_PROD_MAMMA_SECRET,
        additional_price: 10.0,
        active: true,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ];

    // Mock catalog repository methods
    catalogRepository.getCatalogData = async (
      tenantId: string,
    ): Promise<PublicCatalogResponse | null> => {
      const isBella = tenantId === MOCK_ACTIVE_TENANT.id;
      const tenant = isBella ? MOCK_ACTIVE_TENANT : MOCK_OTHER_TENANT;

      const tenantProducts = mockProducts.filter((p) => p.tenant_id === tenantId && p.active);
      const tenantFlavors = mockFlavors.filter((f) => f.tenant_id === tenantId && f.active);

      return {
        tenant: {
          id: tenant.id,
          slug: tenant.slug,
          businessName: tenant.businessName,
          primaryColor: '#E11D48',
          secondaryColor: '#1E293B',
          logoUrl: 'https://cdn.pizzaria.com.br/logo.png',
          deliveryFeeBase: 7.5,
          pricingModel: 'highest',
          isOpen: true,
        },
        categories: [
          {
            id: isBella ? ID_CAT_BELLA_PIZZAS : ID_CAT_MAMMA_PIZZAS,
            name: isBella ? 'Pizzas Artesanais' : 'Pizzas Especiais',
            sortOrder: 1,
            products: tenantProducts.map((p) => {
              const flavor = tenantFlavors.find((f) => f.product_id === p.id);
              return {
                id: p.id,
                categoryId: p.category_id,
                name: p.name,
                description: p.description,
                imageUrl: p.image_url,
                isPizza: p.is_pizza,
                active: p.active,
                basePrice: p.base_price ?? 0,
                flavor: flavor
                  ? {
                      id: flavor.id,
                      additionalPrice: flavor.additional_price,
                      active: flavor.active,
                    }
                  : null,
              };
            }),
          },
        ],
        pizzaSizes: [
          {
            id: ID_SIZE_GRANDE,
            name: 'Grande',
            slices: 8,
            maxFlavors: 3,
            basePrice: 68.0,
            active: true,
          },
        ],
        pizzaFlavors: tenantFlavors.map((f) => ({
          id: f.id,
          productId: f.product_id,
          name: mockProducts.find((p) => p.id === f.product_id)?.name ?? 'Sabor',
          additionalPrice: f.additional_price,
          active: f.active,
        })),
        crusts: DEFAULT_CRUST_OPTIONS,
        pricingModel: 'highest',
      };
    };

    catalogRepository.findCategoryById = async (tenantId: string, categoryId: string) => {
      if (tenantId === MOCK_ACTIVE_TENANT.id && categoryId === ID_CAT_BELLA_PIZZAS) {
        return { id: ID_CAT_BELLA_PIZZAS, name: 'Pizzas Artesanais' };
      }
      return null;
    };

    catalogRepository.findProductById = async (tenantId: string, productId: string) => {
      const found = mockProducts.find((p) => p.id === productId && p.tenant_id === tenantId);
      return found ?? null;
    };

    catalogRepository.createProduct = async (tenantId: string, input) => {
      const newProduct: ProductRecord = {
        id: crypto.randomUUID(),
        tenant_id: tenantId,
        category_id: input.categoryId,
        name: input.name,
        description: input.description ?? null,
        image_url: input.imageUrl ?? null,
        is_pizza: input.isPizza,
        active: input.active,
        base_price: input.basePrice,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      mockProducts.push(newProduct);

      let flavor: FlavorRecord | undefined;
      if (input.isPizza) {
        flavor = {
          id: crypto.randomUUID(),
          tenant_id: tenantId,
          product_id: newProduct.id,
          additional_price: input.flavorAdditionalPrice ?? 0,
          active: input.active,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        mockFlavors.push(flavor);
      }

      return { product: newProduct, flavor };
    };

    catalogRepository.toggleProductStock = async (
      tenantId: string,
      productId: string,
      active?: boolean,
    ) => {
      const existing = mockProducts.find((p) => p.id === productId && p.tenant_id === tenantId);
      if (!existing) {
        return null;
      }
      const nextActive = typeof active === 'boolean' ? active : !existing.active;
      existing.active = nextActive;

      // Sync flavor
      const flavor = mockFlavors.find(
        (f) => f.product_id === productId && f.tenant_id === tenantId,
      );
      if (flavor) {
        flavor.active = nextActive;
      }

      return existing;
    };

    catalogRepository.findPizzaSizeById = async (tenantId: string, sizeId: string) => {
      if (tenantId === MOCK_ACTIVE_TENANT.id && sizeId === ID_SIZE_GRANDE) {
        return {
          id: ID_SIZE_GRANDE,
          name: 'Grande',
          slices: 8,
          maxFlavors: 3,
          basePrice: 68.0,
          active: true,
        };
      }
      return null;
    };

    catalogRepository.findPizzaFlavorsByIds = async (tenantId: string, flavorIds: string[]) => {
      return mockFlavors
        .filter((f) => f.tenant_id === tenantId && flavorIds.includes(f.id))
        .map((f) => ({
          flavorId: f.id,
          name: mockProducts.find((p) => p.id === f.product_id)?.name ?? 'Sabor',
          additionalPrice: f.additional_price,
          active: f.active,
        }));
    };

    catalogRepository.uploadImageToStorage = async (
      tenantId: string,
      _buffer: Buffer,
      _mimeType: string,
      safeFileName: string,
    ) => {
      return {
        url: `https://ggzswfbptadqtmfhcwgs.supabase.co/storage/v1/object/public/catalog-images/${tenantId}/${safeFileName}`,
        path: `${tenantId}/${safeFileName}`,
      };
    };
  });

  describe('1. GET /api/v1/catalog - Consulta Pública do Cardápio', () => {
    it('deve retornar o catálogo público hierarquizado do tenant resolvido', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/catalog',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
      });

      assert.equal(response.statusCode, 200);
      assert.match(response.headers['cache-control'] as string, /public, max-age=60/);

      const catalog: PublicCatalogResponse = JSON.parse(response.payload);
      assert.equal(catalog.tenant.slug, 'bella-napoli');
      assert.equal(catalog.tenant.businessName, 'Pizzaria Bella Napoli');
      assert.ok(catalog.categories.length > 0);
      assert.equal(catalog.categories[0]?.name, 'Pizzas Artesanais');

      // Assert products inside category
      const pizzas = catalog.categories[0]?.products ?? [];
      assert.ok(pizzas.some((p) => p.name === 'Margherita Verace'));
      assert.ok(pizzas.some((p) => p.name === 'Diavola Calabrese Piccante'));

      // Assert sizes, flavors and crusts
      assert.ok(catalog.pizzaSizes.some((s) => s.name === 'Grande'));
      assert.ok(catalog.crusts.some((c) => c.type === 'stuffed_catupiry'));
      assert.equal(catalog.pricingModel, 'highest');
    });

    it('Segurança Multi-Tenant: Cardápio do Tenant A nunca deve expor produtos do Tenant B', async () => {
      const app = await createTestApp();

      const responseBella = await app.inject({
        method: 'GET',
        url: '/api/v1/catalog',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
      });

      const catalogBella: PublicCatalogResponse = JSON.parse(responseBella.payload);
      const allBellaProducts = catalogBella.categories.flatMap((c) => c.products);

      // Verify that Mamma Mia's secret pizza does NOT appear in Bella Napoli's catalog
      assert.equal(
        allBellaProducts.some((p) => p.name === 'Pizza Secreta da Mamma'),
        false,
      );
    });

    it('deve rejeitar requisição sem identificação do tenant com 400 RFC 7807', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/catalog',
      });

      assert.equal(response.statusCode, 400);
      const body = JSON.parse(response.payload);
      assert.equal(body.code, 'MISSING_TENANT_CONTEXT');
    });
  });

  describe('2. POST /api/v1/catalog/products - Criação Administrativa de Produtos', () => {
    it('deve rejeitar criação sem token de autenticação (401)', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/catalog/products',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
        payload: {
          categoryId: ID_CAT_BELLA_PIZZAS,
          name: 'Nova Pizza Quatro Queijos',
          isPizza: true,
        },
      });

      assert.equal(response.statusCode, 401);
    });

    it('deve rejeitar criação por usuário sem papel tenant_admin (ex: customer 403)', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/catalog/products',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_customer_token_tenant_bella',
        },
        payload: {
          categoryId: ID_CAT_BELLA_PIZZAS,
          name: 'Nova Pizza Quatro Queijos',
          isPizza: true,
        },
      });

      assert.equal(response.statusCode, 403);
    });

    it('deve criar novo produto com sucesso para tenant_admin e criar sabor se for pizza', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/catalog/products',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella',
        },
        payload: {
          categoryId: ID_CAT_BELLA_PIZZAS,
          name: 'Quattro Formaggi Especial D.O.C.',
          description: 'Gorgonzola doce, provolone defumado e parmesão',
          isPizza: true,
          active: true,
          basePrice: 0,
          flavorAdditionalPrice: 7.5,
        },
      });

      assert.equal(response.statusCode, 201);
      const body = JSON.parse(response.payload);
      assert.equal(body.message, 'Produto cadastrado com sucesso no cardápio.');
      assert.equal(body.product.name, 'Quattro Formaggi Especial D.O.C.');
      assert.equal(body.product.is_pizza, true);
      assert.ok(body.flavorId);
    });

    it('deve rejeitar produto vinculado a categoria que não pertence ao tenant', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/catalog/products',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella',
        },
        payload: {
          categoryId: ID_CAT_MAMMA_PIZZAS, // Categoria do outro tenant
          name: 'Pizza Inválida',
          isPizza: true,
        },
      });

      assert.equal(response.statusCode, 400);
      const body = JSON.parse(response.payload);
      assert.equal(body.code, 'INVALID_CATEGORY_ID');
    });
  });

  describe('3. PATCH /api/v1/catalog/products/:id/toggle-stock - Pausa Imediata de Balcão/Cozinha', () => {
    it('equipe de cozinha (role kitchen) pode pausar sabor esgotado imediatamente', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/catalog/products/${ID_PROD_MARGHERITA}/toggle-stock`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_kitchen_token_tenant_bella',
        },
        payload: {
          active: false,
        },
      });

      assert.equal(response.statusCode, 200);
      const body = JSON.parse(response.payload);
      assert.equal(body.product.active, false);
      assert.match(body.message, /PAUSADO\/ESGOTADO/);

      // Verify flavor was also synced to inactive
      const flavor = mockFlavors.find((f) => f.product_id === ID_PROD_MARGHERITA);
      assert.equal(flavor?.active, false);
    });

    it('deve alternar status (toggle) quando body for vazio', async () => {
      const app = await createTestApp();

      // Initially active: true -> toggle to false
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/catalog/products/${ID_PROD_DIAVOLA}/toggle-stock`,
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella',
        },
      });

      assert.equal(response.statusCode, 200);
      const body = JSON.parse(response.payload);
      assert.equal(body.product.active, false);
    });

    it('Segurança Multi-Tenant: Cozinha da Pizzaria A não pode pausar produto da Pizzaria B (404)', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/catalog/products/${ID_PROD_MAMMA_SECRET}/toggle-stock`, // Produto da Mamma Mia
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella',
        },
      });

      assert.equal(response.statusCode, 404);
      const body = JSON.parse(response.payload);
      assert.equal(body.code, 'PRODUCT_NOT_FOUND');
    });
  });

  describe('4. POST /api/v1/catalog/upload-image - Upload Seguro com Magic Bytes', () => {
    it('deve aceitar imagem JPEG autêntica via base64 JSON', async () => {
      const app = await createTestApp();

      // Authentic JPEG buffer: FF D8 FF E0 00 10 4A 46 49 46 00 01 01 01
      const jpegBase64 = Buffer.from([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
      ]).toString('base64');

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/catalog/upload-image',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella',
        },
        payload: {
          file: jpegBase64,
        },
      });

      assert.equal(response.statusCode, 201);
      const body = JSON.parse(response.payload);
      assert.equal(body.mimeType, 'image/jpeg');
      assert.ok(body.url.includes(MOCK_ACTIVE_TENANT.id));
      assert.ok(body.url.endsWith('.jpg'));
    });

    it('deve rejeitar arquivo executável ou HTML disfarçado de imagem com erro 400', async () => {
      const app = await createTestApp();

      const fakeBase64 = Buffer.from('<html><script>alert(1)</script></html>').toString('base64');

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/catalog/upload-image',
        headers: {
          'x-tenant-slug': 'bella-napoli',
          authorization: 'Bearer valid_user_token_tenant_bella',
        },
        payload: {
          file: fakeBase64,
        },
      });

      assert.equal(response.statusCode, 400);
      const body = JSON.parse(response.payload);
      assert.equal(body.code, 'INVALID_IMAGE_MAGIC_BYTES');
    });
  });

  describe('5. POST /api/v1/catalog/calculate-pizza - Montagem e Precificação Dinâmica', () => {
    it('deve calcular preço e detalhamento de pizza de 2 sabores no Modelo A', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/catalog/calculate-pizza',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
        payload: {
          sizeId: ID_SIZE_GRANDE, // base: 68.00
          flavors: [
            {
              flavorId: ID_FLAV_MARGHERITA, // add 0.00
              slices: 4,
              notes: 'Sem orégano',
            },
            {
              flavorId: ID_FLAV_DIAVOLA, // add 6.00
              slices: 4,
              extras: [{ name: 'Bacon em cubos', price: 4.0 }],
            },
          ],
          crustType: 'stuffed_catupiry', // add 10.00
          pricingModel: 'highest',
        },
      });

      assert.equal(response.statusCode, 200);
      const body = JSON.parse(response.payload);

      // Base 68 + Max Flavor (6.00) + Borda (10.00) + Extras (4.00) = 88.00
      assert.equal(body.summary.sizeBasePrice, 68.0);
      assert.equal(body.summary.flavorAdditionalPrice, 6.0);
      assert.equal(body.summary.crustAdditionalPrice, 10.0);
      assert.equal(body.summary.extrasAdditionalPrice, 4.0);
      assert.equal(body.summary.totalPrice, 88.0);
      assert.equal(body.flavors[0]?.notes, 'Sem orégano');
    });

    it('deve calcular no Modelo B (média ponderada)', async () => {
      const app = await createTestApp();

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/catalog/calculate-pizza',
        headers: {
          'x-tenant-slug': 'bella-napoli',
        },
        payload: {
          sizeId: ID_SIZE_GRANDE, // base: 68.00
          flavors: [
            {
              flavorId: ID_FLAV_MARGHERITA, // 0.00 * 0.5 = 0
              slices: 4,
            },
            {
              flavorId: ID_FLAV_DIAVOLA, // 6.00 * 0.5 = 3
              slices: 4,
            },
          ],
          pricingModel: 'weighted_average',
        },
      });

      assert.equal(response.statusCode, 200);
      const body = JSON.parse(response.payload);

      // Base 68 + Média (3.00) = 71.00
      assert.equal(body.summary.flavorAdditionalPrice, 3.0);
      assert.equal(body.summary.totalPrice, 71.0);
    });
  });
});
