'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button, Badge } from '@pizzaria/ui';
import type {
  PizzaSize,
  PizzaFlavor,
  CrustOption,
  PizzaPricingModel,
  CartItem,
  CartFlavorSelection,
} from '../lib/types';
import { useCartStore } from '../lib/store/useCartStore';

export interface PizzaBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  sizes: PizzaSize[];
  flavors: PizzaFlavor[];
  crusts: CrustOption[];
  pricingModel?: PizzaPricingModel;
  initialFlavor?: PizzaFlavor | null;
  tenantId?: string;
  tenantSlug?: string;
}

type Step = 1 | 2 | 3;

interface FlavorSlot {
  slotIndex: number;
  fractionLabel: string;
  fractionValue: number;
  flavor: PizzaFlavor | null;
  notes: string;
}

export function PizzaBuilderModal({
  isOpen,
  onClose,
  sizes,
  flavors,
  crusts,
  pricingModel = 'highest',
  initialFlavor = null,
  tenantId,
  tenantSlug,
}: PizzaBuilderModalProps) {
  const addItem = useCartStore((state) => state.addItem);

  // Default to 'Grande' or first available size
  const defaultSize = useMemo(() => {
    return sizes.find((s) => s.name.toLowerCase().includes('grande')) ?? sizes[0] ?? null;
  }, [sizes]);

  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [selectedSize, setSelectedSize] = useState<PizzaSize | null>(defaultSize);
  const [flavorCount, setFlavorCount] = useState<number>(1);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);
  const [slots, setSlots] = useState<FlavorSlot[]>([]);
  const [selectedCrust, setSelectedCrust] = useState<CrustOption>(
    crusts[0] ?? { type: 'traditional', name: 'Massa Tradicional', additionalPrice: 0 },
  );
  const [flavorSearch, setFlavorSearch] = useState<string>('');

  // Synchronize slots whenever selectedSize or flavorCount changes
  useEffect(() => {
    if (!selectedSize) return;

    const count = Math.min(flavorCount, selectedSize.maxFlavors);
    const fraction = 1 / count;
    const fractionLabel =
      count === 1 ? 'Inteira' : count === 2 ? '1/2' : count === 3 ? '1/3' : '1/4';

    setSlots((prev) => {
      const newSlots: FlavorSlot[] = [];
      for (let i = 0; i < count; i++) {
        const existing = prev.find((s) => s.slotIndex === i);
        newSlots.push({
          slotIndex: i,
          fractionLabel,
          fractionValue: fraction,
          flavor: existing?.flavor ?? (i === 0 && initialFlavor ? initialFlavor : null),
          notes: existing?.notes ?? '',
        });
      }
      return newSlots;
    });

    if (activeSlotIndex >= count) {
      setActiveSlotIndex(0);
    }
  }, [selectedSize, flavorCount, initialFlavor, activeSlotIndex]);

  // Reset or preset when modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      if (initialFlavor) {
        // Pre-fill slot 0 with clicked flavor
        setSlots((prev) => prev.map((s, idx) => (idx === 0 ? { ...s, flavor: initialFlavor } : s)));
      }
    }
  }, [isOpen, initialFlavor]);

  // Close with ESC key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Live Price Calculation with Dynamic Promotional Pricing Support
  const priceBreakdown = useMemo(() => {
    const basePrice = selectedSize ? selectedSize.basePrice : 0;
    const crustPrice = selectedCrust ? selectedCrust.additionalPrice : 0;

    const selectedFlavorObjects = slots
      .map((s) => s.flavor)
      .filter((f): f is PizzaFlavor => f !== null);

    let flavorAdditional = 0;

    if (selectedFlavorObjects.length > 0) {
      if (pricingModel === 'highest') {
        // Model A: Highest priced flavor determines additional price
        flavorAdditional = Math.max(...selectedFlavorObjects.map((f) => f.additionalPrice));
      } else {
        // Model B: Weighted average
        flavorAdditional = slots.reduce((acc, slot) => {
          if (slot.flavor) {
            return acc + slot.flavor.additionalPrice * slot.fractionValue;
          }
          return acc;
        }, 0);
      }
    }

    const rawTotal =
      Math.round((basePrice + flavorAdditional + crustPrice + Number.EPSILON) * 100) / 100;

    // Calculate dynamic promotional discount for slots with promotional flavors
    let promotionalSavings = 0;
    const hasPromotionalFlavors = slots.some((s) => s.flavor?.isFlashSale);

    if (hasPromotionalFlavors && selectedFlavorObjects.length > 0) {
      slots.forEach((slot) => {
        if (slot.flavor?.isFlashSale && slot.flavor.discountPercent) {
          const slotProportionalBase =
            (basePrice + slot.flavor.additionalPrice) * slot.fractionValue;
          const slotDiscount = slotProportionalBase * (slot.flavor.discountPercent / 100);
          promotionalSavings += slotDiscount;
        }
      });
    }

    promotionalSavings = Math.round((promotionalSavings + Number.EPSILON) * 100) / 100;
    const finalTotal = Math.max(
      0,
      Math.round((rawTotal - promotionalSavings + Number.EPSILON) * 100) / 100,
    );

    return {
      basePrice,
      crustPrice,
      flavorAdditional: Math.round((flavorAdditional + Number.EPSILON) * 100) / 100,
      originalTotal: rawTotal,
      promotionalSavings,
      total: finalTotal,
      hasFlashSale: promotionalSavings > 0,
      highestFlavorName:
        pricingModel === 'highest' && selectedFlavorObjects.length > 0
          ? [...selectedFlavorObjects].sort((a, b) => b.additionalPrice - a.additionalPrice)[0]
              ?.name
          : null,
    };
  }, [selectedSize, selectedCrust, slots, pricingModel]);

  // Validation: Check if every configured slot has a flavor
  const missingSlotsCount = useMemo(() => {
    return slots.filter((s) => s.flavor === null).length;
  }, [slots]);

  const isComplete = missingSlotsCount === 0 && selectedSize !== null;

  // Handlers
  const handleSelectFlavorForActiveSlot = (flavor: PizzaFlavor) => {
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.slotIndex === activeSlotIndex) {
          return { ...slot, flavor };
        }
        return slot;
      }),
    );

    // Auto-advance to next empty slot if any
    const nextEmpty = slots.find((s) => s.slotIndex !== activeSlotIndex && s.flavor === null);
    if (nextEmpty) {
      setActiveSlotIndex(nextEmpty.slotIndex);
    }
  };

  const handleClearSlot = (slotIdx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSlots((prev) =>
      prev.map((slot) => (slot.slotIndex === slotIdx ? { ...slot, flavor: null } : slot)),
    );
    setActiveSlotIndex(slotIdx);
  };

  const handleUpdateNotes = (slotIdx: number, notes: string) => {
    setSlots((prev) =>
      prev.map((slot) => (slot.slotIndex === slotIdx ? { ...slot, notes } : slot)),
    );
  };

  const handleAddToCart = () => {
    if (!isComplete || !selectedSize) return;

    const formattedFlavors: CartFlavorSelection[] = slots.map((s) => ({
      flavorId: s.flavor!.id,
      productId: s.flavor!.productId,
      name: s.flavor!.name,
      additionalPrice: s.flavor!.additionalPrice,
      fraction: s.fractionValue,
      slices: Math.round(selectedSize.slices * s.fractionValue),
      notes: s.notes.trim() || undefined,
    }));

    const flavorNames = formattedFlavors
      .map(
        (f) =>
          `${f.fraction === 1 ? '' : f.fraction === 0.5 ? '1/2 ' : f.fraction === 0.25 ? '1/4 ' : '1/3 '}${f.name}`,
      )
      .join(' + ');

    const newCartItem: Omit<CartItem, 'id' | 'subtotal'> = {
      productId: formattedFlavors[0]?.productId ?? selectedSize.id,
      tenantId,
      tenantSlug,
      name: `Pizza ${selectedSize.name} (${flavorNames})`,
      description: `Massa artesanal, ${selectedSize.slices} fatias. ${selectedCrust.name}.`,
      imageUrl:
        slots[0]?.flavor?.imageUrl ||
        'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=600&q=80',
      isPizza: true,
      quantity: 1,
      unitPrice: priceBreakdown.total,
      originalUnitPrice: priceBreakdown.hasFlashSale ? priceBreakdown.originalTotal : undefined,
      isFlashSale: priceBreakdown.hasFlashSale,
      savingsAmount: priceBreakdown.hasFlashSale ? priceBreakdown.promotionalSavings : undefined,
      size: {
        id: selectedSize.id,
        name: selectedSize.name,
        slices: selectedSize.slices,
        basePrice: selectedSize.basePrice,
      },
      flavors: formattedFlavors,
      crust: {
        type: selectedCrust.type,
        name: selectedCrust.name,
        additionalPrice: selectedCrust.additionalPrice,
      },
      notes: slots
        .filter((s) => s.notes.trim())
        .map((s) => `${s.flavor?.name}: ${s.notes}`)
        .join(' | '),
    };

    addItem(newCartItem, tenantSlug);
    onClose();
  };

  const filteredFlavors = useMemo(() => {
    if (!flavorSearch.trim()) return flavors;
    const term = flavorSearch.toLowerCase();
    return flavors.filter(
      (f) =>
        f.name.toLowerCase().includes(term) ||
        (f.description && f.description.toLowerCase().includes(term)),
    );
  }, [flavors, flavorSearch]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="pizza-builder-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-4xl bg-surface-light dark:bg-surface-dark rounded-2xl sm:rounded-3xl shadow-2xl border border-border-light dark:border-border-dark overflow-hidden z-10 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xl">
              🍕
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-text-main-light dark:text-text-main-dark">
                Monte sua Pizza Fracionada
              </h2>
              <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                Personalize tamanho, combinação de sabores artesanais e borda recheada
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-text-sec-light dark:text-text-sec-dark hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label="Fechar modal"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Wizard Stepper Tabs */}
        <div className="grid grid-cols-3 border-b border-border-light dark:border-border-dark text-xs sm:text-sm font-semibold bg-surface-light dark:bg-surface-dark">
          <button
            onClick={() => setCurrentStep(1)}
            className={`py-3 px-2 flex items-center justify-center gap-1.5 transition-colors border-b-2 ${
              currentStep === 1
                ? 'border-primary text-primary font-bold bg-primary/5'
                : 'border-transparent text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center font-bold">
              1
            </span>
            <span>Tamanho</span>
            {selectedSize && (
              <span className="hidden md:inline text-xs text-text-muted-light dark:text-text-muted-dark">
                ({selectedSize.name})
              </span>
            )}
          </button>

          <button
            onClick={() => setCurrentStep(2)}
            className={`py-3 px-2 flex items-center justify-center gap-1.5 transition-colors border-b-2 ${
              currentStep === 2
                ? 'border-primary text-primary font-bold bg-primary/5'
                : 'border-transparent text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center font-bold">
              2
            </span>
            <span>Sabores</span>
            <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
              {slots.filter((s) => s.flavor !== null).length}/{slots.length}
            </span>
          </button>

          <button
            onClick={() => setCurrentStep(3)}
            className={`py-3 px-2 flex items-center justify-center gap-1.5 transition-colors border-b-2 ${
              currentStep === 3
                ? 'border-primary text-primary font-bold bg-primary/5'
                : 'border-transparent text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center font-bold">
              3
            </span>
            <span>Borda & Observações</span>
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* STEP 1: SIZE SELECTION */}
          {currentStep === 1 && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-text-main-light dark:text-text-main-dark">
                    Passo 1: Escolha o Tamanho da Pizza
                  </h3>
                  <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                    O tamanho define a quantidade de fatias e o limite de sabores fracionados
                    permitidos.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {sizes.map((size) => {
                  const isSelected = selectedSize?.id === size.id;
                  return (
                    <div
                      key={size.id}
                      data-testid={`pizza-size-${size.name
                        .toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')}`}
                      role="button"
                      aria-label={`Tamanho ${size.name}`}
                      onClick={() => {
                        setSelectedSize(size);
                        if (flavorCount > size.maxFlavors) {
                          setFlavorCount(size.maxFlavors);
                        }
                      }}
                      className={`cursor-pointer rounded-2xl p-4 sm:p-5 border-2 transition-all flex flex-col justify-between relative ${
                        isSelected
                          ? 'border-primary bg-primary/5 shadow-brand-sm'
                          : 'border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card hover:border-primary/50'
                      }`}
                    >
                      {isSelected && (
                        <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center shadow-sm">
                          <span className="material-symbols-outlined text-sm">check</span>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-2xl font-bold">
                          {size.slices === 4
                            ? '🍕'
                            : size.slices === 6
                              ? '✨'
                              : size.slices === 8
                                ? '⭐'
                                : '👑'}
                        </div>
                        <h4 className="text-lg font-extrabold text-text-main-light dark:text-text-main-dark">
                          {size.name}
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="default" size="sm">
                            {size.slices} Fatias
                          </Badge>
                          <Badge variant="primary" size="sm">
                            Até {size.maxFlavors} {size.maxFlavors === 1 ? 'sabor' : 'sabores'}
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-border-light dark:border-border-dark flex items-baseline justify-between">
                        <span className="text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
                          A partir de
                        </span>
                        <span className="text-lg font-extrabold text-primary">
                          R$ {size.basePrice.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {selectedSize && (
                <div className="flex justify-end pt-4">
                  <Button
                    data-testid="advance-to-flavors-btn"
                    variant="primary"
                    size="md"
                    onClick={() => setCurrentStep(2)}
                    rightIcon={
                      <span className="material-symbols-outlined text-base">arrow_forward</span>
                    }
                  >
                    Avançar para Sabores
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: FLAVORS SELECTION & VISUAL PIZZA */}
          {currentStep === 2 && selectedSize && (
            <div className="space-y-6 animate-fade-in">
              {/* Flavor splitting mode selector & Pricing banner */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark-card border border-border-light dark:border-border-dark">
                <div className="space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">
                    Divisão de Sabores
                  </span>
                  <h4 className="text-sm sm:text-base font-extrabold text-text-main-light dark:text-text-main-dark">
                    Em quantos sabores você quer dividir sua pizza {selectedSize.name}?
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {Array.from({ length: selectedSize.maxFlavors }, (_, i) => i + 1).map((count) => {
                    const isActive = flavorCount === count;
                    const label =
                      count === 1
                        ? '1 Sabor (Inteira)'
                        : count === 2
                          ? '2 Sabores (1/2 cada)'
                          : count === 3
                            ? '3 Sabores (1/3 cada)'
                            : '4 Sabores (1/4 cada)';

                    return (
                      <button
                        key={count}
                        data-testid={`split-${count}-flavors-btn`}
                        onClick={() => setFlavorCount(count)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          isActive
                            ? 'bg-primary text-white shadow-brand-sm scale-105'
                            : 'bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark text-text-sec-light dark:text-text-sec-dark hover:border-primary/50'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TENANT PRICING RULE CALLOUT BANNER */}
              <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/5 text-primary text-xs sm:text-sm flex items-start sm:items-center gap-3">
                <span className="material-symbols-outlined text-primary text-xl flex-shrink-0 mt-0.5 sm:mt-0">
                  info
                </span>
                <div className="flex-1">
                  <span className="font-extrabold">Regra de Preço do Estabelecimento: </span>
                  {pricingModel === 'highest' ? (
                    <span>
                      <strong>Preço baseado no sabor de maior valor</strong>. O valor adicional da
                      pizza será determinado pelo sabor de maior valor entre os escolhidos.
                    </span>
                  ) : (
                    <span>
                      <strong>Preço por Média Ponderada</strong>. O valor adicional será calculado
                      proporcionalmente de acordo com a fração de cada sabor selecionado.
                    </span>
                  )}
                  {priceBreakdown.highestFlavorName && priceBreakdown.flavorAdditional > 0 && (
                    <span className="block mt-1 font-semibold text-text-main-light dark:text-text-main-dark">
                      Sabor que define o adicional atual: {priceBreakdown.highestFlavorName} (+ R${' '}
                      {priceBreakdown.flavorAdditional.toFixed(2).replace('.', ',')})
                    </span>
                  )}
                </div>
              </div>

              {/* TWO COLUMN INTERFACE: VISUAL PIZZA PREVIEW + FLAVORS LIST */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT: VISUAL PIZZA GRAPHIC & ACTIVE SLOTS */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center p-4 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark-card border border-border-light dark:border-border-dark">
                  <span className="text-xs font-bold text-text-sec-light dark:text-text-sec-dark mb-2">
                    Representação Gráfica da Pizza
                  </span>

                  {/* SVG PIZZA GRAPHIC */}
                  <div className="relative w-56 h-56 sm:w-64 sm:h-64 my-2">
                    <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-xl select-none">
                      <defs>
                        {/* Outer Crust Gradient */}
                        <radialGradient id="crustGradient" cx="50%" cy="50%" r="50%">
                          <stop offset="85%" stopColor="#C26A20" />
                          <stop offset="93%" stopColor="#9A4310" />
                          <stop offset="100%" stopColor="#6C2E0B" />
                        </radialGradient>
                        {/* Base Sauce & Cheese */}
                        <radialGradient id="cheeseGradient" cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#FDE68A" />
                          <stop offset="80%" stopColor="#F59E0B" />
                          <stop offset="98%" stopColor="#DC2626" />
                        </radialGradient>
                      </defs>

                      {/* Golden Wood-Fired Neapolitan Crust */}
                      <circle cx="100" cy="100" r="96" fill="url(#crustGradient)" />

                      {/* Melted Cheese & Sauce Base */}
                      <circle cx="100" cy="100" r="82" fill="url(#cheeseGradient)" />

                      {/* Slices Separation & Flavor Render */}
                      {slots.length === 1 && (
                        <g>
                          {/* 1 Whole Flavor */}
                          <circle
                            cx="100"
                            cy="100"
                            r="82"
                            fill={slots[0]?.flavor ? '#FEF3C7' : '#FFFFFF'}
                            fillOpacity={slots[0]?.flavor ? '0.35' : '0.15'}
                            stroke={activeSlotIndex === 0 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 0 ? '3' : '1.5'}
                            className="cursor-pointer transition-all"
                            onClick={() => setActiveSlotIndex(0)}
                          />
                        </g>
                      )}

                      {slots.length === 2 && (
                        <g>
                          {/* Half 1 (Left: 90 to 270 deg) */}
                          <path
                            d="M 100 18 A 82 82 0 0 0 100 182 Z"
                            fill={slots[0]?.flavor ? '#FEF3C7' : '#FFFFFF'}
                            fillOpacity={slots[0]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 0 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 0 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(0)}
                          />
                          {/* Half 2 (Right: 270 to 90 deg) */}
                          <path
                            d="M 100 18 A 82 82 0 0 1 100 182 Z"
                            fill={slots[1]?.flavor ? '#FED7AA' : '#FFFFFF'}
                            fillOpacity={slots[1]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 1 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 1 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(1)}
                          />
                          {/* Divider Line */}
                          <line
                            x1="100"
                            y1="18"
                            x2="100"
                            y2="182"
                            stroke="#7C2D12"
                            strokeWidth="2.5"
                            strokeDasharray="3 3"
                          />
                        </g>
                      )}

                      {slots.length === 3 && (
                        <g>
                          {/* 3 Slices (120 deg each) */}
                          {/* Slice 1: Top (330 to 90) */}
                          <path
                            d="M 100 100 L 100 18 A 82 82 0 0 1 171 141 Z"
                            fill={slots[0]?.flavor ? '#FEF3C7' : '#FFFFFF'}
                            fillOpacity={slots[0]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 0 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 0 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(0)}
                          />
                          {/* Slice 2: Bottom Right (90 to 210) */}
                          <path
                            d="M 100 100 L 171 141 A 82 82 0 0 1 29 141 Z"
                            fill={slots[1]?.flavor ? '#FED7AA' : '#FFFFFF'}
                            fillOpacity={slots[1]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 1 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 1 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(1)}
                          />
                          {/* Slice 3: Bottom Left (210 to 330) */}
                          <path
                            d="M 100 100 L 29 141 A 82 82 0 0 1 100 18 Z"
                            fill={slots[2]?.flavor ? '#FDE68A' : '#FFFFFF'}
                            fillOpacity={slots[2]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 2 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 2 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(2)}
                          />
                          {/* Dividing lines */}
                          <line
                            x1="100"
                            y1="100"
                            x2="100"
                            y2="18"
                            stroke="#7C2D12"
                            strokeWidth="2"
                            strokeDasharray="3 3"
                          />
                          <line
                            x1="100"
                            y1="100"
                            x2="171"
                            y2="141"
                            stroke="#7C2D12"
                            strokeWidth="2"
                            strokeDasharray="3 3"
                          />
                          <line
                            x1="100"
                            y1="100"
                            x2="29"
                            y2="141"
                            stroke="#7C2D12"
                            strokeWidth="2"
                            strokeDasharray="3 3"
                          />
                        </g>
                      )}

                      {slots.length === 4 && (
                        <g>
                          {/* 4 Quadrants (90 deg each) */}
                          {/* Top-Right Quadrant */}
                          <path
                            d="M 100 100 L 100 18 A 82 82 0 0 1 182 100 Z"
                            fill={slots[0]?.flavor ? '#FEF3C7' : '#FFFFFF'}
                            fillOpacity={slots[0]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 0 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 0 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(0)}
                          />
                          {/* Bottom-Right Quadrant */}
                          <path
                            d="M 100 100 L 182 100 A 82 82 0 0 1 100 182 Z"
                            fill={slots[1]?.flavor ? '#FED7AA' : '#FFFFFF'}
                            fillOpacity={slots[1]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 1 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 1 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(1)}
                          />
                          {/* Bottom-Left Quadrant */}
                          <path
                            d="M 100 100 L 100 182 A 82 82 0 0 1 18 100 Z"
                            fill={slots[2]?.flavor ? '#FDE68A' : '#FFFFFF'}
                            fillOpacity={slots[2]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 2 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 2 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(2)}
                          />
                          {/* Top-Left Quadrant */}
                          <path
                            d="M 100 100 L 18 100 A 82 82 0 0 1 100 18 Z"
                            fill={slots[3]?.flavor ? '#FEF08A' : '#FFFFFF'}
                            fillOpacity={slots[3]?.flavor ? '0.45' : '0.1'}
                            stroke={activeSlotIndex === 3 ? '#FA6F29' : '#D97706'}
                            strokeWidth={activeSlotIndex === 3 ? '3' : '1.5'}
                            className="cursor-pointer hover:opacity-90 transition-all"
                            onClick={() => setActiveSlotIndex(3)}
                          />
                          {/* Dividing lines */}
                          <line
                            x1="100"
                            y1="18"
                            x2="100"
                            y2="182"
                            stroke="#7C2D12"
                            strokeWidth="2"
                            strokeDasharray="3 3"
                          />
                          <line
                            x1="18"
                            y1="100"
                            x2="182"
                            y2="100"
                            stroke="#7C2D12"
                            strokeWidth="2"
                            strokeDasharray="3 3"
                          />
                        </g>
                      )}

                      {/* Center Hub */}
                      <circle
                        cx="100"
                        cy="100"
                        r="10"
                        fill="#9A3412"
                        stroke="#FDE68A"
                        strokeWidth="2"
                      />
                    </svg>
                  </div>

                  {/* Slot Pills List */}
                  <div className="w-full space-y-2 mt-2">
                    {slots.map((slot) => {
                      const isActive = activeSlotIndex === slot.slotIndex;
                      return (
                        <div
                          key={slot.slotIndex}
                          onClick={() => setActiveSlotIndex(slot.slotIndex)}
                          className={`p-2.5 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                            isActive
                              ? 'border-primary bg-primary/10 shadow-sm'
                              : 'border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                                isActive ? 'bg-primary text-white' : 'bg-primary/20 text-primary'
                              }`}
                            >
                              {slot.fractionLabel}
                            </span>
                            <div className="truncate">
                              {slot.flavor ? (
                                <p className="text-xs sm:text-sm font-bold text-text-main-light dark:text-text-main-dark truncate">
                                  {slot.flavor.name}
                                </p>
                              ) : (
                                <p className="text-xs text-text-sec-light dark:text-text-sec-dark italic">
                                  Clique para escolher o sabor {slot.slotIndex + 1}...
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {slot.flavor ? (
                              <>
                                <span className="text-xs font-bold text-primary">
                                  {slot.flavor.additionalPrice > 0
                                    ? `+ R$ ${slot.flavor.additionalPrice.toFixed(2).replace('.', ',')}`
                                    : 'Incluso'}
                                </span>
                                <button
                                  onClick={(e) => handleClearSlot(slot.slotIndex, e)}
                                  className="w-6 h-6 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-text-sec-light dark:text-text-sec-dark flex items-center justify-center"
                                  title="Remover este sabor"
                                >
                                  <span className="material-symbols-outlined text-sm">close</span>
                                </button>
                              </>
                            ) : (
                              <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold">
                                +
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RIGHT: FLAVORS CATALOG PICKER */}
                <div className="lg:col-span-7 space-y-3">
                  {(() => {
                    const activeSlot = slots.find((s) => s.slotIndex === activeSlotIndex);
                    return (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-text-main-light dark:text-text-main-dark">
                              Escolha para a fração:{' '}
                              <span className="text-primary font-extrabold">
                                {activeSlot?.fractionLabel} (Sabor {activeSlotIndex + 1})
                              </span>
                            </h4>
                            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                              Toque no sabor desejado para aplicar à fração selecionada.
                            </p>
                          </div>
                        </div>

                        {/* Flavor search input */}
                        <div className="relative">
                          <span className="material-symbols-outlined absolute left-3 top-2.5 text-text-sec-light dark:text-text-sec-dark text-lg">
                            search
                          </span>
                          <input
                            type="text"
                            value={flavorSearch}
                            onChange={(e) => setFlavorSearch(e.target.value)}
                            placeholder="Buscar por sabor ou ingrediente..."
                            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                          {flavorSearch && (
                            <button
                              onClick={() => setFlavorSearch('')}
                              className="absolute right-3 top-2.5 text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light"
                            >
                              <span className="material-symbols-outlined text-base">close</span>
                            </button>
                          )}
                        </div>

                        {/* Flavors list grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
                          {filteredFlavors.map((flavor) => {
                            const isAssignedToActive = activeSlot?.flavor?.id === flavor.id;
                            const isAssignedToOther = slots.some(
                              (s) => s.slotIndex !== activeSlotIndex && s.flavor?.id === flavor.id,
                            );

                            return (
                              <div
                                key={flavor.id}
                                data-testid={`flavor-option-${flavor.id}`}
                                role="button"
                                aria-label={`Sabor ${flavor.name}`}
                                onClick={() => handleSelectFlavorForActiveSlot(flavor)}
                                className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                                  isAssignedToActive
                                    ? 'border-primary bg-primary/10 shadow-sm'
                                    : isAssignedToOther
                                      ? 'border-primary/40 bg-surface-light dark:bg-surface-dark-card opacity-90'
                                      : 'border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card hover:border-primary/50'
                                }`}
                              >
                                <div className="space-y-1">
                                  <div className="flex items-start justify-between gap-1.5">
                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                      <h5 className="text-xs sm:text-sm font-bold text-text-main-light dark:text-text-main-dark truncate">
                                        {flavor.name}
                                      </h5>
                                      {flavor.isFlashSale && flavor.discountPercent && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-black bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 shadow-sm animate-pulse">
                                          ⚡ -{flavor.discountPercent}%
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-xs font-extrabold text-primary flex-shrink-0">
                                      {flavor.additionalPrice > 0
                                        ? `+ R$ ${flavor.additionalPrice.toFixed(2).replace('.', ',')}`
                                        : 'Incluso'}
                                    </span>
                                  </div>
                                  {flavor.description && (
                                    <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark line-clamp-2">
                                      {flavor.description}
                                    </p>
                                  )}
                                </div>

                                <div className="mt-2.5 pt-2 border-t border-border-light/60 dark:border-border-dark/60 flex items-center justify-between text-xs">
                                  {isAssignedToActive ? (
                                    <span className="text-primary font-extrabold flex items-center gap-1">
                                      <span className="material-symbols-outlined text-sm">
                                        check_circle
                                      </span>
                                      Selecionado
                                    </span>
                                  ) : isAssignedToOther ? (
                                    <span className="text-text-sec-light dark:text-text-sec-dark text-[11px]">
                                      Já em outra fração
                                    </span>
                                  ) : (
                                    <span className="text-primary font-semibold hover:underline">
                                      Escolher este sabor
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-border-light dark:border-border-dark">
                <Button variant="secondary" size="md" onClick={() => setCurrentStep(1)}>
                  Voltar para Tamanho
                </Button>
                <Button
                  data-testid="advance-to-crust-btn"
                  variant="primary"
                  size="md"
                  onClick={() => setCurrentStep(3)}
                  disabled={missingSlotsCount > 0}
                  rightIcon={
                    <span className="material-symbols-outlined text-base">arrow_forward</span>
                  }
                >
                  {missingSlotsCount > 0
                    ? `Falta escolher ${missingSlotsCount} sabor(es)`
                    : 'Avançar para Borda & Obs'}
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: STUFFED CRUST & OBSERVATIONS */}
          {currentStep === 3 && selectedSize && (
            <div className="space-y-6 animate-fade-in">
              {/* STUFFED CRUST SELECTION */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-base font-bold text-text-main-light dark:text-text-main-dark">
                    Passo 3: Escolha a Borda Recheada (Opcional)
                  </h3>
                  <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                    Dê um toque especial à sua pizza artesanal com nossas bordas recheadas premium.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {crusts.map((crust) => {
                    const isSelected = selectedCrust.type === crust.type;
                    return (
                      <div
                        key={crust.type}
                        data-testid={`crust-option-${crust.type}`}
                        role="button"
                        aria-label={`Borda ${crust.name}`}
                        onClick={() => setSelectedCrust(crust)}
                        className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'border-primary bg-primary/5 shadow-brand-sm'
                            : 'border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card hover:border-primary/50'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-lg">
                              {crust.type.includes('catupiry')
                                ? '🧀'
                                : crust.type.includes('chocolate')
                                  ? '🍫'
                                  : crust.type.includes('cheddar')
                                    ? '🍔'
                                    : '🥖'}
                            </span>
                            {isSelected && (
                              <span className="material-symbols-outlined text-primary text-base">
                                check_circle
                              </span>
                            )}
                          </div>
                          <h4 className="text-xs sm:text-sm font-bold text-text-main-light dark:text-text-main-dark">
                            {crust.name}
                          </h4>
                        </div>
                        <div className="mt-3 pt-2 border-t border-border-light dark:border-border-dark flex items-center justify-between">
                          <span className="text-xs font-extrabold text-primary">
                            {crust.additionalPrice > 0
                              ? `+ R$ ${crust.additionalPrice.toFixed(2).replace('.', ',')}`
                              : 'Grátis'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* OBSERVATIONS PER FLAVOR */}
              <div className="space-y-3 pt-2">
                <div>
                  <h4 className="text-sm font-bold text-text-main-light dark:text-text-main-dark">
                    Observações Individuais para cada Sabor
                  </h4>
                  <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                    Ex: "Sem cebola", "Massa bem assada", "Manjericão à parte", etc.
                  </p>
                </div>

                <div className="space-y-3">
                  {slots.map((slot) => (
                    <div
                      key={slot.slotIndex}
                      className="p-3.5 rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-primary text-white text-[11px] font-bold">
                          {slot.fractionLabel}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-text-main-light dark:text-text-main-dark">
                          {slot.flavor?.name ?? `Sabor ${slot.slotIndex + 1}`}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={slot.notes}
                        onChange={(e) => handleUpdateNotes(slot.slotIndex, e.target.value)}
                        placeholder={`Observações específicas para ${slot.flavor?.name || 'este sabor'}...`}
                        maxLength={120}
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-text-main-light dark:text-text-main-dark focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-border-light dark:border-border-dark">
                <Button variant="secondary" size="md" onClick={() => setCurrentStep(2)}>
                  Voltar para Sabores
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM PRICE BAR & STRICT VALIDATION ADD TO CART ACTION */}
        <div className="p-4 sm:p-5 border-t border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Live Price Calculation Summary */}
          <div className="w-full sm:w-auto space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-text-sec-light dark:text-text-sec-dark">
              <span>Base: R$ {priceBreakdown.basePrice.toFixed(2).replace('.', ',')}</span>
              {priceBreakdown.flavorAdditional > 0 && (
                <span>
                  • Sabores: + R$ {priceBreakdown.flavorAdditional.toFixed(2).replace('.', ',')}
                </span>
              )}
              {priceBreakdown.crustPrice > 0 && (
                <span>• Borda: + R$ {priceBreakdown.crustPrice.toFixed(2).replace('.', ',')}</span>
              )}
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xs font-semibold text-text-sec-light dark:text-text-sec-dark">
                Subtotal da Pizza:
              </span>
              {priceBreakdown.hasFlashSale && priceBreakdown.promotionalSavings > 0 ? (
                <>
                  <span className="text-xs line-through text-text-muted-light dark:text-text-muted-dark font-medium">
                    De R$ {priceBreakdown.originalTotal.toFixed(2).replace('.', ',')}
                  </span>
                  <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-display">
                    Por R$ {priceBreakdown.total.toFixed(2).replace('.', ',')}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-400 px-2 py-0.5 text-xs font-black">
                    ⚡ Economize R$ {priceBreakdown.promotionalSavings.toFixed(2).replace('.', ',')}
                  </span>
                </>
              ) : (
                <span className="text-2xl font-black text-primary">
                  R$ {priceBreakdown.total.toFixed(2).replace('.', ',')}
                </span>
              )}
            </div>
          </div>

          {/* Strict Validation Button */}
          <div className="w-full sm:w-auto flex items-center gap-3">
            <Button
              data-testid="add-pizza-to-cart-btn"
              variant="primary"
              size="lg"
              className="w-full sm:w-auto min-w-[220px]"
              disabled={!isComplete}
              onClick={handleAddToCart}
              leftIcon={<span className="material-symbols-outlined text-xl">shopping_bag</span>}
            >
              {!isComplete
                ? `Preencha todos os sabores (${missingSlotsCount} restante)`
                : `Adicionar ao Carrinho • R$ ${priceBreakdown.total.toFixed(2).replace('.', ',')}`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
