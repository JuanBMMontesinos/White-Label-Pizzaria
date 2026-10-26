'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { OperationalNav } from '@/components/OperationalNav';
import { useTenantSession } from '@/components/providers/TenantSessionProvider';
import { CustomerFormModal, CustomerDetailsModal } from '@/components/customers';
import type { TenantCustomer, CustomerSortBy, CustomerSortOrder } from '@/lib/customer-service';

type AddressFilterType = 'all' | 'with_address' | 'counter_only';

interface ToastNotice {
  type: 'success' | 'error' | 'info';
  message: string;
}

/**
 * Generates initial letters for customer avatar
 */
function getCustomerInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstWord = parts[0];
  if (!firstWord) return 'CL';
  if (parts.length === 1) return firstWord.slice(0, 2).toUpperCase();
  const lastWord = parts[parts.length - 1];
  const first = firstWord[0] || '';
  const last = (lastWord && lastWord[0]) || '';
  return `${first}${last}`.toUpperCase();
}

/**
 * Returns consistent Tailwind avatar gradient classes using an exhaustive switch
 * to prevent object-injection sinks.
 */
function getAvatarGradientClass(name: string): string {
  const charCode = name.charCodeAt(0) || 0;
  const mod = charCode % 5;
  switch (mod) {
    case 0:
      return 'from-orange-500 to-amber-600 text-white';
    case 1:
      return 'from-rose-500 to-red-600 text-white';
    case 2:
      return 'from-violet-500 to-purple-600 text-white';
    case 3:
      return 'from-sky-500 to-blue-600 text-white';
    case 4:
    default:
      return 'from-emerald-500 to-teal-600 text-white';
  }
}

/**
 * Generates direct WhatsApp Web link with customized greeting
 */
function getWhatsAppLink(
  phone: string | null | undefined,
  customerName: string,
  pizzeriaName: string,
): string {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (digits.length >= 10 && !digits.startsWith('55')) {
    digits = `55${digits}`;
  }
  const greeting = customerName
    ? `Olá ${customerName}, tudo bem? Aqui é da ${pizzeriaName}!`
    : `Olá, tudo bem? Aqui é da ${pizzeriaName}!`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`;
}

/**
 * Formats ISO date into readable Brazilian format
 */
function formatDateBR(isoString: string | null | undefined): string {
  if (!isoString) return 'Data não informada';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Data não informada';
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return 'Data não informada';
  }
}

export default function ClientesPage() {
  const router = useRouter();
  const { tenant, hasPermission } = useTenantSession();

  // Modal active states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<TenantCustomer | null>(null);

  // Search & Filter state
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedNeighborhood, setSelectedNeighborhood] = useState('all');
  const [addressFilter, setAddressFilter] = useState<AddressFilterType>('all');
  const [sortBy, setSortBy] = useState<CustomerSortBy>('created_at');
  const [sortOrder, setSortOrder] = useState<CustomerSortOrder>('desc');
  const [currentPage, setCurrentPage] = useState(1);

  // Data fetching state
  const [customers, setCustomers] = useState<TenantCustomer[]>([]);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [knownNeighborhoods, setKnownNeighborhoods] = useState<string[]>([]);
  const [toastNotice, setToastNotice] = useState<ToastNotice | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 300ms Search Debounce
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setCurrentPage(1);
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchInput]);

  // Load customers from API
  const loadCustomers = useCallback(async () => {
    if (!tenant?.id) return;
    setIsLoading(true);

    try {
      const params = new URLSearchParams();
      params.set('tenantId', tenant.id);
      params.set('page', String(currentPage));
      params.set('limit', '25');

      if (debouncedSearch) {
        params.set('search', debouncedSearch);
      }

      if (selectedNeighborhood && selectedNeighborhood !== 'all') {
        params.set('neighborhood', selectedNeighborhood);
      }

      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);

      const response = await fetch(`/api/v1/customers?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        const errorJson = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errorJson.error || 'Falha ao buscar base de clientes.');
      }

      const json = (await response.json()) as {
        success?: boolean;
        data?: TenantCustomer[];
        pagination?: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      };

      if (json.success && json.data) {
        setCustomers(json.data);
        setTotalCustomers(json.pagination?.total ?? json.data.length);
        setTotalPages(json.pagination?.totalPages ?? 1);

        // Dynamically collect discovered neighborhoods
        const discovered = new Set<string>();
        json.data.forEach((c) => {
          if (c.neighborhood && c.neighborhood.trim().length > 0) {
            discovered.add(c.neighborhood.trim());
          }
        });
        setKnownNeighborhoods((prev) => {
          const union = new Set([...prev, ...Array.from(discovered)]);
          return Array.from(union).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        });
      }
    } catch (err) {
      console.error('Erro ao carregar lista de clientes:', err);
      setToastNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erro ao carregar clientes.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [tenant?.id, currentPage, debouncedSearch, selectedNeighborhood, sortBy, sortOrder]);

  // Trigger reload on filter/tenant changes
  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // In-memory address filter (Com endereço completo vs Apenas balcão/telefone)
  const displayedCustomers = useMemo(() => {
    if (addressFilter === 'all') return customers;
    if (addressFilter === 'with_address') {
      return customers.filter((c) => Boolean(c.street && c.street.trim().length > 0));
    }
    // 'counter_only'
    return customers.filter((c) => !c.street || c.street.trim().length === 0);
  }, [customers, addressFilter]);

  // Derived metrics for Header
  const activeMetrics = useMemo(() => {
    const withOrders = customers.filter((c) => (c.totalOrders || 0) > 0).length;
    return {
      total: totalCustomers,
      withOrders,
      neighborhoodsCount: knownNeighborhoods.length,
    };
  }, [customers, totalCustomers, knownNeighborhoods]);

  // Open creation modal
  const handleOpenCreateModal = () => {
    if (!hasPermission('customers.create')) {
      setToastNotice({
        type: 'error',
        message:
          'Acesso negado: seu usuário não possui permissão para cadastrar novos clientes (customers.create).',
      });
      return;
    }
    setSelectedCustomer(null);
    setIsFormModalOpen(true);
  };

  // Open edit modal
  const handleOpenEditModal = (customer: TenantCustomer, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!hasPermission('customers.edit')) {
      setToastNotice({
        type: 'error',
        message:
          'Acesso negado: seu usuário não possui permissão para editar dados de clientes (customers.edit).',
      });
      return;
    }
    setSelectedCustomer(customer);
    setIsFormModalOpen(true);
  };

  // Open details modal
  const handleOpenDetailsModal = (customer: TenantCustomer, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedCustomer(customer);
    setIsDetailsModalOpen(true);
  };

  // Launch order directly into PDV Balcão
  const handleStartPdvOrder = (customer: TenantCustomer, e?: React.MouseEvent) => {
    e?.stopPropagation();

    // Cache customer in sessionStorage for instant hydration in the PDV screen
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(
          'pdv_prefill_customer',
          JSON.stringify({
            id: customer.id,
            name: customer.fullName,
            phone: customer.phone,
            address: {
              street: customer.street || '',
              number: customer.number || '',
              complement: customer.complement || '',
              neighborhood: customer.neighborhood || '',
              city: customer.city || 'São Paulo',
              postalCode: customer.cep || '',
            },
          }),
        );
      } catch (err) {
        console.warn('Erro ao salvar cliente no sessionStorage:', err);
      }
    }

    const params = new URLSearchParams();
    if (customer.id) params.set('customerId', customer.id);
    if (customer.phone) params.set('phone', customer.phone);
    if (customer.fullName) params.set('name', customer.fullName);
    router.push(`/caixa/pdv?${params.toString()}`);
  };

  // Copy User ID
  const handleCopyUserId = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(id);
      }
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  // Reset filters
  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedNeighborhood('all');
    setAddressFilter('all');
    setSortBy('created_at');
    setSortOrder('desc');
    setCurrentPage(1);
  };

  const isFiltered =
    Boolean(debouncedSearch) ||
    selectedNeighborhood !== 'all' ||
    addressFilter !== 'all' ||
    sortBy !== 'created_at';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Universal Operational Navigation Bar */}
      <OperationalNav currentTenantId={tenant.id} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800/80 pb-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 px-3 py-1 text-xs font-bold text-orange-400">
                <span className="material-symbols-outlined text-sm">groups</span>
                Base de Clientes
              </span>
              <span className="text-xs text-slate-600">•</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 border border-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: tenant.primaryColor || '#C1121F' }}
                />
                {tenant.name}
              </span>
              <span className="text-xs text-slate-500">({tenant.badge})</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
              Base de Clientes da Unidade
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
              Diretório unificado de clientes da pizzaria. Consulte histórico de consumo, dispare
              atendimento no WhatsApp Web e inicie vendas instantâneas no PDV Balcão.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleOpenCreateModal}
              id="btn-novo-cliente"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white px-4 py-2.5 text-sm font-bold shadow-lg shadow-orange-500/20 active:scale-95 transition-all cursor-pointer border border-orange-400/30"
            >
              <span className="material-symbols-outlined text-lg">person_add</span>
              <span>+ Novo Cliente</span>
            </button>

            <button
              type="button"
              onClick={() => loadCustomers()}
              disabled={isLoading}
              title="Recarregar lista"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 hover:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:text-white transition-all active:scale-95 disabled:opacity-50"
            >
              <span
                className={`material-symbols-outlined text-base ${isLoading ? 'animate-spin' : ''}`}
              >
                sync
              </span>
              <span className="hidden sm:inline">Atualizar</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert Toast */}
        {toastNotice && (
          <div
            className={`rounded-2xl border p-4 text-xs font-semibold flex items-center justify-between gap-3 shadow-lg transition-all animate-in fade-in slide-in-from-top-2 ${
              toastNotice.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200'
                : toastNotice.type === 'info'
                  ? 'border-sky-500/40 bg-sky-950/60 text-sky-200'
                  : 'border-rose-500/40 bg-rose-950/60 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-base">
                {toastNotice.type === 'success'
                  ? 'check_circle'
                  : toastNotice.type === 'info'
                    ? 'info'
                    : 'error'}
              </span>
              <span>{toastNotice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastNotice(null)}
              className="text-slate-400 hover:text-white"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        )}

        {/* KPI Mini-cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
              <span className="material-symbols-outlined">contacts</span>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Total de Clientes
              </p>
              <p className="text-xl font-black text-white">{activeMetrics.total}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <span className="material-symbols-outlined">shopping_cart_checkout</span>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Com Pedidos
              </p>
              <p className="text-xl font-black text-white">{activeMetrics.withOrders}</p>
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <span className="material-symbols-outlined">location_city</span>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Bairros Atendidos
              </p>
              <p className="text-xl font-black text-white">{activeMetrics.neighborhoodsCount}</p>
            </div>
          </div>
        </div>

        {/* Search Bar & Quick Filters Section */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 space-y-4 shadow-sm backdrop-blur-sm">
          {/* Main Search Input with 300ms Debounce */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <span className="material-symbols-outlined text-lg">search</span>
            </div>
            <input
              type="text"
              id="input-busca-clientes"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Pesquise por WhatsApp (com DDD), Nome ou E-mail do cliente..."
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-700/80 bg-slate-950/70 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                title="Limpar busca"
              >
                <span className="material-symbols-outlined text-base">cancel</span>
              </button>
            )}
          </div>

          {/* Quick Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1 border-t border-slate-800/60">
            {/* Address Type Toggle Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 font-medium mr-1 flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">filter_alt</span>
                Tipo:
              </span>
              <button
                type="button"
                onClick={() => setAddressFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  addressFilter === 'all'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setAddressFilter('with_address')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  addressFilter === 'with_address'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Com endereço completo
              </button>
              <button
                type="button"
                onClick={() => setAddressFilter('counter_only')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  addressFilter === 'counter_only'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Apenas balcão / tel
              </button>
            </div>

            {/* Dropdowns: Bairro & Ordenação */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Neighborhood Selector */}
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="select-bairro"
                  className="text-slate-400 font-medium whitespace-nowrap"
                >
                  Bairro:
                </label>
                <select
                  id="select-bairro"
                  value={selectedNeighborhood}
                  onChange={(e) => {
                    setSelectedNeighborhood(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                >
                  <option value="all">Todos os Bairros</option>
                  {knownNeighborhoods.map((nb) => (
                    <option key={nb} value={nb}>
                      {nb}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sorting Selector */}
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="select-ordenacao"
                  className="text-slate-400 font-medium whitespace-nowrap"
                >
                  Ordem:
                </label>
                <select
                  id="select-ordenacao"
                  value={`${sortBy}_${sortOrder}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    switch (val) {
                      case 'full_name_asc':
                        setSortBy('full_name');
                        setSortOrder('asc');
                        break;
                      case 'total_orders_desc':
                        setSortBy('total_orders');
                        setSortOrder('desc');
                        break;
                      case 'created_at_desc':
                      default:
                        setSortBy('created_at');
                        setSortOrder('desc');
                        break;
                    }
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                >
                  <option value="created_at_desc">Mais recentes</option>
                  <option value="full_name_asc">Alfabética (A-Z)</option>
                  <option value="total_orders_desc">Maior volume de pedidos</option>
                </select>
              </div>

              {/* Reset Filters button if active */}
              {isFiltered && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-all text-xs"
                  title="Limpar todos os filtros"
                >
                  <span className="material-symbols-outlined text-sm">clear_all</span>
                  <span>Limpar</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Content Section: Skeletons, Empty States, Table (Desktop) & Cards (Mobile) */}
        {isLoading ? (
          /* Skeletons Loading State */
          <div className="space-y-4">
            {/* Desktop Table Skeleton */}
            <div className="hidden md:block rounded-2xl border border-slate-800/80 bg-slate-900/40 overflow-hidden p-4">
              <div className="space-y-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-4 py-3 border-b border-slate-800/40 animate-pulse"
                  >
                    <div className="flex items-center gap-3 w-1/3">
                      <div className="w-10 h-10 rounded-full bg-slate-800" />
                      <div className="space-y-2 flex-1">
                        <div className="h-4 bg-slate-800 rounded w-3/4" />
                        <div className="h-3 bg-slate-800/60 rounded w-1/2" />
                      </div>
                    </div>
                    <div className="w-1/4 space-y-2">
                      <div className="h-3.5 bg-slate-800 rounded w-2/3" />
                      <div className="h-3 bg-slate-800/60 rounded w-1/3" />
                    </div>
                    <div className="w-1/5 space-y-2">
                      <div className="h-3.5 bg-slate-800 rounded w-4/5" />
                      <div className="h-3 bg-slate-800/60 rounded w-1/2" />
                    </div>
                    <div className="flex gap-2">
                      <div className="w-8 h-8 rounded-lg bg-slate-800" />
                      <div className="w-8 h-8 rounded-lg bg-slate-800" />
                      <div className="w-24 h-8 rounded-lg bg-slate-800" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mobile Cards Skeleton */}
            <div className="md:hidden space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 space-y-3 animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-slate-800" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-slate-800 rounded w-3/5" />
                      <div className="h-3 bg-slate-800/60 rounded w-2/5" />
                    </div>
                  </div>
                  <div className="h-8 bg-slate-800/40 rounded-xl" />
                  <div className="h-9 bg-slate-800 rounded-xl" />
                </div>
              ))}
            </div>
          </div>
        ) : displayedCustomers.length === 0 ? (
          /* Empty States */
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-8 sm:p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/20 text-orange-400 mx-auto flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl">
                {isFiltered ? 'search_off' : 'person_add'}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">
                {isFiltered
                  ? 'Nenhum cliente encontrado com os filtros aplicados'
                  : 'Nenhum cliente cadastrado nesta unidade'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                {isFiltered
                  ? 'Tente ajustar ou limpar o termo de busca e filtros para encontrar o que procura.'
                  : 'Cadastre o primeiro cliente da pizzaria para gerenciar contatos, agilizar pedidos no PDV e manter histórico de entregas.'}
              </p>
            </div>

            <div className="pt-2 flex justify-center gap-3">
              {isFiltered ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">filter_alt_off</span>
                  <span>Limpar Filtros</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold shadow-lg shadow-orange-500/20 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">person_add</span>
                  <span>Cadastrar Primeiro Cliente</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Data Results Display */
          <div className="space-y-4">
            {/* Desktop Table View */}
            <div className="hidden md:block rounded-2xl border border-slate-800/80 bg-slate-900/60 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/80 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-3.5 px-4">Cliente</th>
                      <th className="py-3.5 px-4">WhatsApp / Contato</th>
                      <th className="py-3.5 px-4">Endereço Resumido</th>
                      <th className="py-3.5 px-4">Histórico</th>
                      <th className="py-3.5 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {displayedCustomers.map((c) => {
                      const waUrl = getWhatsAppLink(c.phone, c.fullName, tenant.name);
                      const isCopied = copiedId === (c.userId || c.id);

                      return (
                        <tr
                          key={c.id}
                          onClick={() => handleOpenDetailsModal(c)}
                          className="hover:bg-slate-800/40 transition-colors cursor-pointer group"
                        >
                          {/* Avatar, Full Name & User ID Badge */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-10 h-10 rounded-full bg-gradient-to-br ${getAvatarGradientClass(
                                  c.fullName,
                                )} flex items-center justify-center font-bold text-xs shadow-inner shrink-0`}
                              >
                                {getCustomerInitials(c.fullName)}
                              </div>
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-white text-sm truncate group-hover:text-orange-400 transition-colors">
                                    {c.fullName}
                                  </span>
                                  {c.totalOrders >= 5 && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                                      ⭐ VIP
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => handleCopyUserId(c.userId || c.id, e)}
                                    title="Clique para copiar o User ID"
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800/90 hover:bg-slate-700 text-[10px] font-mono text-slate-300 border border-slate-700/60 transition-colors"
                                  >
                                    <span className="material-symbols-outlined text-[11px] text-slate-400">
                                      {isCopied ? 'done' : 'content_copy'}
                                    </span>
                                    <span>
                                      {isCopied
                                        ? 'Copiado!'
                                        : `usr-${(c.userId || c.id).slice(0, 8)}`}
                                    </span>
                                  </button>
                                  {c.email && (
                                    <span className="text-slate-400 text-[11px] truncate max-w-[180px]">
                                      {c.email}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* WhatsApp / Phone */}
                          <td className="py-3.5 px-4">
                            {c.phone ? (
                              <div className="flex flex-col gap-1 items-start">
                                <span className="font-mono text-slate-200 font-semibold text-xs">
                                  {c.phone}
                                </span>
                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-950/60 border border-emerald-700/60 hover:bg-emerald-900/80 px-2 py-0.5 text-[11px] font-bold text-emerald-300 transition-all active:scale-95 shadow-sm"
                                    title="Chamar no WhatsApp Web"
                                  >
                                    <span className="material-symbols-outlined text-xs">chat</span>
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-500 italic text-[11px]">
                                Sem telefone
                              </span>
                            )}
                          </td>

                          {/* Address Summary */}
                          <td className="py-3.5 px-4">
                            {c.street ? (
                              <div className="space-y-0.5">
                                <p className="text-slate-200 font-medium truncate max-w-[200px]">
                                  {c.street}
                                  {c.number ? `, ${c.number}` : ''}
                                </p>
                                <p className="text-slate-400 text-[11px]">
                                  {c.neighborhood || 'Bairro ñ inf.'} • {c.city || 'São Paulo'}
                                </p>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 border border-slate-700 px-2 py-0.5 text-[10px] text-slate-400">
                                <span className="material-symbols-outlined text-xs">store</span>
                                Apenas Balcão
                              </span>
                            )}
                          </td>

                          {/* Order History Metrics */}
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                                <span className="text-orange-400 font-bold">{c.totalOrders}</span>
                                <span>{c.totalOrders === 1 ? 'pedido' : 'pedidos'}</span>
                              </div>
                              <p className="text-slate-500 text-[10px]">
                                {c.lastOrderDate
                                  ? `Último: ${formatDateBR(c.lastOrderDate)}`
                                  : `Cadastrado: ${formatDateBR(c.createdAt)}`}
                              </p>
                            </div>
                          </td>

                          {/* Action Buttons */}
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Details button */}
                              <button
                                type="button"
                                onClick={(e) => handleOpenDetailsModal(c, e)}
                                title="Ver ficha e pedidos"
                                className="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
                              >
                                <span className="material-symbols-outlined text-base">
                                  visibility
                                </span>
                              </button>

                              {/* Edit button */}
                              <button
                                type="button"
                                onClick={(e) => handleOpenEditModal(c, e)}
                                title="Editar dados"
                                className="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
                              >
                                <span className="material-symbols-outlined text-base">edit</span>
                              </button>

                              {/* Launch Order in PDV */}
                              <button
                                type="button"
                                onClick={(e) => handleStartPdvOrder(c, e)}
                                title="Iniciar Pedido no PDV Balcão"
                                className="inline-flex items-center gap-1 rounded-lg bg-orange-500 hover:bg-orange-600 active:scale-95 text-white px-2.5 py-1.5 font-bold text-[11px] shadow-sm transition-all"
                              >
                                <span className="material-symbols-outlined text-sm">
                                  point_of_sale
                                </span>
                                <span>PDV</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Cards View */}
            <div className="md:hidden space-y-3">
              {displayedCustomers.map((c) => {
                const waUrl = getWhatsAppLink(c.phone, c.fullName, tenant.name);
                const isCopied = copiedId === (c.userId || c.id);

                return (
                  <div
                    key={c.id}
                    onClick={() => handleOpenDetailsModal(c)}
                    className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-4 space-y-3.5 shadow-sm active:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    {/* Top Row: Avatar, Name & VIP */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-11 rounded-full bg-gradient-to-br ${getAvatarGradientClass(
                            c.fullName,
                          )} flex items-center justify-center font-bold text-sm shadow-inner shrink-0`}
                        >
                          {getCustomerInitials(c.fullName)}
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <h4 className="font-bold text-white text-sm truncate">{c.fullName}</h4>
                          <button
                            type="button"
                            onClick={(e) => handleCopyUserId(c.userId || c.id, e)}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300 border border-slate-700/60"
                          >
                            <span className="material-symbols-outlined text-[10px] text-slate-400">
                              {isCopied ? 'done' : 'content_copy'}
                            </span>
                            <span>
                              {isCopied ? 'Copiado!' : `usr-${(c.userId || c.id).slice(0, 8)}`}
                            </span>
                          </button>
                        </div>
                      </div>

                      {c.totalOrders >= 5 && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                          ⭐ VIP
                        </span>
                      )}
                    </div>

                    {/* Middle: Phone & WhatsApp & Address */}
                    <div className="rounded-xl bg-slate-950/60 p-3 space-y-2 text-xs border border-slate-800/60">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-200 font-semibold">
                          {c.phone || 'Sem telefone'}
                        </span>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-950/80 border border-emerald-700/80 px-2 py-1 text-[11px] font-bold text-emerald-300 active:scale-95"
                          >
                            <span className="material-symbols-outlined text-xs">chat</span>
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>

                      <div className="border-t border-slate-800/80 pt-2 flex items-start gap-1.5 text-slate-400">
                        <span className="material-symbols-outlined text-sm text-slate-500 shrink-0 mt-0.5">
                          {c.street ? 'location_on' : 'storefront'}
                        </span>
                        <span className="text-[11px] leading-tight">
                          {c.street
                            ? `${c.street}${c.number ? `, ${c.number}` : ''} • ${
                                c.neighborhood || 'Bairro ñ inf.'
                              } • ${c.city || 'São Paulo'}`
                            : 'Apenas Balcão (sem endereço delivery)'}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Row: Metrics & Actions */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="text-[11px] text-slate-400">
                        <span className="font-bold text-orange-400">{c.totalOrders}</span>{' '}
                        {c.totalOrders === 1 ? 'pedido' : 'pedidos'}
                        <span className="mx-1">•</span>
                        <span className="text-slate-500">
                          {c.lastOrderDate
                            ? formatDateBR(c.lastOrderDate)
                            : formatDateBR(c.createdAt)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => handleOpenEditModal(c, e)}
                          title="Editar"
                          className="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 active:bg-slate-700"
                        >
                          <span className="material-symbols-outlined text-base">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleStartPdvOrder(c, e)}
                          className="inline-flex items-center gap-1 rounded-lg bg-orange-500 active:bg-orange-600 text-white px-2.5 py-1.5 font-bold text-xs shadow-sm"
                        >
                          <span className="material-symbols-outlined text-sm">point_of_sale</span>
                          <span>PDV</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between gap-2 pt-2 text-xs text-slate-400">
                <p>
                  Mostrando{' '}
                  <span className="font-bold text-slate-200">{displayedCustomers.length}</span> de{' '}
                  <span className="font-bold text-slate-200">{totalCustomers}</span> clientes
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1 || isLoading}
                    className="px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 font-semibold text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
                  >
                    Anterior
                  </button>
                  <span className="font-bold text-slate-200">
                    Página {currentPage} de {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages || isLoading}
                    className="px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 font-semibold text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
                  >
                    Próxima
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal: Inclusão Manual / Edição de Cliente */}
      <CustomerFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setSelectedCustomer(null);
        }}
        customer={selectedCustomer}
        tenantId={tenant.id}
        onSuccess={(saved) => {
          setIsFormModalOpen(false);
          setSelectedCustomer(null);
          setToastNotice({
            type: 'success',
            message: `Cliente ${saved.fullName} salvo com sucesso!`,
          });
          loadCustomers();
        }}
      />

      {/* Modal: Detalhes, Histórico & Ações de Cliente */}
      <CustomerDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedCustomer(null);
        }}
        customer={selectedCustomer}
        customerId={selectedCustomer?.id || null}
        tenantId={tenant.id}
        onEdit={(customerToEdit) => {
          if (!hasPermission('customers.edit')) {
            setToastNotice({
              type: 'error',
              message:
                'Acesso negado: seu usuário não possui permissão para editar dados de clientes (customers.edit).',
            });
            return;
          }
          setIsDetailsModalOpen(false);
          setSelectedCustomer(customerToEdit);
          setIsFormModalOpen(true);
        }}
        onOrderNow={(customerToOrder) => {
          setIsDetailsModalOpen(false);
          handleStartPdvOrder(customerToOrder);
        }}
      />
    </div>
  );
}
