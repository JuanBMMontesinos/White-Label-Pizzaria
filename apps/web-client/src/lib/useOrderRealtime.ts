'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from './supabase/client';
import {
  getOrderFromStorage,
  saveOrderToStorage,
  hydrateOrderFromDbRow,
  type OrderEntity,
  type OrderStatusType,
  type PaymentStatusType,
  type CourierInfo,
} from './order-service';

export interface UseOrderRealtimeResult {
  order: OrderEntity | null;
  status: OrderStatusType;
  isLive: boolean;
  connectionStatus: 'connecting' | 'connected' | 'reconnecting' | 'offline';
}

export function useOrderRealtime(orderId: string): UseOrderRealtimeResult {
  const [order, setOrder] = useState<OrderEntity | null>(() => getOrderFromStorage(orderId));
  const [isLive, setIsLive] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    'connecting' | 'connected' | 'reconnecting' | 'offline'
  >('connecting');

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);

  const applyRemoteUpdate = useCallback(
    (remote: {
      status?: OrderStatusType;
      paymentStatus?: PaymentStatusType;
      courier?: CourierInfo | null;
      estimatedDeliveryMinutes?: number;
      updatedAt?: string;
    }) => {
      setOrder((prev) => {
        const base = prev || getOrderFromStorage(orderId);
        if (!base) return prev;

        const nextStatus = remote.status || base.status;
        const impliedPaid =
          base.paymentMethod === 'pix' &&
          (nextStatus === 'confirmed' ||
            nextStatus === 'preparing' ||
            nextStatus === 'ready_for_pickup' ||
            nextStatus === 'in_transit' ||
            nextStatus === 'delivered');

        const nextPaymentStatus: PaymentStatusType =
          remote.paymentStatus || (impliedPaid ? 'paid' : base.paymentStatus);

        const nextCourier = remote.courier !== undefined ? remote.courier : base.courier;
        const nextEstMinutes =
          remote.estimatedDeliveryMinutes !== undefined
            ? remote.estimatedDeliveryMinutes
            : base.estimatedDeliveryMinutes;

        if (
          base.status === nextStatus &&
          base.paymentStatus === nextPaymentStatus &&
          base.courier?.name === nextCourier?.name &&
          base.estimatedDeliveryMinutes === nextEstMinutes
        ) {
          return base;
        }

        const updated: OrderEntity = {
          ...base,
          status: nextStatus,
          paymentStatus: nextPaymentStatus,
          courier: nextCourier,
          estimatedDeliveryMinutes: nextEstMinutes,
          updatedAt: remote.updatedAt || new Date().toISOString(),
        };

        saveOrderToStorage(updated);
        return updated;
      });
    },
    [orderId],
  );

  const refreshOrder = useCallback(async () => {
    const local = getOrderFromStorage(orderId);
    if (local) {
      setOrder((prev) => {
        if (!prev) return local;
        if (
          prev.status !== local.status ||
          prev.paymentStatus !== local.paymentStatus ||
          prev.courier?.name !== local.courier?.name
        ) {
          return local;
        }
        return prev;
      });
    }

    if (!orderId) return;

    // 1. Primary check via BFF API route (/api/orders)
    if (typeof window !== 'undefined') {
      try {
        const res = await fetch(`/api/orders?id=${encodeURIComponent(orderId)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const json = await res.json();
          const row = json?.order;
          if (row?.status) {
            if (!getOrderFromStorage(orderId)) {
              const hydrated = hydrateOrderFromDbRow(row as Record<string, unknown>);
              setOrder(hydrated);
              return;
            }

            const courier: CourierInfo | null | undefined = row.courier_name
              ? {
                  name: row.courier_name,
                  phone: row.courier_phone || undefined,
                  vehicle: row.courier_vehicle || undefined,
                }
              : undefined;

            applyRemoteUpdate({
              status: row.status as OrderStatusType,
              paymentStatus: (row.payment_status as PaymentStatusType) || undefined,
              courier,
              estimatedDeliveryMinutes:
                typeof row.estimated_delivery_minutes === 'number'
                  ? row.estimated_delivery_minutes
                  : undefined,
              updatedAt: row.updated_at || undefined,
            });
            return;
          }
        }
      } catch {
        // Fallback to direct Supabase query below
      }
    }

    // 2. Fallback direct Supabase check
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from('orders')
        .select(
          'status, payment_status, courier_name, courier_phone, courier_vehicle, estimated_delivery_minutes, updated_at',
        )
        .eq('id', orderId)
        .maybeSingle();

      if (data?.status) {
        const courier: CourierInfo | null | undefined = data.courier_name
          ? {
              name: data.courier_name,
              phone: data.courier_phone || undefined,
              vehicle: data.courier_vehicle || undefined,
            }
          : undefined;

        applyRemoteUpdate({
          status: data.status as OrderStatusType,
          paymentStatus: (data.payment_status as PaymentStatusType) || undefined,
          courier,
          estimatedDeliveryMinutes:
            typeof data.estimated_delivery_minutes === 'number'
              ? data.estimated_delivery_minutes
              : undefined,
          updatedAt: data.updated_at || undefined,
        });
      }
    } catch {
      // Non-blocking
    }
  }, [orderId, applyRemoteUpdate]);

  useEffect(() => {
    void refreshOrder();

    // 1. Supabase Realtime channel: order:{orderId}:tracking
    const supabase = createClient();
    const channelName = `order:${orderId}:tracking`;

    const channel = supabase.channel(channelName);
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'STATUS_CHANGED' }, (payload) => {
        setIsLive(true);
        if (payload?.payload) {
          const { status, paymentStatus, courier, estimatedDeliveryMinutes, updatedAt } =
            payload.payload;
          applyRemoteUpdate({
            status,
            paymentStatus,
            courier,
            estimatedDeliveryMinutes,
            updatedAt,
          });
        }
      })
      .on('broadcast', { event: 'COURIER_ASSIGNED' }, (payload) => {
        if (payload?.payload?.courier) {
          applyRemoteUpdate({
            courier: payload.payload.courier,
          });
        }
      })
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          const row = payload.new as {
            status?: OrderStatusType;
            payment_status?: PaymentStatusType;
            courier_name?: string | null;
            courier_phone?: string | null;
            courier_vehicle?: string | null;
            estimated_delivery_minutes?: number | null;
            updated_at?: string;
          };
          if (row?.status) {
            applyRemoteUpdate({
              status: row.status,
              paymentStatus: row.payment_status,
              courier: row.courier_name
                ? {
                    name: row.courier_name,
                    phone: row.courier_phone || undefined,
                    vehicle: row.courier_vehicle || undefined,
                  }
                : undefined,
              estimatedDeliveryMinutes: row.estimated_delivery_minutes || undefined,
              updatedAt: row.updated_at,
            });
          }
        },
      )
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
        void refreshOrder();
      }
    };

    window.addEventListener('pizzaria:order_updated', handleCustomUpdate);
    window.addEventListener('storage', handleStorageChange);

    // 3. Fallback Polling every 2.5 seconds
    const interval = setInterval(() => {
      void refreshOrder();
    }, 2500);

    return () => {
      clearInterval(interval);
      window.removeEventListener('pizzaria:order_updated', handleCustomUpdate);
      window.removeEventListener('storage', handleStorageChange);
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [orderId, refreshOrder, applyRemoteUpdate]);

  return {
    order,
    status: order?.status || 'received',
    isLive,
    connectionStatus,
  };
}
