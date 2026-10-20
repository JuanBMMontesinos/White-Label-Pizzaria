'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { KdsOrder } from '../../../lib/kds-types';
import type { OrderStatus, PaymentStatus } from '@pizzaria/database';
import {
  fetchKdsOrders,
  updateKdsOrderStatus,
  approvePixPaymentInKds,
  createMockKitchenOrder,
  DEFAULT_TENANT_ID,
  KNOWN_TENANTS,
} from '../../../lib/kds-service';
import { kdsAudio } from '../../../lib/kds-audio';
import { createClient } from '../../../lib/supabase/client';
import { getKdsChannelName } from '@pizzaria/api-contracts';
import { KdsHeader } from '../../../components/kds/KdsHeader';
import { KdsColumn } from '../../../components/kds/KdsColumn';
import { ThermalTicketModal } from '../../../components/kds/ThermalTicketModal';

export default function KitchenDisplaySystemPage() {
  const [tenantId, setTenantId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const urlTenant = urlParams.get('tenant') || urlParams.get('tenantId');
        if (urlTenant) {
          if (
            urlTenant === 'pizzaria-teste-online' ||
            urlTenant === 'pizzaria-teste' ||
            urlTenant === '33333333-3333-3333-3333-333333333333'
          ) {
            return '33333333-3333-3333-3333-333333333333';
          }
          if (
            urlTenant === 'don-corleone-pizzaria' ||
            urlTenant === 'don-corleone' ||
            urlTenant === '22222222-2222-2222-2222-222222222222'
          ) {
            return '22222222-2222-2222-2222-222222222222';
          }
          if (
            urlTenant === 'forneria-napoletana' ||
            urlTenant === '11111111-1111-1111-1111-111111111111'
          ) {
            return '11111111-1111-1111-1111-111111111111';
          }
          return urlTenant;
        }
        return localStorage.getItem('kds_selected_tenant_id') || DEFAULT_TENANT_ID;
      } catch {
        return DEFAULT_TENANT_ID;
      }
    }
    return DEFAULT_TENANT_ID;
  });

  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);
  const [printingOrder, setPrintingOrder] = useState<KdsOrder | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{
    message: string;
    orderNumber?: string;
    type: 'new' | 'status' | 'info';
  } | null>(null);

  // Load initial orders whenever tenant changes
  const loadOrders = useCallback(async (selectedTenant: string) => {
    setIsLoading(true);
    try {
      const fetched = await fetchKdsOrders(selectedTenant);
      setOrders(fetched);
    } catch (err) {
      console.error('[KDS] Failed to load orders:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders(tenantId);
  }, [tenantId, loadOrders]);

  // Persist tenant switch
  const handleSelectTenant = (newTenantId: string) => {
    setTenantId(newTenantId);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('kds_selected_tenant_id', newTenantId);
      } catch {
        // Ignore
      }
    }
  };

  // Auto-dismiss banner notice after 5 seconds
  useEffect(() => {
    if (!bannerNotice) return;
    const timer = setTimeout(() => {
      setBannerNotice(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [bannerNotice]);

  // ---------------------------------------------------------------------------
  // SUPABASE REALTIME SYNCHRONIZATION: tenant:{tenantId}:kds
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const supabase = createClient();
    const channelName = getKdsChannelName(tenantId);

    const channel = supabase.channel(channelName);

    // 1. Listen for Broadcast Events (NEW_ORDER, STATUS_CHANGED, ORDER_CANCELLED, ORDER_PRIORITY)
    channel
      .on('broadcast', { event: 'NEW_ORDER' }, ({ payload }) => {
        const newOrder = payload as KdsOrder;
        if (!newOrder || !newOrder.id) return;

        setOrders((prev) => {
          // Avoid duplicate insertion
          if (prev.some((o) => o.id === newOrder.id)) return prev;
          return [newOrder, ...prev];
        });

        // Trigger authentic Web Audio API kitchen chime
        kdsAudio.playDing();

        setBannerNotice({
          message: `Novo Pedido recebido na cozinha!`,
          orderNumber: newOrder.orderNumber,
          type: 'new',
        });
      })
      .on('broadcast', { event: 'STATUS_CHANGED' }, ({ payload }) => {
        const { orderId, status, paymentStatus, courierName } = payload as {
          orderId: string;
          status: OrderStatus;
          paymentStatus?: PaymentStatus;
          courierName?: string | null;
        };
        if (!orderId || !status) return;

        setOrders((prev) => {
          if (status === 'delivered' || status === 'completed' || status === 'canceled') {
            return prev.filter((o) => o.id !== orderId);
          }
          return prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status,
                  paymentStatus: paymentStatus || o.paymentStatus,
                  courierName: courierName !== undefined ? courierName : o.courierName,
                  updatedAt: new Date().toISOString(),
                }
              : o,
          );
        });
      })
      .on('broadcast', { event: 'ORDER_CANCELLED' }, ({ payload }) => {
        const { orderId, orderNumber } = payload as { orderId: string; orderNumber?: string };
        if (!orderId) return;

        setOrders((prev) => prev.filter((o) => o.id !== orderId));
        setBannerNotice({
          message: `Pedido ${orderNumber || `#${orderId.slice(0, 6)}`} foi cancelado pelo atendimento.`,
          type: 'info',
        });
      })
      .on('broadcast', { event: 'ORDER_PRIORITY' }, ({ payload }) => {
        const { orderId, priority, priorityReason } = payload as {
          orderId: string;
          priority: boolean;
          priorityReason?: string;
        };
        if (!orderId) return;

        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  priority: Boolean(priority),
                  priorityReason: priorityReason || o.priorityReason,
                }
              : o,
          ),
        );
      });

    // 2. Listen for Database Postgres Changes on `orders` table
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `tenant_id=eq.${tenantId}`,
      },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          void fetchKdsOrders(tenantId).then((fetched) => {
            setOrders((prev) => {
              const map = new Map<string, KdsOrder>();
              for (const o of fetched) {
                map.set(o.id, o);
              }
              for (const o of prev) {
                if (!map.has(o.id) && o.id.startsWith('mock-')) {
                  map.set(o.id, o);
                }
              }
              return Array.from(map.values());
            });
          });

          const row = payload.new as {
            id: string;
            order_number?: string;
          };

          kdsAudio.playDing();
          setBannerNotice({
            message: `Novo Pedido registrado no sistema!`,
            orderNumber: row.order_number || `#${row.id.slice(0, 6).toUpperCase()}`,
            type: 'new',
          });
        } else if (payload.eventType === 'UPDATE') {
          const updatedRow = payload.new as {
            id: string;
            status?: OrderStatus;
            payment_status?: PaymentStatus;
            courier_name?: string | null;
          };
          if (updatedRow.status) {
            setOrders((prev) => {
              if (
                updatedRow.status === 'delivered' ||
                updatedRow.status === 'completed' ||
                updatedRow.status === 'canceled'
              ) {
                return prev.filter((o) => o.id !== updatedRow.id);
              }
              return prev.map((o) =>
                o.id === updatedRow.id
                  ? {
                      ...o,
                      status: updatedRow.status as OrderStatus,
                      paymentStatus: updatedRow.payment_status || o.paymentStatus,
                      courierName:
                        updatedRow.courier_name !== undefined
                          ? updatedRow.courier_name
                          : o.courierName,
                      updatedAt: new Date().toISOString(),
                    }
                  : o,
              );
            });
          }
        }
      },
    );

    // Subscribe to channel
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.info(`[KDS] Conectado com sucesso ao canal Realtime: ${channelName}`);
      }
    });

    // 3. Local cross-tab / window custom event listener
    const handleLocalStatusChanged = (e: Event) => {
      const customEvt = e as CustomEvent<{
        orderId: string;
        status: OrderStatus;
        paymentStatus?: PaymentStatus;
      }>;
      if (customEvt.detail?.orderId && customEvt.detail?.status) {
        setOrders((prev) => {
          if (
            customEvt.detail.status === 'delivered' ||
            customEvt.detail.status === 'completed' ||
            customEvt.detail.status === 'canceled'
          ) {
            return prev.filter((o) => o.id !== customEvt.detail.orderId);
          }
          return prev.map((o) =>
            o.id === customEvt.detail.orderId
              ? {
                  ...o,
                  status: customEvt.detail.status,
                  paymentStatus: customEvt.detail.paymentStatus || o.paymentStatus,
                  updatedAt: new Date().toISOString(),
                }
              : o,
          );
        });
      }
    };

    window.addEventListener('pizzaria:kds_status_changed', handleLocalStatusChanged);

    // 4. Automatic background sync fallback (updates without F5)
    const syncInterval = setInterval(async () => {
      try {
        const fetched = await fetchKdsOrders(tenantId);
        setOrders((prev) => {
          const prevMap = new Map<string, KdsOrder>();
          for (const o of prev) {
            prevMap.set(o.id, o);
          }

          const merged = new Map<string, KdsOrder>();
          for (const o of fetched) {
            const existing = prevMap.get(o.id);
            if (
              existing &&
              new Date(existing.updatedAt).getTime() > new Date(o.updatedAt).getTime()
            ) {
              merged.set(o.id, existing);
            } else {
              merged.set(o.id, o);
            }
          }

          for (const o of prev) {
            if (!merged.has(o.id) && o.id.startsWith('mock-')) {
              merged.set(o.id, o);
            }
          }
          return Array.from(merged.values());
        });
      } catch {
        // Silent catch
      }
    }, 2500);

    return () => {
      channel.unsubscribe();
      window.removeEventListener('pizzaria:kds_status_changed', handleLocalStatusChanged);
      clearInterval(syncInterval);
    };
  }, [tenantId]);

  // ---------------------------------------------------------------------------
  // KANBAN COLUMN SEGREGATION: 3 Continuous Flow Stages
  // ---------------------------------------------------------------------------
  // Column 1: Novos Pedidos (Aguardando aceite/confirmação)
  const newOrders = useMemo(() => {
    return orders
      .filter(
        (o) =>
          o.status === 'received' || o.status === 'confirmed' || o.status === 'pending_payment',
      )
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority ? -1 : 1;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
  }, [orders]);

  // Column 2: Em Preparo / Forno (Pizzas sendo montadas e assadas)
  const preparingOrders = useMemo(() => {
    return orders
      .filter((o) => o.status === 'preparing')
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority ? -1 : 1;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
  }, [orders]);

  // Column 3: Prontos / Expedição e Em Rota (Aguardando Motoboy ou Confirmação de Entrega)
  const readyOrders = useMemo(() => {
    return orders
      .filter((o) => o.status === 'ready_for_pickup' || o.status === 'in_transit')
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority ? -1 : 1;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
  }, [orders]);

  // ---------------------------------------------------------------------------
  // PIX APPROVAL & PHASE ADVANCE / ROLLBACK HANDLERS
  // ---------------------------------------------------------------------------
  const handleApprovePixOrder = async (order: KdsOrder) => {
    setProcessingOrderId(order.id);
    const nowIso = new Date().toISOString();

    // Optimistic UI update
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: 'confirmed',
              paymentStatus: 'paid',
              updatedAt: nowIso,
            }
          : o,
      ),
    );

    setBannerNotice({
      message: `⚡ Pagamento Pix confirmado! Pedido liberado para preparo.`,
      orderNumber: order.orderNumber,
      type: 'status',
    });

    try {
      await approvePixPaymentInKds({ ...order, tenantId });
    } catch (err) {
      console.error('[KDS] Failed to approve Pix payment:', err);
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleAdvanceOrder = async (order: KdsOrder) => {
    let nextStatus: OrderStatus;
    let nextPaymentStatus: PaymentStatus | undefined = undefined;
    let courierName: string | null | undefined = undefined;
    let courierPhone: string | null | undefined = undefined;
    let courierVehicle: string | null | undefined = undefined;
    let toastMsg = '';

    if (
      order.status === 'received' ||
      order.status === 'confirmed' ||
      order.status === 'pending_payment'
    ) {
      nextStatus = 'preparing';
      if (order.status === 'pending_payment' || order.paymentMethod === 'pix') {
        nextPaymentStatus = 'paid';
      }
      toastMsg = `🔥 Pedido ${order.orderNumber} aceito! Em preparo no forno.`;
    } else if (order.status === 'preparing') {
      nextStatus = 'ready_for_pickup';
      toastMsg = `✅ Pedido ${order.orderNumber} finalizado! Pronto para expedição.`;
    } else if (order.status === 'ready_for_pickup') {
      nextStatus = 'in_transit';
      courierName = order.deliveryType === 'takeaway' ? 'Retirada no Balcão' : 'Carlos Silva';
      courierPhone = order.deliveryType === 'takeaway' ? null : '(11) 98765-4321';
      courierVehicle =
        order.deliveryType === 'takeaway' ? null : 'Honda CG 160 Fan - Vermelha (Placa: PIZ-2A26)';
      toastMsg = `🛵 Pedido ${order.orderNumber} despachado com sucesso!`;
    } else {
      nextStatus = 'delivered';
      toastMsg = `🎉 Pedido ${order.orderNumber} entregue e concluído!`;
    }

    setProcessingOrderId(order.id);
    const nowIso = new Date().toISOString();

    // Optimistic UI update
    setOrders((prev) => {
      if (nextStatus === 'delivered') {
        return prev.filter((o) => o.id !== order.id);
      }
      return prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: nextStatus,
              paymentStatus: nextPaymentStatus || o.paymentStatus,
              courierName: courierName !== undefined ? courierName : o.courierName,
              courierPhone: courierPhone !== undefined ? courierPhone : o.courierPhone,
              courierVehicle: courierVehicle !== undefined ? courierVehicle : o.courierVehicle,
              updatedAt: nowIso,
            }
          : o,
      );
    });

    setBannerNotice({
      message: toastMsg,
      orderNumber: order.orderNumber,
      type: 'status',
    });

    try {
      await updateKdsOrderStatus(order.id, tenantId, nextStatus, {
        orderNumber: order.orderNumber,
        paymentStatus: nextPaymentStatus,
        courierName,
        courierPhone,
        courierVehicle,
      });
    } catch (err) {
      console.error('[KDS] Failed to update order status:', err);
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleRollbackOrder = async (order: KdsOrder) => {
    let prevStatus: OrderStatus;

    if (order.status === 'in_transit') {
      prevStatus = 'ready_for_pickup';
    } else if (order.status === 'ready_for_pickup') {
      prevStatus = 'preparing';
    } else if (order.status === 'preparing') {
      prevStatus = 'confirmed';
    } else {
      return;
    }

    setProcessingOrderId(order.id);
    const nowIso = new Date().toISOString();

    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, status: prevStatus, updatedAt: nowIso } : o)),
    );

    setBannerNotice({
      message: `Pedido ${order.orderNumber} retornado para a fase anterior.`,
      orderNumber: order.orderNumber,
      type: 'info',
    });

    try {
      await updateKdsOrderStatus(order.id, tenantId, prevStatus, {
        orderNumber: order.orderNumber,
      });
    } catch (err) {
      console.error('[KDS] Failed to rollback order status:', err);
    } finally {
      setProcessingOrderId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // SIMULATE NEW ORDER (Quick Test & Live Audio Verification)
  // ---------------------------------------------------------------------------
  const handleSimulateNewOrder = () => {
    const mockOrder = createMockKitchenOrder(tenantId);

    // Prepend to top of column 1
    setOrders((prev) => [mockOrder, ...prev]);

    // Fire audio chime
    kdsAudio.playDing();

    // Broadcast through Realtime so other listening clients/screens receive it
    try {
      const supabase = createClient();
      const channel = supabase.channel(getKdsChannelName(tenantId));
      channel.send({
        type: 'broadcast',
        event: 'NEW_ORDER',
        payload: mockOrder,
      });
    } catch (err) {
      console.warn('[KDS] Broadcast notice:', err);
    }

    setBannerNotice({
      message: `Novo pedido de teste gerado com sucesso!`,
      orderNumber: mockOrder.orderNumber,
      type: 'new',
    });
  };

  const currentTenant = KNOWN_TENANTS.find((t) => t.id === tenantId) || KNOWN_TENANTS[0];

  return (
    <div className="flex h-screen w-screen flex-col bg-[#0b0f19] text-slate-100 select-none overflow-hidden font-body">
      {/* ---------------- KDS HEADER ---------------- */}
      <KdsHeader
        currentTenantId={tenantId}
        onSelectTenant={handleSelectTenant}
        onSimulateNewOrder={handleSimulateNewOrder}
        counts={{
          new: newOrders.length,
          preparing: preparingOrders.length,
          ready: readyOrders.length,
        }}
      />

      {/* ---------------- REAL-TIME NOTIFICATION BANNER ---------------- */}
      {bannerNotice && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed top-20 right-6 z-40 flex items-center gap-3 rounded-2xl border border-orange-500/50 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-md animate-in slide-in-from-top-4 duration-200 print:hidden"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400 text-xl font-bold">
            {bannerNotice.type === 'new' ? '🔔' : bannerNotice.type === 'status' ? '⚡' : 'ℹ️'}
          </div>
          <div className="flex flex-col pr-2">
            {bannerNotice.orderNumber && (
              <span className="text-xs font-black font-mono text-orange-400">
                {bannerNotice.orderNumber}
              </span>
            )}
            <span className="text-sm font-bold text-white">{bannerNotice.message}</span>
          </div>
          <button
            onClick={() => setBannerNotice(null)}
            className="rounded-lg p-1 text-slate-400 hover:text-white"
          >
            ✕
          </button>
        </aside>
      )}

      {/* ---------------- MAIN KANBAN CONTINUOUS WORKFLOW ---------------- */}
      <main className="flex-1 overflow-x-auto p-4 sm:p-6 print:hidden">
        {isLoading ? (
          <div className="flex h-full items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <span className="animate-spin text-4xl">🍕</span>
              <p className="text-sm font-bold text-slate-400">
                Conectando ao canal KDS da cozinha...
              </p>
            </div>
          </div>
        ) : (
          <div className="flex h-full gap-5 min-w-[1020px] max-w-full">
            {/* 1. NOVOS PEDIDOS */}
            <KdsColumn
              stage="new"
              title="Novos Pedidos"
              subtitle="Aguardando pagamento Pix ou aceite na cozinha"
              icon="📥"
              orders={newOrders}
              onAdvanceOrder={handleAdvanceOrder}
              onApprovePixOrder={handleApprovePixOrder}
              onPrintOrder={(order) => setPrintingOrder(order)}
              processingOrderId={processingOrderId}
            />

            {/* 2. EM PREPARO / FORNO */}
            <KdsColumn
              stage="preparing"
              title="Em Preparo / Forno"
              subtitle="Pizzas sendo montadas e assadas"
              icon="🔥"
              orders={preparingOrders}
              onAdvanceOrder={handleAdvanceOrder}
              onRollbackOrder={handleRollbackOrder}
              onPrintOrder={(order) => setPrintingOrder(order)}
              processingOrderId={processingOrderId}
            />

            {/* 3. PRONTOS / EXPEDIÇÃO */}
            <KdsColumn
              stage="ready"
              title="Prontos / Expedição"
              subtitle="Aguardando retirada, coleta de motoboy ou entrega em rota"
              icon="🛵"
              orders={readyOrders}
              onAdvanceOrder={handleAdvanceOrder}
              onRollbackOrder={handleRollbackOrder}
              onPrintOrder={(order) => setPrintingOrder(order)}
              processingOrderId={processingOrderId}
            />
          </div>
        )}
      </main>

      {/* ---------------- THERMAL ESC/POS PRINTING MODAL ---------------- */}
      <ThermalTicketModal
        order={printingOrder}
        tenantName={currentTenant ? currentTenant.name : 'Pizzaria Bella Napoli'}
        isOpen={Boolean(printingOrder)}
        onClose={() => setPrintingOrder(null)}
      />
    </div>
  );
}
