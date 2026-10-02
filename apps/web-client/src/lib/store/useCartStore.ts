'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useState, useEffect } from 'react';
import type { CartItem } from '../types';

export interface CartStore {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (item: Omit<CartItem, 'id' | 'subtotal'>) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  getTotalItems: () => number;
  getSubtotal: () => number;
}

function calculateItemSubtotal(unitPrice: number, quantity: number): number {
  return Math.round((unitPrice * quantity + Number.EPSILON) * 100) / 100;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,

      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),

      addItem: (newItem) => {
        set((state) => {
          // If not a pizza, check if the exact same product is already in the cart to increment quantity
          if (!newItem.isPizza) {
            const hasExisting = state.items.some(
              (i) => !i.isPizza && i.productId === newItem.productId,
            );

            if (hasExisting) {
              const updatedItems = state.items.map((item) => {
                if (!item.isPizza && item.productId === newItem.productId) {
                  const newQty = item.quantity + newItem.quantity;
                  return {
                    ...item,
                    quantity: newQty,
                    subtotal: calculateItemSubtotal(item.unitPrice, newQty),
                  };
                }
                return item;
              });
              return { items: updatedItems, isOpen: true };
            }
          }

          const uniqueId = `item-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
          const subtotal = calculateItemSubtotal(newItem.unitPrice, newItem.quantity);

          return {
            items: [
              ...state.items,
              {
                ...newItem,
                id: uniqueId,
                subtotal,
              },
            ],
            isOpen: true,
          };
        });
      },

      removeItem: (itemId: string) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== itemId),
        }));
      },

      updateQuantity: (itemId: string, quantity: number) => {
        set((state) => {
          if (quantity <= 0) {
            return {
              items: state.items.filter((item) => item.id !== itemId),
            };
          }

          const updatedItems = state.items.map((item) => {
            if (item.id === itemId) {
              return {
                ...item,
                quantity,
                subtotal: calculateItemSubtotal(item.unitPrice, quantity),
              };
            }
            return item;
          });

          return { items: updatedItems };
        });
      },

      clearCart: () => set({ items: [] }),

      getTotalItems: () => {
        return get().items.reduce((total, item) => total + item.quantity, 0);
      },

      getSubtotal: () => {
        const sum = get().items.reduce((total, item) => total + item.subtotal, 0);
        return Math.round((sum + Number.EPSILON) * 100) / 100;
      },
    }),
    {
      name: 'pizzaria-cart-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

/**
 * Custom hook to safely handle client-side hydration for cart persistence.
 */
export function useCartHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  return hydrated;
}
