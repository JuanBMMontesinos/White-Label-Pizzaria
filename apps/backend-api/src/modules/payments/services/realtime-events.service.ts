import { EventEmitter } from 'events';
import { supabaseAdmin } from '../../../lib/supabase.js';
import { logger } from '../../../lib/logger.js';
import type { KitchenOrderEvent } from '../domain/payment-types.js';

export interface IRealtimeEventsService {
  emitToKitchen(event: KitchenOrderEvent): Promise<void>;
  onKitchenEvent(listener: (event: KitchenOrderEvent) => void): void;
  removeKitchenEventListener(listener: (event: KitchenOrderEvent) => void): void;
}

export class RealtimeEventsService implements IRealtimeEventsService {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(100);
  }

  /**
   * Notifies kitchen display system (KDS) via WebSocket / Supabase Realtime channel
   */
  public async emitToKitchen(event: KitchenOrderEvent): Promise<void> {
    logger.info(
      {
        orderId: event.orderId,
        tenantId: event.tenantId,
        event: event.event,
        amount: event.totalAmount,
      },
      '[Realtime] Emitindo notificação WebSocket para a cozinha (KDS)',
    );

    // 1. Emit local Node.js EventEmitter for in-process WebSocket servers and tests
    this.emitter.emit('kitchen_event', event);
    this.emitter.emit(`kitchen:${event.tenantId}`, event);

    // 2. Broadcast to Supabase Realtime Channel
    try {
      const channel = supabaseAdmin.channel(`kitchen:${event.tenantId}`);
      await channel.send({
        type: 'broadcast',
        event: event.event,
        payload: event,
      });
    } catch (err) {
      // Non-blocking error logging for resilience
      logger.warn(
        { err, tenantId: event.tenantId },
        '[Realtime] Falha ao enviar broadcast Supabase Realtime',
      );
    }
  }

  public onKitchenEvent(listener: (event: KitchenOrderEvent) => void): void {
    this.emitter.on('kitchen_event', listener);
  }

  public removeKitchenEventListener(listener: (event: KitchenOrderEvent) => void): void {
    this.emitter.off('kitchen_event', listener);
  }

  public removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }
}

export const realtimeEventsService = new RealtimeEventsService();
