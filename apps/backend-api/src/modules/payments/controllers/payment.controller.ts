import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  CreatePaymentChargeSchema,
  WebhookParamsSchema,
  OrderIdParamSchema,
  SimulateFeeSchema,
  UpdateTenantPaymentSettingsSchema,
} from '../schemas/payment.schemas.js';
import { paymentService } from '../services/payment.service.js';
import { webhookService } from '../services/webhook.service.js';
import { BadRequestError } from '../../../lib/errors.js';

export class PaymentController {
  /**
   * POST /api/v1/payments/charge
   * Creates payment charge with automatic SaaS split deduction
   */
  public async createCharge(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!req.tenant) {
      throw new BadRequestError(
        'Contexto de estabelecimento obrigatório para criação de cobrança.',
        'TENANT_REQUIRED',
      );
    }

    const payload = CreatePaymentChargeSchema.parse(req.body);

    const result = await paymentService.createCharge({
      tenantId: req.tenant.id,
      orderId: payload.orderId,
      paymentMethod: payload.paymentMethod,
      gateway: payload.gateway,
      cardToken: payload.cardToken,
      cardBrand: payload.cardBrand,
      cardLast4: payload.cardLast4,
      installments: payload.installments,
      changeFor: payload.changeFor,
      payer: payload.payer,
    });

    reply.code(201).send(result);
  }

  /**
   * POST /api/v1/payments/webhook/:gateway
   * Encrypted, resilient webhook receiver with HMAC signature validation and replay attack protection
   */
  public async handleWebhook(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const params = WebhookParamsSchema.parse(req.params);

    const rawBody =
      (req as unknown as { rawBody?: string }).rawBody ||
      (typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));

    const parsedBody =
      typeof req.body === 'object' && req.body !== null
        ? (req.body as Record<string, unknown>)
        : {};

    const query = (req.query as Record<string, unknown>) || {};

    const result = await webhookService.handleWebhook({
      gateway: params.gateway,
      headers: req.headers,
      rawBody,
      body: parsedBody,
      query,
    });

    reply.code(200).send(result);
  }

  /**
   * GET /api/v1/payments/order/:orderId
   * Retrieves transaction details for an order
   */
  public async getPaymentByOrderId(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!req.tenant) {
      throw new BadRequestError('Contexto de estabelecimento obrigatório.', 'TENANT_REQUIRED');
    }

    const { orderId } = OrderIdParamSchema.parse(req.params);
    const payment = await paymentService.getPaymentByOrderId(req.tenant.id, orderId);

    reply.code(200).send(payment);
  }

  /**
   * POST /api/v1/payments/simulate-fee
   * Simulates split calculation for a given amount
   */
  public async simulateFee(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!req.tenant) {
      throw new BadRequestError('Contexto de estabelecimento obrigatório.', 'TENANT_REQUIRED');
    }

    const { amount } = SimulateFeeSchema.parse(req.body ?? req.query);
    const breakdown = await paymentService.simulateFee(req.tenant.id, amount);

    reply.code(200).send(breakdown);
  }

  /**
   * GET /api/v1/payments/settings
   * Retrieves tenant payment & gateway settings with masked secrets
   */
  public async getTenantSettings(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!req.tenant) {
      throw new BadRequestError('Contexto de estabelecimento obrigatório.', 'TENANT_REQUIRED');
    }

    const config = await paymentService.getTenantPaymentConfig(req.tenant.id);

    // Mask sensitive access token
    const maskedMpToken = config.mpAccessToken ? `****${config.mpAccessToken.slice(-4)}` : null;

    reply.code(200).send({
      tenantId: config.tenantId,
      saasFeeType: config.saasFeeType,
      saasFeeFixed: config.saasFeeFixed,
      saasFeePercent: config.saasFeePercent,
      hasMpConnected: !!config.mpAccessToken,
      mpAccessTokenMasked: maskedMpToken,
      mpPublicKey: config.mpPublicKey,
      stripeAccountId: config.stripeAccountId,
      paymentGatewayPreferred: config.paymentGatewayPreferred,
    });
  }

  /**
   * PATCH /api/v1/payments/settings
   * Configures split fees and connected gateway credentials
   */
  public async updateTenantSettings(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!req.tenant) {
      throw new BadRequestError('Contexto de estabelecimento obrigatório.', 'TENANT_REQUIRED');
    }

    const payload = UpdateTenantPaymentSettingsSchema.parse(req.body);
    const updated = await paymentService.updateTenantPaymentConfig(req.tenant.id, payload);

    reply.code(200).send({
      tenantId: updated.tenantId,
      saasFeeType: updated.saasFeeType,
      saasFeeFixed: updated.saasFeeFixed,
      saasFeePercent: updated.saasFeePercent,
      hasMpConnected: !!updated.mpAccessToken,
      mpPublicKey: updated.mpPublicKey,
      stripeAccountId: updated.stripeAccountId,
      paymentGatewayPreferred: updated.paymentGatewayPreferred,
    });
  }
}

export const paymentController = new PaymentController();
