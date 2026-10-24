'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Button, Badge } from '@pizzaria/ui';
import { useCartStore, useCartHydrated } from '../lib/store/useCartStore';
import type { ActiveDynamicPricing } from '../lib/types';

export interface CartDrawerProps {
  deliveryFeeBase?: number;
  originalDeliveryFeeBase?: number;
  activeDynamicPricing?: ActiveDynamicPricing | null;
}

export function CartDrawer({
  deliveryFeeBase = 7.5,
  originalDeliveryFeeBase,
  activeDynamicPricing,
}: CartDrawerProps) {
  const isHydrated = useCartHydrated();
  const {
    items,
    isOpen,
    closeCart,
    updateQuantity,
    removeItem,
    clearCart,
    getSubtotal,
    getTotalItems,
    activeTenantName,
  } = useCartStore();

  const totalItems = isHydrated ? getTotalItems() : 0;
  const subtotal = isHydrated ? getSubtotal() : 0;
  const total =
    Math.round((subtotal + (totalItems > 0 ? deliveryFeeBase : 0) + Number.EPSILON) * 100) / 100;

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeCart();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="cart-drawer"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-fade-in"
        onClick={closeCart}
        aria-hidden="true"
      />

      {/* Slide-in Drawer Container */}
      <div className="relative w-full max-w-md sm:max-w-lg bg-surface-light dark:bg-surface-dark shadow-2xl h-full flex flex-col z-10 border-l border-border-light dark:border-border-dark animate-slide-in-right">
        {/* Drawer Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-lg">
              🛒
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-text-main-light dark:text-text-main-dark">
                Seu Carrinho {activeTenantName ? `• ${activeTenantName}` : ''}
              </h3>
              <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                {totalItems} {totalItems === 1 ? 'item adicionado' : 'itens adicionados'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {totalItems > 0 && (
              <button
                onClick={() => clearCart()}
                className="text-xs text-text-muted-light dark:text-text-muted-dark hover:text-feedback-error transition-colors px-2 py-1 rounded-md"
                title="Limpar todos os itens do carrinho"
              >
                Limpar
              </button>
            )}
            <button
              onClick={closeCart}
              className="w-8 h-8 rounded-full flex items-center justify-center text-text-sec-light dark:text-text-sec-dark hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              aria-label="Fechar carrinho"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        </div>

        {/* Drawer Body - Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {!isHydrated || items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
              <div className="w-20 h-20 rounded-full bg-primary/10 text-primary flex items-center justify-center text-4xl">
                🍕
              </div>
              <div className="space-y-1 max-w-xs">
                <h4 className="text-base font-bold text-text-main-light dark:text-text-main-dark">
                  Seu carrinho está vazio
                </h4>
                <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                  Que tal experimentar uma deliciosa pizza artesanal de fermentação lenta?
                </p>
              </div>
              <Button variant="primary" size="md" onClick={closeCart}>
                Explorar Cardápio
              </Button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="p-3.5 sm:p-4 rounded-2xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark-card shadow-sm space-y-3 transition-all hover:border-primary/40"
              >
                {/* Item Header: Image, Title & Delete */}
                <div className="flex items-start gap-3">
                  {item.imageUrl && (
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-surface-light-subtle border border-border-light dark:border-border-dark">
                      <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        sizes="56px"
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <h4 className="text-sm font-bold text-text-main-light dark:text-text-main-dark line-clamp-1">
                        {item.name}
                      </h4>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="text-text-sec-light dark:text-text-sec-dark hover:text-feedback-error transition-colors p-1"
                        title="Remover item"
                        aria-label={`Remover ${item.name}`}
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    </div>

                    {/* If Pizza: Size and Flavors breakdown */}
                    {item.isPizza && (
                      <div className="mt-1 space-y-1 text-xs">
                        {item.size && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="default" size="sm">
                              Tamanho {item.size.name} • {item.size.slices} fatias
                            </Badge>
                          </div>
                        )}

                        {/* Flavors list with fractions */}
                        {item.flavors && item.flavors.length > 0 && (
                          <div className="space-y-0.5 pt-0.5">
                            {item.flavors.map((flavor, fIdx) => {
                              const fractionStr =
                                flavor.fraction === 1
                                  ? 'Inteira'
                                  : flavor.fraction === 0.5
                                    ? '1/2'
                                    : flavor.fraction === 0.25
                                      ? '1/4'
                                      : '1/3';

                              return (
                                <div
                                  key={fIdx}
                                  className="text-text-sec-light dark:text-text-sec-dark text-[11px] flex items-center justify-between"
                                >
                                  <span>
                                    <strong className="text-primary font-bold">
                                      {fractionStr}
                                    </strong>{' '}
                                    {flavor.name}
                                    {flavor.notes && (
                                      <span className="italic text-text-muted-light dark:text-text-muted-dark block pl-4">
                                        Obs: {flavor.notes}
                                      </span>
                                    )}
                                  </span>
                                  {flavor.additionalPrice > 0 && (
                                    <span className="text-text-muted-light dark:text-text-muted-dark">
                                      (+R$ {flavor.additionalPrice.toFixed(2).replace('.', ',')})
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Stuffed Crust description */}
                        {item.crust && item.crust.additionalPrice > 0 && (
                          <div className="text-[11px] text-primary font-semibold flex items-center gap-1">
                            <span className="material-symbols-outlined text-xs">bakery_dining</span>
                            <span>
                              {item.crust.name} (+R${' '}
                              {item.crust.additionalPrice.toFixed(2).replace('.', ',')})
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Non-Pizza simple description */}
                    {!item.isPizza && item.description && (
                      <p className="text-xs text-text-sec-light dark:text-text-sec-dark line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Item Footer: Quantity Stepper & Price */}
                <div className="flex items-center justify-between pt-2 border-t border-border-light/60 dark:border-border-dark/60">
                  {/* Quantity Stepper */}
                  <div className="flex items-center border border-border-light dark:border-border-dark rounded-xl bg-surface-light-subtle dark:bg-surface-dark overflow-hidden">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="w-7 h-7 flex items-center justify-center text-text-main-light dark:text-text-main-dark hover:bg-black/5 dark:hover:bg-white/10 active:bg-primary/20 transition-colors"
                      aria-label="Diminuir quantidade"
                    >
                      <span className="material-symbols-outlined text-xs">remove</span>
                    </button>
                    <span className="w-8 text-center text-xs font-bold text-text-main-light dark:text-text-main-dark">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="w-7 h-7 flex items-center justify-center text-text-main-light dark:text-text-main-dark hover:bg-black/5 dark:hover:bg-white/10 active:bg-primary/20 transition-colors"
                      aria-label="Aumentar quantidade"
                    >
                      <span className="material-symbols-outlined text-xs">add</span>
                    </button>
                  </div>

                  {/* Subtotal & Promo indicators */}
                  <div className="text-right">
                    {item.isFlashSale &&
                      item.originalUnitPrice &&
                      item.originalUnitPrice > item.unitPrice && (
                        <span className="block text-[10px] text-text-muted-light dark:text-text-muted-dark line-through font-semibold">
                          R$ {(item.originalUnitPrice * item.quantity).toFixed(2).replace('.', ',')}
                        </span>
                      )}
                    <span
                      className={`text-sm font-extrabold ${
                        item.isFlashSale
                          ? 'text-emerald-600 dark:text-emerald-400 font-black'
                          : 'text-primary'
                      }`}
                    >
                      R$ {item.subtotal.toFixed(2).replace('.', ',')}
                    </span>
                    {item.isFlashSale && (
                      <span className="block text-[9px] font-black uppercase text-amber-500">
                        ⚡ Oferta Relâmpago
                      </span>
                    )}
                    {item.quantity > 1 && (
                      <span className="block text-[10px] text-text-sec-light dark:text-text-sec-dark">
                        R$ {item.unitPrice.toFixed(2).replace('.', ',')} un.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Drawer Footer - Totals & Prominent Checkout Button */}
        {totalItems > 0 && (
          <div className="p-4 sm:p-5 border-t border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark-card space-y-3">
            {/* Price Breakdown */}
            <div className="space-y-1.5 text-xs text-text-sec-light dark:text-text-sec-dark">
              <div className="flex justify-between">
                <span>Subtotal dos Itens</span>
                <span className="font-semibold text-text-main-light dark:text-text-main-dark">
                  R$ {subtotal.toFixed(2).replace('.', ',')}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-1.5">
                  <span>Taxa de Entrega</span>
                  {activeDynamicPricing?.type === 'PEAK_MODULATION' && (
                    <span className="text-[10px] font-bold text-rose-500 bg-rose-500/10 px-1.5 py-0.2 rounded">
                      Pico (+R$ 2,00)
                    </span>
                  )}
                </div>
                <div className="text-right">
                  {originalDeliveryFeeBase && originalDeliveryFeeBase < deliveryFeeBase && (
                    <span className="text-[10px] text-text-muted-light dark:text-text-muted-dark line-through mr-1.5 font-medium">
                      R$ {originalDeliveryFeeBase.toFixed(2).replace('.', ',')}
                    </span>
                  )}
                  <span className="font-semibold text-text-main-light dark:text-text-main-dark">
                    R$ {deliveryFeeBase.toFixed(2).replace('.', ',')}
                  </span>
                </div>
              </div>
              <div className="flex justify-between text-sm sm:text-base font-extrabold text-text-main-light dark:text-text-main-dark pt-1.5 border-t border-border-light dark:border-border-dark">
                <span>Total do Pedido</span>
                <span className="text-primary text-lg sm:text-xl font-black">
                  R$ {total.toFixed(2).replace('.', ',')}
                </span>
              </div>
            </div>

            {/* Prominent Checkout Button */}
            <Link href="/checkout" onClick={closeCart} className="block w-full">
              <Button
                data-testid="proceed-to-checkout-btn"
                variant="primary"
                size="lg"
                className="w-full flex items-center justify-between text-base py-3.5 px-5 shadow-brand font-bold"
              >
                <span>Finalizar Pedido</span>
                <div className="flex items-center gap-1.5">
                  <span>R$ {total.toFixed(2).replace('.', ',')}</span>
                  <span className="material-symbols-outlined text-lg">arrow_forward</span>
                </div>
              </Button>
            </Link>

            <button
              onClick={closeCart}
              className="w-full text-center text-xs font-semibold text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark transition-colors py-1"
            >
              Continuar Comprando
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
