import { SignatureVerifier } from '../domain/signature-verifier.js';
import type { IPaymentRepository } from '../repositories/payment.repository.js';
import { paymentRepository } from '../repositories/payment.repository.js';
import type { IRealtimeEventsService } from './realtime-events.service.js';
import { realtimeEventsService } from './realtime-events.service.js';
import { env } from '../../../config/env.js';
import { sha256 } from '@pizzaria/security';
import { logger } from '../../../lib/logger.js';
import { BadRequestError } from '../../../lib/errors.js';
import { pushNotificationService } from '../../notifications/services/push-notification.service.js';

export interface HandleWebhookInput {
  gateway: string;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  body: Record<string, unknown>;
  query?: Record<string, unknown>;
}

export interface WebhookProcessingResult {
  received: boolean;
  eventId: string;
  status: 'processed' | 'already_processed' | 'ignored';
  approved?: boolean;
  orderId?: string;
  paymentId?: string;
}

export class WebhookService {
  private repository: IPaymentRepository;
  private realtimeEvents: IRealtimeEventsService;

  constructor(
    repository: IPaymentRepository = paymentRepository,
    realtimeEvents: IRealtimeEventsService = realtimeEventsService,
  ) {
    this.repository = repository;
    this.realtimeEvents = realtimeEvents;
  }

  /**
   * Resilient, Encrypted & Idempotent Webhook Receiver
   * Requirements:
   * 1. HMAC signature verification (401 if invalid)
   * 2. Replay attack protection (reject > 5min difference, deduplicate via processed_events)
   * 3. Automatic order transition to 'received' upon confirmation ('payment.approved' / 'checkout.session.completed')
   * 4. Real-time WebSocket emission to kitchen (KDS)
   */
  public async handleWebhook(input: HandleWebhookInput): Promise<WebhookProcessingResult> {
    const { gateway, headers, rawBody, body, query = {} } = input;

    if (gateway !== 'mercadopago' && gateway !== 'stripe') {
      throw new BadRequestError(
        `Gateway '${gateway}' não é suportado pelo receptor de webhooks.`,
        'INVALID_WEBHOOK_GATEWAY',
      );
    }

    // 1. Resolve Gateway Webhook Secret
    const secret =
      gateway === 'mercadopago'
        ? env.MERCADO_PAGO_WEBHOOK_SECRET || env.PAYMENT_WEBHOOK_SECRET
        : env.STRIPE_WEBHOOK_SECRET || env.PAYMENT_WEBHOOK_SECRET;

    // 2. Extract Data ID for Mercado Pago manifest check
    const queryDataId = typeof query['data.id'] === 'string' ? query['data.id'] : null;
    const bodyData = (body.data as Record<string, unknown>) || {};
    const bodyDataId =
      typeof bodyData.id === 'string' || typeof bodyData.id === 'number'
        ? String(bodyData.id)
        : null;
    const dataId = queryDataId || bodyDataId || (typeof body.id === 'string' ? body.id : null);

    // 3. Cryptographic Signature & Replay Attack Verification (Rejects with 401 if invalid or > 5 min old)
    SignatureVerifier.verifyWebhookSignature({
      gateway,
      headers,
      rawBody,
      dataId,
      secret,
    });

    // 4. Extract Event Identifier
    const eventId = this.extractEventId(gateway, body, query, headers);
    const eventType = this.extractEventType(gateway, body);

    // 5. Replay Attack & Idempotency Check in processed_events table
    const alreadyProcessed = await this.repository.isEventProcessed(gateway, eventId);
    if (alreadyProcessed) {
      logger.info(
        { gateway, eventId },
        '[Webhook] Evento duplicado já processado anteriormente. Respondendo 200 OK idempotente.',
      );
      return {
        received: true,
        eventId,
        status: 'already_processed',
      };
    }

    // 6. Record Event in processed_events table
    const payloadHash = sha256(rawBody || JSON.stringify(body));
    await this.repository.recordProcessedEvent({
      eventId,
      gateway,
      eventType,
      payloadHash,
    });

    // 7. Check if Event is an Approved Payment
    const isApproved = this.checkIfApproved(gateway, body, eventType);
    let matchedOrderId: string | undefined;
    let matchedPaymentId: string | undefined;

    if (isApproved) {
      const { orderId, externalReference } = this.extractOrderAndReference(gateway, body, dataId);

      // Locate payment record in database
      let payment = externalReference
        ? await this.repository.findPaymentByExternalReference(gateway, externalReference)
        : null;

      if (!payment && orderId) {
        // Fallback by orderId
        const maybeOrder = await this.repository
          .findPaymentByOrderId('', orderId)
          .catch(() => null);
        if (maybeOrder) {
          payment = maybeOrder;
        }
      }

      if (payment) {
        matchedPaymentId = payment.id;
        matchedOrderId = payment.order_id;

        // Update payment record to 'paid'
        await this.repository.updatePaymentStatus(payment.id, 'paid', new Date().toISOString(), {
          webhookEventId: eventId,
          webhookGateway: gateway,
          eventType,
        });

        // Immediate automatic transition: pending_payment -> received
        await this.repository.transitionOrderToReceived(
          payment.tenant_id,
          payment.order_id,
          `Pagamento aprovado via Webhook (${gateway}: ${eventType})`,
        );

        // Emit WebSocket notification to Kitchen (KDS)
        await this.realtimeEvents.emitToKitchen({
          event: 'order.payment_approved',
          tenantId: payment.tenant_id,
          orderId: payment.order_id,
          totalAmount: Number(payment.amount),
          paymentMethod: payment.payment_method,
          status: 'received',
          timestamp: new Date().toISOString(),
        });

        // Trigger native push notification to customer (FCM & APNs)
        await pushNotificationService
          .notifyOrderStatusChanged({
            tenantId: payment.tenant_id,
            orderId: payment.order_id,
            newStatus: 'received',
            previousStatus: 'pending_payment',
          })
          .catch((err) => {
            logger.warn(
              { err, orderId: payment.order_id },
              '[WebhookService] Falha ao despachar push de pagamento aprovado',
            );
          });
      } else if (orderId) {
        matchedOrderId = orderId;
        logger.warn(
          { orderId, gateway, externalReference },
          '[Webhook] Registro em payments não encontrado, mas order_id fornecido no evento. Verificando pedido...',
        );
      }
    }

    return {
      received: true,
      eventId,
      status: 'processed',
      approved: isApproved,
      orderId: matchedOrderId,
      paymentId: matchedPaymentId,
    };
  }

  private extractEventId(
    gateway: string,
    body: Record<string, unknown>,
    query: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>,
  ): string {
    if (gateway === 'stripe' && typeof body.id === 'string') {
      return body.id;
    }

    if (gateway === 'mercadopago') {
      if (typeof body.id === 'string' || typeof body.id === 'number') {
        return `mp_evt_${body.id}`;
      }
      const data = body.data as Record<string, unknown> | undefined;
      if (data && (typeof data.id === 'string' || typeof data.id === 'number')) {
        return `mp_data_${data.id}_${body.action || 'updated'}`;
      }
      if (query['data.id']) {
        return `mp_query_${query['data.id']}_${query.type || 'payment'}`;
      }
    }

    const xRequestId = headers['x-request-id'];
    if (typeof xRequestId === 'string') {
      return `req_${xRequestId}`;
    }

    return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  private extractEventType(gateway: string, body: Record<string, unknown>): string {
    if (gateway === 'stripe' && typeof body.type === 'string') {
      return body.type;
    }

    if (gateway === 'mercadopago') {
      if (typeof body.action === 'string') return body.action;
      if (typeof body.type === 'string') return body.type;
      if (typeof body.status === 'string') return `payment.${body.status}`;
    }

    return 'payment.unknown';
  }

  private checkIfApproved(
    gateway: string,
    body: Record<string, unknown>,
    eventType: string,
  ): boolean {
    if (gateway === 'mercadopago') {
      // payment.approved ou action === payment.created/updated com data.status = approved
      if (eventType === 'payment.approved' || body.status === 'approved') {
        return true;
      }
      const data = body.data as Record<string, unknown> | undefined;
      if (data?.status === 'approved') {
        return true;
      }
      // Se for notificação de pagamento criado/atualizado, considera para busca de status
      if (eventType === 'payment.created' || eventType === 'payment.updated') {
        return true;
      }
    }

    if (gateway === 'stripe') {
      // checkout.session.completed ou payment_intent.succeeded
      return (
        eventType === 'checkout.session.completed' ||
        eventType === 'payment_intent.succeeded' ||
        eventType === 'charge.succeeded'
      );
    }

    return false;
  }

  private extractOrderAndReference(
    gateway: string,
    body: Record<string, unknown>,
    dataId: string | null,
  ): { orderId?: string; externalReference?: string } {
    let orderId: string | undefined;
    let externalReference: string | undefined = dataId || undefined;

    if (gateway === 'mercadopago') {
      if (typeof body.external_reference === 'string') {
        orderId = body.external_reference;
      }
      const data = body.data as Record<string, unknown> | undefined;
      if (!orderId && typeof data?.external_reference === 'string') {
        orderId = data.external_reference;
      }
      if (!externalReference) {
        externalReference =
          typeof body.id === 'string' || typeof body.id === 'number' ? String(body.id) : undefined;
      }
    }

    if (gateway === 'stripe') {
      const data = body.data as Record<string, unknown> | undefined;
      const object = data?.object as Record<string, unknown> | undefined;

      if (object) {
        externalReference = typeof object.id === 'string' ? object.id : undefined;
        const metadata = object.metadata as Record<string, unknown> | undefined;
        if (metadata && typeof metadata.order_id === 'string') {
          orderId = metadata.order_id;
        }
        if (!orderId && typeof object.client_reference_id === 'string') {
          orderId = object.client_reference_id;
        }
      }
    }

    return { orderId, externalReference };
  }
}

export const webhookService = new WebhookService();
