'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { TenantCustomer, CustomerOrderSummary, CustomerDetails } from '@/lib/customer-service';

export interface CustomerDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer?: TenantCustomer | null;
  customerId?: string | null;
  tenantId?: string;
  onEdit?: (customer: TenantCustomer) => void;
  onOrderNow?: (customer: TenantCustomer) => void;
}

/**
 * Maps order status to accessible labels, icons, and tailwind color classes
 * using an exhaustive switch to avoid object-injection sinks.
 */
export function getOrderStatusBadge(status: string | null | undefined): {
  label: string;
  className: string;
  icon: string;
} {
  switch (status) {
    case 'pending_payment':
      return {
        label: 'Aguardando Pagamento',
        className: 'bg-amber-950/60 text-amber-300 border border-amber-800/60',
        icon: 'pending',
      };
    case 'received':
      return {
        label: 'Recebido',
        className: 'bg-sky-950/60 text-sky-300 border border-sky-800/60',
        icon: 'inbox',
      };
    case 'confirmed':
      return {
        label: 'Confirmado',
        className: 'bg-blue-950/60 text-blue-300 border border-blue-800/60',
        icon: 'verified',
      };
    case 'preparing':
      return {
        label: 'Em Preparo',
        className: 'bg-orange-950/60 text-orange-300 border border-orange-800/60',
        icon: 'soup_kitchen',
      };
    case 'ready_for_pickup':
      return {
        label: 'Pronto p/ Retirada',
        className: 'bg-purple-950/60 text-purple-300 border border-purple-800/60',
        icon: 'shopping_bag',
      };
    case 'in_transit':
      return {
        label: 'Em Rota de Entrega',
        className: 'bg-indigo-950/60 text-indigo-300 border border-indigo-800/60',
        icon: 'two_wheeler',
      };
    case 'delivered':
    case 'completed':
      return {
        label: 'Entregue',
        className: 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60',
        icon: 'check_circle',
      };
    case 'canceled':
      return {
        label: 'Cancelado',
        className: 'bg-rose-950/60 text-rose-300 border border-rose-800/60',
        icon: 'cancel',
      };
    default:
      return {
        label: status || 'Desconhecido',
        className: 'bg-slate-800 text-slate-300 border border-slate-700',
        icon: 'help_outline',
      };
  }
}

/**
 * Builds direct WhatsApp URL with country code prefix +55
 */
export function buildWhatsAppLink(phone: string | null | undefined, customerName?: string): string {
  if (!phone) return '#';
  let digits = phone.replace(/\D/g, '');
  if (digits.length >= 10 && !digits.startsWith('55')) {
    digits = `55${digits}`;
  }
  const greeting = customerName
    ? `Olá ${customerName}, tudo bem? Aqui é da Pizzaria!`
    : 'Olá, tudo bem? Aqui é da Pizzaria!';
  return `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`;
}

/**
 * Formats currency values in Brazilian Real (BRL)
 */
export function formatCurrencyBRL(value: number | null | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return 'R$ 0,00';
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

/**
 * Formats ISO date into readable Brazilian format
 */
export function formatDateTimeBR(isoString: string | null | undefined): string {
  if (!isoString) return 'Data não informada';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Data inválida';
    return date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Data inválida';
  }
}

export function CustomerDetailsModal({
  isOpen,
  onClose,
  customer: initialCustomer,
  customerId: initialCustomerId,
  tenantId,
  onEdit,
  onOrderNow,
}: CustomerDetailsModalProps) {
  const router = useRouter();

  const [activeCustomer, setActiveCustomer] = useState<TenantCustomer | null>(
    initialCustomer || null,
  );
  const [orders, setOrders] = useState<CustomerOrderSummary[]>([]);
  const [totalOrdersCount, setTotalOrdersCount] = useState<number>(0);
  const [totalSpent, setTotalSpent] = useState<number>(0);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [copiedUserId, setCopiedUserId] = useState(false);

  const resolvedCustomerId = initialCustomer?.id || initialCustomerId;

  const loadCustomerDetails = useCallback(
    async (id: string) => {
      setIsLoadingDetails(true);
      setFetchError(null);

      try {
        const queryParams = new URLSearchParams();
        if (tenantId) queryParams.set('tenantId', tenantId);

        const url = `/api/v1/customers/${encodeURIComponent(id)}${
          queryParams.toString() ? `?${queryParams.toString()}` : ''
        }`;

        const res = await fetch(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || `Erro ao carregar detalhes (status ${res.status}).`);
        }

        const json = (await res.json()) as {
          success?: boolean;
          data?: CustomerDetails;
        };

        if (json.data) {
          setActiveCustomer(json.data.customer);
          setOrders(json.data.orders || []);
          setTotalOrdersCount(json.data.totalOrdersCount || 0);
          setTotalSpent(json.data.totalSpent || 0);
        }
      } catch (err) {
        console.error('[CustomerDetailsModal] Erro ao carregar detalhes:', err);
        setFetchError(
          err instanceof Error ? err.message : 'Falha ao buscar dados completos do cliente.',
        );
      } finally {
        setIsLoadingDetails(false);
      }
    },
    [tenantId],
  );

  useEffect(() => {
    if (!isOpen) {
      setCopiedUserId(false);
      setFetchError(null);
      return;
    }

    if (initialCustomer) {
      setActiveCustomer(initialCustomer);
      setTotalOrdersCount(initialCustomer.totalOrders || 0);
    }

    if (resolvedCustomerId) {
      loadCustomerDetails(resolvedCustomerId);
    }
  }, [isOpen, resolvedCustomerId, initialCustomer, loadCustomerDetails]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Handle Copy user_id to clipboard
  const handleCopyUserId = async () => {
    const idToCopy = activeCustomer?.userId || activeCustomer?.id;
    if (!idToCopy) return;

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(idToCopy);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = idToCopy;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopiedUserId(true);
      setTimeout(() => setCopiedUserId(false), 2200);
    } catch (err) {
      console.warn('Erro ao copiar identificador:', err);
    }
  };

  // Handle "Lançar Pedido Balcão" redirecting to PDV
  const handleLaunchPdvOrder = () => {
    if (!activeCustomer) return;

    // Cache customer in sessionStorage for instant hydration in the PDV screen
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(
          'pdv_prefill_customer',
          JSON.stringify({
            id: activeCustomer.id,
            name: activeCustomer.fullName,
            phone: activeCustomer.phone,
            address: {
              street: activeCustomer.street || '',
              number: activeCustomer.number || '',
              complement: activeCustomer.complement || '',
              neighborhood: activeCustomer.neighborhood || '',
              city: activeCustomer.city || 'São Paulo',
              postalCode: activeCustomer.cep || '',
            },
          }),
        );
      } catch (e) {
        console.warn('Falha ao salvar cache temporário de cliente para PDV:', e);
      }
    }

    if (onOrderNow) {
      onOrderNow(activeCustomer);
    } else {
      const params = new URLSearchParams();
      if (activeCustomer.id) params.set('customerId', activeCustomer.id);
      if (activeCustomer.phone) params.set('phone', activeCustomer.phone);
      if (activeCustomer.fullName) params.set('name', activeCustomer.fullName);
      router.push(`/caixa/pdv?${params.toString()}`);
    }

    onClose();
  };

  const handleEditClick = () => {
    if (!activeCustomer) return;
    if (onEdit) {
      onEdit(activeCustomer);
    }
    onClose();
  };

  if (!isOpen) return null;

  const effectiveCustomer = activeCustomer || initialCustomer;
  const whatsappUrl = buildWhatsAppLink(effectiveCustomer?.phone, effectiveCustomer?.fullName);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-details-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header with Avatar & Identity */}
        <div className="relative p-6 bg-gradient-to-br from-slate-900 via-slate-950 to-orange-950/30 border-b border-slate-800">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              {/* Customer Avatar Circle */}
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-500/20 text-white font-black text-2xl shrink-0">
                {effectiveCustomer?.fullName ? (
                  effectiveCustomer.fullName.charAt(0).toUpperCase()
                ) : (
                  <span className="material-symbols-outlined text-3xl">person</span>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    id="customer-details-modal-title"
                    className="text-xl sm:text-2xl font-black text-white tracking-tight"
                  >
                    {effectiveCustomer?.fullName || 'Cliente sem nome'}
                  </h2>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    Ativo na Unidade
                  </span>
                </div>

                {/* Subtitle / User ID pill with copy trigger */}
                <div className="flex items-center gap-2 mt-2 flex-wrap text-xs">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-300">
                    <span className="material-symbols-outlined text-sm text-amber-400">key</span>
                    <span className="text-[11px] text-slate-400">user_id:</span>
                    <span className="font-mono text-[11px] text-slate-200 font-semibold select-all">
                      {effectiveCustomer?.userId || effectiveCustomer?.id || '---'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUserId}
                      className="ml-1 text-slate-400 hover:text-white transition-colors flex items-center gap-1"
                      title="Copiar ID do usuário"
                    >
                      <span className="material-symbols-outlined text-sm">
                        {copiedUserId ? 'check' : 'content_copy'}
                      </span>
                      {copiedUserId && (
                        <span className="text-[10px] text-emerald-400 font-bold">Copiado!</span>
                      )}
                    </button>
                  </div>

                  {effectiveCustomer?.createdAt && (
                    <span className="text-slate-400 text-xs flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm text-slate-500">
                        calendar_today
                      </span>
                      Cliente desde {formatDateTimeBR(effectiveCustomer.createdAt)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors shadow-sm shrink-0"
              aria-label="Fechar ficha do cliente"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {fetchError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                <span>{fetchError}</span>
              </div>
              {resolvedCustomerId && (
                <button
                  type="button"
                  onClick={() => loadCustomerDetails(resolvedCustomerId)}
                  className="font-bold underline hover:text-white"
                >
                  Tentar novamente
                </button>
              )}
            </div>
          )}

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Total de Pedidos
              </span>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-orange-400 text-lg">
                  receipt_long
                </span>
                <span className="text-lg font-black text-white font-mono">{totalOrdersCount}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Total Gasto
              </span>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-emerald-400 text-lg">payments</span>
                <span className="text-lg font-black text-emerald-400 font-mono">
                  {formatCurrencyBRL(totalSpent)}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Ticket Médio
              </span>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-amber-400 text-lg">analytics</span>
                <span className="text-lg font-black text-amber-300 font-mono">
                  {formatCurrencyBRL(totalOrdersCount > 0 ? totalSpent / totalOrdersCount : 0)}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Status na Unidade
              </span>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sky-400 text-lg">
                  verified_user
                </span>
                <span className="text-xs font-black text-sky-300">
                  {totalOrdersCount >= 5 ? '⭐ VIP Recorrente' : 'Cadastrado'}
                </span>
              </div>
            </div>
          </div>

          {/* Cards Grid: Contato & Endereço */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card: Contato */}
            <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 pb-1.5 border-b border-slate-800/80">
                <span className="material-symbols-outlined text-orange-400 text-base">call</span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Canais de Contato
                </h3>
              </div>

              {/* WhatsApp direct link */}
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  WhatsApp / Telefone
                </span>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-black font-mono text-white">
                    {effectiveCustomer?.phone || 'Não informado'}
                  </span>

                  {effectiveCustomer?.phone && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all shadow-sm group"
                      title="Abrir conversa no WhatsApp"
                    >
                      <span className="material-symbols-outlined text-base group-hover:scale-110 transition-transform">
                        chat
                      </span>
                      <span>Conversar no WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>

              {/* E-mail */}
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  E-mail
                </span>
                {effectiveCustomer?.email ? (
                  <a
                    href={`mailto:${effectiveCustomer.email}`}
                    className="text-xs font-medium text-slate-300 hover:text-orange-400 flex items-center gap-1.5 transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm text-slate-500">mail</span>
                    <span>{effectiveCustomer.email}</span>
                  </a>
                ) : (
                  <span className="text-xs text-slate-500 italic">E-mail não cadastrado</span>
                )}
              </div>
            </div>

            {/* Card: Endereço de Entrega */}
            <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 pb-1.5 border-b border-slate-800/80">
                <span className="material-symbols-outlined text-orange-400 text-base">
                  location_on
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Endereço de Entrega
                </h3>
              </div>

              {effectiveCustomer?.street ? (
                <div className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  <p className="font-semibold text-white">
                    {effectiveCustomer.street}, Nº {effectiveCustomer.number || 'S/N'}
                    {effectiveCustomer.complement ? ` (${effectiveCustomer.complement})` : ''}
                  </p>
                  <p className="text-slate-400">
                    Bairro:{' '}
                    <strong className="text-slate-300">
                      {effectiveCustomer.neighborhood || '---'}
                    </strong>
                  </p>
                  <p className="text-slate-400">
                    {effectiveCustomer.city || 'São Paulo'} - {effectiveCustomer.state || 'SP'}{' '}
                    {effectiveCustomer.cep && (
                      <span className="font-mono text-slate-300 ml-1">
                        • CEP: {effectiveCustomer.cep}
                      </span>
                    )}
                  </p>

                  {/* Ponto de Referência */}
                  {effectiveCustomer.referencePoint && (
                    <div className="mt-2 p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-300 text-[11px] flex items-start gap-1.5">
                      <span className="material-symbols-outlined text-sm shrink-0 mt-0.5">
                        near_me
                      </span>
                      <span>
                        <strong>Ref:</strong> {effectiveCustomer.referencePoint}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-4 text-center text-slate-500 text-xs italic">
                  Nenhum endereço de entrega cadastrado para este cliente.
                </div>
              )}
            </div>
          </div>

          {/* Section: Últimos Pedidos na Unidade */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-orange-400 text-base">history</span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Últimos Pedidos na Unidade
                </h3>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {orders.length} pedidos recentes
              </span>
            </div>

            {isLoadingDetails ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                <span className="material-symbols-outlined text-2xl text-orange-400 animate-spin">
                  progress_activity
                </span>
                <span>Carregando histórico de pedidos...</span>
              </div>
            ) : orders.length > 0 ? (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {orders.map((ord) => {
                  const badge = getOrderStatusBadge(ord.status);
                  const displayOrderNumber = ord.orderNumber || ord.id.slice(0, 8);

                  return (
                    <div
                      key={ord.id}
                      className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition-colors flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-base text-slate-400">
                            local_pizza
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white">
                              #{displayOrderNumber}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatDateTimeBR(ord.createdAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                            {ord.itemsSummary || `${ord.itemsCount} itens`}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex flex-col items-end gap-1">
                        <span className="font-mono font-black text-amber-300 text-xs sm:text-sm">
                          {formatCurrencyBRL(ord.totalAmount)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badge.className}`}
                        >
                          <span className="material-symbols-outlined text-xs">{badge.icon}</span>
                          {badge.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-8 rounded-2xl bg-slate-950/40 border border-dashed border-slate-800 flex flex-col items-center justify-center text-center p-4">
                <span className="material-symbols-outlined text-3xl text-slate-600 mb-1">
                  receipt_long
                </span>
                <p className="text-xs font-semibold text-slate-400">
                  Nenhum pedido realizado ainda nesta unidade.
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Lance o primeiro pedido deste cliente usando o botão do PDV abaixo.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer with Actions */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-800 bg-slate-950/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white font-bold text-xs transition-colors"
          >
            Fechar
          </button>

          <div className="flex items-center gap-2">
            {/* Button to edit customer */}
            <button
              type="button"
              onClick={handleEditClick}
              className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-base">edit</span>
              <span>Editar Cliente</span>
            </button>

            {/* Button to launch order in PDV */}
            <button
              type="button"
              onClick={handleLaunchPdvOrder}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs shadow-lg shadow-orange-500/20 flex items-center gap-2 transition-all active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-base">point_of_sale</span>
              <span>Lançar Pedido Balcão</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
