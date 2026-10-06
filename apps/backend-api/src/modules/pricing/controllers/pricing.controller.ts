import type { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { dynamicPricingService } from '../services/dynamic-pricing.service.js';
import { BadRequestError } from '../../../lib/errors.js';

const EvaluateRequestSchema = z.object({
  tenantId: z.string().optional(),
  nominalCapacityPerHour: z.coerce.number().positive().default(40),
  currentPendingOrders: z.coerce.number().nonnegative().default(4),
  ordersInOven: z.coerce.number().nonnegative().default(2),
  estimatedWaitMinutes: z.coerce.number().nonnegative().default(15),
  simulatedTime: z.string().optional(),
});

const ApproveFlashSaleSchema = z.object({
  tenantId: z.string().optional(),
  promotionId: z.string().min(1, 'ID da promoção é obrigatório'),
});

const UpdateConfigSchema = z.object({
  tenantId: z.string().optional(),
  idleCapacityThreshold: z.number().min(0.05).max(0.5).optional(),
  idleDiscountPercentage: z.number().min(5).max(50).optional(),
  idleFlashSaleDurationMinutes: z.number().min(10).max(120).optional(),
  idleTargetFlavors: z.array(z.string()).optional(),
  idlePushRadiusKm: z.number().positive().optional(),
  peakMaxOvenOrdersThreshold: z.number().positive().optional(),
  peakMaxWaitMinutesThreshold: z.number().positive().optional(),
  peakDeliverySurchargeAmount: z.number().nonnegative().optional(),
  peakRecoveryWaitMinutesThreshold: z.number().positive().optional(),
  promotionMode: z.enum(['AUTOMATIC', 'MANAGER_APPROVAL']).optional(),
});

export const pricingController = {
  /**
   * POST /api/v1/pricing/evaluate
   * Avalia capacidade da cozinha e calcula descontos ou modulação de pico
   */
  async evaluate(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = EvaluateRequestSchema.safeParse(request.body || {});
    if (!parseResult.success) {
      throw new BadRequestError(
        `Parâmetros de capacidade inválidos: ${parseResult.error.errors.map((e) => e.message).join(', ')}`,
        'INVALID_PRICING_METRICS',
      );
    }

    const {
      tenantId = (request.headers['x-tenant-id'] as string) ||
        '00000000-0000-0000-0000-000000000001',
      nominalCapacityPerHour,
      currentPendingOrders,
      ordersInOven,
      estimatedWaitMinutes,
      simulatedTime,
    } = parseResult.data;

    const evaluation = await dynamicPricingService.evaluateTenant(
      tenantId,
      {
        nominalCapacityPerHour,
        currentPendingOrders,
        ordersInOven,
        estimatedWaitMinutes,
      },
      { simulatedTime },
    );

    reply.status(200).send(evaluation);
  },

  /**
   * GET /api/v1/pricing/state
   * Retorna o estado atual da precificação dinâmica e pico
   */
  async getState(request: FastifyRequest, reply: FastifyReply) {
    const query = request.query as { tenantId?: string };
    const tenantId =
      query.tenantId ||
      (request.headers['x-tenant-id'] as string) ||
      '00000000-0000-0000-0000-000000000001';

    const state = await dynamicPricingService.getActiveState(tenantId);
    reply.status(200).send(state);
  },

  /**
   * POST /api/v1/pricing/flash-sale/approve
   * Aprova uma promoção relâmpago pendente e inicia o TTL de 45 minutos
   */
  async approveFlashSale(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = ApproveFlashSaleSchema.safeParse(request.body);
    if (!parseResult.success) {
      throw new BadRequestError('ID da promoção inválido', 'INVALID_PROMOTION_ID');
    }

    const {
      tenantId = (request.headers['x-tenant-id'] as string) ||
        '00000000-0000-0000-0000-000000000001',
      promotionId,
    } = parseResult.data;
    const approved = await dynamicPricingService.approveFlashSale(tenantId, promotionId);

    reply.status(200).send(approved);
  },

  /**
   * GET /api/v1/pricing/config
   * Retorna as configurações de precificação dinâmica do tenant
   */
  async getConfig(request: FastifyRequest, reply: FastifyReply) {
    const query = request.query as { tenantId?: string };
    const tenantId =
      query.tenantId ||
      (request.headers['x-tenant-id'] as string) ||
      '00000000-0000-0000-0000-000000000001';

    const config = await dynamicPricingService.getConfig(tenantId);
    reply.status(200).send(config);
  },

  /**
   * PUT /api/v1/pricing/config
   * Atualiza as configurações de precificação dinâmica do tenant
   */
  async updateConfig(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = UpdateConfigSchema.safeParse(request.body);
    if (!parseResult.success) {
      throw new BadRequestError('Configurações inválidas', 'INVALID_CONFIG');
    }

    const {
      tenantId = (request.headers['x-tenant-id'] as string) ||
        '00000000-0000-0000-0000-000000000001',
      ...configData
    } = parseResult.data;
    const updated = await dynamicPricingService.updateConfig(tenantId, configData);

    reply.status(200).send(updated);
  },
};
