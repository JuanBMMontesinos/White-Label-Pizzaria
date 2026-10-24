'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@pizzaria/ui';
import { useCartStore, useCartHydrated } from '../../lib/store/useCartStore';
import {
  fetchAddressByCep,
  calculateDeliveryFreight,
  createOrder,
  getLatestOrderId,
  getOrderFromStorage,
  type DeliveryType,
  type PaymentMethodType,
  type DeliveryAddress,
  type CustomerData,
} from '../../lib/order-service';
import { createClient } from '../../lib/supabase/client';
import {
  fetchTenantCustomerProfile,
  saveTenantCustomerProfile,
} from '../../lib/customer-profile-service';
import { resolveClientTenantSlug } from '../../lib/tenant';
import { applyTenantThemeToDom } from '../../lib/theme';
import {
  validateLuhn,
  detectCardBrand,
  formatCardNumber,
  formatCardExpiry,
  validateCardExpiry,
  validateCardCvv,
} from '../../lib/payment-utils';
import { CardBrandIcon } from '../../components/CardBrandIcon';
import { isEventActive, type DynamicPricingEventRecord } from '../../lib/dynamic-pricing-client';

export default function CheckoutPage() {
  const router = useRouter();
  const isHydrated = useCartHydrated();
  const { items, clearCart, getSubtotal, activeTenantSlug, setActiveTenant } = useCartStore();

  const [activePricingEvent, setActivePricingEvent] = useState<DynamicPricingEventRecord | null>(
    null,
  );

  const [tenantDetails, setTenantDetails] = useState<{ id: string; name: string; slug: string }>({
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Forneria Napoletana Artesanal',
    slug: 'forneria-napoletana',
  });

  const subtotal = isHydrated ? getSubtotal() : 0;

  // Order Type: delivery or takeaway
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('delivery');

  // Customer Identification
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [isProfileLoaded, setIsProfileLoaded] = useState(false);

  // Address
  const [cep, setCep] = useState('');
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [cepError, setCepError] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('São Paulo');
  const [state, setState] = useState('SP');
  const [complement, setComplement] = useState('');
  const [referencePoint, setReferencePoint] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('pix');
  const [deliveryPayType, setDeliveryPayType] = useState<'card_machine' | 'cash'>('card_machine');
  const [needsChange, setNeedsChange] = useState(false);
  const [changeForAmount, setChangeForAmount] = useState('');

  // Card Online fields & validation
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardInstallments, setCardInstallments] = useState(1);

  // Memoized card validation and brand detection
  const cardBrandDetails = useMemo(() => detectCardBrand(cardNumber), [cardNumber]);
  const isCardNumberComplete = cardNumber.replace(/\D/g, '').length >= cardBrandDetails.maxLength;
  const isCardNumberValid = useMemo(() => validateLuhn(cardNumber), [cardNumber]);
  const isCardExpiryValid = useMemo(() => validateCardExpiry(cardExpiry), [cardExpiry]);
  const isCardCvvValid = useMemo(
    () => validateCardCvv(cardCvv, cardBrandDetails.key),
    [cardCvv, cardBrandDetails.key],
  );
  const isCardHolderValid = cardHolder.trim().length >= 3;

  // Coupon
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountPct: number } | null>(
    null,
  );
  const [couponMessage, setCouponMessage] = useState('');

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [redirectingOrder, setRedirectingOrder] = useState<{
    id: string;
    paymentMethod: PaymentMethodType;
    tenantSlug: string;
  } | null>(null);
  const [submitError, setSubmitError] = useState('');

  // Resolve active tenant and load strictly isolated customer profile
  useEffect(() => {
    try {
      const resolvedSlug = resolveClientTenantSlug(activeTenantSlug);

      setActiveTenant(resolvedSlug);

      // Immediately sync local tenant details fallback before async query resolves
      if (resolvedSlug === 'pizzaria-teste-online' || resolvedSlug === 'pizzaria-teste') {
        setTenantDetails({
          id: '33333333-3333-3333-3333-333333333333',
          name: 'Pizzaria Teste',
          slug: 'pizzaria-teste-online',
        });
        applyTenantThemeToDom('#FA6F29', '#23160F');
      } else if (resolvedSlug === 'don-corleone-pizzaria' || resolvedSlug === 'don-corleone') {
        setTenantDetails({
          id: '22222222-2222-2222-2222-222222222222',
          name: 'Don Corleone Pizzaria Gourmet ME',
          slug: 'don-corleone-pizzaria',
        });
        applyTenantThemeToDom('#1B4332', '#2D6A4F');
      } else {
        setTenantDetails({
          id: '11111111-1111-1111-1111-111111111111',
          name: 'Forneria Napoletana Artesanal LTDA',
          slug: 'forneria-napoletana',
        });
        applyTenantThemeToDom('#C1121F', '#780000');
      }

      // Clean unpartitioned legacy customer profile to prevent cross-tenant leaks
      if (typeof window !== 'undefined') {
        localStorage.removeItem('pizzaria_customer_profile');
      }

      // Fetch tenant official information and settings
      const supabase = createClient();
      supabase
        .from('tenants')
        .select('id, business_name, slug')
        .eq('slug', resolvedSlug)
        .maybeSingle()
        .then(async ({ data }) => {
          if (data) {
            setTenantDetails({
              id: data.id,
              name: data.business_name,
              slug: data.slug,
            });
            localStorage.setItem('pizzaria_active_tenant_id', data.id);
            localStorage.setItem('pizzaria_active_tenant_name', data.business_name);
            localStorage.setItem('pizzaria_active_tenant_slug', data.slug);

            const [{ data: settings }, { data: activeEvent }] = await Promise.all([
              supabase
                .from('tenant_settings')
                .select('primary_color, secondary_color')
                .eq('tenant_id', data.id)
                .maybeSingle(),
              supabase
                .from('dynamic_pricing_events')
                .select('*')
                .eq('tenant_id', data.id)
                .eq('status', 'ACTIVE')
                .order('activated_at', { ascending: false })
                .limit(1)
                .maybeSingle(),
            ]);

            if (settings?.primary_color) {
              applyTenantThemeToDom(settings.primary_color, settings.secondary_color || undefined);
            }

            if (activeEvent && isEventActive(activeEvent)) {
              setActivePricingEvent(activeEvent);
            }
          }
        });

      // Tenant-isolated customer profile retrieval!
      if (typeof window !== 'undefined') {
        const tenantProfileKey = `pizzaria_customer_profile_${resolvedSlug}`;
        const savedProfile = localStorage.getItem(tenantProfileKey);
        if (savedProfile) {
          try {
            const parsed = JSON.parse(savedProfile);
            if (parsed.name && parsed.name !== 'Administrador Global') {
              setCustomerName(parsed.name);
              if (parsed.phone) setCustomerPhone(parsed.phone);
              if (parsed.email) setCustomerEmail(parsed.email);
              setIsAuthenticated(true);
            }
            // Restore saved delivery address for this tenant
            const addr = parsed.address || parsed;
            if (addr.cep) setCep(addr.cep);
            if (addr.street) setStreet(addr.street);
            if (addr.number) setNumber(addr.number);
            if (addr.neighborhood) setNeighborhood(addr.neighborhood);
            if (addr.city) setCity(addr.city);
            if (addr.state) setState(addr.state);
            if (addr.complement) setComplement(addr.complement);
            if (addr.referencePoint) setReferencePoint(addr.referencePoint);
          } catch {
            // Ignore malformed profile JSON
          }
        }
        setIsProfileLoaded(true);
      }

      // Check for OAuth callback error in URL query parameters
      if (typeof window !== 'undefined') {
        const currentUrl = new URL(window.location.href);
        const oauthErr =
          currentUrl.searchParams.get('auth_error') ||
          currentUrl.searchParams.get('error_description');
        if (oauthErr) {
          setAuthError(
            oauthErr.includes('provider is not enabled')
              ? 'O login com Google ainda não está habilitado no servidor de autenticação.'
              : `Não foi possível concluir o login com Google: ${oauthErr}`,
          );
          currentUrl.searchParams.delete('auth_error');
          currentUrl.searchParams.delete('error');
          currentUrl.searchParams.delete('error_code');
          currentUrl.searchParams.delete('error_description');
          window.history.replaceState({}, '', currentUrl.toString());
        }
      }

      // Helper to apply authenticated Google/Supabase user session
      const applyAuthenticatedUser = (user: {
        id: string;
        email?: string;
        phone?: string;
        user_metadata?: Record<string, unknown>;
        app_metadata?: Record<string, unknown>;
      }) => {
        const role = (user.user_metadata?.role || user.app_metadata?.role) as string | undefined;
        const isStaffRole =
          role && ['superadmin', 'tenant_admin', 'kitchen', 'attendant', 'courier'].includes(role);
        const isSuperadminUser =
          user.user_metadata?.full_name === 'Administrador Global' ||
          user.email?.includes('superadmin@');

        if (isStaffRole || isSuperadminUser) {
          return;
        }

        setAuthUserId(user.id);
        setIsAuthenticated(true);
        setAuthError('');

        const metaName =
          (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
          (typeof user.user_metadata?.name === 'string' && user.user_metadata.name) ||
          '';

        if (metaName) {
          setCustomerName((prev) => prev || metaName);
        }
        if (user.email) {
          setCustomerEmail((prev) => prev || user.email || '');
        }
        if (user.phone) {
          setCustomerPhone((prev) => prev || user.phone || '');
        }
      };

      // Check active Supabase Auth session (strictly non-staff accounts)
      supabase.auth.getUser().then(({ data: { user } }) => {
        if (user) {
          applyAuthenticatedUser(user);
        }
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          applyAuthenticatedUser(session.user);
        } else {
          setAuthUserId(null);
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    } catch {
      // Ignore storage errors
      return undefined;
    }
  }, [activeTenantSlug, setActiveTenant]);

  // Load customer profile and delivery address from Supabase (`public.tenant_customers`) when logged in
  useEffect(() => {
    if (!authUserId || !tenantDetails.id) return;
    let isMounted = true;

    fetchTenantCustomerProfile(tenantDetails.id, tenantDetails.slug).then((remoteProfile) => {
      if (!isMounted || !remoteProfile) return;
      if (remoteProfile.name && remoteProfile.name !== 'Administrador Global') {
        setCustomerName(remoteProfile.name);
      }
      if (remoteProfile.email) {
        setCustomerEmail(remoteProfile.email);
      }
      if (remoteProfile.phone) {
        setCustomerPhone((prev) => prev || remoteProfile.phone);
      }
      if (remoteProfile.address) {
        const addr = remoteProfile.address;
        if (addr.cep) setCep((prev) => prev || addr.cep);
        if (addr.street) setStreet((prev) => prev || addr.street);
        if (addr.number) setNumber((prev) => prev || addr.number);
        if (addr.neighborhood) setNeighborhood((prev) => prev || addr.neighborhood);
        if (addr.city) setCity(addr.city);
        if (addr.state) setState(addr.state);
        if (addr.complement) setComplement((prev) => prev || addr.complement || '');
        if (addr.referencePoint) setReferencePoint((prev) => prev || addr.referencePoint || '');
      }
    });

    return () => {
      isMounted = false;
    };
  }, [authUserId, tenantDetails.id, tenantDetails.slug]);

  // Auto-persist customer profile and address changes strictly isolated per tenant (localStorage + Supabase)
  useEffect(() => {
    if (!isProfileLoaded || typeof window === 'undefined') return;
    const currentSlug = tenantDetails.slug || activeTenantSlug;
    if (!currentSlug) return;
    if (customerName === 'Administrador Global') return;

    const hasCustomerData = customerName.trim().length > 0 || customerPhone.trim().length > 0;
    const hasAddressData =
      cep.trim().length > 0 || street.trim().length > 0 || number.trim().length > 0;

    if (hasCustomerData || hasAddressData) {
      const tenantProfileKey = `pizzaria_customer_profile_${currentSlug}`;
      const addressObj: DeliveryAddress = {
        cep: cep.trim(),
        street: street.trim(),
        number: number.trim(),
        neighborhood: neighborhood.trim(),
        city: city.trim() || 'São Paulo',
        state: state.trim() || 'SP',
        complement: complement.trim() || undefined,
        referencePoint: referencePoint.trim() || undefined,
      };

      try {
        const profileToSave = {
          name: customerName.trim(),
          phone: customerPhone.trim(),
          email: customerEmail.trim() || undefined,
          address: addressObj,
        };
        localStorage.setItem(tenantProfileKey, JSON.stringify(profileToSave));
      } catch {
        // Ignore localStorage quota errors
      }

      if (authUserId && tenantDetails.id && customerName.trim().length >= 2) {
        const syncTimer = setTimeout(() => {
          void saveTenantCustomerProfile({
            tenantId: tenantDetails.id,
            tenantSlug: currentSlug,
            name: customerName.trim(),
            email: customerEmail.trim() || undefined,
            phone: customerPhone.trim(),
            address: hasAddressData ? addressObj : undefined,
          });
        }, 900);

        return () => clearTimeout(syncTimer);
      }
    }
    return undefined;
  }, [
    isProfileLoaded,
    authUserId,
    tenantDetails.id,
    customerName,
    customerPhone,
    customerEmail,
    cep,
    street,
    number,
    neighborhood,
    city,
    state,
    complement,
    referencePoint,
    tenantDetails.slug,
    activeTenantSlug,
  ]);

  // Se o cliente escolher "Retirar na Loja" (takeaway), o pagamento presencial ("cash") não é permitido.
  // Reverte automaticamente a seleção para 'pix' (pagamento online).
  useEffect(() => {
    if (deliveryType === 'takeaway' && paymentMethod === 'cash') {
      setPaymentMethod('pix');
    }
  }, [deliveryType, paymentMethod]);

  // Format phone number as (XX) XXXXX-XXXX
  const handlePhoneChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 11);
    if (raw.length <= 2) {
      setCustomerPhone(raw ? `(${raw}` : '');
    } else if (raw.length <= 7) {
      setCustomerPhone(`(${raw.slice(0, 2)}) ${raw.slice(2)}`);
    } else {
      setCustomerPhone(`(${raw.slice(0, 2)}) ${raw.slice(2, 7)}-${raw.slice(7)}`);
    }
  };

  // Google Social Sign-in (OAuth 2.0 PKCE via /auth/callback)
  const handleGoogleSignIn = async () => {
    try {
      setIsAuthLoading(true);
      setAuthError('');
      const supabase = createClient();

      let redirectTo: string | undefined = undefined;
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        const tenantParam = searchParams.get('tenant');
        const nextPath = tenantParam
          ? `/checkout?tenant=${encodeURIComponent(tenantParam)}`
          : '/checkout';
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

  // Sign out from Google session
  const handleGoogleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setAuthUserId(null);
      setCustomerEmail('');
    } catch {
      // Ignore signout error
    }
  };

  // Dedicated CEP search action (for button click, Enter key, or 8th digit auto-trigger)
  const handleSearchCep = async (targetCep?: string) => {
    const raw = (targetCep !== undefined ? targetCep : cep).replace(/\D/g, '');

    if (raw.length === 0) {
      setCepError('Por favor, informe o CEP para buscar o endereço.');
      const cepInput = document.getElementById('checkout-cep-input');
      if (cepInput) cepInput.focus();
      return;
    }

    if (raw.length < 8) {
      setCepError('Por favor, digite um CEP válido com 8 dígitos.');
      const cepInput = document.getElementById('checkout-cep-input');
      if (cepInput) cepInput.focus();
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
        // Auto focus number
        const numberInput = document.getElementById('checkout-number-input');
        if (numberInput) numberInput.focus();
      } else {
        setCepError('CEP não encontrado. Preencha o endereço manualmente.');
      }
    } catch {
      setCepError(
        'Não foi possível buscar o CEP automaticamente. Preencha o endereço manualmente.',
      );
    } finally {
      setIsSearchingCep(false);
    }
  };

  // Format CEP on input change and auto-search on 8 digits
  const handleCepChange = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 8);
    const formatted = clean.length > 5 ? `${clean.slice(0, 5)}-${clean.slice(5)}` : clean;
    setCep(formatted);
    if (cepError) setCepError('');

    if (clean.length === 8) {
      handleSearchCep(clean);
    }
  };

  // Format card number with intelligent brand spacing and auto-focus
  const handleCardNumberChange = (val: string) => {
    const { formatted, brand } = formatCardNumber(val);
    setCardNumber(formatted);

    // Auto-focus para validade quando completar os dígitos do cartão
    const digits = formatted.replace(/\D/g, '');
    if (digits.length === brand.maxLength) {
      const expiryInput = document.getElementById('checkout-card-expiry-input');
      if (expiryInput) expiryInput.focus();
    }
  };

  // Format card expiry MM/AA and auto-focus to CVV
  const handleCardExpiryChange = (val: string) => {
    const formatted = formatCardExpiry(val);
    setCardExpiry(formatted);

    if (formatted.length === 5) {
      const cvvInput = document.getElementById('checkout-card-cvv-input');
      if (cvvInput) cvvInput.focus();
    }
  };

  // Apply Coupon
  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = couponInput.trim().toUpperCase();
    if (clean === 'PIZZA10' || clean === 'PRIMEIRACOMPRA') {
      setAppliedCoupon({ code: clean, discountPct: 10 });
      setCouponMessage('Cupom de 10% de desconto aplicado com sucesso! 🍕');
    } else if (clean === 'FRETEGRATIS') {
      setAppliedCoupon({ code: clean, discountPct: 5 });
      setCouponMessage('Cupom promocional aplicado!');
    } else {
      setCouponMessage('Cupom inválido ou expirado.');
    }
  };

  // Calculations
  const peakSurcharge =
    activePricingEvent?.event_type === 'PEAK_MODULATION' && deliveryType === 'delivery'
      ? Number(activePricingEvent.delivery_surcharge) || 2.0
      : 0;
  const freightCalc = calculateDeliveryFreight(cep, deliveryType, subtotal);
  const deliveryFee =
    freightCalc.fee > 0 && !freightCalc.freeShipping
      ? freightCalc.fee + peakSurcharge
      : freightCalc.fee;
  const discountAmount = appliedCoupon
    ? Math.round(subtotal * (appliedCoupon.discountPct / 100) * 100) / 100
    : 0;
  const total = Math.max(
    0,
    Math.round((subtotal + deliveryFee - discountAmount + Number.EPSILON) * 100) / 100,
  );

  // Change calculation for cash payment
  const numericChangeFor = parseFloat(changeForAmount.replace(',', '.')) || 0;
  const calculatedChange = numericChangeFor > total ? numericChangeFor - total : 0;

  // Form Validation
  const isCustomerValid =
    customerName.trim().length >= 3 && customerPhone.replace(/\D/g, '').length >= 10;

  const isAddressValid =
    deliveryType === 'takeaway' ||
    (street.trim().length >= 3 && number.trim().length >= 1 && neighborhood.trim().length >= 2);

  const isCardValid =
    paymentMethod !== 'credit_card' ||
    (isCardNumberValid && isCardExpiryValid && isCardCvvValid && isCardHolderValid);

  const isPaymentValid = deliveryType === 'delivery' || paymentMethod !== 'cash';

  const isFormValid =
    items.length > 0 && isCustomerValid && isAddressValid && isCardValid && isPaymentValid;

  // Submission
  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const deliveryAddress: DeliveryAddress | undefined =
        deliveryType === 'delivery'
          ? {
              cep: cep.trim(),
              street: street.trim(),
              number: number.trim(),
              neighborhood: neighborhood.trim(),
              city: city.trim(),
              state: state.trim(),
              complement: complement.trim() || undefined,
              referencePoint: referencePoint.trim() || undefined,
            }
          : undefined;

      // Save customer profile and delivery address strictly isolated for this tenant
      const customer: CustomerData = {
        name: customerName.trim(),
        phone: customerPhone.trim(),
        email: customerEmail.trim() || undefined,
      };
      if (typeof window !== 'undefined') {
        const profileToSave = {
          ...customer,
          address: deliveryAddress,
        };
        localStorage.setItem(
          `pizzaria_customer_profile_${tenantDetails.slug}`,
          JSON.stringify(profileToSave),
        );
      }

      if (authUserId && tenantDetails.id) {
        await saveTenantCustomerProfile({
          tenantId: tenantDetails.id,
          tenantSlug: tenantDetails.slug,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          address: deliveryAddress,
        });
      }

      // Determine final payment method code
      let finalPaymentMethod: PaymentMethodType = paymentMethod;
      if (paymentMethod === 'cash') {
        if (deliveryType === 'takeaway') {
          finalPaymentMethod = 'pix';
        } else {
          finalPaymentMethod = deliveryPayType === 'cash' ? 'cash' : 'card_on_delivery';
        }
      }

      const order = await createOrder({
        tenantId: tenantDetails.id,
        tenantName: tenantDetails.name,
        customerProfileId: authUserId,
        customer,
        deliveryType,
        deliveryAddress,
        items,
        subtotal,
        deliveryFee,
        discount: discountAmount,
        total,
        paymentMethod: finalPaymentMethod,
        customerNotes: orderNotes.trim() || undefined,
        changeFor:
          finalPaymentMethod === 'cash' && needsChange && numericChangeFor > total
            ? numericChangeFor
            : undefined,
        cardBrand: paymentMethod === 'credit_card' ? cardBrandDetails.name : undefined,
        cardLast4:
          paymentMethod === 'credit_card' ? cardNumber.replace(/\D/g, '').slice(-4) : undefined,
        installments: paymentMethod === 'credit_card' ? cardInstallments : 1,
      });

      const resolvedTenantSlug = tenantDetails.slug || activeTenantSlug || 'forneria-napoletana';
      const targetUrl =
        finalPaymentMethod === 'pix' ? `/order/${order.id}/payment` : `/order/${order.id}/tracking`;

      setRedirectingOrder({
        id: order.id,
        paymentMethod: finalPaymentMethod,
        tenantSlug: resolvedTenantSlug,
      });

      // Clear shopping cart for THIS tenant
      clearCart(resolvedTenantSlug);

      // Route according to payment method, preserving tenant
      router.push(targetUrl);
    } catch (err: unknown) {
      console.error('Order creation error:', err);
      const msg =
        err instanceof Error
          ? err.message
          : 'Houve um erro ao processar seu pedido. Por favor, tente novamente.';
      setSubmitError(msg);
      setIsSubmitting(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold text-text-sec-light dark:text-text-sec-dark">
            Carregando checkout seguro...
          </span>
        </div>
      </div>
    );
  }

  if (redirectingOrder || (isSubmitting && items.length === 0)) {
    const isPixRedirect = (redirectingOrder?.paymentMethod ?? paymentMethod) === 'pix';
    const fallbackHref = redirectingOrder
      ? redirectingOrder.paymentMethod === 'pix'
        ? `/order/${redirectingOrder.id}/payment`
        : `/order/${redirectingOrder.id}/tracking`
      : null;

    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark font-body">
        <div className="max-w-md w-full bg-surface-light dark:bg-surface-dark-card rounded-3xl p-8 border border-border-light dark:border-border-dark shadow-xl text-center space-y-5">
          <div className="w-16 h-16 mx-auto border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <h2 className="text-xl font-black text-text-main-light dark:text-text-main-dark font-display">
            {isPixRedirect ? 'Gerando seu QR Code Pix...' : 'Confirmando seu pedido...'}
          </h2>
          <p className="text-sm text-text-sec-light dark:text-text-sec-dark">
            {isPixRedirect
              ? 'Estamos preparando o ambiente seguro de pagamento instantâneo para o seu pedido.'
              : 'Encaminhando seu pedido diretamente para a cozinha.'}
          </p>
          {fallbackHref && (
            <Link href={fallbackHref} className="block pt-2">
              <Button variant="primary" size="lg" className="w-full shadow-brand font-bold">
                {isPixRedirect ? 'Ver QR Code Pix Agora →' : 'Acompanhar Pedido →'}
              </Button>
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    const latestOrderId = getLatestOrderId(tenantDetails.id);
    const latestOrder = latestOrderId ? getOrderFromStorage(latestOrderId) : null;
    const hasPendingPixOrder =
      latestOrder &&
      latestOrder.paymentMethod === 'pix' &&
      latestOrder.status === 'pending_payment' &&
      (!latestOrder.pix?.expiresAt || new Date(latestOrder.pix.expiresAt).getTime() > Date.now());
    const hasActiveTrackingOrder =
      latestOrder &&
      !hasPendingPixOrder &&
      latestOrder.status !== 'canceled' &&
      latestOrder.status !== 'completed';

    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark font-body">
        <div className="max-w-md w-full bg-surface-light dark:bg-surface-dark-card rounded-3xl p-8 border border-border-light dark:border-border-dark shadow-xl text-center space-y-5">
          <div className="w-20 h-20 mx-auto rounded-full bg-primary/10 text-primary flex items-center justify-center text-4xl">
            🛒
          </div>
          <h2 className="text-2xl font-black text-text-main-light dark:text-text-main-dark font-display">
            Seu carrinho está vazio
          </h2>
          <p className="text-sm text-text-sec-light dark:text-text-sec-dark">
            Não há pizzas no carrinho para {tenantDetails.name}. Adicione itens no cardápio para
            continuar.
          </p>

          {hasPendingPixOrder && latestOrder && (
            <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20 text-left space-y-3">
              <div className="text-xs">
                <strong className="text-primary font-bold block">
                  ⏳ Pedido {latestOrder.orderNumber} aguardando pagamento Pix
                </strong>
                <span className="text-text-sec-light dark:text-text-sec-dark">
                  Total: R$ {latestOrder.total.toFixed(2).replace('.', ',')}
                </span>
              </div>
              <Link href={`/order/${latestOrder.id}/payment`} className="block">
                <Button variant="primary" size="md" className="w-full shadow-brand font-bold">
                  Abrir QR Code Pix do Pedido {latestOrder.orderNumber} →
                </Button>
              </Link>
            </div>
          )}

          {hasActiveTrackingOrder && latestOrder && (
            <div className="p-4 rounded-2xl bg-feedback-success/10 border border-feedback-success/30 text-left space-y-3">
              <div className="text-xs">
                <strong className="text-feedback-success font-bold block">
                  🍕 Pedido {latestOrder.orderNumber} em andamento
                </strong>
                <span className="text-text-sec-light dark:text-text-sec-dark">
                  Total: R$ {latestOrder.total.toFixed(2).replace('.', ',')}
                </span>
              </div>
              <Link href={`/order/${latestOrder.id}/tracking`} className="block">
                <Button variant="primary" size="md" className="w-full shadow-brand font-bold">
                  Acompanhar Pedido {latestOrder.orderNumber} ao Vivo →
                </Button>
              </Link>
            </div>
          )}

          <Link href="/" className="block">
            <Button
              variant={hasPendingPixOrder || hasActiveTrackingOrder ? 'secondary' : 'primary'}
              size="lg"
              className="w-full shadow-brand font-bold"
            >
              Ver Cardápio
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark font-body text-text-main-light dark:text-text-main-dark pb-20">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-md border-b border-border-light dark:border-border-dark py-4 transition-all">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-text-sec-light dark:text-text-sec-dark hover:text-primary font-bold text-sm transition-colors"
          >
            <span className="material-symbols-outlined text-xl">arrow_back</span>
            <span className="hidden sm:inline">Voltar ao Cardápio</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="text-2xl">🍕</span>
            <div>
              <h1 className="text-base sm:text-lg font-black font-display leading-tight">
                Checkout Transparente • {tenantDetails.name}
              </h1>
              <p className="text-[11px] text-feedback-success font-semibold flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">lock</span>
                Ambiente 100% Seguro
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs text-text-sec-light dark:text-text-sec-dark block">Total</span>
            <strong className="text-primary font-black text-base sm:text-lg">
              R$ {total.toFixed(2).replace('.', ',')}
            </strong>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <form onSubmit={handleConfirmOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Flow Column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Client Identification */}
            <div className="p-6 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-card space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                    1
                  </span>
                  <div>
                    <h2 className="text-base font-bold">Identificação do Cliente</h2>
                    <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                      Login rápido sem senhas complexas
                    </p>
                  </div>
                </div>

                {isAuthenticated && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-feedback-success/15 text-feedback-success flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">verified</span>
                    Identificado
                  </span>
                )}
              </div>

              {/* Login Social Google Option */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {authUserId ? (
                  <div className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-feedback-success/40 bg-feedback-success/10 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-feedback-success text-base shrink-0">
                        check_circle
                      </span>
                      <div className="truncate">
                        <span className="font-bold text-text-main-light dark:text-text-main-dark block truncate">
                          Conectado com Google
                        </span>
                        {customerEmail && (
                          <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block truncate">
                            {customerEmail}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignOut}
                      className="text-[11px] font-bold text-primary hover:underline shrink-0 px-2 py-1"
                    >
                      Trocar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="google-signin-btn"
                    onClick={handleGoogleSignIn}
                    disabled={isAuthLoading}
                    className="flex items-center justify-center gap-3 p-3 rounded-2xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark hover:bg-border-light/20 transition-all text-xs font-bold disabled:opacity-60 cursor-pointer"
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
                    <span>
                      {isAuthLoading ? 'Redirecionando ao Google...' : 'Continuar com Google'}
                    </span>
                  </button>
                )}

                <div className="flex items-center justify-center p-3 rounded-2xl border border-primary/30 bg-primary/5 text-primary text-xs font-bold">
                  <span className="material-symbols-outlined text-base mr-1.5">chat</span>
                  <span>WhatsApp Sem Senha</span>
                </div>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-feedback-error/10 border border-feedback-error/30 text-feedback-error text-xs font-semibold flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-base shrink-0">error</span>
                  <span>{authError}</span>
                </div>
              )}

              {/* Direct inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                    Nome Completo *
                  </label>
                  <div className="relative">
                    <input
                      data-testid="customer-name-input"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (e.target.value.trim().length >= 3) setIsAuthenticated(true);
                      }}
                      placeholder="Ex: Carlos Silva"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                    />
                    <span className="material-symbols-outlined absolute left-2.5 top-2.5 text-text-sec-light dark:text-text-sec-dark text-lg">
                      person
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                    Telefone / WhatsApp *
                  </label>
                  <div className="relative">
                    <input
                      data-testid="customer-phone-input"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="(11) 98765-4321"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                    />
                    <span className="material-symbols-outlined absolute left-2.5 top-2.5 text-text-sec-light dark:text-text-sec-dark text-lg">
                      phone_iphone
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Order Type & Delivery */}
            <div className="p-6 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-card space-y-5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                  2
                </span>
                <div>
                  <h2 className="text-base font-bold">Tipo de Pedido & Local</h2>
                  <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                    Escolha como deseja receber suas pizzas
                  </p>
                </div>
              </div>

              {/* Delivery vs Takeaway Tabs */}
              <div className="grid grid-cols-2 gap-3 p-1.5 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark">
                <button
                  type="button"
                  onClick={() => setDeliveryType('delivery')}
                  className={`py-3 px-4 rounded-xl flex items-center justify-center gap-2 font-bold text-xs sm:text-sm transition-all ${
                    deliveryType === 'delivery'
                      ? 'bg-primary text-white shadow-brand'
                      : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg">moped</span>
                  <span>Entrega (Delivery)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryType('takeaway')}
                  className={`py-3 px-4 rounded-xl flex items-center justify-center gap-2 font-bold text-xs sm:text-sm transition-all ${
                    deliveryType === 'takeaway'
                      ? 'bg-primary text-white shadow-brand'
                      : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg">storefront</span>
                  <span>Retirar na Loja (Grátis)</span>
                </button>
              </div>

              {/* Takeaway Info Box */}
              {deliveryType === 'takeaway' ? (
                <div className="p-4 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-2 animate-fade-in">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-primary text-2xl mt-0.5">
                      store
                    </span>
                    <div className="space-y-1">
                      <strong className="text-sm block">Pizzaria Bella Napoli - Matriz</strong>
                      <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                        Rua das Fornalhas, 120 - Jardins, São Paulo - SP
                      </p>
                      <div className="flex items-center gap-2 pt-1 text-[11px] font-semibold text-feedback-success">
                        <span className="material-symbols-outlined text-sm">schedule</span>
                        <span>Pronto para retirada em aprox. 20 a 30 minutos</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Delivery Address Form */
                <div className="space-y-4 animate-fade-in">
                  {/* CEP Input with ViaCEP */}
                  <div>
                    <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                      CEP do Endereço *
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          id="checkout-cep-input"
                          data-testid="cep-input"
                          type="text"
                          required={deliveryType === 'delivery'}
                          value={cep}
                          onChange={(e) => handleCepChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSearchCep();
                            }
                          }}
                          placeholder="00000-000"
                          maxLength={9}
                          className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                        />
                        <span className="material-symbols-outlined absolute left-2.5 top-2.5 text-text-sec-light dark:text-text-sec-dark text-lg">
                          pin_drop
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSearchCep()}
                        disabled={isSearchingCep}
                        aria-label="Buscar CEP"
                        className="px-4 py-2.5 bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark hover:border-primary disabled:opacity-50 disabled:cursor-wait rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                      >
                        {isSearchingCep ? (
                          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <span className="material-symbols-outlined text-sm">search</span>
                        )}
                        <span>{isSearchingCep ? 'Buscando...' : 'Buscar CEP'}</span>
                      </button>
                    </div>

                    {cepError && (
                      <p className="text-xs text-feedback-error mt-1 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">error</span>
                        {cepError}
                      </p>
                    )}

                    {/* Dynamic Freight Indicator */}
                    {cep.replace(/\D/g, '').length === 8 && !cepError && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-feedback-success/10 border border-feedback-success/20 flex items-center justify-between text-xs text-feedback-success font-semibold">
                        <div className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-sm">check_circle</span>
                          <span>Área de Entrega Atendida</span>
                        </div>
                        <span>
                          {freightCalc.freeShipping
                            ? 'Frete Grátis!'
                            : `Frete: R$ ${deliveryFee.toFixed(2).replace('.', ',')} (${freightCalc.estimatedMinutes} min)`}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Rua / Avenida *
                      </label>
                      <input
                        data-testid="street-input"
                        type="text"
                        required={deliveryType === 'delivery'}
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Nome do logradouro"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Número *
                      </label>
                      <input
                        id="checkout-number-input"
                        data-testid="number-input"
                        type="text"
                        required={deliveryType === 'delivery'}
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                        placeholder="123"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Bairro *
                      </label>
                      <input
                        data-testid="neighborhood-input"
                        type="text"
                        required={deliveryType === 'delivery'}
                        value={neighborhood}
                        onChange={(e) => setNeighborhood(e.target.value)}
                        placeholder="Bairro"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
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
                        placeholder="Apto 42, Bloco B"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                      Ponto de Referência
                    </label>
                    <input
                      type="text"
                      value={referencePoint}
                      onChange={(e) => setReferencePoint(e.target.value)}
                      placeholder="Próximo à padaria / esquina com rua X"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                    />
                  </div>
                </div>
              )}

              {/* General Order Notes */}
              <div>
                <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                  Observações para a Cozinha ou Entrega
                </label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Ex: Tocar o interfone 42, deixar na portaria, caprichar no orégano..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                />
              </div>
            </div>

            {/* Step 3: Payment Methods */}
            <div className="p-6 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-card space-y-5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                  3
                </span>
                <div>
                  <h2 className="text-base font-bold">Forma de Pagamento</h2>
                  <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                    Selecione como prefere pagar
                  </p>
                </div>
              </div>

              {/* Payment Methods Selection */}
              <div
                className={`grid grid-cols-1 ${
                  deliveryType === 'takeaway' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                } gap-3`}
              >
                {/* Pix (Recomendado) */}
                <button
                  data-testid="payment-pix-btn"
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`relative p-4 rounded-2xl border-2 text-left transition-all ${
                    paymentMethod === 'pix'
                      ? 'border-primary bg-primary/10 shadow-brand-sm'
                      : 'border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark hover:border-primary/40'
                  }`}
                >
                  <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-feedback-success text-white shadow-sm">
                    Recomendado
                  </span>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-2xl">💠</span>
                    <span className="font-extrabold text-sm">Pix</span>
                  </div>
                  <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark leading-tight">
                    Liberação imediata no caixa. QR Code instantâneo.
                  </p>
                </button>

                {/* Cartão de Crédito Online */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('credit_card')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all ${
                    paymentMethod === 'credit_card'
                      ? 'border-primary bg-primary/10 shadow-brand-sm'
                      : 'border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-2xl">💳</span>
                    <span className="font-extrabold text-sm">Cartão Online</span>
                  </div>
                  <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark leading-tight">
                    Formulário seguro tokenizado. Parcelamento em até 6x.
                  </p>
                </button>

                {/* Pagar na Entrega (Apenas para Delivery) */}
                {deliveryType === 'delivery' && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    className={`p-4 rounded-2xl border-2 text-left transition-all ${
                      paymentMethod === 'cash'
                        ? 'border-primary bg-primary/10 shadow-brand-sm'
                        : 'border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-2xl">🛵</span>
                      <span className="font-extrabold text-sm">Na Entrega</span>
                    </div>
                    <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark leading-tight">
                      Pague ao receber (Maquininha ou Dinheiro).
                    </p>
                  </button>
                )}
              </div>

              {/* Informative banner for Takeaway orders */}
              {deliveryType === 'takeaway' && (
                <div className="p-3.5 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark flex items-center gap-2.5 text-xs text-text-sec-light dark:text-text-sec-dark animate-fade-in">
                  <span className="material-symbols-outlined text-primary text-base flex-shrink-0">
                    storefront
                  </span>
                  <span>
                    Para pedidos com <strong>retirada no balcão</strong>, o pagamento é realizado
                    online (Pix ou Cartão) para agilizar e garantir o início imediato do preparo da
                    sua pizza.
                  </span>
                </div>
              )}

              {/* Pix Details Notice */}
              {paymentMethod === 'pix' && (
                <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 space-y-2 animate-fade-in text-xs">
                  <div className="flex items-center gap-2 font-bold text-primary">
                    <span className="material-symbols-outlined text-lg">bolt</span>
                    <span>Liberação Instantânea na Cozinha</span>
                  </div>
                  <p className="text-text-sec-light dark:text-text-sec-dark leading-relaxed">
                    Ao confirmar o pedido, o <strong>QR Code Pix</strong> e a chave{' '}
                    <strong>Copia e Cola</strong> serão exibidos com validade de 15 minutos. Nosso
                    sistema detecta a aprovação em tempo real e encaminha seu pedido para o forno
                    automaticamente!
                  </p>
                </div>
              )}

              {/* Credit Card Online Form */}
              {paymentMethod === 'credit_card' && (
                <div className="p-5 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm">shield</span>
                      Dados do Cartão (Token Seguro SSL)
                    </span>
                    <span
                      data-testid="card-brand-badge"
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all flex items-center gap-2 ${cardBrandDetails.badgeBg} ${cardBrandDetails.badgeText} ${cardBrandDetails.badgeBorder}`}
                    >
                      {cardBrandDetails.key !== 'unknown' ? (
                        <CardBrandIcon brand={cardBrandDetails.key} size="xs" />
                      ) : (
                        <span className="material-symbols-outlined text-sm">
                          {cardBrandDetails.iconName}
                        </span>
                      )}
                      <span>{cardBrandDetails.name}</span>
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                      Número do Cartão *
                    </label>
                    <div className="relative flex items-center">
                      {/* Left Brand Logo / Icon Indicator */}
                      <div className="absolute left-3 top-0 bottom-0 flex items-center justify-center pointer-events-none z-10">
                        <CardBrandIcon
                          brand={cardBrandDetails.key}
                          size="md"
                          className="transition-all duration-200"
                        />
                      </div>

                      <input
                        id="checkout-card-number-input"
                        data-testid="card-number-input"
                        type="text"
                        required={paymentMethod === 'credit_card'}
                        value={cardNumber}
                        onChange={(e) => handleCardNumberChange(e.target.value)}
                        placeholder={
                          cardBrandDetails.formatPattern === 'amex'
                            ? '0000 000000 00000'
                            : '0000 0000 0000 0000'
                        }
                        maxLength={cardBrandDetails.formatPattern === 'amex' ? 17 : 19}
                        className={`w-full pl-[56px] pr-20 py-2.5 text-sm rounded-xl border bg-surface-light dark:bg-surface-dark-card focus:outline-none transition-all font-mono tracking-wide ${
                          isCardNumberComplete
                            ? isCardNumberValid
                              ? 'border-feedback-success ring-1 ring-feedback-success/30'
                              : 'border-feedback-error ring-1 ring-feedback-error/30'
                            : 'border-border-light dark:border-border-dark focus:ring-2 focus:ring-primary'
                        }`}
                      />

                      {/* Right Validation Status Indicator */}
                      {isCardNumberComplete && (
                        <div className="absolute right-3 top-0 bottom-0 flex items-center pointer-events-none">
                          {isCardNumberValid ? (
                            <span
                              className="text-feedback-success flex items-center gap-1 text-xs font-bold animate-fade-in"
                              title="Cartão válido"
                            >
                              <span className="material-symbols-outlined text-lg">
                                check_circle
                              </span>
                              <span className="text-[11px]">Válido</span>
                            </span>
                          ) : (
                            <span
                              className="text-feedback-error flex items-center gap-1 text-xs font-bold animate-fade-in"
                              title="Número inválido"
                            >
                              <span className="material-symbols-outlined text-lg">error</span>
                              <span className="text-[11px]">Inválido</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Helper validation messages */}
                    {isCardNumberComplete && !isCardNumberValid && (
                      <p className="text-xs text-feedback-error mt-1.5 flex items-center gap-1 animate-fade-in font-medium">
                        <span className="material-symbols-outlined text-xs">error</span>
                        Número de cartão inválido pelo algoritmo de verificação.
                      </p>
                    )}
                    {isCardNumberComplete && isCardNumberValid && (
                      <p className="text-xs text-feedback-success mt-1.5 flex items-center gap-1 animate-fade-in font-medium">
                        <span className="material-symbols-outlined text-xs">verified</span>
                        Cartão {cardBrandDetails.name} validado com sucesso.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                      Nome Impresso no Cartão *
                    </label>
                    <input
                      id="checkout-card-holder-input"
                      data-testid="card-holder-input"
                      type="text"
                      required={paymentMethod === 'credit_card'}
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                      placeholder="NOME COMO NO CARTAO"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card focus:ring-2 focus:ring-primary focus:outline-none transition-all uppercase"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Validade (MM/AA) *
                      </label>
                      <input
                        id="checkout-card-expiry-input"
                        data-testid="card-expiry-input"
                        type="text"
                        required={paymentMethod === 'credit_card'}
                        value={cardExpiry}
                        onChange={(e) => handleCardExpiryChange(e.target.value)}
                        placeholder="12/28"
                        maxLength={5}
                        className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-surface-light dark:bg-surface-dark-card focus:outline-none transition-all text-center font-mono ${
                          cardExpiry.length === 5
                            ? isCardExpiryValid
                              ? 'border-feedback-success ring-1 ring-feedback-success/30'
                              : 'border-feedback-error ring-1 ring-feedback-error/30'
                            : 'border-border-light dark:border-border-dark focus:ring-2 focus:ring-primary'
                        }`}
                      />
                      {cardExpiry.length === 5 && !isCardExpiryValid && (
                        <p className="text-[11px] text-feedback-error mt-1 flex items-center gap-0.5">
                          <span className="material-symbols-outlined text-[12px]">error</span>
                          Expirado ou inválido
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        CVV *
                      </label>
                      <input
                        id="checkout-card-cvv-input"
                        data-testid="card-cvv-input"
                        type="password"
                        required={paymentMethod === 'credit_card'}
                        value={cardCvv}
                        onChange={(e) =>
                          setCardCvv(
                            e.target.value.replace(/\D/g, '').slice(0, cardBrandDetails.cvvLength),
                          )
                        }
                        placeholder={cardBrandDetails.cvvLength === 4 ? '1234' : '123'}
                        maxLength={cardBrandDetails.cvvLength}
                        className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-surface-light dark:bg-surface-dark-card focus:outline-none transition-all text-center font-mono ${
                          cardCvv.length >= cardBrandDetails.cvvLength
                            ? 'border-feedback-success ring-1 ring-feedback-success/30'
                            : 'border-border-light dark:border-border-dark focus:ring-2 focus:ring-primary'
                        }`}
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                        Parcelas
                      </label>
                      <select
                        value={cardInstallments}
                        onChange={(e) => setCardInstallments(Number(e.target.value))}
                        className="w-full px-3 py-2.5 text-xs rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                      >
                        <option value={1}>
                          1x de R$ {total.toFixed(2).replace('.', ',')} (sem juros)
                        </option>
                        <option value={2}>
                          2x de R$ {(total / 2).toFixed(2).replace('.', ',')} (sem juros)
                        </option>
                        <option value={3}>
                          3x de R$ {(total / 3).toFixed(2).replace('.', ',')} (sem juros)
                        </option>
                        <option value={4}>
                          4x de R$ {(total / 4).toFixed(2).replace('.', ',')} (sem juros)
                        </option>
                        <option value={5}>
                          5x de R$ {(total / 5).toFixed(2).replace('.', ',')} (sem juros)
                        </option>
                        <option value={6}>
                          6x de R$ {(total / 6).toFixed(2).replace('.', ',')} (sem juros)
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Pay on Delivery Sub-options (somente para delivery) */}
              {paymentMethod === 'cash' && deliveryType === 'delivery' && (
                <div className="p-5 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-4 animate-fade-in">
                  <span className="text-xs font-bold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider block">
                    Como deseja pagar na entrega?
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                        deliveryPayType === 'card_machine'
                          ? 'border-primary bg-primary/10 font-bold'
                          : 'border-border-light dark:border-border-dark hover:border-primary/40'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryPayType"
                        checked={deliveryPayType === 'card_machine'}
                        onChange={() => setDeliveryPayType('card_machine')}
                        className="text-primary focus:ring-primary"
                      />
                      <div className="text-xs">
                        <span className="block font-bold">Maquininha de Cartão</span>
                        <span className="text-text-sec-light dark:text-text-sec-dark text-[11px]">
                          Débito ou Crédito levada pelo motoboy
                        </span>
                      </div>
                    </label>

                    <label
                      className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                        deliveryPayType === 'cash'
                          ? 'border-primary bg-primary/10 font-bold'
                          : 'border-border-light dark:border-border-dark hover:border-primary/40'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryPayType"
                        checked={deliveryPayType === 'cash'}
                        onChange={() => setDeliveryPayType('cash')}
                        className="text-primary focus:ring-primary"
                      />
                      <div className="text-xs">
                        <span className="block font-bold">Dinheiro em Espécie</span>
                        <span className="text-text-sec-light dark:text-text-sec-dark text-[11px]">
                          Informe se vai precisar de troco
                        </span>
                      </div>
                    </label>
                  </div>

                  {/* Change for cash */}
                  {deliveryPayType === 'cash' && (
                    <div className="pt-3 border-t border-border-light dark:border-border-dark space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          id="needs-change-checkbox"
                          type="checkbox"
                          checked={needsChange}
                          onChange={(e) => setNeedsChange(e.target.checked)}
                          className="w-4 h-4 text-primary rounded border-border-light focus:ring-primary"
                        />
                        <label
                          htmlFor="needs-change-checkbox"
                          className="text-xs font-bold cursor-pointer"
                        >
                          Preciso de troco
                        </label>
                      </div>

                      {needsChange && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 animate-fade-in">
                          <div className="w-full sm:w-48">
                            <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                              Troco para quanto?
                            </label>
                            <div className="relative">
                              <span className="absolute left-3 top-2.5 text-xs font-bold text-text-sec-light">
                                R$
                              </span>
                              <input
                                type="text"
                                value={changeForAmount}
                                onChange={(e) => setChangeForAmount(e.target.value)}
                                placeholder={(total + 10).toFixed(2).replace('.', ',')}
                                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card focus:ring-2 focus:ring-primary focus:outline-none"
                              />
                            </div>
                          </div>

                          {numericChangeFor > total && (
                            <div className="p-2.5 rounded-xl bg-feedback-success/10 border border-feedback-success/20 text-xs text-feedback-success font-bold flex items-center gap-1.5 self-end">
                              <span className="material-symbols-outlined text-sm">savings</span>
                              <span>
                                Seu troco será de R$ {calculatedChange.toFixed(2).replace('.', ',')}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Summary Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-card space-y-5 sticky top-24">
              <div className="flex items-center justify-between pb-3 border-b border-border-light dark:border-border-dark">
                <h2 className="text-base font-bold font-display">Resumo do Pedido</h2>
                <span className="text-xs font-bold text-text-sec-light dark:text-text-sec-dark">
                  {items.length} {items.length === 1 ? 'item' : 'itens'}
                </span>
              </div>

              {/* Items List */}
              <div className="max-h-72 overflow-y-auto space-y-3 pr-1">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark text-xs space-y-1.5 transition-all"
                  >
                    <div className="flex justify-between items-start font-bold">
                      <div className="space-y-0.5">
                        <span className="text-text-main-light dark:text-text-main-dark">
                          {item.quantity}x {item.name}
                        </span>
                        {item.isFlashSale && (
                          <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-black bg-amber-500/20 text-amber-500 uppercase">
                            ⚡ Oferta Relâmpago
                          </span>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        {item.isFlashSale &&
                          item.originalUnitPrice &&
                          item.originalUnitPrice > item.unitPrice && (
                            <span className="block text-[10px] text-text-muted-light dark:text-text-muted-dark line-through font-semibold">
                              R${' '}
                              {(item.originalUnitPrice * item.quantity)
                                .toFixed(2)
                                .replace('.', ',')}
                            </span>
                          )}
                        <span
                          className={`font-extrabold ${
                            item.isFlashSale
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-primary'
                          }`}
                        >
                          R$ {item.subtotal.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                    </div>

                    {item.isPizza && item.flavors && (
                      <div className="text-[11px] text-text-sec-light dark:text-text-sec-dark space-y-0.5">
                        {item.flavors.map((fl, fIdx) => (
                          <div key={fIdx}>
                            •{' '}
                            {fl.fraction === 1
                              ? 'Inteira'
                              : `${fl.fraction === 0.5 ? '1/2' : fl.fraction === 0.25 ? '1/4' : '1/3'}`}{' '}
                            {fl.name}
                            {fl.notes && <span className="italic pl-1">({fl.notes})</span>}
                          </div>
                        ))}
                        {item.crust && item.crust.additionalPrice > 0 && (
                          <div className="text-primary font-semibold">• {item.crust.name}</div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Coupon Form */}
              <div className="pt-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Cupom (ex: PIZZA10)"
                    className="flex-1 px-3 py-2 text-xs rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark uppercase focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-3.5 py-2 bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark hover:border-primary rounded-xl text-xs font-bold transition-all"
                  >
                    Aplicar
                  </button>
                </div>
                {couponMessage && (
                  <p
                    className={`text-[11px] mt-1.5 font-semibold ${
                      appliedCoupon ? 'text-feedback-success' : 'text-feedback-error'
                    }`}
                  >
                    {couponMessage}
                  </p>
                )}
              </div>

              {/* Peak Surcharge Callout */}
              {peakSurcharge > 0 && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm text-rose-400">
                    local_fire_department
                  </span>
                  <span>
                    Taxa de alta demanda (+R$ {peakSurcharge.toFixed(2).replace('.', ',')}) incluída
                    na entrega.
                  </span>
                </div>
              )}

              {/* Cost Breakdown */}
              <div className="pt-3 border-t border-border-light dark:border-border-dark space-y-2 text-xs text-text-sec-light dark:text-text-sec-dark">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-text-main-light dark:text-text-main-dark">
                    R$ {subtotal.toFixed(2).replace('.', ',')}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-1.5">
                    <span>Taxa de Entrega</span>
                    {peakSurcharge > 0 && (
                      <span className="text-[10px] font-bold text-rose-500 bg-rose-500/10 px-1.5 py-0.2 rounded">
                        Pico (+R$ {peakSurcharge.toFixed(2).replace('.', ',')})
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-text-main-light dark:text-text-main-dark">
                    {deliveryType === 'takeaway' || freightCalc.freeShipping ? (
                      <span className="text-feedback-success font-bold uppercase">Grátis</span>
                    ) : (
                      `R$ ${deliveryFee.toFixed(2).replace('.', ',')}`
                    )}
                  </span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between text-feedback-success font-semibold">
                    <span>Desconto ({appliedCoupon?.code})</span>
                    <span>- R$ {discountAmount.toFixed(2).replace('.', ',')}</span>
                  </div>
                )}

                <div className="flex justify-between text-base font-black text-text-main-light dark:text-text-main-dark pt-3 border-t border-border-light dark:border-border-dark">
                  <span>Total</span>
                  <span className="text-primary text-2xl font-black">
                    R$ {total.toFixed(2).replace('.', ',')}
                  </span>
                </div>
              </div>

              {/* Error Message if any */}
              {submitError && (
                <div className="p-3 rounded-xl bg-feedback-error/10 border border-feedback-error/20 text-xs text-feedback-error font-semibold flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base">error</span>
                  <span>{submitError}</span>
                </div>
              )}

              {/* Final Submit CTA */}
              <Button
                data-testid="confirm-order-btn"
                type="submit"
                variant="primary"
                size="lg"
                disabled={!isFormValid || isSubmitting}
                isLoading={isSubmitting}
                className="w-full text-base py-4 shadow-brand font-black tracking-wide"
              >
                {isSubmitting
                  ? 'Processando seu pedido...'
                  : paymentMethod === 'pix'
                    ? 'Pagar com Pix Instantâneo →'
                    : paymentMethod === 'credit_card'
                      ? `Pagar R$ ${total.toFixed(2).replace('.', ',')} no Cartão →`
                      : 'Confirmar e Enviar Pedido →'}
              </Button>

              <div className="text-[11px] text-center text-text-sec-light dark:text-text-sec-dark flex items-center justify-center gap-1.5 pt-1">
                <span className="material-symbols-outlined text-sm text-feedback-success">
                  verified_user
                </span>
                <span>Compra protegida com garantia de sabor e entrega rápida</span>
              </div>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
