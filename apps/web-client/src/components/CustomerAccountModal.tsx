'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Button } from '@pizzaria/ui';
import { createClient } from '../lib/supabase/client';
import {
  fetchTenantCustomerProfile,
  saveTenantCustomerProfile,
} from '../lib/customer-profile-service';
import {
  fetchAddressByCep,
  lookupCustomerOrders,
  type OrderEntity,
  type DeliveryAddress,
} from '../lib/order-service';

export interface CustomerAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  initialTab?: 'profile' | 'orders';
  onProfileUpdated?: (profile: { name: string; phone: string; email?: string }) => void;
  onRepeatOrder?: (order: OrderEntity) => void;
}

function getStatusBadgeInfo(status: OrderEntity['status']): {
  label: string;
  icon: string;
  colorClass: string;
} {
  switch (status) {
    case 'pending_payment':
      return {
        label: 'Aguardando Pix',
        icon: '⏳',
        colorClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
      };
    case 'received':
    case 'confirmed':
      return {
        label: 'Confirmado',
        icon: '✅',
        colorClass: 'bg-primary/15 text-primary border-primary/30',
      };
    case 'preparing':
      return {
        label: 'No Forno',
        icon: '🔥',
        colorClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
      };
    case 'ready_for_pickup':
      return {
        label: 'Pronto p/ Retirada',
        icon: '🍕',
        colorClass: 'bg-feedback-success/15 text-feedback-success border-feedback-success/30',
      };
    case 'in_transit':
      return {
        label: 'Saiu p/ Entrega',
        icon: '🛵',
        colorClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
      };
    case 'delivered':
    case 'completed':
      return {
        label: 'Entregue',
        icon: '🎉',
        colorClass: 'bg-feedback-success/15 text-feedback-success border-feedback-success/30',
      };
    case 'canceled':
      return {
        label: 'Cancelado',
        icon: '✕',
        colorClass: 'bg-feedback-error/15 text-feedback-error border-feedback-error/30',
      };
    default:
      return {
        label: 'Em Andamento',
        icon: '🍕',
        colorClass: 'bg-primary/15 text-primary border-primary/30',
      };
  }
}

function getPaymentMethodLabel(method: OrderEntity['paymentMethod']): string {
  switch (method) {
    case 'pix':
      return 'Pix Instantâneo';
    case 'credit_card':
      return 'Cartão de Crédito';
    case 'card_on_delivery':
      return 'Cartão na Entrega';
    case 'cash':
      return 'Dinheiro na Entrega';
    default:
      return 'Pix';
  }
}

export function CustomerAccountModal({
  isOpen,
  onClose,
  tenantId,
  tenantSlug,
  tenantName,
  initialTab = 'profile',
  onProfileUpdated,
  onRepeatOrder,
}: CustomerAccountModalProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'orders'>(initialTab);

  // Auth state
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Customer Profile state (isolated by tenantId)
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('São Paulo');
  const [state, setState] = useState('SP');
  const [complement, setComplement] = useState('');
  const [referencePoint, setReferencePoint] = useState('');

  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [cepError, setCepError] = useState('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [saveErrorMsg, setSaveErrorMsg] = useState('');

  // Order History state (isolated by tenantId)
  const [orders, setOrders] = useState<OrderEntity[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const formatPhone = (val: string): string => {
    const raw = val.replace(/\D/g, '').slice(0, 11);
    if (raw.length <= 2) return raw ? `(${raw}` : '';
    if (raw.length <= 7) return `(${raw.slice(0, 2)}) ${raw.slice(2)}`;
    return `(${raw.slice(0, 2)}) ${raw.slice(2, 7)}-${raw.slice(7)}`;
  };

  // Load local cache + remote Supabase profile for this tenant
  const loadCustomerData = useCallback(async () => {
    if (!tenantId || typeof window === 'undefined') return;
    setIsLoadingProfile(true);

    try {
      // 1. Load local cache for immediate display
      const cleanSlug = tenantSlug.toLowerCase().trim();
      const rawCache = localStorage.getItem(`pizzaria_customer_profile_${cleanSlug}`);
      if (rawCache) {
        try {
          const parsed = JSON.parse(rawCache) as {
            name?: string;
            phone?: string;
            email?: string;
            address?: DeliveryAddress;
          };
          if (parsed.name && parsed.name !== 'Administrador Global') setName(parsed.name);
          if (parsed.phone) setPhone(parsed.phone);
          if (parsed.email) setEmail(parsed.email);
          if (parsed.address) {
            if (parsed.address.cep) setCep(parsed.address.cep);
            if (parsed.address.street) setStreet(parsed.address.street);
            if (parsed.address.number) setNumber(parsed.address.number);
            if (parsed.address.neighborhood) setNeighborhood(parsed.address.neighborhood);
            if (parsed.address.city) setCity(parsed.address.city);
            if (parsed.address.state) setState(parsed.address.state);
            if (parsed.address.complement) setComplement(parsed.address.complement);
            if (parsed.address.referencePoint) setReferencePoint(parsed.address.referencePoint);
          }
        } catch {
          // Ignore malformed JSON
        }
      }

      // 2. Check Supabase Auth user
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let currentUid: string | null = null;
      if (user) {
        const role = (user.user_metadata?.role || user.app_metadata?.role) as string | undefined;
        const isStaff =
          role && ['superadmin', 'tenant_admin', 'kitchen', 'attendant', 'courier'].includes(role);
        const isSuperadmin =
          user.user_metadata?.full_name === 'Administrador Global' ||
          user.email?.includes('superadmin@');

        if (!isStaff && !isSuperadmin) {
          currentUid = user.id;
          setAuthUserId(user.id);
          const metaName =
            (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
            (typeof user.user_metadata?.name === 'string' && user.user_metadata.name) ||
            '';
          if (metaName) setName((prev) => prev || metaName);
          if (user.email) setEmail((prev) => prev || user.email || '');
          if (user.phone) setPhone((prev) => prev || formatPhone(user.phone || ''));
        }
      } else {
        setAuthUserId(null);
      }

      // 3. Fetch from Supabase `public.tenant_customers` if authenticated
      if (currentUid) {
        const remote = await fetchTenantCustomerProfile(tenantId, tenantSlug);
        if (remote) {
          if (remote.name && remote.name !== 'Administrador Global') setName(remote.name);
          if (remote.email) setEmail(remote.email);
          if (remote.phone) setPhone(remote.phone);
          if (remote.address) {
            setCep(remote.address.cep || '');
            setStreet(remote.address.street || '');
            setNumber(remote.address.number || '');
            setNeighborhood(remote.address.neighborhood || '');
            setCity(remote.address.city || 'São Paulo');
            setState(remote.address.state || 'SP');
            setComplement(remote.address.complement || '');
            setReferencePoint(remote.address.referencePoint || '');
          }
        }
      }
    } finally {
      setIsLoadingProfile(false);
    }
  }, [tenantId, tenantSlug]);

  // Load order history strictly isolated to this pizzeria (tenantId)
  const loadOrderHistory = useCallback(async () => {
    if (!tenantId || typeof window === 'undefined') return;
    const cleanPhone = phone.replace(/\D/g, '');
    if (!authUserId && cleanPhone.length < 8) {
      setOrders([]);
      return;
    }

    setIsLoadingOrders(true);
    try {
      const results = await lookupCustomerOrders({
        tenantId,
        customerProfileId: authUserId || undefined,
        phone: cleanPhone.length >= 8 ? phone : undefined,
      });
      setOrders(results);
    } finally {
      setIsLoadingOrders(false);
    }
  }, [tenantId, authUserId, phone]);

  useEffect(() => {
    if (isOpen) {
      setSaveSuccessMsg('');
      setSaveErrorMsg('');
      setAuthError('');
      void loadCustomerData();
    }
  }, [isOpen, loadCustomerData]);

  useEffect(() => {
    if (isOpen && activeTab === 'orders') {
      void loadOrderHistory();
    }
  }, [isOpen, activeTab, loadOrderHistory]);

  const handleGoogleSignIn = async () => {
    try {
      setIsAuthLoading(true);
      setAuthError('');
      const supabase = createClient();

      let redirectTo: string | undefined = undefined;
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        const tenantParam = searchParams.get('tenant');
        const nextPath = tenantParam ? `/?tenant=${encodeURIComponent(tenantParam)}` : '/';
        redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        setAuthError(
          error.message.includes('provider is not enabled')
            ? 'O provedor Google não está habilitado no Supabase Authentication.'
            : `Erro ao iniciar login com Google: ${error.message}`,
        );
        setIsAuthLoading(false);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `Falha ao conectar com Google: ${err.message}`
          : 'Não foi possível redirecionar para o login do Google.',
      );
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setAuthUserId(null);
      setEmail('');
    } catch {
      // Ignore signout error
    }
  };

  const handleSearchCep = async (targetCep?: string) => {
    const raw = (targetCep !== undefined ? targetCep : cep).replace(/\D/g, '');
    if (raw.length < 8) {
      setCepError('Informe um CEP válido com 8 dígitos.');
      return;
    }

    setIsSearchingCep(true);
    setCepError('');
    try {
      const result = await fetchAddressByCep(raw);
      if (result) {
        setStreet(result.logradouro || '');
        setNeighborhood(result.bairro || '');
        setCity(result.localidade || 'São Paulo');
        setState(result.uf || 'SP');
      } else {
        setCepError('CEP não encontrado. Preencha manualmente.');
      }
    } catch {
      setCepError('Não foi possível consultar o CEP no momento.');
    } finally {
      setIsSearchingCep(false);
    }
  };

  const handleCepChange = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 8);
    const formatted = clean.length > 5 ? `${clean.slice(0, 5)}-${clean.slice(5)}` : clean;
    setCep(formatted);
    if (cepError) setCepError('');
    if (clean.length === 8) {
      void handleSearchCep(clean);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccessMsg('');
    setSaveErrorMsg('');

    if (name.trim().length < 3) {
      setSaveErrorMsg('Por favor, informe seu nome completo.');
      return;
    }

    if (phone.replace(/\D/g, '').length < 10) {
      setSaveErrorMsg('Por favor, informe um número de celular/WhatsApp válido com DDD.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const address: DeliveryAddress | undefined =
        cep.trim() || street.trim() || number.trim()
          ? {
              cep: cep.trim(),
              street: street.trim(),
              number: number.trim(),
              neighborhood: neighborhood.trim(),
              city: city.trim() || 'São Paulo',
              state: state.trim() || 'SP',
              complement: complement.trim() || undefined,
              referencePoint: referencePoint.trim() || undefined,
            }
          : undefined;

      await saveTenantCustomerProfile({
        tenantId,
        tenantSlug,
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim(),
        address,
      });

      if (onProfileUpdated) {
        onProfileUpdated({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
        });
      }

      setSaveSuccessMsg(
        authUserId
          ? `Seus dados e endereço na ${tenantName} foram salvos com sucesso no banco de dados!`
          : `Seus dados e endereço na ${tenantName} foram salvos com sucesso!`,
      );
    } catch (err) {
      setSaveErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar seus dados. Tente novamente.',
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      data-testid="customer-account-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-2xl overflow-hidden my-auto animate-scale-in flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-border-light dark:border-border-dark flex items-start justify-between gap-4 bg-surface-light-subtle dark:bg-surface-dark">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-primary/15 text-primary flex items-center justify-center font-black text-lg shrink-0">
              {name ? name.charAt(0).toUpperCase() : '👤'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black font-display truncate">
                  Minha Conta • {tenantName}
                </h3>
                {authUserId && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-feedback-success/15 text-feedback-success border border-feedback-success/30 flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">verified</span>
                    Google
                  </span>
                )}
              </div>
              <p className="text-xs text-text-sec-light dark:text-text-sec-dark truncate mt-0.5">
                {authUserId && email
                  ? `Conectado como ${email} (dados exclusivos desta pizzaria)`
                  : 'Gerencie seus dados de entrega e veja seu histórico de pedidos nesta pizzaria'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {authUserId && (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-1.5 rounded-xl border border-border-light dark:border-border-dark text-xs font-bold text-text-sec-light dark:text-text-sec-dark hover:text-feedback-error hover:border-feedback-error/40 transition-all"
              >
                Sair
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-text-sec-light hover:text-text-main-light"
              aria-label="Fechar Minha Conta"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Google Sign-In Banner when not authenticated via OAuth */}
        {!authUserId && (
          <div className="px-5 sm:px-6 py-3.5 bg-primary/5 border-b border-border-light dark:border-border-dark flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              <strong className="font-bold text-text-main-light dark:text-text-main-dark block">
                Sincronize sua conta com o Google
              </strong>
              <span className="text-text-sec-light dark:text-text-sec-dark">
                Salve seu endereço na nuvem para preencher seus pedidos em 1 clique.
              </span>
            </div>
            <button
              type="button"
              data-testid="modal-google-signin-btn"
              onClick={handleGoogleSignIn}
              disabled={isAuthLoading}
              className="flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card hover:border-primary font-bold text-xs shadow-sm transition-all shrink-0 cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{isAuthLoading ? 'Redirecionando...' : 'Continuar com Google'}</span>
            </button>
          </div>
        )}

        {authError && (
          <div className="mx-5 sm:mx-6 mt-3 p-3 rounded-xl bg-feedback-error/10 border border-feedback-error/30 text-feedback-error text-xs font-semibold">
            {authError}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="px-5 sm:px-6 pt-3 border-b border-border-light dark:border-border-dark flex gap-2 bg-surface-light dark:bg-surface-dark-card">
          <button
            type="button"
            data-testid="tab-customer-profile"
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-extrabold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'profile'
                ? 'border-primary text-primary'
                : 'border-transparent text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light'
            }`}
          >
            <span className="material-symbols-outlined text-base">person_pin_circle</span>
            <span>Meus Dados & Endereço</span>
          </button>

          <button
            type="button"
            data-testid="tab-customer-orders"
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-extrabold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'orders'
                ? 'border-primary text-primary'
                : 'border-transparent text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light'
            }`}
          >
            <span className="material-symbols-outlined text-base">history</span>
            <span>Histórico de Compras</span>
            {orders.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-black">
                {orders.length}
              </span>
            )}
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {activeTab === 'profile' ? (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {isLoadingProfile && (
                <div className="text-xs text-text-sec-light dark:text-text-sec-dark flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <span>Carregando seus dados salvos...</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Carlos Silva"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                    Celular / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(formatPhone(e.target.value))}
                    placeholder="(11) 98765-4321"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                  E-mail
                </label>
                <input
                  type="email"
                  value={email}
                  readOnly={Boolean(authUserId)}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seuemail@gmail.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none read-only:opacity-75"
                />
              </div>

              <div className="pt-2 border-t border-border-light dark:border-border-dark">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-text-sec-light dark:text-text-sec-dark mb-3">
                  Endereço de Entrega Padrão ({tenantName})
                </h4>

                <div className="space-y-3.5">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        CEP
                      </label>
                      <input
                        type="text"
                        value={cep}
                        onChange={(e) => handleCepChange(e.target.value)}
                        placeholder="01306-010"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={isSearchingCep}
                      onClick={() => void handleSearchCep()}
                    >
                      {isSearchingCep ? 'Buscando...' : 'Buscar CEP'}
                    </Button>
                  </div>

                  {cepError && (
                    <p className="text-xs text-feedback-error font-semibold">{cepError}</p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Rua / Avenida
                      </label>
                      <input
                        type="text"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Ex: Rua Paim"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Número
                      </label>
                      <input
                        type="text"
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                        placeholder="235"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Bairro
                      </label>
                      <input
                        type="text"
                        value={neighborhood}
                        onChange={(e) => setNeighborhood(e.target.value)}
                        placeholder="Ex: Bela Vista"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Complemento (Apto, Bloco)
                      </label>
                      <input
                        type="text"
                        value={complement}
                        onChange={(e) => setComplement(e.target.value)}
                        placeholder="Ex: Apto 42, Bloco B"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Ponto de Referência
                      </label>
                      <input
                        type="text"
                        value={referencePoint}
                        onChange={(e) => setReferencePoint(e.target.value)}
                        placeholder="Próximo à padaria / esquina"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Cidade / UF
                      </label>
                      <input
                        type="text"
                        value={`${city} - ${state}`}
                        readOnly
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark opacity-75"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {saveSuccessMsg && (
                <div className="p-3 rounded-xl bg-feedback-success/15 border border-feedback-success/30 text-feedback-success text-xs font-bold flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">check_circle</span>
                  <span>{saveSuccessMsg}</span>
                </div>
              )}

              {saveErrorMsg && (
                <div className="p-3 rounded-xl bg-feedback-error/15 border border-feedback-error/30 text-feedback-error text-xs font-bold flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">error</span>
                  <span>{saveErrorMsg}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="secondary" size="md" onClick={onClose}>
                  Fechar
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isSavingProfile}
                  className="shadow-brand font-bold"
                >
                  {isSavingProfile ? 'Salvando...' : 'Salvar Meus Dados'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {isLoadingOrders ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-8 h-8 mx-auto border-3 border-primary border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-text-sec-light dark:text-text-sec-dark font-semibold">
                    Buscando seu histórico de compras em {tenantName}...
                  </p>
                </div>
              ) : orders.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-dashed border-border-light dark:border-border-dark space-y-3">
                  <span className="text-3xl block">🍕</span>
                  <h4 className="text-sm font-bold">
                    Você ainda não possui pedidos registrados em {tenantName}
                  </h4>
                  <p className="text-xs text-text-sec-light dark:text-text-sec-dark max-w-md mx-auto">
                    Seus pedidos realizados nesta pizzaria aparecerão aqui com status em tempo real
                    e opção de repetir pedido com 1 clique.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => {
                    const badge = getStatusBadgeInfo(ord.status);
                    const formattedDate = new Date(ord.createdAt).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <div
                        key={ord.id}
                        className="p-4 rounded-2xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-black px-2 py-0.5 rounded-lg bg-primary/10 text-primary">
                              {ord.orderNumber}
                            </span>
                            <span className="text-xs text-text-sec-light dark:text-text-sec-dark">
                              {formattedDate}
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badge.colorClass}`}
                          >
                            {badge.icon} {badge.label}
                          </span>
                        </div>

                        {ord.items && ord.items.length > 0 && (
                          <div className="text-xs space-y-1 text-text-main-light dark:text-text-main-dark">
                            {ord.items.map((item) => (
                              <div key={item.id} className="flex justify-between gap-2">
                                <span>
                                  <strong>{item.quantity}x</strong> {item.name}
                                  {item.flavors && item.flavors.length > 0
                                    ? ` (${item.flavors.join(' / ')})`
                                    : ''}
                                </span>
                                <span className="font-mono text-text-sec-light dark:text-text-sec-dark">
                                  R$ {item.subtotal.toFixed(2).replace('.', ',')}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="pt-2 border-t border-border-light dark:border-border-dark flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="text-text-sec-light dark:text-text-sec-dark">
                            <span>{getPaymentMethodLabel(ord.paymentMethod)}</span>
                            {' • '}
                            <strong className="text-sm font-black text-primary">
                              R$ {ord.total.toFixed(2).replace('.', ',')}
                            </strong>
                          </div>

                          <div className="flex items-center gap-2">
                            {onRepeatOrder && ord.items && ord.items.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onRepeatOrder(ord);
                                  onClose();
                                }}
                                className="px-3 py-1.5 rounded-xl border border-primary/40 text-primary hover:bg-primary/10 font-bold text-xs transition-all cursor-pointer"
                              >
                                Pedir Novamente
                              </button>
                            )}

                            {ord.status === 'pending_payment' ? (
                              <Link
                                href={`/order/${ord.id}/payment`}
                                onClick={onClose}
                                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all"
                              >
                                QR Code Pix
                              </Link>
                            ) : (
                              <Link
                                href={`/order/${ord.id}/tracking`}
                                onClick={onClose}
                                className="px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs transition-all"
                              >
                                Rastrear Pedido
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
