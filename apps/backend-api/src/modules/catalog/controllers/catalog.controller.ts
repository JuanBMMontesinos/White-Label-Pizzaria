import type { FastifyRequest, FastifyReply } from 'fastify';
import { catalogService, type ICatalogService } from '../services/catalog.service.js';
import {
  CreateProductInputSchema,
  ToggleStockParamsSchema,
  ToggleStockBodySchema,
  CalculatePizzaInputSchema,
} from '../schemas/catalog.schemas.js';
import { BadRequestError } from '../../../lib/errors.js';

export class CatalogController {
  private service: ICatalogService;

  constructor(service: ICatalogService = catalogService) {
    this.service = service;
  }

  /**
   * GET /api/v1/catalog
   * Public route: returns active categories, products, pizza sizes, flavors and crusts.
   */
  public getCatalog = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError(
        'Contexto de estabelecimento obrigatório para consultar o cardápio.',
        'MISSING_TENANT_CONTEXT',
      );
    }

    const catalog = await this.service.getCatalog(tenantId);

    reply
      .header('Cache-Control', 'public, max-age=60, s-maxage=120, stale-while-revalidate=30')
      .status(200)
      .send(catalog);
  };

  /**
   * POST /api/v1/catalog/products
   * Administrative route (tenant_admin): creates a new product (pizza flavor or simple item).
   */
  public createProduct = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId = req.user?.tenantId ?? req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError(
        'Identificador do estabelecimento ausente no contexto da requisição.',
        'MISSING_TENANT_ID',
      );
    }

    const input = CreateProductInputSchema.parse(req.body);
    const result = await this.service.createProduct(tenantId, input);

    reply.status(201).send({
      message: 'Produto cadastrado com sucesso no cardápio.',
      product: result.product,
      flavorId: result.flavorId,
    });
  };

  /**
   * PATCH /api/v1/catalog/products/:id/toggle-stock
   * Quick kitchen / staff route: toggles or sets immediate availability of a product/flavor.
   */
  public toggleStock = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId = req.user?.tenantId ?? req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError(
        'Identificador do estabelecimento ausente no contexto da requisição.',
        'MISSING_TENANT_ID',
      );
    }

    const params = ToggleStockParamsSchema.parse(req.params);
    const body = ToggleStockBodySchema.parse(req.body ?? {});

    const updated = await this.service.toggleStock(tenantId, params.id, body.active);

    reply.status(200).send({
      message: `Disponibilidade do produto atualizada com sucesso para ${updated.active ? 'ATIVO' : 'PAUSADO/ESGOTADO'}.`,
      product: updated,
    });
  };

  /**
   * POST /api/v1/catalog/upload-image
   * Administrative & kitchen route: uploads image to Supabase Storage with magic bytes validation.
   */
  public uploadImage = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId = req.user?.tenantId ?? req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError(
        'Identificador do estabelecimento ausente no contexto da requisição.',
        'MISSING_TENANT_ID',
      );
    }

    let fileBuffer: Buffer | null = null;

    if (req.isMultipart()) {
      const data = await req.file();
      if (!data) {
        throw new BadRequestError(
          'Nenhum arquivo enviado no corpo multipart/form-data.',
          'MISSING_MULTIPART_FILE',
        );
      }
      fileBuffer = await data.toBuffer();
    } else {
      // Support JSON base64 payloads: { file: "base64..." }
      const body = req.body as { file?: string; image?: string } | undefined;
      const base64Data = body?.file ?? body?.image;
      if (base64Data && typeof base64Data === 'string') {
        const cleanBase64 = base64Data.includes(';base64,')
          ? (base64Data.split(';base64,')[1] ?? '')
          : base64Data;
        fileBuffer = Buffer.from(cleanBase64, 'base64');
      }
    }

    if (!fileBuffer || fileBuffer.length === 0) {
      throw new BadRequestError(
        'Arquivo de imagem não detectado. Envie via multipart/form-data ou JSON { file: "<base64>" }.',
        'NO_FILE_CONTENT',
      );
    }

    const uploaded = await this.service.uploadImage(tenantId, fileBuffer);

    reply.status(201).send(uploaded);
  };

  /**
   * POST /api/v1/catalog/calculate-pizza
   * Dynamic pizza assembly and price calculation endpoint.
   */
  public calculatePizza = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError(
        'Contexto de estabelecimento obrigatório para calcular preço da pizza.',
        'MISSING_TENANT_CONTEXT',
      );
    }

    const input = CalculatePizzaInputSchema.parse(req.body);
    const calculation = await this.service.calculatePizza(tenantId, input);

    reply.status(200).send(calculation);
  };
}

export const catalogController = new CatalogController();
