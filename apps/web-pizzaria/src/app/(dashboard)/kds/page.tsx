'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { KdsOrder } from '../../../lib/kds-types';
import type { OrderStatus, PaymentStatus } from '@pizzaria/database';
import {
  fetchKdsOrders,
  updateKdsOrderStatus,
  approvePixPaymentInKds,
  createMockKitchenOrder,
} from '../../../lib/kds-service';
import { kdsAudio } from '../../../lib/kds-audio';
import { createClient } from '../../../lib/supabase/client';
import { getKdsChannelName } from '@pizzaria/api-contracts';
import { KdsHeader } from '../../../components/kds/KdsHeader';
import { KdsColumn } from '../../../components/kds/KdsColumn';
import { ThermalTicketModal } from '../../../components/kds/ThermalTicketModal';
import { useTenantSession } from '../../../components/providers/TenantSessionProvider';
import { resolvePortalTenant } from '../../../lib/rbac';

export default function KitchenDisplaySystemPage() {
  const { tenant, user } = useTenantSession();
  const [urlTenantOverride, setUrlTenantOverride] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const urlTenant = urlParams.get('tenant') || urlParams.get('tenantId');
      if (urlTenant) {
        const resolved = resolvePortalTenant(urlTenant);
        setUrlTenantOverride(resolved ? resolved.id : urlTenant);
      }
    }
  }, []);

  const tenantId = urlTenantOverride || tenant.id;
  const activeTenant = useMemo(() => resolvePortalTenant(tenantId) || tenant, [tenantId, tenant]);
  const isCourier = user?.role === 'courier';

  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);
  const [printingOrder, setPrintingOrder] = useState<KdsOrder | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{
    message: string;
    orderNumber?: string;
    type: 'new' | 'status' | 'info';
  } | null>(null);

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
    void loadOrders(tenantId);
  }, [tenantId, loadOrders]);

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

    channel
      .on('broadcast', { event: 'NEW_ORDER' }, ({ payload }) => {
        const newOrder = payload as KdsOrder;
        if (!newOrder || !newOrder.id) return;

        setOrders((prev) => {
          if (prev.some((o) => o.id === newOrder.id)) return prev;
          return [newOrder, ...prev];
        });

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

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.info(`[KDS] Conectado com sucesso ao canal Realtime: ${channelName}`);
      }
    });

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

  const preparingOrders = useMemo(() => {
    return orders
      .filter((o) => o.status === 'preparing')
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority ? -1 : 1;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
  }, [orders]);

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
    if (isCourier) return;
    setProcessingOrderId(order.id);
    const nowIso = new Date().toISOString();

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
      if (isCourier) return;
      nextStatus = 'preparing';
      if (order.status === 'pending_payment' || order.paymentMethod === 'pix') {
        nextPaymentStatus = 'paid';
      }
      toastMsg = `🔥 Pedido ${order.orderNumber} aceito! Em preparo no forno.`;
    } else if (order.status === 'preparing') {
      if (isCourier) return;
      nextStatus = 'ready_for_pickup';
      toastMsg = `✅ Pedido ${order.orderNumber} finalizado! Pronto para expedição.`;
    } else if (order.status === 'ready_for_pickup') {
      nextStatus = 'in_transit';
      const defaultCourierName = user?.fullName || 'Entregador da Unidade';
      courierName = order.deliveryType === 'takeaway' ? 'Retirada no Balcão' : defaultCourierName;
      courierPhone = order.deliveryType === 'takeaway' ? null : '(11) 98765-4321';
      courierVehicle = order.deliveryType === 'takeaway' ? null : 'Moto de Entrega - Expedição';
      toastMsg = `🛵 Pedido ${order.orderNumber} despachado com sucesso!`;
    } else {
      nextStatus = 'delivered';
      toastMsg = `🎉 Pedido ${order.orderNumber} entregue e concluído!`;
    }

    setProcessingOrderId(order.id);
    const nowIso = new Date().toISOString();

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
    } else if (order.status === 'ready_for_pickup' && !isCourier) {
      prevStatus = 'preparing';
    } else if (order.status === 'preparing' && !isCourier) {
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

  const handleSimulateNewOrder = () => {
    if (isCourier) return;
    const mockOrder = createMockKitchenOrder(tenantId);

    setOrders((prev) => [mockOrder, ...prev]);
    kdsAudio.playDing();

    try {
      const supabase = createClient();
      const channel = supabase.channel(getKdsChannelName(tenantId));
      void channel.send({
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

  return (
    <div className="flex h-screen w-screen flex-col bg-[#0b0f19] text-slate-100 select-none overflow-hidden font-body">
      {/* ---------------- KDS HEADER ---------------- */}
      <KdsHeader
        currentTenantId={tenantId}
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
                Conectando ao canal KDS da unidade {activeTenant.name}...
              </p>
            </div>
          </div>
        ) : isCourier ? (
          <div className="flex h-full flex-col gap-4 max-w-4xl mx-auto">
            <div className="rounded-2xl border border-sky-500/30 bg-sky-950/30 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🛵</span>
                <div>
                  <h2 className="text-sm font-extrabold text-white">
                    Modo Expedição & Entregas — {activeTenant.name}
                  </h2>
                  <p className="text-xs text-sky-200/80">
                    Operador logado: <strong>{user?.fullName}</strong>. Visualize os pedidos prontos
                    para coleta e confirme as entregas realizadas.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-1 min-h-0">
              <KdsColumn
                stage="ready"
                title="Prontos / Expedição e Em Rota"
                subtitle="Aguardando coleta de motoboy ou confirmação de entrega"
                icon="🛵"
                orders={readyOrders}
                onAdvanceOrder={handleAdvanceOrder}
                onRollbackOrder={handleRollbackOrder}
                onPrintOrder={(order) => setPrintingOrder(order)}
                processingOrderId={processingOrderId}
              />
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
        tenantName={activeTenant.name}
        isOpen={Boolean(printingOrder)}
        onClose={() => setPrintingOrder(null)}
      />
    </div>
  );
}
