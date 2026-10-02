import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  CalculateFreightSchema,
  SimulateOrderSchema,
  OrderIdParamSchema,
  KitchenQueueQuerySchema,
  UpdateOrderPrioritySchema,
  UpdateEstimatedTimeSchema,
  AssignCourierSchema,
  UUID_V4_REGEX,
} from '../schemas/order.schemas.js';
import { orderService } from '../services/order.service.js';
import { BadRequestError, ForbiddenError } from '../../../lib/errors.js';
import { extractBearerToken } from '../../../middlewares/auth-guard.js';
import { authService } from '../../../services/auth.service.js';

export class OrderController {
  /**
   * POST /api/v1/orders
   * Customer order placement with mandatory X-Idempotency-Key.
   * Supports logged-in customers as well as phone/WhatsApp verified guests.
   */
  public async createOrder(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório para submissão de pedidos.');
    }

    const idempotencyKey = (req.headers['x-idempotency-key'] || req.headers['idempotency-key']) as
      string | undefined;

    if (!idempotencyKey) {
      throw new BadRequestError(
        'O cabeçalho X-Idempotency-Key é obrigatório (UUIDv4) para prevenir duplicidade de pedidos.',
        'MISSING_IDEMPOTENCY_KEY',
      );
    }

    if (!UUID_V4_REGEX.test(idempotencyKey)) {
      throw new BadRequestError(
        'O cabeçalho X-Idempotency-Key deve conter um UUIDv4 válido.',
        'INVALID_IDEMPOTENCY_KEY',
      );
    }

    // Attempt to authenticate if Authorization header is present (non-blocking for guests)
    if (!req.user) {
      const token = extractBearerToken(req);
      if (token) {
        try {
          req.user = await authService.authenticateAndAuthorize(token, tenantId);
        } catch {
          // Token invalid or expired: if guest fields exist, allow fallback to guest flow
        }
      }
    }

    const validatedPayload = CreateOrderSchema.parse(req.body);

    const response = await orderService.createOrder({
      tenantId,
      idempotencyKey,
      payload: validatedPayload,
      user: req.user,
    });

    reply.status(201).send(response);
  }

  /**
   * GET /api/v1/orders/:id
   * Order details with chronological status history.
   */
  public async getOrderById(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const { id: orderId } = OrderIdParamSchema.parse(req.params);

    // Optional auth extraction if token provided
    if (!req.user) {
      const token = extractBearerToken(req);
      if (token) {
        try {
          req.user = await authService.authenticateAndAuthorize(token, tenantId);
        } catch (err) {
          if (err instanceof ForbiddenError) {
            throw err;
          }
          // Non-forbidden auth errors fallback to guest flow
        }
      }
    }

    const order = await orderService.getOrderById({
      tenantId,
      orderId,
      user: req.user,
    });

    reply.status(200).send(order);
  }

  /**
   * PATCH /api/v1/orders/:id/status
   * Restricted status advance endpoint for store roles (kitchen, attendant, tenant_admin).
   */
  public async updateOrderStatus(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    if (!req.user) {
      throw new BadRequestError('Autenticação de funcionário da pizzaria é obrigatória.');
    }

    const { id: orderId } = OrderIdParamSchema.parse(req.params);
    const validatedBody = UpdateOrderStatusSchema.parse(req.body);

    const updated = await orderService.updateOrderStatus({
      tenantId,
      orderId,
      payload: validatedBody,
      user: req.user,
    });

    reply.status(200).send(updated);
  }

  /**
   * PATCH /api/v1/orders/:id/priority
   * Marks or unmarks order priority for KDS.
   */
  public async updateOrderPriority(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }
    if (!req.user) {
      throw new BadRequestError('Autenticação necessária.');
    }

    const { id: orderId } = OrderIdParamSchema.parse(req.params);
    const validatedBody = UpdateOrderPrioritySchema.parse(req.body);

    const updated = await orderService.updateOrderPriority({
      tenantId,
      orderId,
      priority: validatedBody.priority,
      reason: validatedBody.reason,
      user: req.user,
    });

    reply.status(200).send(updated);
  }

  /**
   * PATCH /api/v1/orders/:id/estimated-time
   * Updates estimated delivery minutes and notifies customer tracking.
   */
  public async updateEstimatedTime(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }
    if (!req.user) {
      throw new BadRequestError('Autenticação necessária.');
    }

    const { id: orderId } = OrderIdParamSchema.parse(req.params);
    const validatedBody = UpdateEstimatedTimeSchema.parse(req.body);

    const updated = await orderService.updateEstimatedTime({
      tenantId,
      orderId,
      estimatedMinutes: validatedBody.estimatedMinutes,
      user: req.user,
    });

    reply.status(200).send(updated);
  }

  /**
   * PATCH /api/v1/orders/:id/courier
   * Assigns courier to order and notifies customer tracking.
   */
  public async assignCourier(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }
    if (!req.user) {
      throw new BadRequestError('Autenticação necessária.');
    }

    const { id: orderId } = OrderIdParamSchema.parse(req.params);
    const validatedBody = AssignCourierSchema.parse(req.body);

    const updated = await orderService.assignCourier({
      tenantId,
      orderId,
      courier: validatedBody,
      user: req.user,
    });

    reply.status(200).send(updated);
  }

  /**
   * GET /api/v1/orders/kitchen-queue
   * Active kitchen queue (KDS) filtered for preparing and incoming orders.
   */
  public async getKitchenQueue(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const query = KitchenQueueQuerySchema.parse(req.query);

    const queue = await orderService.getKitchenQueue({
      tenantId,
      statusFilter: query.status,
    });

    reply.status(200).send(queue);
  }

  /**
   * POST /api/v1/orders/calculate-freight
   * Dynamic delivery fee & delivery radius verification.
   */
  public async calculateFreight(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const validatedPayload = CalculateFreightSchema.parse(req.body);

    const result = await orderService.calculateFreight({
      tenantId,
      payload: validatedPayload,
    });

    reply.status(200).send(result);
  }

  /**
   * POST /api/v1/orders/simulate
   * Cart checkout preview calculation.
   */
  public async simulateOrder(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new BadRequestError('Tenant obrigatório.');
    }

    const validatedPayload = SimulateOrderSchema.parse(req.body);

    const result = await orderService.simulateOrder({
      tenantId,
      payload: validatedPayload,
    });

    reply.status(200).send(result);
  }
}

export const orderController = new OrderController();
