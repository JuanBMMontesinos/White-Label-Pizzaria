/* eslint-disable security/detect-object-injection */
'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useState, useEffect } from 'react';
import type { CartItem } from '../types';
import { normalizeTenantSlug } from '../tenant';

export interface CartStore {
  activeTenantSlug: string;
  activeTenantId?: string;
  activeTenantName?: string;
  cartsByTenant: Record<string, CartItem[]>;

  items: CartItem[];
  isOpen: boolean;

  setActiveTenant: (tenantSlug: string, tenantId?: string, tenantName?: string) => void;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (item: Omit<CartItem, 'id' | 'subtotal'>, targetTenantSlug?: string) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: (targetTenantSlug?: string) => void;
  clearAllCarts: () => void;
  getTotalItems: () => number;
  getSubtotal: () => number;
}

function calculateItemSubtotal(unitPrice: number, quantity: number): number {
  return Math.round((unitPrice * quantity + Number.EPSILON) * 100) / 100;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      activeTenantSlug: 'forneria-napoletana',
      activeTenantId: undefined,
      activeTenantName: undefined,
      cartsByTenant: {},
      items: [],
      isOpen: false,

      setActiveTenant: (tenantSlug, tenantId, tenantName) => {
        const cleanSlug = normalizeTenantSlug(tenantSlug || 'forneria-napoletana');
        const currentCarts = get().cartsByTenant || {};
        const tenantItems = currentCarts[cleanSlug] || [];

        set((state) => ({
          activeTenantSlug: cleanSlug,
          activeTenantId: tenantId ?? state.activeTenantId,
          activeTenantName: tenantName ?? state.activeTenantName,
          items: tenantItems,
        }));
      },

      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),

      addItem: (newItem, targetTenantSlug) => {
        set((state) => {
          const currentSlug = normalizeTenantSlug(
            targetTenantSlug ||
              newItem.tenantSlug ||
              state.activeTenantSlug ||
              'forneria-napoletana',
          );

          const currentCarts = { ...(state.cartsByTenant || {}) };
          const tenantItems = [...(currentCarts[currentSlug] || [])];

          // If not a pizza, check if the exact same product exists in THIS tenant's cart to increment quantity
          if (!newItem.isPizza) {
            const existingIndex = tenantItems.findIndex(
              (i) => !i.isPizza && i.productId === newItem.productId,
            );

            if (existingIndex >= 0) {
              const existingItem = tenantItems[existingIndex]!;
              const newQty = existingItem.quantity + newItem.quantity;
              tenantItems[existingIndex] = {
                ...existingItem,
                quantity: newQty,
                subtotal: calculateItemSubtotal(existingItem.unitPrice, newQty),
              };

              currentCarts[currentSlug] = tenantItems;
              return {
                cartsByTenant: currentCarts,
                items: currentSlug === state.activeTenantSlug ? tenantItems : state.items,
                isOpen: true,
              };
            }
          }

          const uniqueId = `item-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
          const subtotal = calculateItemSubtotal(newItem.unitPrice, newItem.quantity);

          const fullItem: CartItem = {
            ...newItem,
            id: uniqueId,
            subtotal,
            tenantSlug: currentSlug,
            tenantId: newItem.tenantId || state.activeTenantId,
          };

          tenantItems.push(fullItem);
          currentCarts[currentSlug] = tenantItems;

          return {
            cartsByTenant: currentCarts,
            items: currentSlug === state.activeTenantSlug ? tenantItems : state.items,
            isOpen: true,
          };
        });
      },

      removeItem: (itemId: string) => {
        set((state) => {
          const currentSlug = state.activeTenantSlug;
          const currentCarts = { ...(state.cartsByTenant || {}) };
          const tenantItems = (currentCarts[currentSlug] || []).filter((i) => i.id !== itemId);
          currentCarts[currentSlug] = tenantItems;

          return {
            cartsByTenant: currentCarts,
            items: tenantItems,
          };
        });
      },

      updateQuantity: (itemId: string, quantity: number) => {
        set((state) => {
          const currentSlug = state.activeTenantSlug;
          const currentCarts = { ...(state.cartsByTenant || {}) };
          let tenantItems = currentCarts[currentSlug] || [];

          if (quantity <= 0) {
            tenantItems = tenantItems.filter((item) => item.id !== itemId);
          } else {
            tenantItems = tenantItems.map((item) => {
              if (item.id === itemId) {
                return {
                  ...item,
                  quantity,
                  subtotal: calculateItemSubtotal(item.unitPrice, quantity),
                };
              }
              return item;
            });
          }

          currentCarts[currentSlug] = tenantItems;

          return {
            cartsByTenant: currentCarts,
            items: tenantItems,
          };
        });
      },

      clearCart: (targetTenantSlug) => {
        set((state) => {
          const targetSlug = normalizeTenantSlug(targetTenantSlug || state.activeTenantSlug);
          const currentCarts = { ...(state.cartsByTenant || {}) };
          currentCarts[targetSlug] = [];

          return {
            cartsByTenant: currentCarts,
            items: targetSlug === state.activeTenantSlug ? [] : state.items,
          };
        });
      },

      clearAllCarts: () => {
        set({
          cartsByTenant: {},
          items: [],
        });
      },

      getTotalItems: () => {
        const state = get();
        const activeItems = state.cartsByTenant[state.activeTenantSlug] || state.items || [];
        return activeItems.reduce((total, item) => total + item.quantity, 0);
      },

      getSubtotal: () => {
        const state = get();
        const activeItems = state.cartsByTenant[state.activeTenantSlug] || state.items || [];
        const sum = activeItems.reduce((total, item) => total + item.subtotal, 0);
        return Math.round((sum + Number.EPSILON) * 100) / 100;
      },
    }),
    {
      name: 'pizzaria-cart-storage-v2',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        activeTenantSlug: state.activeTenantSlug,
        activeTenantId: state.activeTenantId,
        activeTenantName: state.activeTenantName,
        cartsByTenant: state.cartsByTenant,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const activeSlug = normalizeTenantSlug(state.activeTenantSlug || 'forneria-napoletana');
          const carts = state.cartsByTenant || {};
          state.activeTenantSlug = activeSlug;
          state.items = carts[activeSlug] || [];
        }
      },
    },
  ),
);

/**
 * Custom hook to safely handle client-side hydration for cart persistence.
 * Also purges legacy non-partitioned storage keys.
 */
export function useCartHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        // Clear legacy global unpartitioned storage to purge previously mixed pizzas
        localStorage.removeItem('pizzaria-cart-storage');
      }
    } catch {
      // Ignore
    }
    setHydrated(true);
  }, []);

  return hydrated;
}
