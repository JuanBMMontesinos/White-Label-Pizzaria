'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@pizzaria/ui';
import { useCartStore, useCartHydrated } from '../../lib/store/useCartStore';

export default function CheckoutPage() {
  const router = useRouter();
  const isHydrated = useCartHydrated();
  const { items, clearCart, getSubtotal } = useCartStore();

  const subtotal = isHydrated ? getSubtotal() : 0;
  const deliveryFee = items.length > 0 ? 7.5 : 0;
  const total = Math.round((subtotal + deliveryFee + Number.EPSILON) * 100) / 100;

  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'credit_card' | 'cash'>('pix');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [complement, setComplement] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);

  const isFormValid =
    items.length > 0 &&
    customerName.trim().length >= 3 &&
    customerPhone.trim().length >= 8 &&
    street.trim().length >= 3 &&
    number.trim().length >= 1;

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    setIsSubmitting(true);
    // Simulate order placement
    await new Promise((resolve) => setTimeout(resolve, 1200));

    clearCart();
    setIsSubmitting(false);
    setOrderSuccess(true);
  };

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <span className="text-sm font-semibold text-text-sec-light dark:text-text-sec-dark">
          Carregando checkout...
        </span>
      </div>
    );
  }

  if (orderSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark font-body">
        <div className="max-w-md w-full bg-surface-light dark:bg-surface-dark-card rounded-3xl p-8 border border-border-light dark:border-border-dark shadow-2xl text-center space-y-6 animate-scale-in">
          <div className="w-20 h-20 rounded-full bg-feedback-success/15 text-feedback-success flex items-center justify-center text-4xl mx-auto">
            <span className="material-symbols-outlined text-4xl">check_circle</span>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-black text-text-main-light dark:text-text-main-dark font-display">
              Pedido Confirmado!
            </h2>
            <p className="text-xs sm:text-sm text-text-sec-light dark:text-text-sec-dark">
              Seu pedido foi recebido com sucesso pela cozinha. Estamos preparando suas pizzas
              artesanais com forno a lenha!
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark text-xs space-y-1.5 text-left">
            <div className="flex justify-between">
              <span className="text-text-sec-light dark:text-text-sec-dark">
                Previsão de entrega:
              </span>
              <strong className="text-primary">35 - 50 minutos</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-text-sec-light dark:text-text-sec-dark">Pagamento:</span>
              <span className="font-semibold uppercase">{paymentMethod}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-sec-light dark:text-text-sec-dark">Total:</span>
              <strong className="text-base text-primary">
                R$ {total.toFixed(2).replace('.', ',')}
              </strong>
            </div>
          </div>

          <Button
            variant="primary"
            size="lg"
            className="w-full shadow-brand"
            onClick={() => router.push('/')}
          >
            Voltar ao Cardápio
          </Button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark font-body">
        <div className="max-w-md w-full bg-surface-light dark:bg-surface-dark-card rounded-3xl p-8 border border-border-light dark:border-border-dark shadow-xl text-center space-y-4">
          <span className="text-5xl">🛒</span>
          <h2 className="text-xl font-bold text-text-main-light dark:text-text-main-dark">
            Seu carrinho está vazio
          </h2>
          <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
            Adicione itens ao seu carrinho antes de prosseguir para a finalização.
          </p>
          <Link href="/">
            <Button variant="primary" size="md">
              Ver Cardápio
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark font-body text-text-main-light dark:text-text-main-dark pb-16">
      {/* Top Header */}
      <header className="bg-surface-light dark:bg-surface-dark border-b border-border-light dark:border-border-dark py-4">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light font-bold text-sm"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
            <span>Voltar ao Cardápio</span>
          </Link>
          <h1 className="text-base sm:text-lg font-extrabold font-display">
            Finalização do Pedido
          </h1>
          <div className="w-16" />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <form onSubmit={handleConfirmOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Form: Delivery & Contact */}
          <div className="lg:col-span-7 space-y-6">
            {/* Contact Details */}
            <div className="p-6 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-xl">person</span>
                <h2 className="text-base font-bold">1. Seus Dados de Contato</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                    Telefone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(11) 98765-4321"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Address */}
            <div className="p-6 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-xl">location_on</span>
                <h2 className="text-base font-bold">2. Endereço de Entrega</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                    Rua / Avenida *
                  </label>
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Nome da rua"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                    Número *
                  </label>
                  <input
                    type="text"
                    required
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    placeholder="123"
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
                    placeholder="Bairro"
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
                    placeholder="Apto 42"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-sec-light dark:text-text-sec-dark mb-1">
                  Observações para a Entrega / Cozinha
                </label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Instruções para o entregador ou portaria..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div className="p-6 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-xl">payments</span>
                <h2 className="text-base font-bold">3. Forma de Pagamento</h2>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`p-4 rounded-2xl border-2 text-center transition-all ${
                    paymentMethod === 'pix'
                      ? 'border-primary bg-primary/10 shadow-sm'
                      : 'border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark hover:border-primary/40'
                  }`}
                >
                  <span className="block text-2xl mb-1">💠</span>
                  <span className="block text-xs font-bold">Pix Instantâneo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('credit_card')}
                  className={`p-4 rounded-2xl border-2 text-center transition-all ${
                    paymentMethod === 'credit_card'
                      ? 'border-primary bg-primary/10 shadow-sm'
                      : 'border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark hover:border-primary/40'
                  }`}
                >
                  <span className="block text-2xl mb-1">💳</span>
                  <span className="block text-xs font-bold">Cartão de Crédito</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`p-4 rounded-2xl border-2 text-center transition-all ${
                    paymentMethod === 'cash'
                      ? 'border-primary bg-primary/10 shadow-sm'
                      : 'border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark hover:border-primary/40'
                  }`}
                >
                  <span className="block text-2xl mb-1">💵</span>
                  <span className="block text-xs font-bold">Dinheiro na Entrega</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Summary: Items & Checkout CTA */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-sm space-y-4 sticky top-24">
              <h2 className="text-base font-bold pb-2 border-b border-border-light dark:border-border-dark">
                Resumo do Pedido ({items.length} {items.length === 1 ? 'item' : 'itens'})
              </h2>

              {/* Items List */}
              <div className="max-h-72 overflow-y-auto space-y-3 pr-1">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark text-xs space-y-1"
                  >
                    <div className="flex justify-between items-start font-bold">
                      <span className="text-text-main-light dark:text-text-main-dark">
                        {item.quantity}x {item.name}
                      </span>
                      <span className="text-primary font-extrabold flex-shrink-0">
                        R$ {item.subtotal.toFixed(2).replace('.', ',')}
                      </span>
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

              {/* Total Breakdown */}
              <div className="pt-3 border-t border-border-light dark:border-border-dark space-y-1.5 text-xs text-text-sec-light dark:text-text-sec-dark">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-text-main-light dark:text-text-main-dark">
                    R$ {subtotal.toFixed(2).replace('.', ',')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Taxa de Entrega</span>
                  <span className="font-semibold text-text-main-light dark:text-text-main-dark">
                    R$ {deliveryFee.toFixed(2).replace('.', ',')}
                  </span>
                </div>
                <div className="flex justify-between text-base font-black text-text-main-light dark:text-text-main-dark pt-2 border-t border-border-light dark:border-border-dark">
                  <span>Total</span>
                  <span className="text-primary text-xl font-black">
                    R$ {total.toFixed(2).replace('.', ',')}
                  </span>
                </div>
              </div>

              {/* Submit CTA */}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={!isFormValid || isSubmitting}
                isLoading={isSubmitting}
                className="w-full text-base py-3.5 shadow-brand font-bold"
              >
                {!isFormValid ? 'Preencha seus dados' : 'Confirmar e Enviar Pedido'}
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
