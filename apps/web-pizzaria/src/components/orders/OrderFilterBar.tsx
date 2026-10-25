'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { OrderStatus } from '@pizzaria/database';
import type { OrderFilters, OrderHistoryItem } from '../../lib/orders-history-service';
import { formatOrderDate } from '../../lib/orders-history-service';

export type PresetPeriod = 'today' | 'yesterday' | 'last7days' | 'thisMonth' | 'all' | 'custom';

export interface OrderFilterBarProps {
  filters: OrderFilters;
  onFilterChange: (filters: OrderFilters) => void;
  onResetFilters: () => void;
  onExportCsv?: () => void;
  ordersToExport?: OrderHistoryItem[];
  isLoading?: boolean;
  totalFiltered?: number;
}

/**
 * Calculates start and end ISO dates for predefined operational periods
 */
function getPresetDates(preset: PresetPeriod): { startDate?: string; endDate?: string } {
  const now = new Date();

  switch (preset) {
    case 'today': {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return { startDate: start.toISOString(), endDate: end.toISOString() };
    }
    case 'yesterday': {
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const start = new Date(
        yesterday.getFullYear(),
        yesterday.getMonth(),
        yesterday.getDate(),
        0,
        0,
        0,
        0,
      );
      const end = new Date(
        yesterday.getFullYear(),
        yesterday.getMonth(),
        yesterday.getDate(),
        23,
        59,
        59,
        999,
      );
      return { startDate: start.toISOString(), endDate: end.toISOString() };
    }
    case 'last7days': {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const start = new Date(
        sevenDaysAgo.getFullYear(),
        sevenDaysAgo.getMonth(),
        sevenDaysAgo.getDate(),
        0,
        0,
        0,
        0,
      );
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return { startDate: start.toISOString(), endDate: end.toISOString() };
    }
    case 'thisMonth': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      return { startDate: start.toISOString(), endDate: end.toISOString() };
    }
    case 'all':
    case 'custom':
    default:
      return { startDate: undefined, endDate: undefined };
  }
}

/**
 * Triggers a browser download of a clean, Excel-compatible UTF-8 CSV with BOM
 */
export function exportOrdersCsv(orders: OrderHistoryItem[], filename = 'pedidos_exportados.csv') {
  if (!orders || orders.length === 0) {
    alert('Nenhum pedido disponível para exportação com os filtros atuais.');
    return;
  }

  const headers = [
    'Número do Pedido',
    'Data e Hora',
    'Cliente',
    'Telefone',
    'Modalidade',
    'Status',
    'Método de Pagamento',
    'Status do Pagamento',
    'Total (R$)',
    'Taxa de Entrega (R$)',
    'Itens e Sabores',
    'Endereço de Entrega',
  ];

  const escapeCsv = (val: string | number | null | undefined): string => {
    if (val === null || val === undefined) return '""';
    const s = String(val).replace(/"/g, '""');
    return `"${s}"`;
  };

  const rows = orders.map((o) => {
    let addressStr = '';
    if (o.parsedAddress) {
      const a = o.parsedAddress;
      addressStr =
        `${a.street || ''}, ${a.number || ''} ${a.complement ? `(${a.complement})` : ''} - ${a.neighborhood || ''}, ${a.city || ''} ${a.postalCode ? `[${a.postalCode}]` : ''}`.trim();
    }

    const deliveryTypeLabel = o.deliveryType === 'delivery' ? 'Delivery' : 'Balcão / Retirada';

    return [
      escapeCsv(o.order_number),
      escapeCsv(formatOrderDate(o.created_at)),
      escapeCsv(o.customer_name || 'Consumidor'),
      escapeCsv(o.customer_phone || '-'),
      escapeCsv(deliveryTypeLabel),
      escapeCsv(o.status),
      escapeCsv(o.payment_method || 'Não Informado'),
      escapeCsv(o.payment_status || 'Não Informado'),
      escapeCsv(Number(o.total_amount || 0).toFixed(2)),
      escapeCsv(Number(o.delivery_fee || 0).toFixed(2)),
      escapeCsv(o.flavorsSummary || 'Sem descrição'),
      escapeCsv(addressStr || '-'),
    ].join(';');
  });

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function OrderFilterBar({
  filters,
  onFilterChange,
  onResetFilters,
  onExportCsv,
  ordersToExport,
  isLoading = false,
  totalFiltered,
}: OrderFilterBarProps) {
  // Local state for search text with debounce
  const [searchTerm, setSearchTerm] = useState<string>(filters.search || '');
  const [activePreset, setActivePreset] = useState<PresetPeriod>('all');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [showCustomDates, setShowCustomDates] = useState<boolean>(false);

  // Sync internal state when external filter changes
  useEffect(() => {
    if (filters.search !== undefined && filters.search !== searchTerm) {
      setSearchTerm(filters.search);
    }
  }, [filters.search]);

  // Debounced search trigger (350ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      if ((filters.search || '') !== searchTerm) {
        onFilterChange({
          ...filters,
          search: searchTerm.trim() || undefined,
          page: 1,
        });
      }
    }, 350);

    return () => clearTimeout(handler);
  }, [searchTerm, filters, onFilterChange]);

  const handleSelectPreset = useCallback(
    (preset: PresetPeriod) => {
      setActivePreset(preset);

      if (preset === 'custom') {
        setShowCustomDates(true);
        return;
      }

      setShowCustomDates(false);
      const { startDate, endDate } = getPresetDates(preset);
      onFilterChange({
        ...filters,
        startDate,
        endDate,
        page: 1,
      });
    },
    [filters, onFilterChange],
  );

  const handleApplyCustomDates = useCallback(() => {
    let startIso: string | undefined = undefined;
    let endIso: string | undefined = undefined;

    if (customStart) {
      startIso = new Date(`${customStart}T00:00:00.000`).toISOString();
    }
    if (customEnd) {
      endIso = new Date(`${customEnd}T23:59:59.999`).toISOString();
    }

    onFilterChange({
      ...filters,
      startDate: startIso,
      endDate: endIso,
      page: 1,
    });
  }, [customStart, customEnd, filters, onFilterChange]);

  const handleStatusClick = useCallback(
    (status: OrderStatus | 'all') => {
      onFilterChange({
        ...filters,
        status,
        page: 1,
      });
    },
    [filters, onFilterChange],
  );

  const handleDeliveryTypeClick = useCallback(
    (deliveryType: 'all' | 'delivery' | 'takeaway') => {
      onFilterChange({
        ...filters,
        deliveryType,
        page: 1,
      });
    },
    [filters, onFilterChange],
  );

  const handleClearFilters = useCallback(() => {
    setSearchTerm('');
    setActivePreset('all');
    setCustomStart('');
    setCustomEnd('');
    setShowCustomDates(false);
    onResetFilters();
  }, [onResetFilters]);

  const handleExport = useCallback(() => {
    if (onExportCsv) {
      onExportCsv();
    } else if (ordersToExport) {
      const dateStr = new Date().toISOString().slice(0, 10);
      exportOrdersCsv(ordersToExport, `relatorio_pedidos_${dateStr}.csv`);
    }
  }, [onExportCsv, ordersToExport]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.search) count++;
    if (filters.status && filters.status !== 'all') count++;
    if (filters.deliveryType && filters.deliveryType !== 'all') count++;
    if (filters.paymentMethod && filters.paymentMethod !== 'all') count++;
    if (filters.startDate || filters.endDate) count++;
    return count;
  }, [filters]);

  const currentStatus = filters.status || 'all';
  const currentDeliveryType = filters.deliveryType || 'all';

  return (
    <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/95 p-4 sm:p-5 shadow-xl backdrop-blur-md space-y-4">
      {/* Top Row: Search Input + Action Buttons */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        {/* Search Input with Debounce */}
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
            <svg
              className="h-4 w-4"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>

          <input
            id="order-search-input"
            data-testid="order-search-input"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por pedido #1042, cliente ou telefone... [F8]"
            className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-slate-100 placeholder-slate-500 shadow-inner transition-all focus:border-orange-500 focus:bg-slate-900/80 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />

          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-white"
              title="Limpar busca"
            >
              <svg
                className="h-4 w-4"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>

        {/* Action Controls: Limpar Filtros & Exportar CSV */}
        <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-300 transition-all hover:bg-slate-700 hover:text-white active:scale-95"
              title="Limpar todos os filtros ativos"
            >
              <svg
                className="h-3.5 w-3.5 text-rose-400"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
              <span>Limpar ({activeFiltersCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExport}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/40 bg-emerald-950/40 px-3.5 py-2 text-xs font-bold text-emerald-300 shadow-sm transition-all hover:bg-emerald-900/60 hover:text-emerald-200 active:scale-95 disabled:opacity-50"
            title="Exportar pedidos filtrados para planilha CSV (compatível com Excel)"
          >
            <svg
              className="h-3.5 w-3.5 text-emerald-400"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Middle Row: Period Filter Buttons & Custom Range */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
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
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          Período:
        </span>

        <button
          type="button"
          onClick={() => handleSelectPreset('all')}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
            activePreset === 'all' && !filters.startDate && !filters.endDate
              ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/30'
              : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          Todo Histórico
        </button>

        <button
          type="button"
          onClick={() => handleSelectPreset('today')}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
            activePreset === 'today'
              ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/30'
              : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          Hoje
        </button>

        <button
          type="button"
          onClick={() => handleSelectPreset('yesterday')}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
            activePreset === 'yesterday'
              ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/30'
              : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          Ontem
        </button>

        <button
          type="button"
          onClick={() => handleSelectPreset('last7days')}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
            activePreset === 'last7days'
              ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/30'
              : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          Últimos 7 dias
        </button>

        <button
          type="button"
          onClick={() => handleSelectPreset('thisMonth')}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
            activePreset === 'thisMonth'
              ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/30'
              : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          Este Mês
        </button>

        <button
          type="button"
          onClick={() => {
            setShowCustomDates((prev) => !prev);
            setActivePreset('custom');
          }}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 ${
            showCustomDates || activePreset === 'custom' || filters.startDate || filters.endDate
              ? 'border border-orange-500/50 bg-orange-950/30 text-orange-300'
              : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <span>Personalizado</span>
          <svg
            className={`h-3 w-3 transition-transform ${showCustomDates ? 'rotate-180' : ''}`}
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* Expandable Custom Date Inputs */}
      {showCustomDates && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 animate-fadeIn">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-400">De:</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-400">Até:</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleApplyCustomDates}
            disabled={!customStart && !customEnd}
            className="rounded-lg bg-orange-500 px-3 py-1 text-xs font-bold text-white shadow-sm hover:bg-orange-600 disabled:opacity-40"
          >
            Aplicar Datas
          </button>
        </div>
      )}

      {/* Bottom Row: Status Filter Pills + Modalidade Type Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">
            Status:
          </span>

          <button
            type="button"
            onClick={() => handleStatusClick('all')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
              currentStatus === 'all'
                ? 'bg-slate-200 text-slate-950 font-bold'
                : 'border border-slate-800 bg-slate-950/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            Todos
          </button>

          <button
            type="button"
            onClick={() => handleStatusClick('preparing')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 ${
              currentStatus === 'preparing'
                ? 'bg-orange-500 text-white font-bold shadow-sm shadow-orange-500/40'
                : 'border border-orange-900/40 bg-orange-950/30 text-orange-300 hover:bg-orange-950/60'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-pulse" />
            <span>Em Preparo</span>
          </button>

          <button
            type="button"
            onClick={() => handleStatusClick('in_transit')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 ${
              currentStatus === 'in_transit'
                ? 'bg-indigo-600 text-white font-bold shadow-sm shadow-indigo-600/40'
                : 'border border-indigo-900/40 bg-indigo-950/30 text-indigo-300 hover:bg-indigo-950/60'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
            <span>Em Trânsito</span>
          </button>

          <button
            type="button"
            onClick={() => handleStatusClick('completed')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 ${
              currentStatus === 'completed' || currentStatus === 'delivered'
                ? 'bg-emerald-600 text-white font-bold shadow-sm shadow-emerald-600/40'
                : 'border border-emerald-900/40 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>Concluído</span>
          </button>

          <button
            type="button"
            onClick={() => handleStatusClick('canceled')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 ${
              currentStatus === 'canceled'
                ? 'bg-rose-600 text-white font-bold shadow-sm shadow-rose-600/40'
                : 'border border-rose-900/40 bg-rose-950/30 text-rose-300 hover:bg-rose-950/60'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
            <span>Cancelado</span>
          </button>
        </div>

        {/* Modalidade (Tipo) Filter */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">
            Tipo:
          </span>

          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950/80 p-0.5">
            <button
              type="button"
              onClick={() => handleDeliveryTypeClick('all')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                currentDeliveryType === 'all'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos
            </button>

            <button
              type="button"
              onClick={() => handleDeliveryTypeClick('delivery')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 ${
                currentDeliveryType === 'delivery'
                  ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>🛵</span>
              <span>Delivery</span>
            </button>

            <button
              type="button"
              onClick={() => handleDeliveryTypeClick('takeaway')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 ${
                currentDeliveryType === 'takeaway'
                  ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>🛍️</span>
              <span>Balcão / Retirada</span>
            </button>
          </div>

          {totalFiltered !== undefined && (
            <span className="ml-2 hidden sm:inline-flex items-center rounded-lg bg-slate-800/90 border border-slate-700/60 px-2 py-0.5 text-[11px] font-medium text-slate-300">
              {totalFiltered} {totalFiltered === 1 ? 'pedido' : 'pedidos'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
