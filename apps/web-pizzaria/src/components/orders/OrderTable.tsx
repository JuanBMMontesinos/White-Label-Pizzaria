'use client';

import { useState, useCallback } from 'react';
import type { OrderStatus, PaymentMethod } from '@pizzaria/database';
import type { OrderHistoryItem } from '../../lib/orders-history-service';
import {
  formatOrderCurrency,
  formatOrderDate,
  formatOrderStatusLabel,
  getOrderStatusBadgeClass,
  formatOrderPaymentMethod,
} from '../../lib/orders-history-service';
import { OrderDetailsModal } from './OrderDetailsModal';
import { OrderThermalTicketModal } from './OrderThermalTicketModal';
import { OrderCancelModal } from './OrderCancelModal';

export interface OrderTableProps {
  orders: OrderHistoryItem[];
  isLoading?: boolean;
  onViewOrderDetails?: (order: OrderHistoryItem) => void;
  onReprintOrder?: (order: OrderHistoryItem) => void;
  onCancelOrder?: (order: OrderHistoryItem) => void;
  onOrderCanceled?: (updatedOrder: OrderHistoryItem, reason: string) => void;
  onResetFilters?: () => void;
  tenantName?: string;
  currentPage?: number;
  totalPages?: number;
  totalOrders?: number;
  onPageChange?: (newPage: number) => void;
}

function getPaymentBadgeStyle(method: PaymentMethod | string | null | undefined): {
  label: string;
  className: string;
  icon: string;
} {
  switch (method) {
    case 'pix':
      return {
        label: 'Pix',
        className: 'bg-teal-950/70 border-teal-700/60 text-teal-300',
        icon: '💠',
      };
    case 'credit_card':
      return {
        label: 'Crédito',
        className: 'bg-blue-950/70 border-blue-700/60 text-blue-300',
        icon: '💳',
      };
    case 'debit_card':
      return {
        label: 'Débito',
        className: 'bg-sky-950/70 border-sky-700/60 text-sky-300',
        icon: '💳',
      };
    case 'cash':
      return {
        label: 'Dinheiro',
        className: 'bg-amber-950/70 border-amber-700/60 text-amber-300',
        icon: '💵',
      };
    default:
      return {
        label: formatOrderPaymentMethod(method),
        className: 'bg-slate-800 border-slate-700 text-slate-300',
        icon: '💰',
      };
  }
}

export function OrderTable({
  orders,
  isLoading = false,
  onViewOrderDetails,
  onReprintOrder,
  onCancelOrder,
  onOrderCanceled,
  onResetFilters,
  tenantName = 'Forneria Napoletana Artesanal',
  currentPage = 1,
  totalPages = 1,
  totalOrders,
  onPageChange,
}: OrderTableProps) {
  // Built-in modal states for self-contained functionality
  const [activeRayXOrder, setActiveRayXOrder] = useState<OrderHistoryItem | null>(null);
  const [thermalPrintOrder, setThermalPrintOrder] = useState<OrderHistoryItem | null>(null);
  const [cancelModalOrder, setCancelModalOrder] = useState<OrderHistoryItem | null>(null);

  const handleOpenRayX = useCallback(
    (order: OrderHistoryItem) => {
      if (onViewOrderDetails) {
        onViewOrderDetails(order);
      } else {
        setActiveRayXOrder(order);
      }
    },
    [onViewOrderDetails],
  );

  const handleReprint = useCallback(
    (order: OrderHistoryItem) => {
      if (onReprintOrder) {
        onReprintOrder(order);
      } else {
        setThermalPrintOrder(order);
      }
    },
    [onReprintOrder],
  );

  const handleCancel = useCallback(
    (order: OrderHistoryItem) => {
      if (onCancelOrder) {
        onCancelOrder(order);
      } else {
        setCancelModalOrder(order);
      }
    },
    [onCancelOrder],
  );

  return (
    <>
      <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 shadow-2xl backdrop-blur-md overflow-hidden">
        {/* Table Viewport Container */}
        <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-slate-800">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            {/* Headers */}
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th scope="col" className="py-3.5 pl-4 pr-3 sm:pl-6">
                  Nº Pedido
                </th>
                <th scope="col" className="px-3 py-3.5">
                  Data/Hora
                </th>
                <th scope="col" className="px-3 py-3.5">
                  Cliente / Contato
                </th>
                <th scope="col" className="px-3 py-3.5">
                  Modalidade
                </th>
                <th scope="col" className="px-3 py-3.5 min-w-[200px]">
                  Itens e Sabores
                </th>
                <th scope="col" className="px-3 py-3.5">
                  Pagamento
                </th>
                <th scope="col" className="px-3 py-3.5 text-right">
                  Total (R$)
                </th>
                <th scope="col" className="px-3 py-3.5 text-center">
                  Status
                </th>
                <th scope="col" className="py-3.5 pl-3 pr-4 sm:pr-6 text-right">
                  Ações
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-slate-800/80">
              {/* Skeleton Loading State */}
              {isLoading &&
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse bg-slate-900/40">
                    <td className="py-4 pl-4 pr-3 sm:pl-6">
                      <div className="h-4 w-16 rounded bg-slate-800" />
                    </td>
                    <td className="px-3 py-4">
                      <div className="h-4 w-24 rounded bg-slate-800" />
                    </td>
                    <td className="px-3 py-4">
                      <div className="space-y-1">
                        <div className="h-4 w-28 rounded bg-slate-800" />
                        <div className="h-3 w-20 rounded bg-slate-800/60" />
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <div className="h-5 w-20 rounded-full bg-slate-800" />
                    </td>
                    <td className="px-3 py-4">
                      <div className="space-y-1">
                        <div className="h-4 w-44 rounded bg-slate-800" />
                        <div className="h-3 w-28 rounded bg-slate-800/60" />
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <div className="h-5 w-16 rounded-full bg-slate-800" />
                    </td>
                    <td className="px-3 py-4 text-right">
                      <div className="ml-auto h-4 w-16 rounded bg-slate-800" />
                    </td>
                    <td className="px-3 py-4 text-center">
                      <div className="mx-auto h-5 w-24 rounded-full bg-slate-800" />
                    </td>
                    <td className="py-4 pl-3 pr-4 sm:pr-6 text-right">
                      <div className="ml-auto flex items-center justify-end gap-1.5">
                        <div className="h-7 w-20 rounded-lg bg-slate-800" />
                        <div className="h-7 w-7 rounded-lg bg-slate-800" />
                      </div>
                    </td>
                  </tr>
                ))}

              {/* Populated Rows */}
              {!isLoading &&
                orders.length > 0 &&
                orders.map((order) => {
                  const paymentBadge = getPaymentBadgeStyle(order.payment_method);
                  const statusClass = getOrderStatusBadgeClass(order.status as OrderStatus);
                  const statusLabel = formatOrderStatusLabel(order.status as OrderStatus);
                  const isDelivery = order.deliveryType === 'delivery';

                  return (
                    <tr
                      key={order.id}
                      className="group transition-colors hover:bg-slate-800/40 text-slate-200"
                    >
                      {/* Nº Pedido */}
                      <td className="py-4 pl-4 pr-3 sm:pl-6 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs sm:text-sm font-black text-orange-400">
                            {order.order_number}
                          </span>
                          {order.priority && (
                            <span
                              className="inline-block h-2 w-2 rounded-full bg-red-500 animate-pulse"
                              title="Pedido com Prioridade"
                            />
                          )}
                        </div>
                      </td>

                      {/* Data / Hora */}
                      <td className="px-3 py-4 whitespace-nowrap text-xs text-slate-300">
                        {formatOrderDate(order.created_at)}
                      </td>

                      {/* Cliente / Contato */}
                      <td className="px-3 py-4">
                        <div className="font-semibold text-white max-w-[140px] sm:max-w-[180px] truncate">
                          {order.customer_name || 'Consumidor'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {order.customer_phone || 'Sem telefone'}
                        </div>
                      </td>

                      {/* Modalidade */}
                      <td className="px-3 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            isDelivery
                              ? 'border-amber-700/60 bg-amber-950/40 text-amber-300'
                              : 'border-slate-700 bg-slate-800/80 text-slate-300'
                          }`}
                        >
                          <span>{isDelivery ? '🛵' : '🛍️'}</span>
                          <span>{isDelivery ? 'Delivery' : 'Balcão'}</span>
                        </span>
                      </td>

                      {/* Itens e Sabores */}
                      <td className="px-3 py-4">
                        <div className="max-w-xs sm:max-w-sm">
                          <p
                            className="text-xs text-slate-200 font-medium line-clamp-1"
                            title={order.flavorsSummary || 'Sem descrição'}
                          >
                            {order.flavorsSummary || 'Sem descrição'}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                            <span>
                              {order.items.length}{' '}
                              {order.items.length === 1 ? 'item' : 'itens cadastrados'}
                            </span>
                            {order.customer_notes && (
                              <span className="rounded bg-amber-950/60 px-1 text-[10px] text-amber-300 border border-amber-800/50">
                                Com obs.
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Pagamento */}
                      <td className="px-3 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${paymentBadge.className}`}
                        >
                          <span>{paymentBadge.icon}</span>
                          <span>{paymentBadge.label}</span>
                        </span>
                      </td>

                      {/* Total (R$) */}
                      <td className="px-3 py-4 whitespace-nowrap text-right">
                        <span className="font-mono text-xs sm:text-sm font-black text-emerald-400">
                          {formatOrderCurrency(Number(order.total_amount || 0))}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-3 py-4 whitespace-nowrap text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${statusClass}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          <span>{statusLabel}</span>
                        </span>
                      </td>

                      {/* Ações */}
                      <td className="py-4 pl-3 pr-4 sm:pr-6 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Botão Ver Raio-X */}
                          <button
                            type="button"
                            onClick={() => handleOpenRayX(order)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200 shadow-sm transition-all hover:border-orange-500/50 hover:bg-orange-950/30 hover:text-orange-300 active:scale-95"
                            title="Abrir Raio-X detalhado do pedido"
                          >
                            <svg
                              className="h-3.5 w-3.5 text-orange-400"
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                            <span className="hidden sm:inline">Raio-X</span>
                          </button>

                          {/* Botão Reimprimir Comanda */}
                          <button
                            type="button"
                            onClick={() => handleReprint(order)}
                            className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition-all hover:bg-slate-700 hover:text-white active:scale-95"
                            title="Reimprimir comanda térmica deste pedido"
                          >
                            <svg
                              className="h-3.5 w-3.5"
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                              />
                            </svg>
                          </button>

                          {/* Botão Cancelar Pedido */}
                          {order.status !== 'canceled' &&
                            order.status !== 'completed' &&
                            order.status !== 'delivered' && (
                              <button
                                type="button"
                                onClick={() => handleCancel(order)}
                                className="inline-flex items-center justify-center rounded-xl border border-rose-900/40 bg-rose-950/30 p-1.5 text-rose-400 transition-all hover:border-rose-500/60 hover:bg-rose-900/60 hover:text-white active:scale-95"
                                title="Cancelar pedido com registro de auditoria"
                              >
                                <svg
                                  className="h-3.5 w-3.5"
                                  xmlns="http://www.w3.org/2000/svg"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                                  />
                                </svg>
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {/* Empty State */}
        {!isLoading && orders.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 sm:p-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-slate-800/80 border border-slate-700 text-3xl mb-4 shadow-inner">
              🔍
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Nenhum pedido encontrado
            </h3>
            <p className="mt-1 max-w-sm text-xs sm:text-sm text-slate-400">
              Não encontramos pedidos que correspondam aos filtros de busca ou período selecionado.
            </p>
            {onResetFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-orange-950/40 hover:from-orange-600 hover:to-amber-700 active:scale-95 transition-all"
              >
                <span>↺</span>
                <span>Limpar filtros e ver todos</span>
              </button>
            )}
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && totalOrders !== undefined && totalOrders > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/70 px-4 py-3 sm:px-6">
            <span className="text-xs text-slate-400">
              Exibindo <span className="font-bold text-white">{orders.length}</span> de{' '}
              <span className="font-bold text-white">{totalOrders}</span> pedidos
            </span>

            {totalPages > 1 && onPageChange && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                  disabled={currentPage <= 1}
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition-colors"
                >
                  Anterior
                </button>

                <span className="px-2 text-xs font-medium text-slate-400">
                  Página {currentPage} de {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage >= totalPages}
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition-colors"
                >
                  Próxima
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Built-in Raio-X Modal */}
      <OrderDetailsModal
        order={activeRayXOrder}
        isOpen={Boolean(activeRayXOrder)}
        onClose={() => setActiveRayXOrder(null)}
        tenantName={tenantName}
        onPrintTicket={(order) => {
          setActiveRayXOrder(null);
          setThermalPrintOrder(order);
        }}
        onCancelOrder={(order) => {
          setActiveRayXOrder(null);
          setCancelModalOrder(order);
        }}
      />

      {/* Built-in Thermal Print Modal */}
      <OrderThermalTicketModal
        order={thermalPrintOrder}
        tenantName={tenantName}
        isOpen={Boolean(thermalPrintOrder)}
        onClose={() => setThermalPrintOrder(null)}
      />

      {/* Built-in Cancel Order Security Modal */}
      <OrderCancelModal
        order={cancelModalOrder}
        isOpen={Boolean(cancelModalOrder)}
        onClose={() => setCancelModalOrder(null)}
        onOrderCanceled={(updatedOrder, reason) => {
          if (onOrderCanceled) {
            onOrderCanceled(updatedOrder, reason);
          }
        }}
      />
    </>
  );
}
