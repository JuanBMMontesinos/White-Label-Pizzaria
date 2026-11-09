'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Badge } from '@pizzaria/ui';
import type { CatalogData, PizzaFlavor, Product } from '../lib/types';
import { PizzaBuilderModal } from './PizzaBuilderModal';
import { CartDrawer } from './CartDrawer';
import { CustomerAccountModal } from './CustomerAccountModal';
import { FloatingChannelsFab } from './FloatingChannelsFab';
import { useCartStore, useCartHydrated } from '../lib/store/useCartStore';
import { applyTenantThemeToDom } from '../lib/theme';
import { createClient } from '../lib/supabase/client';
import { fetchTenantCustomerProfile } from '../lib/customer-profile-service';
import {
  getLatestOrderForTenant,
  hydrateOrderFromDbRow,
  lookupCustomerOrders,
  type OrderEntity,
} from '../lib/order-service';

export interface StorefrontClientProps {
  catalog: CatalogData;
}

function getOrderStatusBadgeLabel(status: OrderEntity['status']): {
  label: string;
  icon: string;
} {
  switch (status) {
    case 'pending_payment':
      return { label: 'Aguardando Pagamento Pix', icon: '⏳' };
    case 'received':
    case 'confirmed':
      return { label: 'Pedido Confirmado', icon: '✅' };
    case 'preparing':
      return { label: 'Em Preparo no Forno', icon: '🔥' };
    case 'ready_for_pickup':
      return { label: 'Pronto na Expedição', icon: '🍕' };
    case 'in_transit':
      return { label: 'Saiu para Entrega', icon: '🛵' };
    case 'delivered':
    case 'completed':
      return { label: 'Pedido Entregue', icon: '🎉' };
    case 'canceled':
      return { label: 'Pedido Cancelado', icon: '✕' };
    default:
      return { label: 'Em Andamento', icon: '🍕' };
  }
}

export function StorefrontClient({ catalog }: StorefrontClientProps) {
  const { tenant, categories, products, pizzaSizes, pizzaFlavors, crusts, pricingModel } = catalog;
  const router = useRouter();

  const isHydrated = useCartHydrated();
  const { openCart, getTotalItems, getSubtotal, addItem, setActiveTenant } = useCartStore();

  const totalCartItems = isHydrated ? getTotalItems() : 0;
  const cartSubtotal = isHydrated ? getSubtotal() : 0;

  // Dynamic Pricing Flash Sale Countdown Timer
  const [timeLeftFormatted, setTimeLeftFormatted] = useState<string>('');

  useEffect(() => {
    if (
      catalog.activeDynamicPricing?.type !== 'FLASH_SALE_IDLE' ||
      !catalog.activeDynamicPricing.expiresAt
    ) {
      setTimeLeftFormatted('');
      return;
    }

    const expiryTime = new Date(catalog.activeDynamicPricing.expiresAt).getTime();

    const updateCountdown = () => {
      const now = Date.now();
      const diffMs = expiryTime - now;

      if (diffMs <= 0) {
        setTimeLeftFormatted('00:00 (Expirado)');
        router.refresh();
        return;
      }

      const totalSeconds = Math.floor(diffMs / 1000);
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      setTimeLeftFormatted(
        `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
      );
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [catalog.activeDynamicPricing, router]);

  // Realtime updates listener for dynamic pricing publications
  useEffect(() => {
    if (!tenant?.id) return;

    const supabase = createClient();
    const channel = supabase.channel(`catalog:${tenant.id}:updates`);

    channel
      .on('broadcast', { event: 'PRICING_STATE_UPDATED' }, () => {
        router.refresh();
      })
      .on('broadcast', { event: 'ITEM_UPDATED' }, () => {
        router.refresh();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenant?.id, router]);

  // Search with Debounce
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');

  // Modal State for Pizza Builder
  const [isBuilderOpen, setIsBuilderOpen] = useState<boolean>(false);
  const [initialFlavorForBuilder, setInitialFlavorForBuilder] = useState<PizzaFlavor | null>(null);

  // Customer Account Modal & Auth State (Isolated per Pizzeria)
  const [isAccountModalOpen, setIsAccountModalOpen] = useState<boolean>(false);
  const [accountModalTab, setAccountModalTab] = useState<'profile' | 'orders'>('profile');
  const [customerDisplayName, setCustomerDisplayName] = useState<string>('');
  const [isCustomerAuthenticated, setIsCustomerAuthenticated] = useState<boolean>(false);

  // Guest / WhatsApp Order Recovery State (No Login Required)
  const [activeOrder, setActiveOrder] = useState<OrderEntity | null>(null);
  const [isOrderLookupOpen, setIsOrderLookupOpen] = useState<boolean>(false);
  const [lookupInput, setLookupInput] = useState<string>('');
  const [lookupResults, setLookupResults] = useState<OrderEntity[]>([]);
  const [isSearchingOrders, setIsSearchingOrders] = useState<boolean>(false);
  const [hasSearchedOrders, setHasSearchedOrders] = useState<boolean>(false);

  // Synchronize Customer Auth & Tenant-isolated Profile in Header
  useEffect(() => {
    if (typeof window === 'undefined' || !tenant?.id) return;

    const cleanSlug = (tenant.slug || 'forneria-napoletana').trim().toLowerCase();
    try {
      const savedRaw = localStorage.getItem(`pizzaria_customer_profile_${cleanSlug}`);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as { name?: string };
        if (parsed?.name && parsed.name !== 'Administrador Global') {
          setCustomerDisplayName(parsed.name);
        }
      }
    } catch {
      // Ignore storage error
    }

    const supabase = createClient();
    const syncCustomerSession = (
      user: {
        id: string;
        email?: string;
        user_metadata?: Record<string, unknown>;
        app_metadata?: Record<string, unknown>;
      } | null,
    ) => {
      if (!user) {
        setIsCustomerAuthenticated(false);
        return;
      }

      const role = (user.user_metadata?.role || user.app_metadata?.role) as string | undefined;
      const isStaff =
        role && ['superadmin', 'tenant_admin', 'kitchen', 'attendant', 'courier'].includes(role);
      const isSuperadmin =
        user.user_metadata?.full_name === 'Administrador Global' ||
        user.email?.includes('superadmin@');

      if (isStaff || isSuperadmin) {
        return;
      }

      setIsCustomerAuthenticated(true);
      const metaName =
        (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
        (typeof user.user_metadata?.name === 'string' && user.user_metadata.name) ||
        '';
      if (metaName) {
        setCustomerDisplayName((prev) => prev || metaName);
      }

      void fetchTenantCustomerProfile(tenant.id, tenant.slug).then((remote) => {
        if (remote?.name && remote.name !== 'Administrador Global') {
          setCustomerDisplayName(remote.name);
        }
      });
    };

    void supabase.auth.getUser().then(({ data: { user } }) => {
      syncCustomerSession(user);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      syncCustomerSession(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [tenant.id, tenant.slug]);

  const syncActiveOrder = useCallback(async () => {
    if (typeof window === 'undefined' || !tenant?.id) return;

    // 1. Check local storage for the latest order on this device
    const localLatest = getLatestOrderForTenant(tenant.id);
    if (localLatest) {
      setActiveOrder(localLatest);
      try {
        const res = await fetch(`/api/orders?id=${encodeURIComponent(localLatest.id)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.order) {
            const refreshed = hydrateOrderFromDbRow(json.order as Record<string, unknown>);
            setActiveOrder(refreshed);
            return;
          }
        }
      } catch {
        // Keep localLatest
      }
      return;
    }

    // 2. Fallback: if customer previously saved their phone in checkout for this tenant, auto-check active orders
    const cleanSlug = (tenant.slug || 'forneria-napoletana').trim().toLowerCase();
    try {
      const savedProfileRaw = localStorage.getItem(`pizzaria_customer_profile_${cleanSlug}`);
      if (savedProfileRaw) {
        const profile = JSON.parse(savedProfileRaw) as { phone?: string };
        if (profile?.phone && profile.phone.replace(/\D/g, '').length >= 10) {
          setLookupInput((prev) => prev || profile.phone || '');
          const remoteOrders = await lookupCustomerOrders({
            tenantId: tenant.id,
            phone: profile.phone,
          });
          if (remoteOrders.length > 0) {
            setActiveOrder(remoteOrders[0]!);
          }
        }
      }
    } catch {
      // Ignore storage parse error
    }
  }, [tenant.id, tenant.slug]);

  useEffect(() => {
    void syncActiveOrder();
    const interval = setInterval(() => {
      void syncActiveOrder();
    }, 4000);
    return () => clearInterval(interval);
  }, [syncActiveOrder]);

  const handleLookupOrders = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = lookupInput.trim();
    if (!trimmed) return;

    setIsSearchingOrders(true);
    setHasSearchedOrders(true);
    try {
      const digitsOnly = trimmed.replace(/\D/g, '');
      const isOrderNum = trimmed.startsWith('#') || digitsOnly.length <= 6;
      const results = await lookupCustomerOrders({
        tenantId: tenant.id,
        phone: !isOrderNum ? trimmed : undefined,
        orderNumber: isOrderNum ? trimmed : undefined,
      });
      setLookupResults(results);
      if (results.length > 0) {
        setActiveOrder(results[0]!);
      }
    } finally {
      setIsSearchingOrders(false);
    }
  };

  // Debounce search effect (250ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
    }, 250);

    return () => clearTimeout(handler);
  }, [searchInput]);

  // Synchronize active tenant in localStorage, DOM theme and cart store
  useEffect(() => {
    if (tenant?.slug && typeof window !== 'undefined') {
      try {
        localStorage.setItem('pizzaria_active_tenant_id', tenant.id);
        localStorage.setItem('pizzaria_active_tenant_name', tenant.businessName);
        localStorage.setItem('pizzaria_active_tenant_slug', tenant.slug);
        if (tenant.primaryColor) {
          localStorage.setItem('pizzaria_active_tenant_primary_color', tenant.primaryColor);
        }
        if (tenant.secondaryColor) {
          localStorage.setItem('pizzaria_active_tenant_secondary_color', tenant.secondaryColor);
        }
      } catch {
        // Ignore
      }
      applyTenantThemeToDom(tenant.primaryColor, tenant.secondaryColor);
      setActiveTenant(tenant.slug, tenant.id, tenant.businessName);
    }
  }, [tenant, setActiveTenant]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      // Category filter
      if (selectedCategoryId !== 'all' && product.categoryId !== selectedCategoryId) {
        return false;
      }

      // Search filter
      if (debouncedSearch) {
        const matchesName = product.name.toLowerCase().includes(debouncedSearch);
        const matchesDesc = product.description?.toLowerCase().includes(debouncedSearch);
        return matchesName || matchesDesc;
      }

      return true;
    });
  }, [products, selectedCategoryId, debouncedSearch]);

  // Group products by category when in 'all' view and not searching
  const groupedCategories = useMemo(() => {
    if (debouncedSearch) {
      return null;
    }

    if (selectedCategoryId !== 'all') {
      const activeCat = categories.find((c) => c.id === selectedCategoryId);
      if (!activeCat) return null;
      return [
        {
          category: activeCat,
          items: filteredProducts,
        },
      ];
    }

    return categories
      .map((cat) => ({
        category: cat,
        items: products.filter((p) => p.categoryId === cat.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, products, filteredProducts, selectedCategoryId, debouncedSearch]);

  const handleOpenPizzaBuilder = (product?: Product) => {
    if (tenant.isSuspended) return;
    if (product && product.isPizza) {
      const matchedFlavor = pizzaFlavors.find(
        (f) => f.productId === product.id || f.id === product.flavor?.id,
      );
      setInitialFlavorForBuilder(matchedFlavor ?? null);
    } else {
      setInitialFlavorForBuilder(null);
    }
    setIsBuilderOpen(true);
  };

  const handleAddSimpleProduct = (product: Product) => {
    if (tenant.isSuspended) return;
    addItem(
      {
        productId: product.id,
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        name: product.name,
        description: product.description ?? undefined,
        imageUrl: product.imageUrl ?? undefined,
        isPizza: false,
        quantity: 1,
        unitPrice: product.basePrice,
      },
      tenant.slug,
    );
  };

  const handleRepeatOrder = (order: OrderEntity) => {
    if (tenant.isSuspended) return;
    for (const item of order.items) {
      addItem(
        {
          productId: item.productId || item.id,
          tenantId: tenant.id,
          tenantSlug: tenant.slug,
          name: item.name,
          isPizza: item.isPizza,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          notes: item.notes,
        },
        tenant.slug,
      );
    }
    openCart();
  };

  return (
    <div className="min-h-screen flex flex-col bg-background-light dark:bg-background-dark font-body text-text-main-light dark:text-text-main-dark">
      {/* 1. TOP NAVBAR (STICKY) */}
      <header className="sticky top-0 z-40 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-md border-b border-border-light dark:border-border-dark shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 sm:h-20 flex items-center justify-between gap-4">
          {/* Tenant Branding: Logo & Name */}
          <div className="flex items-center gap-3 min-w-0">
            {tenant.logoUrl && (
              <div className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-2xl overflow-hidden border border-border-light dark:border-border-dark flex-shrink-0 shadow-sm">
                <Image
                  src={tenant.logoUrl}
                  alt={tenant.businessName}
                  fill
                  sizes="48px"
                  className="object-cover"
                  unoptimized
                />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight truncate font-display">
                {tenant.businessName}
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                {/* Store Status Indicator */}
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      tenant.isOpen ? 'bg-feedback-success animate-pulse' : 'bg-feedback-error'
                    }`}
                  />
                  <span className="text-xs font-semibold text-text-sec-light dark:text-text-sec-dark">
                    {tenant.operatingStatus.statusText}
                  </span>
                </div>
                <span className="hidden sm:inline text-xs text-text-muted-light dark:text-text-muted-dark">
                  • {tenant.deliveryEstimatedTime}
                </span>
              </div>
            </div>
          </div>

          {/* Header Right Actions: Quick Pizza Builder, Order Recovery, Account & Cart Button */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            <button
              onClick={() => handleOpenPizzaBuilder()}
              className="hidden lg:flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary font-bold text-sm transition-all"
            >
              <span className="text-lg">🍕</span>
              <span>Montar Pizza Fracionada</span>
            </button>

            <button
              type="button"
              data-testid="open-customer-account-btn"
              onClick={() => {
                setAccountModalTab('profile');
                setIsAccountModalOpen(true);
              }}
              className="relative flex items-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card hover:border-primary/60 text-text-main-light dark:text-text-main-dark font-bold text-xs sm:text-sm transition-all cursor-pointer"
              aria-label="Minha Conta, Endereço e Histórico de Compras"
            >
              <span className="material-symbols-outlined text-lg text-primary">
                {isCustomerAuthenticated ? 'account_circle' : 'person'}
              </span>
              <span className="hidden sm:inline truncate max-w-[125px]">
                {customerDisplayName
                  ? `Olá, ${customerDisplayName.split(' ')[0]}`
                  : 'Entrar / Conta'}
              </span>
              {isCustomerAuthenticated && (
                <span className="w-2 h-2 rounded-full bg-feedback-success" />
              )}
            </button>

            <button
              type="button"
              data-testid="open-order-lookup-btn"
              onClick={() => setIsOrderLookupOpen(true)}
              className="relative flex items-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card hover:border-primary/60 text-text-main-light dark:text-text-main-dark font-bold text-xs sm:text-sm transition-all cursor-pointer"
              aria-label="Acompanhar pedido ou ver QR Code Pix"
            >
              <span className="material-symbols-outlined text-lg text-primary">receipt_long</span>
              <span className="hidden sm:inline">Acompanhar Pedido</span>
              {activeOrder &&
                activeOrder.status !== 'canceled' &&
                activeOrder.status !== 'completed' && (
                  <span className="w-2 h-2 rounded-full bg-feedback-success animate-pulse" />
                )}
            </button>

            {tenant.channels?.whatsappEnabled && (
              <a
                href={`https://wa.me/${tenant.channels.whatsappPhoneNumberClean || '5511999998888'}?text=${encodeURIComponent(`Olá! Gostaria de fazer um pedido na ${tenant.businessName}.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="header-whatsapp-btn"
                className="hidden xl:flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold text-xs sm:text-sm transition-all"
                aria-label="Pedir pelo WhatsApp com o atendente virtual Luigi"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>WhatsApp</span>
              </a>
            )}

            <button
              onClick={openCart}
              className="relative flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-primary text-white font-bold text-sm shadow-brand-sm hover:bg-primary-dark transition-all"
              aria-label="Abrir carrinho de compras"
            >
              <span className="material-symbols-outlined text-xl">shopping_cart</span>
              <span className="hidden sm:inline">Carrinho</span>
              {totalCartItems > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-white text-primary text-xs font-black animate-scale-in">
                  {totalCartItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* 1.1 TENANT SUSPENDED BANNER (1-CLICK SECURITY BLOCK ENFORCEMENT) */}
      {tenant.isSuspended && (
        <div
          data-testid="tenant-suspended-banner"
          className="bg-rose-950 text-rose-100 border-b border-rose-700 shadow-lg"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl shrink-0">🚫</span>
              <div>
                <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-rose-300 block">
                  Cardápio Temporariamente Indisponível
                </span>
                <p className="text-xs text-rose-200 mt-0.5">
                  O atendimento online de <strong>{tenant.businessName}</strong> encontra-se
                  temporariamente suspenso. Novos pedidos estão bloqueados no momento.
                </p>
              </div>
            </div>
            <Badge variant="error" size="sm" dot>
              Loja Suspensa
            </Badge>
          </div>
        </div>
      )}

      {/* 1.2 DYNAMIC PRICING: FLASH SALE IDLE BANNER (WITH LIVE TTL COUNTDOWN) */}
      {catalog.activeDynamicPricing?.type === 'FLASH_SALE_IDLE' && (
        <div
          data-testid="flash-sale-banner"
          className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-slate-950 font-bold border-b border-amber-600/40 shadow-md relative overflow-hidden"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 relative z-10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-amber-400 text-xl shadow-sm animate-bounce">
                ⚡
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs uppercase tracking-wider font-black px-2 py-0.5 rounded-full bg-slate-950 text-amber-400">
                    Promoção Relâmpago
                  </span>
                  <span className="text-sm font-black">{catalog.activeDynamicPricing.title}</span>
                </div>
                <p className="text-xs text-slate-900 mt-0.5 font-medium leading-snug">
                  {catalog.activeDynamicPricing.description}{' '}
                  {catalog.activeDynamicPricing.targetFlavors && (
                    <span className="font-bold underline decoration-slate-950">
                      Sabores com desconto: {catalog.activeDynamicPricing.targetFlavors.join(', ')}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
              {timeLeftFormatted && (
                <div className="flex items-center gap-1.5 bg-slate-950/90 text-amber-400 px-3 py-1.5 rounded-xl border border-amber-400/30 text-xs font-mono font-black shadow-sm">
                  <span className="material-symbols-outlined text-sm animate-spin">timer</span>
                  <span>{timeLeftFormatted}</span>
                </div>
              )}
              <button
                onClick={() => {
                  const firstPromo = products.find((p) => p.isFlashSale);
                  handleOpenPizzaBuilder(firstPromo);
                }}
                className="rounded-xl bg-slate-950 text-amber-400 hover:bg-slate-900 px-3.5 py-1.5 text-xs font-extrabold shadow-sm transition-all flex items-center gap-1"
              >
                <span>Aproveitar Agora</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1.3 DYNAMIC PRICING: PEAK MODULATION QUALITY PROTECTION BANNER */}
      {catalog.activeDynamicPricing?.type === 'PEAK_MODULATION' && (
        <div
          data-testid="peak-modulation-banner"
          className="bg-gradient-to-r from-rose-950/90 via-slate-900 to-rose-950/90 text-white border-b border-rose-500/30 shadow-md"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400 text-xl border border-rose-500/30">
                🔥
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs uppercase tracking-wider font-black px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    Alta Demanda na Cozinha
                  </span>
                  <span className="text-sm font-extrabold">
                    {catalog.activeDynamicPricing.title}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  {catalog.activeDynamicPricing.description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 px-2.5 py-1 text-xs font-bold">
                Taxa de Pico: +R$ 2,00
              </span>
              <span className="rounded-xl bg-slate-800 border border-slate-700 text-slate-200 px-2.5 py-1 text-xs font-bold">
                Entrega estimada: {tenant.deliveryEstimatedTime}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 1.5 ACTIVE ORDER / PENDING PIX AUTO-RECOVERY BANNER (WHATSAPP GUEST FLOW) */}
      {isHydrated &&
        activeOrder &&
        activeOrder.status !== 'canceled' &&
        activeOrder.status !== 'completed' && (
          <div
            data-testid="active-order-recovery-banner"
            className={`border-b transition-all ${
              activeOrder.status === 'pending_payment'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-950 dark:text-amber-100'
                : 'bg-feedback-success/15 border-feedback-success/40 text-text-main-light dark:text-white'
            }`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-2xl shrink-0">
                  {getOrderStatusBadgeLabel(activeOrder.status).icon}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs sm:text-sm font-black px-2 py-0.5 rounded-md bg-black/10 dark:bg-white/10">
                      Pedido {activeOrder.orderNumber}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold">
                      {getOrderStatusBadgeLabel(activeOrder.status).label}
                    </span>
                    <span className="text-xs font-mono font-bold opacity-80">
                      • R$ {activeOrder.total.toFixed(2).replace('.', ',')}
                    </span>
                  </div>
                  <p className="text-xs opacity-80 mt-0.5">
                    {activeOrder.status === 'pending_payment'
                      ? 'Fechou a tela sem querer? Reabra o QR Code ou código Pix Copia-e-Cola abaixo.'
                      : 'Acompanhe em tempo real o preparo e a entrega da sua pizza sem precisar de senha.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeOrder.status === 'pending_payment' ? (
                  <Link
                    href={`/order/${activeOrder.id}/payment?tenant=${tenant.slug}`}
                    data-testid="recover-pix-qrcode-btn"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-4 py-2 text-xs sm:text-sm shadow-sm transition-all"
                  >
                    <span className="material-symbols-outlined text-base">qr_code_2</span>
                    Abrir QR Code Pix
                  </Link>
                ) : (
                  <Link
                    href={`/order/${activeOrder.id}/tracking?tenant=${tenant.slug}`}
                    data-testid="recover-order-tracking-btn"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-feedback-success hover:opacity-95 text-white font-black px-4 py-2 text-xs sm:text-sm shadow-sm transition-all"
                  >
                    <span className="material-symbols-outlined text-base">local_shipping</span>
                    Acompanhar Pedido ao Vivo
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

      {/* 2. HERO BANNER SECTION */}
      <section className="relative overflow-hidden bg-surface-dark text-white border-b border-border-dark">
        {/* Background Image with Dark Vignette */}
        <div className="absolute inset-0 z-0 opacity-25">
          {tenant.bannerUrl && (
            <Image
              src={tenant.bannerUrl}
              alt="Banner de Pizzas Artesanais"
              fill
              priority
              className="object-cover"
              unoptimized
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background-dark via-background-dark/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-tr from-secondary/40 via-transparent to-primary/20 pointer-events-none" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 flex flex-col items-center text-center space-y-4">
          <Badge variant="primary" size="md" dot>
            🔥 Forno a Lenha • Fermentação Natural 48h
          </Badge>

          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight max-w-3xl font-display">
            A autêntica pizza napolitana feita para você
          </h2>

          <p className="text-sm sm:text-base text-text-sec-dark max-w-2xl">
            Ingredientes de origem controlada D.O.C., molho San Marzano e massas artesanais. Monte
            sua pizza com até 4 sabores ou escolha nossos clássicos premiados.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              disabled={Boolean(tenant.isSuspended)}
              onClick={() => handleOpenPizzaBuilder()}
              leftIcon={<span className="text-xl">🍕</span>}
            >
              {tenant.isSuspended
                ? 'Loja Temporariamente Indisponível'
                : 'Montar Minha Pizza (Até 4 Sabores)'}
            </Button>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-surface-dark-subtle/80 backdrop-blur-md border border-border-dark text-xs sm:text-sm text-text-sec-dark">
              <span className="material-symbols-outlined text-primary text-base">moped</span>
              <span>Entrega expressa: {tenant.deliveryEstimatedTime}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. STICKY CATEGORIES BAR & SEARCH */}
      <section className="sticky top-18 sm:top-20 z-30 bg-surface-light dark:bg-surface-dark border-b border-border-light dark:border-border-dark py-3.5 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          {/* Search bar with Debounce */}
          <div className="relative max-w-xl mx-auto">
            <span className="material-symbols-outlined absolute left-3.5 top-3 text-text-sec-light dark:text-text-sec-dark text-xl">
              search
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar pizza, sabor, bebida ou sobremesa..."
              className="w-full pl-10 pr-10 py-2.5 text-sm rounded-2xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card text-text-main-light dark:text-text-main-dark focus:outline-none focus:ring-2 focus:ring-primary transition-all shadow-inner"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                className="absolute right-3.5 top-3 text-text-sec-light hover:text-text-main-light"
                aria-label="Limpar busca"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            )}
          </div>

          {/* Category Filter Chips with Wrap to Avoid Horizontal Scrollbar & Prevent Clipped Buttons */}
          <div className="flex flex-wrap items-center justify-start sm:justify-center gap-2 py-1 select-none">
            <button
              onClick={() => setSelectedCategoryId('all')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 flex-shrink-0 transition-all ${
                selectedCategoryId === 'all'
                  ? 'bg-primary text-white shadow-brand-sm'
                  : 'bg-surface-light-subtle dark:bg-surface-dark-card border border-border-light dark:border-border-dark text-text-sec-light dark:text-text-sec-dark hover:border-primary/50'
              }`}
            >
              <span>🔥</span>
              <span>Todos os Produtos</span>
              <span className="text-xs opacity-80">({products.length})</span>
            </button>

            {categories.map((category) => {
              const isSelected = selectedCategoryId === category.id;
              const count = products.filter((p) => p.categoryId === category.id).length;

              return (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategoryId(category.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 flex-shrink-0 transition-all ${
                    isSelected
                      ? 'bg-primary text-white shadow-brand-sm'
                      : 'bg-surface-light-subtle dark:bg-surface-dark-card border border-border-light dark:border-border-dark text-text-sec-light dark:text-text-sec-dark hover:border-primary/50'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">
                    {category.icon || 'restaurant_menu'}
                  </span>
                  <span>{category.name}</span>
                  <span className="text-xs opacity-80">({count})</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. PRODUCT CATALOG DISPLAY */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
        {/* Case A: Active Search Results */}
        {debouncedSearch && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-text-main-light dark:text-text-main-dark">
                Resultados para "{debouncedSearch}"
              </h3>
              <span className="text-xs text-text-sec-light dark:text-text-sec-dark font-semibold">
                {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'item encontrado' : 'itens encontrados'}
              </span>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="p-12 text-center rounded-3xl border border-dashed border-border-light dark:border-border-dark space-y-3">
                <span className="text-4xl">🔍</span>
                <h4 className="text-base font-bold">Nenhum produto encontrado</h4>
                <p className="text-xs text-text-sec-light dark:text-text-sec-dark max-w-md mx-auto">
                  Não encontramos nenhum item correspondente a "{debouncedSearch}". Tente buscar por
                  outro ingrediente ou nome.
                </p>
                <Button variant="secondary" size="sm" onClick={() => setSearchInput('')}>
                  Limpar busca
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onCustomizePizza={() => handleOpenPizzaBuilder(product)}
                    onAddSimpleProduct={() => handleAddSimpleProduct(product)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Case B: Category Grouped Display */}
        {!debouncedSearch && groupedCategories && (
          <div className="space-y-12">
            {groupedCategories.map(({ category, items }) => (
              <section key={category.id} className="space-y-6">
                {/* Category Header */}
                <div className="flex items-center gap-3 pb-2 border-b border-border-light dark:border-border-dark">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-lg">
                      {category.icon || 'local_pizza'}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold tracking-tight font-display">
                      {category.name}
                    </h3>
                    <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                      {items.length} {items.length === 1 ? 'opção artesanal' : 'opções artesanais'}
                    </p>
                  </div>
                </div>

                {/* Items Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {items.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onCustomizePizza={() => handleOpenPizzaBuilder(product)}
                      onAddSimpleProduct={() => handleAddSimpleProduct(product)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* 5. FLOATING BOTTOM CART BAR (MOBILE ONLY) */}
      {isHydrated && totalCartItems > 0 && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 p-3 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-md border-t border-border-light dark:border-border-dark shadow-2xl animate-slide-in-up">
          <Button
            variant="primary"
            size="lg"
            onClick={openCart}
            className="w-full flex items-center justify-between py-3.5 px-4 shadow-brand"
          >
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-white/20 text-white flex items-center justify-center text-xs font-bold">
                {totalCartItems}
              </span>
              <span className="font-extrabold text-sm">Ver Carrinho</span>
            </div>
            <div className="flex items-center gap-1 font-black text-sm">
              <span>R$ {cartSubtotal.toFixed(2).replace('.', ',')}</span>
              <span className="material-symbols-outlined text-base">arrow_forward</span>
            </div>
          </Button>
        </div>
      )}

      {/* 6. PIZZA BUILDER MODAL */}
      <PizzaBuilderModal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        sizes={pizzaSizes}
        flavors={pizzaFlavors}
        crusts={crusts}
        pricingModel={pricingModel}
        initialFlavor={initialFlavorForBuilder}
        tenantId={tenant.id}
        tenantSlug={tenant.slug}
      />

      {/* 7. CART DRAWER */}
      <CartDrawer
        deliveryFeeBase={tenant.deliveryFeeBase}
        originalDeliveryFeeBase={tenant.originalDeliveryFeeBase}
        activeDynamicPricing={catalog.activeDynamicPricing}
      />

      {/* 7.2 CUSTOMER ACCOUNT MODAL (PROFILE, DELIVERY ADDRESS & ORDER HISTORY ISOLATED BY TENANT) */}
      <CustomerAccountModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        tenantId={tenant.id}
        tenantSlug={tenant.slug}
        tenantName={tenant.businessName}
        initialTab={accountModalTab}
        onProfileUpdated={(updated) => {
          if (updated.name) {
            setCustomerDisplayName(updated.name);
          }
        }}
        onRepeatOrder={handleRepeatOrder}
      />

      {/* 7.5 WHATSAPP GUEST ORDER LOOKUP MODAL (NO LOGIN REQUIRED) */}
      {isOrderLookupOpen && (
        <div
          data-testid="order-lookup-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark p-6 shadow-2xl space-y-5 animate-scale-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black font-display text-text-main-light dark:text-text-main-dark flex items-center gap-2">
                  <span>📦</span> Acompanhar Pedido / QR Code Pix
                </h3>
                <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1">
                  Fechou a página sem querer? Acesse seu QR Code Pix ou rastreamento em tempo real
                  usando apenas seu WhatsApp ou número do pedido.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOrderLookupOpen(false)}
                className="p-1.5 rounded-xl text-text-sec-light hover:text-text-main-light"
                aria-label="Fechar busca de pedido"
              >
                ✕
              </button>
            </div>

            {activeOrder && (
              <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                    Último Pedido neste Aparelho
                  </span>
                  <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-primary/15 text-primary">
                    {activeOrder.orderNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">
                    {getOrderStatusBadgeLabel(activeOrder.status).icon}{' '}
                    {getOrderStatusBadgeLabel(activeOrder.status).label}
                  </span>
                  <span className="font-mono font-bold">
                    R$ {activeOrder.total.toFixed(2).replace('.', ',')}
                  </span>
                </div>
                <div className="flex gap-2 pt-1">
                  {activeOrder.status === 'pending_payment' ? (
                    <Link
                      href={`/order/${activeOrder.id}/payment?tenant=${tenant.slug}`}
                      className="w-full text-center rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-2.5 text-xs shadow-sm transition-all"
                    >
                      📱 Abrir QR Code Pix ({activeOrder.orderNumber})
                    </Link>
                  ) : (
                    <Link
                      href={`/order/${activeOrder.id}/tracking?tenant=${tenant.slug}`}
                      className="w-full text-center rounded-xl bg-primary hover:bg-primary-dark text-white font-black py-2.5 text-xs shadow-sm transition-all"
                    >
                      🛵 Ver Rastreamento ao Vivo ({activeOrder.orderNumber})
                    </Link>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleLookupOrders} className="space-y-3">
              <label className="block text-xs font-bold text-text-sec-light dark:text-text-sec-dark">
                Buscar por WhatsApp / Telefone ou Nº do Pedido (ex: #1045)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  data-testid="order-lookup-input"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="Ex: (11) 98765-4321 ou #1045"
                  className="flex-1 rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSearchingOrders || !lookupInput.trim()}
                >
                  {isSearchingOrders ? 'Buscando...' : 'Buscar'}
                </Button>
              </div>
            </form>

            {hasSearchedOrders && (
              <div className="space-y-2 max-h-60 overflow-y-auto pt-1">
                {lookupResults.length === 0 ? (
                  <p className="text-xs text-center text-text-sec-light dark:text-text-sec-dark py-3">
                    Nenhum pedido encontrado para &ldquo;{lookupInput}&rdquo;. Verifique o telefone
                    ou número informado.
                  </p>
                ) : (
                  lookupResults.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border-light dark:border-border-dark p-3.5 bg-surface-light-subtle dark:bg-surface-dark"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-black">{ord.orderNumber}</span>
                          <span className="text-xs font-bold text-primary">
                            {getOrderStatusBadgeLabel(ord.status).icon}{' '}
                            {getOrderStatusBadgeLabel(ord.status).label}
                          </span>
                        </div>
                        <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark mt-0.5">
                          {ord.customer.name} • R$ {ord.total.toFixed(2).replace('.', ',')}
                        </p>
                      </div>
                      {ord.status === 'pending_payment' ? (
                        <Link
                          href={`/order/${ord.id}/payment?tenant=${tenant.slug}`}
                          className="shrink-0 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3 py-2 text-xs transition-all"
                        >
                          QR Code Pix
                        </Link>
                      ) : (
                        <Link
                          href={`/order/${ord.id}/tracking?tenant=${tenant.slug}`}
                          className="shrink-0 rounded-xl bg-primary hover:bg-primary-dark text-white font-black px-3 py-2 text-xs transition-all"
                        >
                          Rastrear
                        </Link>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 8. FOOTER */}
      <footer className="mt-auto border-t border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card py-8 text-center text-xs text-text-sec-light dark:text-text-sec-dark space-y-4">
        {/* Atendimento por IA & Canais */}
        {tenant.channels &&
          (tenant.channels.whatsappEnabled || tenant.channels.telegramEnabled) && (
            <div className="max-w-2xl mx-auto px-4">
              <div className="p-4 rounded-2xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark shadow-sm">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">🤖</span>
                    <div>
                      <h5 className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
                        Peça com {tenant.channels.agentName || 'Luigi'}, nosso atendente virtual
                      </h5>
                      <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                        Cardápio completo, montagem de pedidos e suporte 24 horas.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {tenant.channels.whatsappEnabled && (
                      <a
                        href={`https://wa.me/${tenant.channels.whatsappPhoneNumberClean || '5511999998888'}?text=${encodeURIComponent(`Olá! Gostaria de fazer um pedido na ${tenant.businessName}.`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all"
                      >
                        <span>WhatsApp</span>
                      </a>
                    )}
                    {tenant.channels.telegramEnabled && (
                      <a
                        href={`https://t.me/${(tenant.channels.telegramBotUsername || 'PizzariaLuigiBot').replace('@', '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-sm transition-all"
                      >
                        <span>Telegram</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        <div className="space-y-1">
          <p className="font-bold text-text-main-light dark:text-text-main-dark">
            {tenant.businessName} • White-Label Pizzaria Platform
          </p>
          <p>
            Horário de atendimento: {tenant.operatingStatus.todaySchedule}. Todos os direitos
            reservados.
          </p>
        </div>
      </footer>

      {/* 9. FLOATING CHANNELS FAB (WHATSAPP & TELEGRAM) */}
      <FloatingChannelsFab
        channels={tenant.channels}
        tenantName={tenant.businessName}
        hasFloatingCart={isHydrated && totalCartItems > 0}
      />
    </div>
  );
}

interface ProductCardProps {
  product: Product;
  onCustomizePizza: () => void;
  onAddSimpleProduct: () => void;
}

function ProductCard({ product, onCustomizePizza, onAddSimpleProduct }: ProductCardProps) {
  return (
    <div className="group rounded-3xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card shadow-card hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden hover:border-primary/50">
      {/* Product Image & Badges */}
      <div className="relative w-full h-48 sm:h-52 overflow-hidden bg-surface-light-subtle dark:bg-surface-dark">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover group-hover:scale-105 transition-transform duration-500"
            unoptimized
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl bg-primary/5 text-primary">
            🍕
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.isFlashSale && product.discountPercent && (
            <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 text-[11px] font-black shadow-lg shadow-amber-950/40 flex items-center gap-1 animate-pulse">
              <span>⚡</span>
              <span>-{product.discountPercent}% OFF • Relâmpago</span>
            </span>
          )}
          {product.tag && (
            <span className="px-2.5 py-1 rounded-lg bg-surface-dark/80 backdrop-blur-md text-white text-[11px] font-bold shadow-sm">
              {product.tag}
            </span>
          )}
          {product.isPizza && (
            <span className="px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-bold shadow-brand-sm">
              Fracionável até 4 sabores
            </span>
          )}
        </div>
      </div>

      {/* Product Content */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-1.5">
          <h4 className="text-base sm:text-lg font-bold text-text-main-light dark:text-text-main-dark group-hover:text-primary transition-colors">
            {product.name}
          </h4>
          {product.description && (
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>

        {/* Price & Action Button */}
        <div className="pt-3 border-t border-border-light dark:border-border-dark flex items-center justify-between gap-2">
          <div>
            {product.isFlashSale &&
            product.originalPrice &&
            product.originalPrice > product.basePrice ? (
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-text-muted-light dark:text-text-muted-dark line-through font-semibold">
                    De R$ {product.originalPrice.toFixed(2).replace('.', ',')}
                  </span>
                  <span className="text-[10px] font-black text-amber-500 bg-amber-500/10 px-1.5 py-0.2 rounded">
                    -{product.discountPercent}%
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    Por
                  </span>
                  <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-display">
                    R$ {product.basePrice.toFixed(2).replace('.', ',')}
                  </span>
                </div>
                {product.savingsAmount && product.savingsAmount > 0 && (
                  <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                    Economize R$ {product.savingsAmount.toFixed(2).replace('.', ',')}
                  </span>
                )}
              </div>
            ) : (
              <div>
                <span className="block text-[11px] text-text-sec-light dark:text-text-sec-dark font-medium">
                  {product.isPizza ? 'A partir de' : 'Preço'}
                </span>
                <span className="text-lg font-extrabold text-primary">
                  R$ {product.basePrice.toFixed(2).replace('.', ',')}
                </span>
              </div>
            )}
          </div>

          {product.isPizza ? (
            <Button
              variant="primary"
              size="sm"
              onClick={onCustomizePizza}
              leftIcon={<span className="text-sm">🍕</span>}
            >
              Montar Pizza
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={onAddSimpleProduct}
              leftIcon={<span className="material-symbols-outlined text-sm">add</span>}
            >
              Adicionar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
