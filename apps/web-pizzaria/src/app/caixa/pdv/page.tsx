'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { OperationalNav } from '../../../components/OperationalNav';
import {
  searchPdvCustomers,
  fetchPdvCatalog,
  submitPdvOrder,
  INITIAL_CRUST_OPTIONS,
  type PdvCustomer,
  type PdvProductItem,
  type PdvPizzaSize,
  type PdvCrustOption,
  type PdvOrderItem,
  type PdvOrderPayload,
} from '../../../lib/pdv-service';
import { PdvThermalReceipt, type PdvReceiptData } from '../../../components/pdv/PdvThermalReceipt';
import { useTenantSession } from '../../../components/providers/TenantSessionProvider';

export default function PdvBalcaoPage() {
  const { tenant } = useTenantSession();
  const tenantId = tenant.id;

  // Catalog state
  const [products, setProducts] = useState<PdvProductItem[]>([]);
  const [sizes, setSizes] = useState<PdvPizzaSize[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Customer state
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerNotes, setCustomerNotes] = useState<string>('');
  const [deliveryType, setDeliveryType] = useState<'balcao' | 'delivery' | 'retirada'>('balcao');
  const [deliveryAddress, setDeliveryAddress] = useState({
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: 'São Paulo',
    postalCode: '',
  });

  // Customer search suggestions
  const [customerSuggestions, setCustomerSuggestions] = useState<PdvCustomer[]>([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState<boolean>(false);

  // Cart / Order state
  const [cartItems, setCartItems] = useState<PdvOrderItem[]>([]);
  const [deliveryFee, setDeliveryFee] = useState<number>(0);
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  // Modals state
  const [pizzaBuilderProduct, setPizzaBuilderProduct] = useState<PdvProductItem | null>(null);
  const [builderSelectedSize, setBuilderSelectedSize] = useState<PdvPizzaSize | null>(null);
  const [builderFlavor1, setBuilderFlavor1] = useState<string>('');
  const [builderFlavor2, setBuilderFlavor2] = useState<string>('');
  const [builderIsHalfHalf, setBuilderIsHalfHalf] = useState<boolean>(false);
  const [builderCrust, setBuilderCrust] = useState<string>('Massa Tradicional Crocante');
  const [crustOptions, setCrustOptions] = useState<PdvCrustOption[]>(INITIAL_CRUST_OPTIONS);
  const [builderNotes, setBuilderNotes] = useState<string>('');

  // Payment modal state
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<'dinheiro' | 'debito' | 'credito' | 'pix'>(
    'dinheiro',
  );
  const [cashGiven, setCashGiven] = useState<string>('');
  const [posMachine, setPosMachine] = useState<string>('Stone Balcão 1');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState<boolean>(false);

  // Success thermal receipt state
  const [receiptData, setReceiptData] = useState<PdvReceiptData | null>(null);

  // DOM Refs for keyboard focus
  const searchInputRef = useRef<HTMLInputElement>(null);
  const customerPhoneRef = useRef<HTMLInputElement>(null);

  // Load catalog for tenant
  const loadCatalog = useCallback(async (tenant: string) => {
    try {
      const data = await fetchPdvCatalog(tenant);
      setProducts(data.products);
      setSizes(data.sizes);
      if (data.crusts && data.crusts.length > 0) {
        setCrustOptions(data.crusts);
        const defaultCrust = data.crusts.find((c) => c.isDefault) || data.crusts[0];
        if (defaultCrust) {
          setBuilderCrust(defaultCrust.name);
        }
      }
      if (data.sizes.length > 0) {
        setBuilderSelectedSize(
          data.sizes.find((s) => s.name.includes('Grande')) || data.sizes[0] || null,
        );
      }
    } catch (err) {
      console.error('[PDV] Failed to load catalog:', err);
    }
  }, []);

  useEffect(() => {
    loadCatalog(tenantId);
  }, [tenantId, loadCatalog]);

  // Check for prefilled customer from CustomerDetailsModal or URL params
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlPhone = urlParams.get('phone');
      const urlName = urlParams.get('name');
      if (urlPhone) setCustomerPhone(urlPhone);
      if (urlName) setCustomerName(urlName);

      const stored = window.sessionStorage.getItem('pdv_prefill_customer');
      if (stored) {
        window.sessionStorage.removeItem('pdv_prefill_customer');
        const parsed = JSON.parse(stored) as {
          name?: string;
          phone?: string;
          address?: {
            street?: string;
            number?: string;
            complement?: string;
            neighborhood?: string;
            city?: string;
            postalCode?: string;
          };
        };
        if (parsed.name) setCustomerName(parsed.name);
        if (parsed.phone) setCustomerPhone(parsed.phone);
        if (parsed.address && parsed.address.street) {
          setDeliveryAddress({
            street: parsed.address.street || '',
            number: parsed.address.number || '',
            complement: parsed.address.complement || '',
            neighborhood: parsed.address.neighborhood || '',
            city: parsed.address.city || 'São Paulo',
            postalCode: parsed.address.postalCode || '',
          });
          setDeliveryType('delivery');
        }
      }
    } catch (e) {
      console.warn('Erro ao carregar cliente pré-selecionado no PDV:', e);
    }
  }, []);

  // Customer search on phone input change
  useEffect(() => {
    if (!customerPhone || customerPhone.length < 2) {
      setCustomerSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      const results = await searchPdvCustomers(customerPhone, tenantId);
      setCustomerSuggestions(results);
      setShowCustomerDropdown(results.length > 0);
    }, 200);

    return () => clearTimeout(timer);
  }, [customerPhone, tenantId]);

  // Totals calculations
  const subtotal = useMemo(() => {
    return cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  }, [cartItems]);

  const totalAmount = useMemo(() => {
    const fee = deliveryType === 'delivery' ? deliveryFee : 0;
    return Math.max(0, subtotal + fee - discountAmount);
  }, [subtotal, deliveryType, deliveryFee, discountAmount]);

  const changeAmount = useMemo(() => {
    const given = parseFloat(cashGiven.replace(',', '.')) || 0;
    return Math.max(0, given - totalAmount);
  }, [cashGiven, totalAmount]);

  // Set delivery fee automatically if delivery is selected
  useEffect(() => {
    if (deliveryType === 'delivery') {
      setDeliveryFee(8.0);
    } else {
      setDeliveryFee(0);
    }
  }, [deliveryType]);

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing inside text inputs, unless special keys like F2, F3, F4, F8, Escape
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'F3') {
        e.preventDefault();
        customerPhoneRef.current?.focus();
        customerPhoneRef.current?.select();
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (cartItems.length > 0 && !showPaymentModal) {
          setShowPaymentModal(true);
        }
      } else if (e.key === 'F8') {
        e.preventDefault();
        handleResetOrder();
      } else if (e.key === 'Escape') {
        if (showPaymentModal) setShowPaymentModal(false);
        if (pizzaBuilderProduct) setPizzaBuilderProduct(null);
        if (receiptData) setReceiptData(null);
        setShowCustomerDropdown(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cartItems, showPaymentModal, pizzaBuilderProduct, receiptData]);

  // Handle customer suggestion pick
  const handleSelectCustomer = (customer: PdvCustomer) => {
    setCustomerName(customer.name);
    setCustomerPhone(customer.phone);
    if (customer.address) {
      setDeliveryAddress({
        street: customer.address.street || '',
        number: customer.address.number || '',
        complement: customer.address.complement || '',
        neighborhood: customer.address.neighborhood || '',
        city: customer.address.city || 'São Paulo',
        postalCode: customer.address.postalCode || '',
      });
      setDeliveryType('delivery');
    }
    setShowCustomerDropdown(false);
  };

  // Add simple item (drink, dessert, single-flavor quick pizza)
  const handleAddQuickItem = (product: PdvProductItem) => {
    if (product.isPizza) {
      // Open pizza customization modal
      setPizzaBuilderProduct(product);
      setBuilderFlavor1(product.name);
      setBuilderFlavor2('');
      setBuilderIsHalfHalf(false);
      setBuilderNotes('');
      return;
    }

    // Direct add beverage/side
    setCartItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.productId === product.id && !item.isPizza);
      if (existingIdx >= 0) {
        const copy = [...prev];
        // eslint-disable-next-line security/detect-object-injection
        const existing = copy[existingIdx]!;
        const newQty = existing.quantity + 1;
        // eslint-disable-next-line security/detect-object-injection
        copy[existingIdx] = {
          ...existing,
          quantity: newQty,
          subtotal: newQty * existing.unitPrice,
        };
        return copy;
      }

      return [
        ...prev,
        {
          uid: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          productName: product.name,
          isPizza: false,
          unitPrice: product.basePrice,
          quantity: 1,
          subtotal: product.basePrice,
        },
      ];
    });
  };

  // Confirm custom pizza builder
  const handleConfirmCustomPizza = () => {
    if (!pizzaBuilderProduct || !builderSelectedSize) return;

    const flavors: string[] = [builderFlavor1];
    if (builderIsHalfHalf && builderFlavor2) {
      flavors.push(builderFlavor2);
    }

    const selectedCrustObj = crustOptions.find((c) => c.name === builderCrust);
    const crustExtra = selectedCrustObj ? selectedCrustObj.price : 0;
    const finalUnitPrice = builderSelectedSize.basePrice + crustExtra;

    const displayName =
      builderIsHalfHalf && builderFlavor2
        ? `Pizza ${builderSelectedSize.name} (1/2 ${builderFlavor1} + 1/2 ${builderFlavor2})`
        : `Pizza ${builderSelectedSize.name} (${builderFlavor1})`;

    setCartItems((prev) => [
      ...prev,
      {
        uid: `pizza-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: pizzaBuilderProduct.id,
        productName: displayName,
        isPizza: true,
        sizeId: builderSelectedSize.id,
        sizeName: builderSelectedSize.name,
        slices: builderSelectedSize.slices,
        flavors,
        crustName: builderCrust !== 'Massa Tradicional Crocante' ? builderCrust : undefined,
        unitPrice: finalUnitPrice,
        quantity: 1,
        notes: builderNotes || undefined,
        subtotal: finalUnitPrice,
      },
    ]);

    setPizzaBuilderProduct(null);
  };

  // Quantity controllers
  const handleUpdateItemQuantity = (uid: string, delta: number) => {
    setCartItems((prev) => {
      return prev
        .map((item) => {
          if (item.uid === uid) {
            const nextQty = item.quantity + delta;
            if (nextQty <= 0) return null;
            return {
              ...item,
              quantity: nextQty,
              subtotal: nextQty * item.unitPrice,
            };
          }
          return item;
        })
        .filter(Boolean) as PdvOrderItem[];
    });
  };

  const handleRemoveItem = (uid: string) => {
    setCartItems((prev) => prev.filter((item) => item.uid !== uid));
  };

  // Reset entire order form
  const handleResetOrder = () => {
    setCartItems([]);
    setCustomerPhone('');
    setCustomerName('');
    setCustomerNotes('');
    setDiscountAmount(0);
    setCashGiven('');
    setShowPaymentModal(false);
    customerPhoneRef.current?.focus();
  };

  // Submit and finalize order
  const handleFinalizeOrder = async () => {
    if (cartItems.length === 0) return;

    setIsSubmittingOrder(true);
    const tenantName = tenant.name;

    const payload: PdvOrderPayload = {
      tenantId,
      orderType: deliveryType,
      customer: {
        name: customerName.trim() || 'Cliente Balcão',
        phone: customerPhone.trim() || '(11) 90000-0000',
        address:
          deliveryType === 'delivery' && deliveryAddress.street
            ? {
                street: deliveryAddress.street,
                number: deliveryAddress.number || 'S/N',
                complement: deliveryAddress.complement,
                neighborhood: deliveryAddress.neighborhood,
                city: deliveryAddress.city,
                postalCode: deliveryAddress.postalCode,
              }
            : undefined,
        notes: customerNotes || undefined,
      },
      items: cartItems,
      subtotal,
      deliveryFee: deliveryType === 'delivery' ? deliveryFee : 0,
      discount: discountAmount,
      totalAmount,
      payment: {
        method: paymentMethod,
        posMachine:
          paymentMethod === 'debito' || paymentMethod === 'credito' ? posMachine : undefined,
        amountReceived:
          paymentMethod === 'dinheiro'
            ? parseFloat(cashGiven.replace(',', '.')) || totalAmount
            : totalAmount,
        changeAmount: paymentMethod === 'dinheiro' ? changeAmount : 0,
      },
      notes: customerNotes || undefined,
    };

    try {
      const result = await submitPdvOrder(payload);

      // Open printable thermal receipt
      setReceiptData({
        orderNumber: result.orderNumber,
        tenantName,
        orderType: deliveryType,
        customerName: payload.customer.name,
        customerPhone: payload.customer.phone,
        address: payload.customer.address,
        items: cartItems,
        subtotal,
        deliveryFee: payload.deliveryFee,
        discount: discountAmount,
        totalAmount,
        paymentMethod,
        amountReceived: payload.payment.amountReceived,
        changeAmount: payload.payment.changeAmount,
        posMachine: payload.payment.posMachine,
        notes: customerNotes || undefined,
        createdAt: new Date().toISOString(),
      });

      setShowPaymentModal(false);
      // Reset cart and customer for next customer
      setCartItems([]);
      setCustomerPhone('');
      setCustomerName('');
      setCustomerNotes('');
      setDiscountAmount(0);
      setCashGiven('');
    } catch (err) {
      console.error('[PDV] Failed to complete order:', err);
      alert('Houve um erro ao registrar o pedido. Tente novamente.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // Filter products by category and search
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCategory =
        selectedCategory === 'todos' ||
        (selectedCategory === 'pizzas' && p.isPizza) ||
        (selectedCategory === 'bebidas' && !p.isPizza);

      const matchesSearch =
        !searchQuery ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.suggestedCode && p.suggestedCode.includes(searchQuery));

      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Top Operational Navigation */}
      <OperationalNav currentTenantId={tenantId} />

      {/* Main PDV Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        {/* ----------------- LEFT 8 COLS: CATALOG & CUSTOMER BAR ----------------- */}
        <div className="lg:col-span-8 flex flex-col border-r border-slate-800 bg-slate-950/70 p-4 overflow-y-auto">
          {/* Quick Customer Header Bar */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 mb-4 shadow-sm relative">
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-400 text-lg">
                  person_search
                </span>
                <span className="font-extrabold text-white">Identificação do Cliente</span>
                <span className="bg-slate-800 text-[10px] font-mono text-slate-400 px-1.5 py-0.5 rounded">
                  F3
                </span>
              </div>

              {/* Order Mode selector */}
              <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setDeliveryType('balcao')}
                  className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    deliveryType === 'balcao'
                      ? 'bg-amber-500 text-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">storefront</span>
                  Balcão
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryType('delivery')}
                  className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    deliveryType === 'delivery'
                      ? 'bg-amber-500 text-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">two_wheeler</span>
                  Entrega
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryType('retirada')}
                  className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    deliveryType === 'retirada'
                      ? 'bg-amber-500 text-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">takeout_dining</span>
                  Retirada
                </button>
              </div>
            </div>

            {/* Inputs: Phone & Name */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 relative">
              <div className="md:col-span-5 relative">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Telefone / WhatsApp (Busca rápida)
                </label>
                <div className="relative">
                  <input
                    ref={customerPhoneRef}
                    type="text"
                    placeholder="(11) 98765-4321 ou digite dígitos..."
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    onFocus={() => {
                      if (customerSuggestions.length > 0) setShowCustomerDropdown(true);
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-mono"
                  />
                  {customerPhone && (
                    <button
                      onClick={() => setCustomerPhone('')}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-white text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Autocomplete Dropdown */}
                {showCustomerDropdown && customerSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden max-h-52 overflow-y-auto">
                    <div className="px-3 py-1.5 bg-slate-950 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Clientes Cadastrados Encontrados:
                    </div>
                    {customerSuggestions.map((cust) => (
                      <div
                        key={cust.id}
                        onClick={() => handleSelectCustomer(cust)}
                        className="px-3 py-2 hover:bg-slate-800 cursor-pointer border-b border-slate-800/60 last:border-0 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white text-xs">{cust.name}</span>
                          <span className="text-[10px] text-amber-400 font-mono">{cust.phone}</span>
                        </div>
                        {cust.address && (
                          <p className="text-[10px] text-slate-400 truncate mt-0.5">
                            📍 {cust.address.street}, {cust.address.number} -{' '}
                            {cust.address.neighborhood}
                          </p>
                        )}
                        <span className="text-[9px] text-slate-500">
                          {cust.ordersCount} pedidos anteriores • {cust.lastOrderDate}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Nome do Cliente
                </label>
                <input
                  type="text"
                  placeholder="Nome do cliente no balcão"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Observações Gerais
                </label>
                <input
                  type="text"
                  placeholder="Ex: Não tocar campainha"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Delivery address row (if delivery selected) */}
            {deliveryType === 'delivery' && (
              <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
                <div className="md:col-span-5">
                  <input
                    type="text"
                    placeholder="Rua / Avenida..."
                    value={deliveryAddress.street}
                    onChange={(e) =>
                      setDeliveryAddress({ ...deliveryAddress, street: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="md:col-span-2">
                  <input
                    type="text"
                    placeholder="Número"
                    value={deliveryAddress.number}
                    onChange={(e) =>
                      setDeliveryAddress({ ...deliveryAddress, number: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="md:col-span-2">
                  <input
                    type="text"
                    placeholder="Apto/Bloco"
                    value={deliveryAddress.complement}
                    onChange={(e) =>
                      setDeliveryAddress({ ...deliveryAddress, complement: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="md:col-span-3">
                  <input
                    type="text"
                    placeholder="Bairro"
                    value={deliveryAddress.neighborhood}
                    onChange={(e) =>
                      setDeliveryAddress({ ...deliveryAddress, neighborhood: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Search & Category Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            {/* Quick search input with F2 badge */}
            <div className="relative flex-1 min-w-[240px]">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-slate-400 text-lg">
                search
              </span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Buscar por nome, código ou ingrediente... [F2]"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-14 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
              <kbd className="absolute right-3 top-2 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                F2
              </kbd>
            </div>

            {/* Category tabs */}
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setSelectedCategory('todos')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  selectedCategory === 'todos'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('pizzas')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  selectedCategory === 'pizzas'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                🍕 Pizzas
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('bebidas')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  selectedCategory === 'bebidas'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                🥤 Bebidas
              </button>
            </div>
          </div>

          {/* Product Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredProducts.map((product) => (
              <div
                key={product.id}
                onClick={() => handleAddQuickItem(product)}
                className="group relative flex flex-col justify-between rounded-2xl bg-slate-900/90 border border-slate-800 p-3 hover:border-orange-500/60 hover:shadow-lg hover:shadow-orange-950/20 active:scale-[0.98] transition-all cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-1 mb-1.5">
                    <span className="font-extrabold text-white text-xs line-clamp-1 group-hover:text-amber-300 transition-colors">
                      {product.name}
                    </span>
                    {product.suggestedCode && (
                      <span className="bg-slate-800 text-slate-400 font-mono text-[9px] px-1.5 py-0.5 rounded font-bold">
                        #{product.suggestedCode}
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] text-slate-400 line-clamp-2 mb-2 leading-relaxed">
                    {product.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                  <span className="font-black text-amber-400 text-xs">
                    R$ {product.basePrice.toFixed(2).replace('.', ',')}
                  </span>

                  <button
                    type="button"
                    className="flex items-center gap-1 rounded-lg bg-orange-600/20 hover:bg-orange-600 text-orange-400 hover:text-white px-2 py-1 text-[11px] font-bold transition-all"
                  >
                    <span>{product.isPizza ? 'Personalizar' : '+ Adicionar'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ----------------- RIGHT 4 COLS: ORDER TICKET / COMANDA ----------------- */}
        <div className="lg:col-span-4 flex flex-col bg-slate-900 border-l border-slate-800 h-full">
          {/* Ticket Header */}
          <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400">receipt_long</span>
              <div>
                <h2 className="text-sm font-extrabold text-white">Comanda Atual</h2>
                <span className="text-[10px] text-slate-400">
                  {cartItems.reduce((acc, i) => acc + i.quantity, 0)} itens •{' '}
                  {deliveryType.toUpperCase()}
                </span>
              </div>
            </div>

            <button
              onClick={handleResetOrder}
              disabled={cartItems.length === 0}
              className="flex items-center gap-1 text-[11px] font-semibold text-rose-400 hover:text-rose-300 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Limpar comanda [F8]"
            >
              <span className="material-symbols-outlined text-sm">delete</span>
              Limpar (F8)
            </button>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 p-3 overflow-y-auto space-y-2">
            {cartItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-52 text-slate-500 text-center px-4">
                <span className="material-symbols-outlined text-4xl text-slate-600 mb-2">
                  shopping_cart
                </span>
                <p className="text-xs font-bold">Nenhum item lançado</p>
                <p className="text-[11px] text-slate-600 mt-1">
                  Pressione <kbd className="text-amber-400 font-mono">F2</kbd> para buscar produtos
                  ou clique no catálogo
                </p>
              </div>
            ) : (
              cartItems.map((item) => (
                <div
                  key={item.uid}
                  className="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5 text-xs hover:border-slate-700 transition-colors"
                >
                  <div className="flex justify-between items-start gap-1">
                    <span className="font-bold text-white leading-tight">{item.productName}</span>
                    <span className="font-mono font-bold text-amber-400 whitespace-nowrap ml-2">
                      R$ {item.subtotal.toFixed(2).replace('.', ',')}
                    </span>
                  </div>

                  {item.flavors && item.flavors.length > 0 && (
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Sabores: {item.flavors.join(' / ')}
                    </p>
                  )}

                  {item.crustName && (
                    <p className="text-[10px] text-amber-300/80">Borda: {item.crustName}</p>
                  )}

                  {item.notes && (
                    <p className="text-[10px] text-rose-300 mt-0.5 font-medium italic">
                      Obs: {item.notes}
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-900">
                    <div className="flex items-center gap-1 bg-slate-900 rounded-lg p-0.5 border border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleUpdateItemQuantity(item.uid, -1)}
                        className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 text-slate-300 hover:text-white font-bold"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-mono font-bold text-white text-xs">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateItemQuantity(item.uid, 1)}
                        className="w-6 h-6 flex items-center justify-center rounded bg-slate-800 text-slate-300 hover:text-white font-bold"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.uid)}
                      className="text-slate-500 hover:text-rose-400 transition-colors p-1"
                      title="Remover"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Ticket Footer & Payment CTA */}
          <div className="p-4 bg-slate-950 border-t border-slate-800 space-y-2">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal:</span>
                <span className="font-mono">R$ {subtotal.toFixed(2).replace('.', ',')}</span>
              </div>
              {deliveryType === 'delivery' && (
                <div className="flex justify-between text-slate-400">
                  <span>Taxa de Entrega:</span>
                  <span className="font-mono">R$ {deliveryFee.toFixed(2).replace('.', ',')}</span>
                </div>
              )}
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-400 font-semibold">
                  <span>Desconto:</span>
                  <span className="font-mono">
                    - R$ {discountAmount.toFixed(2).replace('.', ',')}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-white pt-2 border-t border-slate-800">
                <span>Total a Pagar:</span>
                <span className="font-mono text-lg text-emerald-400">
                  R$ {totalAmount.toFixed(2).replace('.', ',')}
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowPaymentModal(true)}
              disabled={cartItems.length === 0}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 via-teal-600 to-emerald-600 hover:from-emerald-600 hover:to-teal-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-lg shadow-emerald-950/50 active:scale-[0.99] transition-all"
            >
              <span className="material-symbols-outlined text-xl">payments</span>
              <span>Finalizar Pedido [F4]</span>
            </button>
          </div>
        </div>
      </div>

      {/* ---------------- PIZZA CUSTOMIZATION MODAL ---------------- */}
      {pizzaBuilderProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-white animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🍕</span>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {pizzaBuilderProduct.name}
                  </h3>
                  <p className="text-xs text-slate-400">Selecione tamanho, sabores e borda</p>
                </div>
              </div>
              <button
                onClick={() => setPizzaBuilderProduct(null)}
                className="text-slate-400 hover:text-white rounded-lg p-1"
              >
                ✕
              </button>
            </div>

            {/* Size selector */}
            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-300 mb-2">
                1. Escolha o Tamanho da Pizza:
              </label>
              <div className="grid grid-cols-2 gap-2">
                {sizes.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setBuilderSelectedSize(s)}
                    className={`flex flex-col text-left p-3 rounded-xl border text-xs transition-all ${
                      builderSelectedSize?.id === s.id
                        ? 'border-orange-500 bg-orange-500/10 text-white font-bold'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <span className="text-white font-extrabold">{s.name}</span>
                    <span className="text-[10px] text-slate-400">
                      {s.slices} fatias • até {s.maxFlavors} sabores
                    </span>
                    <span className="mt-1 font-mono text-amber-400 font-bold">
                      R$ {s.basePrice.toFixed(2).replace('.', ',')}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Half / Half toggle */}
            <div className="mt-4">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={builderIsHalfHalf}
                  onChange={(e) => setBuilderIsHalfHalf(e.target.checked)}
                  className="w-4 h-4 rounded text-orange-500 focus:ring-orange-500 bg-slate-950 border-slate-700"
                />
                <span>Dividir Pizza Meio a Meio (2 Sabores)</span>
              </label>

              {builderIsHalfHalf && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">1º Sabor (1/2):</label>
                    <select
                      value={builderFlavor1}
                      onChange={(e) => setBuilderFlavor1(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white"
                    >
                      {products
                        .filter((p) => p.isPizza)
                        .map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">2º Sabor (1/2):</label>
                    <select
                      value={builderFlavor2}
                      onChange={(e) => setBuilderFlavor2(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white"
                    >
                      <option value="">Selecione o 2º sabor...</option>
                      {products
                        .filter((p) => p.isPizza)
                        .map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Crust selection */}
            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                2. Borda Recheada:
              </label>
              <select
                value={builderCrust}
                onChange={(e) => setBuilderCrust(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
              >
                {crustOptions.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}{' '}
                    {c.price > 0
                      ? `(+ R$ ${c.price.toFixed(2).replace('.', ',')})`
                      : '(Sem custo adicional)'}
                  </option>
                ))}
              </select>
            </div>

            {/* Kitchen note */}
            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-300 mb-1">
                3. Observação para a Cozinha / Forno:
              </label>
              <input
                type="text"
                placeholder="Ex: Sem cebola, massa bem assada..."
                value={builderNotes}
                onChange={(e) => setBuilderNotes(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500"
              />
            </div>

            {/* Action buttons */}
            <div className="mt-6 flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setPizzaBuilderProduct(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmCustomPizza}
                className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl text-xs shadow-md transition-all"
              >
                Adicionar à Comanda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- PAYMENT & SETTLEMENT MODAL ---------------- */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-white animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-2xl">💰</span>
                <div>
                  <h3 className="text-base font-extrabold text-white">Recebimento & Pagamento</h3>
                  <p className="text-xs text-slate-400">
                    Total a pagar: R$ {totalAmount.toFixed(2).replace('.', ',')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="text-slate-400 hover:text-white rounded-lg p-1"
              >
                ✕
              </button>
            </div>

            {/* Payment Method Selector Pills with keyboard shortcuts 1..4 */}
            <div className="mt-4 grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('dinheiro')}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs transition-all ${
                  paymentMethod === 'dinheiro'
                    ? 'border-emerald-500 bg-emerald-500/20 text-white font-bold shadow-md shadow-emerald-950/40'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                }`}
              >
                <span className="material-symbols-outlined text-xl mb-1 text-emerald-400">
                  payments
                </span>
                <span>Dinheiro</span>
                <kbd className="text-[9px] font-mono mt-1 text-slate-400">[1]</kbd>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('debito')}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs transition-all ${
                  paymentMethod === 'debito'
                    ? 'border-sky-500 bg-sky-500/20 text-white font-bold shadow-md shadow-sky-950/40'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                }`}
              >
                <span className="material-symbols-outlined text-xl mb-1 text-sky-400">
                  credit_card
                </span>
                <span>Débito</span>
                <kbd className="text-[9px] font-mono mt-1 text-slate-400">[2]</kbd>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('credito')}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs transition-all ${
                  paymentMethod === 'credito'
                    ? 'border-indigo-500 bg-indigo-500/20 text-white font-bold shadow-md shadow-indigo-950/40'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                }`}
              >
                <span className="material-symbols-outlined text-xl mb-1 text-indigo-400">
                  credit_score
                </span>
                <span>Crédito</span>
                <kbd className="text-[9px] font-mono mt-1 text-slate-400">[3]</kbd>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('pix')}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs transition-all ${
                  paymentMethod === 'pix'
                    ? 'border-amber-500 bg-amber-500/20 text-white font-bold shadow-md shadow-amber-950/40'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                }`}
              >
                <span className="material-symbols-outlined text-xl mb-1 text-amber-400">
                  qr_code_2
                </span>
                <span>PIX</span>
                <kbd className="text-[9px] font-mono mt-1 text-slate-400">[4]</kbd>
              </button>
            </div>

            {/* Dynamic Payment Details */}
            <div className="mt-4 p-4 rounded-xl bg-slate-950 border border-slate-800">
              {paymentMethod === 'dinheiro' && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-300">
                    Valor Recebido em Dinheiro (R$):
                  </label>
                  <input
                    type="text"
                    autoFocus
                    placeholder={`Ex: ${totalAmount.toFixed(0)} ou valor em notas...`}
                    value={cashGiven}
                    onChange={(e) => setCashGiven(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-lg font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
                  />

                  {/* Fast currency buttons */}
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setCashGiven(totalAmount.toFixed(2))}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-amber-300 font-bold"
                    >
                      Exato (R$ {totalAmount.toFixed(2).replace('.', ',')})
                    </button>
                    {[50, 100, 150, 200].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCashGiven(val.toFixed(2))}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 font-mono"
                      >
                        R$ {val}
                      </button>
                    ))}
                  </div>

                  {/* Real-time Change Indicator */}
                  <div className="mt-3 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-emerald-400 block uppercase">
                        Troco a Devolver:
                      </span>
                      <span className="text-xl font-black font-mono text-emerald-300">
                        R$ {changeAmount.toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-3xl text-emerald-400">
                      price_check
                    </span>
                  </div>
                </div>
              )}

              {(paymentMethod === 'debito' || paymentMethod === 'credito') && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-300">
                    Selecione a Maquininha POS da Loja:
                  </label>
                  <select
                    value={posMachine}
                    onChange={(e) => setPosMachine(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
                  >
                    <option value="Stone Balcão 1">Stone POS Balcão 1 (Principal)</option>
                    <option value="Stone Balcão 2">Stone POS Balcão 2 (Auxiliar)</option>
                    <option value="Cielo Smart">Cielo Smart Lio Terminal</option>
                    <option value="PagBank Pro">PagBank Pro 2</option>
                  </select>

                  <div className="p-3 rounded-xl bg-sky-950/40 border border-sky-500/30 text-xs text-sky-300 flex items-center gap-2">
                    <span className="material-symbols-outlined text-lg">check_circle</span>
                    <span>
                      Passe o cartão do cliente na maquininha selecionada e confirme após o
                      comprovante.
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === 'pix' && (
                <div className="flex flex-col items-center justify-center p-3 text-center space-y-2">
                  <div className="w-28 h-28 bg-white p-2 rounded-xl flex items-center justify-center shadow-md">
                    <div className="w-full h-full border-2 border-black flex items-center justify-center text-black font-black text-xs font-mono">
                      [QR PIX BALCÃO]
                    </div>
                  </div>
                  <p className="text-xs font-bold text-white">
                    Chave Pix Balcão: financeiro@pizzaria.com.br
                  </p>
                  <p className="text-[11px] text-slate-400">
                    O cliente pode apontar a câmera do celular para pagar instantaneamente.
                  </p>
                </div>
              )}
            </div>

            {/* Confirm Payment CTA */}
            <div className="mt-6 flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
              >
                Voltar
              </button>

              <button
                type="button"
                onClick={handleFinalizeOrder}
                disabled={isSubmittingOrder}
                className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold px-6 py-2.5 rounded-xl text-xs shadow-lg shadow-emerald-950/40 transition-all disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-base">check</span>
                <span>
                  {isSubmittingOrder ? 'Processando...' : 'Confirmar & Imprimir Comanda (Enter)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- THERMAL RECEIPT SUCCESS MODAL ---------------- */}
      {receiptData && (
        <PdvThermalReceipt
          data={receiptData}
          onClose={() => setReceiptData(null)}
          onNewOrder={() => {
            setReceiptData(null);
            handleResetOrder();
          }}
        />
      )}
    </div>
  );
}
