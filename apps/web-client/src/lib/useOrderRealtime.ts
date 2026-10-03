'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from './supabase/client';
import {
  getOrderFromStorage,
  saveOrderToStorage,
  updateOrderStatus,
  simulatePixWebhookApproval,
  type OrderEntity,
  type OrderStatusType,
  type CourierInfo,
} from './order-service';

export interface UseOrderRealtimeResult {
  order: OrderEntity | null;
  status: OrderStatusType;
  isLive: boolean;
  connectionStatus: 'connecting' | 'connected' | 'reconnecting' | 'offline';
  advanceSimulation: () => Promise<void>;
  simulatePixApproval: () => Promise<void>;
  assignDemoCourier: (courier?: CourierInfo) => Promise<void>;
}

const DEMO_COURIERS: CourierInfo[] = [
  {
    name: 'Carlos Silva',
    phone: '(11) 98765-4321',
    vehicle: 'Honda CG 160 Fan - Vermelha (Placa: PIZ-2A26)',
    avatarUrl:
      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
  },
  {
    name: 'Marcos Oliveira',
    phone: '(11) 97654-3210',
    vehicle: 'Yamaha Fazer 250 - Azul (Placa: MTO-9B88)',
    avatarUrl:
      'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80',
  },
];

export function useOrderRealtime(orderId: string): UseOrderRealtimeResult {
  const [order, setOrder] = useState<OrderEntity | null>(() => getOrderFromStorage(orderId));
  const [isLive, setIsLive] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    'connecting' | 'connected' | 'reconnecting' | 'offline'
  >('connecting');

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);

  const refreshOrder = useCallback(() => {
    const local = getOrderFromStorage(orderId);
    if (local) {
      setOrder((prev) => {
        if (!prev) return local;
        // Only update if something changed
        if (
          prev.status !== local.status ||
          prev.paymentStatus !== local.paymentStatus ||
          prev.courier?.name !== local.courier?.name ||
          prev.updatedAt !== local.updatedAt
        ) {
          return local;
        }
        return prev;
      });
    }

    if (orderId) {
      try {
        const supabase = createClient();
        supabase
          .from('orders')
          .select('status, payment_status, updated_at')
          .eq('id', orderId)
          .maybeSingle()
          .then(
            ({ data }) => {
              if (data?.status) {
                const dbStatus = data.status as OrderStatusType;
                setOrder((prev) => {
                  if (!prev) return prev;
                  if (prev.status !== dbStatus || prev.paymentStatus !== data.payment_status) {
                    const updated: OrderEntity = {
                      ...prev,
                      status: dbStatus,
                      paymentStatus: data.payment_status || prev.paymentStatus,
                      updatedAt: data.updated_at || prev.updatedAt,
                    };
                    saveOrderToStorage(updated);
                    return updated;
                  }
                  return prev;
                });
              }
            },
            () => {
              // Non-blocking
            },
          );
      } catch {
        // Non-blocking
      }
    }
  }, [orderId]);

  useEffect(() => {
    refreshOrder();

    // 1. Supabase Realtime channel: order:{orderId}:tracking
    const supabase = createClient();
    const channelName = `order:${orderId}:tracking`;

    const channel = supabase.channel(channelName);
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'STATUS_CHANGED' }, (payload) => {
        setIsLive(true);
        if (payload?.payload) {
          const { status, courier, estimatedDeliveryMinutes } = payload.payload;
          setOrder((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              status,
              courier: courier !== undefined ? courier : prev.courier,
              estimatedDeliveryMinutes:
                estimatedDeliveryMinutes !== undefined
                  ? estimatedDeliveryMinutes
                  : prev.estimatedDeliveryMinutes,
              updatedAt: new Date().toISOString(),
            };
          });
        }
        refreshOrder();
      })
      .on('broadcast', { event: 'COURIER_ASSIGNED' }, (payload) => {
        if (payload?.payload?.courier) {
          setOrder((prev) => (prev ? { ...prev, courier: payload.payload.courier } : null));
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setIsLive(true);
          setConnectionStatus('connected');
        } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
          setConnectionStatus('reconnecting');
        } else {
          setConnectionStatus('connecting');
        }
      });

    // 2. Cross-tab & local window synchronization
    const handleCustomUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<{ orderId: string; order: OrderEntity }>;
      if (customEvent.detail?.orderId === orderId) {
        setOrder(customEvent.detail.order);
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === `pizzaria_order_${orderId}`) {
        refreshOrder();
      }
    };

    window.addEventListener('pizzaria:order_updated', handleCustomUpdate);
    window.addEventListener('storage', handleStorageChange);

    // 3. Fallback Polling every 3 seconds
    const interval = setInterval(refreshOrder, 3000);

    return () => {
      clearInterval(interval);
      window.removeEventListener('pizzaria:order_updated', handleCustomUpdate);
      window.removeEventListener('storage', handleStorageChange);
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [orderId, refreshOrder]);

  const advanceSimulation = useCallback(async () => {
    if (!order) return;
    const current = order.status;

    let nextStatus: OrderStatusType = 'preparing';
    let courierToAssign = order.courier;

    if (current === 'pending_payment') {
      nextStatus = 'confirmed';
      await simulatePixWebhookApproval(orderId);
      refreshOrder();
      return;
    } else if (current === 'received' || current === 'confirmed') {
      nextStatus = 'preparing';
    } else if (current === 'preparing') {
      nextStatus = 'in_transit';
      courierToAssign = DEMO_COURIERS[0];
    } else if (current === 'in_transit' || current === 'ready_for_pickup') {
      nextStatus = 'delivered';
    } else {
      nextStatus = 'received';
    }

    await updateOrderStatus(orderId, nextStatus, {
      courier: courierToAssign,
      statusReason: `Avanço de simulação para ${nextStatus}`,
    });
    refreshOrder();
  }, [order, orderId, refreshOrder]);

  const simulatePixApproval = useCallback(async () => {
    await simulatePixWebhookApproval(orderId);
    refreshOrder();
  }, [orderId, refreshOrder]);

  const assignDemoCourier = useCallback(
    async (courier?: CourierInfo) => {
      const selectedCourier = courier || DEMO_COURIERS[0];
      if (!selectedCourier) return;
      await updateOrderStatus(orderId, 'in_transit', {
        courier: selectedCourier,
        statusReason: `Entregador ${selectedCourier.name} atribuído`,
      });
      refreshOrder();
    },
    [orderId, refreshOrder],
  );

  return {
    order,
    status: order?.status || 'received',
    isLive,
    connectionStatus,
    advanceSimulation,
    simulatePixApproval,
    assignDemoCourier,
  };
}
