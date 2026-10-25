'use client';

import { useState, useEffect, useCallback, useTransition } from 'react';
import { OperationalNav } from '../../../components/OperationalNav';
import { useTenantSession } from '../../../components/providers/TenantSessionProvider';
import { OrderMetricsSummary, OrderFilterBar, OrderTable } from '../../../components/orders';
import {
  fetchOrdersHistory,
  type OrderFilters,
  type OrderHistoryItem,
  type OrderHistorySummary,
} from '../../../lib/orders-history-service';

export default function PedidosPage() {
  const { tenant } = useTenantSession();
  const [isPending, startTransition] = useTransition();

  const [filters, setFilters] = useState<OrderFilters>({
    tenantId: tenant.id,
    status: 'all',
    deliveryType: 'all',
    search: '',
    sort: 'desc',
    page: 1,
    limit: 50,
  });

  const [orders, setOrders] = useState<OrderHistoryItem[]>([]);
  const [metrics, setMetrics] = useState<OrderHistorySummary | null>(null);
  const [totalOrders, setTotalOrders] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);

  // Load orders matching active filters
  const loadOrders = useCallback(async (currentFilters: OrderFilters) => {
    setIsLoading(true);
    try {
      const data = await fetchOrdersHistory(currentFilters);
      setOrders(data.orders);
      setMetrics(data.metrics);
      setTotalOrders(data.total);
    } catch (err) {
      console.error('Erro ao carregar histórico de pedidos:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Update tenantId in filters when tenant session switches
  useEffect(() => {
    if (tenant.id) {
      setFilters((prev) => ({ ...prev, tenantId: tenant.id }));
    }
  }, [tenant.id]);

  useEffect(() => {
    loadOrders(filters);
  }, [filters, loadOrders]);

  // Handle filter bar updates
  const handleFilterChange = (newFilters: OrderFilters) => {
    startTransition(() => {
      setFilters({
        ...newFilters,
        tenantId: tenant.id,
        page: 1, // reset page on filter changes
      });
    });
  };

  // Reset filters
  const handleResetFilters = () => {
    startTransition(() => {
      setFilters({
        tenantId: tenant.id,
        status: 'all',
        deliveryType: 'all',
        search: '',
        sort: 'desc',
        page: 1,
        limit: 50,
      });
    });
  };

  // Pagination handler
  const handlePageChange = (newPage: number) => {
    startTransition(() => {
      setFilters((prev) => ({
        ...prev,
        page: newPage,
      }));
    });
  };

  // Handle cancel callback from modal
  const handleOrderCanceled = (canceledOrder: OrderHistoryItem, reason: string) => {
    setOrders((prev) => prev.map((ord) => (ord.id === canceledOrder.id ? canceledOrder : ord)));

    setFeedbackMessage({
      type: 'success',
      text: `Pedido ${canceledOrder.order_number || `#${canceledOrder.id.slice(0, 5)}`} foi cancelado com sucesso. Motivo: "${reason}".`,
    });

    // Refresh after cancel to update metrics
    setTimeout(() => {
      loadOrders(filters);
    }, 1500);

    setTimeout(() => {
      setFeedbackMessage(null);
    }, 6000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      <OperationalNav currentTenantId={tenant.id} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 border border-orange-500/30 px-2.5 py-0.5 text-xs font-bold text-orange-400">
                📋 Gestão de Pedidos [F8]
              </span>
              <span className="text-xs text-slate-500">•</span>
              <span className="text-xs text-slate-400">{tenant.name}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Consulta & Histórico de Pedidos
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Raio-X de pedidos, reimpressão de comandas térmicas (80mm/58mm), timeline operacional
              e cancelamento com auditoria.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadOrders(filters)}
              disabled={isLoading || isPending}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white disabled:opacity-40 transition-all active:scale-95"
              title="Atualizar lista de pedidos"
            >
              <span className={isLoading ? 'animate-spin' : ''}>🔄</span>
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert Toast */}
        {feedbackMessage && (
          <div
            className={`rounded-2xl border p-4 text-xs font-semibold flex items-center justify-between gap-3 shadow-lg animate-fadeIn ${
              feedbackMessage.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/60 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <span>{feedbackMessage.type === 'success' ? '✅' : '⚠️'}</span>
              <span>{feedbackMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              className="text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        {/* Section 1: KPI Metrics Summary */}
        <section>
          <OrderMetricsSummary metrics={metrics} isLoading={isLoading} />
        </section>

        {/* Section 2: Filter Toolbar */}
        <section>
          <OrderFilterBar
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
            ordersToExport={orders}
            isLoading={isLoading || isPending}
            totalFiltered={totalOrders}
          />
        </section>

        {/* Section 3: Data Table with Integrated Action Modals */}
        <section>
          <OrderTable
            orders={orders}
            isLoading={isLoading}
            onResetFilters={handleResetFilters}
            tenantName={tenant.name}
            currentPage={filters.page || 1}
            totalPages={Math.ceil(totalOrders / (filters.limit || 50)) || 1}
            totalOrders={totalOrders}
            onPageChange={handlePageChange}
            onOrderCanceled={handleOrderCanceled}
          />
        </section>
      </main>
    </div>
  );
}
