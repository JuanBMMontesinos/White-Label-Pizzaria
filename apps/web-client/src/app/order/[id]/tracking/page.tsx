'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOrderRealtime } from '../../../../lib/useOrderRealtime';
import { getOrderFromStorage, type OrderStatusType } from '../../../../lib/order-service';

export default function OrderTrackingPage() {
  const params = useParams();
  const orderId = (params?.id as string) || '';

  const { order, status, isLive, connectionStatus, advanceSimulation, assignDemoCourier } =
    useOrderRealtime(orderId);

  const localOrder = useMemo(() => {
    return order || getOrderFromStorage(orderId);
  }, [order, orderId]);

  // Determine active step index (0 to 3)
  const getStepIndex = (st: OrderStatusType): number => {
    switch (st) {
      case 'pending_payment':
      case 'received':
      case 'confirmed':
        return 0;
      case 'preparing':
        return 1;
      case 'ready_for_pickup':
      case 'in_transit':
        return 2;
      case 'delivered':
      case 'completed':
        return 3;
      case 'canceled':
        return -1;
      default:
        return 0;
    }
  };

  const currentStep = getStepIndex(status);

  // WhatsApp Support Link
  const orderNum = localOrder?.orderNumber || '#0000';
  const waPhone = '5511999998888';
  const waMessage = encodeURIComponent(
    `Olá! Gostaria de informações sobre o meu pedido ${orderNum} feito na ${localOrder?.tenantName || 'Pizzaria'}.`,
  );
  const waUrl = `https://wa.me/${waPhone}?text=${waMessage}`;

  if (!localOrder) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark font-body">
        <div className="max-w-md w-full bg-surface-light dark:bg-surface-dark-card rounded-3xl p-8 border border-border-light dark:border-border-dark text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 mx-auto border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <h2 className="text-lg font-bold">Carregando rastreamento do pedido...</h2>
          <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
            Conectando aos canais de telemetria em tempo real.
          </p>
        </div>
      </div>
    );
  }

  const isTakeaway = localOrder.deliveryType === 'takeaway';

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark font-body text-text-main-light dark:text-text-main-dark pb-28">
      {/* Top Header */}
      <header className="bg-surface-light dark:bg-surface-dark border-b border-border-light dark:border-border-dark py-4 sticky top-0 z-30 shadow-sm backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-text-sec-light dark:text-text-sec-dark hover:text-primary font-bold text-xs sm:text-sm transition-colors"
          >
            <span className="material-symbols-outlined text-lg">store</span>
            <span className="hidden sm:inline">Pizzaria</span>
          </Link>

          <div className="text-center">
            <span
              data-testid="order-number-header"
              className="text-[11px] font-bold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider block"
            >
              Pedido {localOrder.orderNumber}
            </span>
            <h1 className="text-sm sm:text-base font-black font-display text-primary flex items-center justify-center gap-1">
              <span>Acompanhamento ao Vivo</span>
            </h1>
          </div>

          {/* Realtime Status Indicator */}
          <div className="flex items-center gap-2">
            <div
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 ${
                isLive || connectionStatus === 'connected'
                  ? 'bg-feedback-success/15 text-feedback-success border border-feedback-success/30'
                  : 'bg-feedback-warning/15 text-feedback-warning border border-feedback-warning/30'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isLive || connectionStatus === 'connected'
                    ? 'bg-feedback-success animate-ping'
                    : 'bg-feedback-warning'
                }`}
              />
              <span className="hidden sm:inline">
                {connectionStatus === 'connected' ? 'AO VIVO' : 'CONECTANDO'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Realtime Progress Card */}
        <div className="bg-surface-light dark:bg-surface-dark-card rounded-3xl p-6 sm:p-8 border border-border-light dark:border-border-dark shadow-card space-y-6">
          {/* Estimated Time Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-light dark:border-border-dark">
            <div>
              <span className="text-xs font-semibold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider block">
                {currentStep === 3
                  ? 'Status Final'
                  : isTakeaway
                    ? 'Previsão de Retirada'
                    : 'Previsão de Entrega'}
              </span>
              <strong className="text-2xl sm:text-3xl font-black text-primary font-display">
                {currentStep === 3
                  ? 'Pedido Concluído! 🎉'
                  : isTakeaway
                    ? 'Pronto em 20 a 30 minutos'
                    : '35 a 50 minutos'}
              </strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xl">
                {isTakeaway ? '🏪' : '🛵'}
              </div>
              <div className="text-xs">
                <span className="text-text-sec-light dark:text-text-sec-dark block">
                  Tipo de Atendimento:
                </span>
                <strong className="text-text-main-light dark:text-text-main-dark font-bold">
                  {isTakeaway ? 'Retirada no Balcão' : 'Entrega em Domicílio'}
                </strong>
              </div>
            </div>
          </div>

          {/* 4-Step Illuminated Visual Timeline */}
          <div className="py-4">
            <div className="relative">
              {/* Desktop Horizontal Line */}
              <div className="hidden sm:block absolute top-7 left-10 right-10 h-1 bg-border-light dark:bg-border-dark z-0">
                <div
                  className="h-full bg-primary transition-all duration-700 ease-out"
                  style={{
                    width: `${Math.min(100, Math.max(0, (currentStep / 3) * 100))}%`,
                  }}
                />
              </div>

              {/* Steps Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 relative z-10">
                {/* Step 1: Received / Confirmed */}
                <div className="flex sm:flex-col items-center gap-3 text-left sm:text-center">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500 shadow-md ${
                      currentStep >= 0
                        ? 'bg-primary text-white scale-105 shadow-brand'
                        : 'bg-surface-light-subtle dark:bg-surface-dark text-text-sec-light dark:text-text-sec-dark border border-border-light dark:border-border-dark'
                    }`}
                  >
                    <span className="material-symbols-outlined text-2xl">receipt_long</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-text-main-light dark:text-text-main-dark">
                      1. Confirmado
                    </h3>
                    <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark leading-tight mt-0.5">
                      Pedido recebido e aceito pelo caixa
                    </p>
                  </div>
                </div>

                {/* Step 2: Preparing / In the Oven */}
                <div className="flex sm:flex-col items-center gap-3 text-left sm:text-center">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500 shadow-md ${
                      currentStep >= 1
                        ? 'bg-primary text-white scale-105 shadow-brand'
                        : 'bg-surface-light-subtle dark:bg-surface-dark text-text-sec-light dark:text-text-sec-dark border border-border-light dark:border-border-dark'
                    } ${currentStep === 1 ? 'ring-4 ring-primary/30 animate-pulse' : ''}`}
                  >
                    <span className="material-symbols-outlined text-2xl">
                      {currentStep === 1 ? 'local_fire_department' : 'skillet'}
                    </span>
                  </div>
                  <div>
                    <h3
                      data-testid="progress-step-preparing"
                      className="text-sm font-bold text-text-main-light dark:text-text-main-dark flex items-center justify-start sm:justify-center gap-1"
                    >
                      <span>2. Em Preparo (No Forno)</span>
                      {currentStep === 1 && (
                        <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                      )}
                    </h3>
                    <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark leading-tight mt-0.5">
                      Assando no forno a lenha artesanal
                    </p>
                  </div>
                </div>

                {/* Step 3: Out for Delivery / Ready for Pickup */}
                <div className="flex sm:flex-col items-center gap-3 text-left sm:text-center">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500 shadow-md ${
                      currentStep >= 2
                        ? 'bg-primary text-white scale-105 shadow-brand'
                        : 'bg-surface-light-subtle dark:bg-surface-dark text-text-sec-light dark:text-text-sec-dark border border-border-light dark:border-border-dark'
                    } ${currentStep === 2 ? 'ring-4 ring-primary/30 animate-pulse' : ''}`}
                  >
                    <span className="material-symbols-outlined text-2xl">
                      {isTakeaway ? 'storefront' : 'delivery_dining'}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-text-main-light dark:text-text-main-dark flex items-center justify-start sm:justify-center gap-1">
                      <span>{isTakeaway ? '3. Pronto' : '3. A Caminho'}</span>
                      {currentStep === 2 && (
                        <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                      )}
                    </h3>
                    <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark leading-tight mt-0.5">
                      {isTakeaway
                        ? 'Pronto para retirada no balcão'
                        : localOrder.courier
                          ? `Com ${localOrder.courier.name}`
                          : 'Saiu com o entregador'}
                    </p>
                  </div>
                </div>

                {/* Step 4: Delivered / Completed */}
                <div className="flex sm:flex-col items-center gap-3 text-left sm:text-center">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500 shadow-md ${
                      currentStep >= 3
                        ? 'bg-feedback-success text-white scale-105 shadow-lg'
                        : 'bg-surface-light-subtle dark:bg-surface-dark text-text-sec-light dark:text-text-sec-dark border border-border-light dark:border-border-dark'
                    }`}
                  >
                    <span className="material-symbols-outlined text-2xl">check_circle</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-text-main-light dark:text-text-main-dark">
                      4. Entregue
                    </h3>
                    <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark leading-tight mt-0.5">
                      Bom apetite! Pizza quentinha
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Active Step Highlight Card */}
          <div className="p-4 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-2">
            {currentStep === 0 && (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-2xl">📝</span>
                <div>
                  <strong className="text-sm font-bold block">Pedido Recebido com Sucesso!</strong>
                  <span className="text-text-sec-light dark:text-text-sec-dark">
                    A cozinha já foi notificada e os ingredientes estão sendo separados para a
                    abertura da massa.
                  </span>
                </div>
              </div>
            )}

            {currentStep === 1 && (
              <div className="flex items-center gap-3 text-xs" data-testid="active-step-preparing">
                <span className="text-2xl animate-bounce">🔥</span>
                <div>
                  <strong className="text-sm font-bold text-primary block">
                    Em Preparo: Suas pizzas estão no forno a lenha!
                  </strong>
                  <span className="text-text-sec-light dark:text-text-sec-dark">
                    Nossos mestres pizzaiolos assam cada pizza a mais de 450°C para garantir a borda
                    aerada e o queijo perfeitamente derretido.
                  </span>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-2xl">🛵</span>
                  <div>
                    <strong className="text-sm font-bold text-primary block">
                      {isTakeaway
                        ? 'Seu pedido está quentinho te esperando!'
                        : 'O entregador já está a caminho do seu endereço!'}
                    </strong>
                    <span className="text-text-sec-light dark:text-text-sec-dark">
                      {isTakeaway
                        ? 'Você já pode vir retirar na nossa loja física.'
                        : 'Acondicionado em bag térmica especial para manter a crocância.'}
                    </span>
                  </div>
                </div>

                {/* Motoboy Assigned Card */}
                {!isTakeaway && localOrder.courier && (
                  <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-between gap-4 animate-fade-in">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-primary bg-primary/20 flex items-center justify-center text-xl font-black text-primary">
                        {localOrder.courier.avatarUrl ? (
                          <img
                            src={localOrder.courier.avatarUrl}
                            alt={localOrder.courier.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          '🏍️'
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">
                          Entregador Parceiro
                        </span>
                        <strong className="text-sm font-bold text-text-main-light dark:text-text-main-dark block">
                          {localOrder.courier.name}
                        </strong>
                        <span className="text-xs text-text-sec-light dark:text-text-sec-dark block">
                          {localOrder.courier.vehicle || 'Moto de Entrega'}
                        </span>
                      </div>
                    </div>

                    {localOrder.courier.phone && (
                      <a
                        href={`tel:${localOrder.courier.phone}`}
                        className="px-3 py-2 bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark hover:border-primary rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all text-primary"
                      >
                        <span className="material-symbols-outlined text-sm">call</span>
                        <span>Ligar</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            {currentStep === 3 && (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-2xl">🎉</span>
                <div>
                  <strong className="text-sm font-bold text-feedback-success block">
                    Pedido Entregue!
                  </strong>
                  <span className="text-text-sec-light dark:text-text-sec-dark">
                    Esperamos que aproveite sua experiência gastronômica artesanal. Avalie nosso
                    atendimento no WhatsApp!
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* WhatsApp Direct Support CTA */}
        <div className="bg-surface-light dark:bg-surface-dark-card rounded-3xl p-6 border border-border-light dark:border-border-dark shadow-card flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <div className="w-12 h-12 rounded-2xl bg-[#25D366]/15 text-[#25D366] flex items-center justify-center text-2xl flex-shrink-0">
              <span className="material-symbols-outlined text-3xl">chat</span>
            </div>
            <div>
              <strong className="text-sm font-bold block">Dúvidas sobre o seu pedido?</strong>
              <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                Nosso suporte no WhatsApp responde em instantes para qualquer alteração ou dúvida.
              </p>
            </div>
          </div>

          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition-all transform hover:scale-105"
          >
            <span className="material-symbols-outlined text-xl">chat</span>
            <span>Falar no WhatsApp da Pizzaria</span>
          </a>
        </div>

        {/* Complete Order Details Accordion / Card */}
        <div className="bg-surface-light dark:bg-surface-dark-card rounded-3xl p-6 sm:p-8 border border-border-light dark:border-border-dark shadow-card space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-border-light dark:border-border-dark">
            <h2 className="text-base font-bold font-display">Detalhes do Pedido</h2>
            <span className="text-xs font-bold text-text-sec-light dark:text-text-sec-dark">
              {localOrder.items.length} {localOrder.items.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          {/* Delivery or Takeaway Location */}
          <div className="p-4 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-1.5 text-xs">
            <strong className="text-text-main-light dark:text-text-main-dark block font-bold">
              {isTakeaway ? '📍 Local de Retirada' : '📍 Endereço de Entrega'}
            </strong>
            {isTakeaway ? (
              <p className="text-text-sec-light dark:text-text-sec-dark">
                Rua das Fornalhas, 120 - Jardins, São Paulo - SP (Bella Napoli Matriz)
              </p>
            ) : localOrder.deliveryAddress ? (
              <p className="text-text-sec-light dark:text-text-sec-dark">
                {localOrder.deliveryAddress.street}, {localOrder.deliveryAddress.number}
                {localOrder.deliveryAddress.complement
                  ? ` - ${localOrder.deliveryAddress.complement}`
                  : ''}
                , {localOrder.deliveryAddress.neighborhood} - {localOrder.deliveryAddress.city}/
                {localOrder.deliveryAddress.state} (CEP: {localOrder.deliveryAddress.cep})
              </p>
            ) : (
              <p className="text-text-sec-light">Endereço padrão registrado.</p>
            )}

            {localOrder.customerNotes && (
              <div className="pt-2 text-[11px] text-text-sec-light italic">
                Obs: "{localOrder.customerNotes}"
              </div>
            )}
          </div>

          {/* Items breakdown */}
          <div className="space-y-3">
            {localOrder.items.map((it, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark text-xs flex justify-between items-start"
              >
                <div className="space-y-1">
                  <div className="font-bold text-text-main-light dark:text-text-main-dark">
                    {it.quantity}x {it.name}
                  </div>
                  {it.flavors && it.flavors.length > 0 && (
                    <div className="text-[11px] text-text-sec-light dark:text-text-sec-dark">
                      Sabores: {it.flavors.join(' / ')}
                    </div>
                  )}
                  {it.crustName && (
                    <div className="text-[11px] text-primary font-semibold">
                      Borda: {it.crustName}
                    </div>
                  )}
                </div>
                <strong className="text-primary font-bold">
                  R$ {it.subtotal.toFixed(2).replace('.', ',')}
                </strong>
              </div>
            ))}
          </div>

          {/* Payment and Financial Breakdown */}
          <div className="pt-3 border-t border-border-light dark:border-border-dark space-y-2 text-xs text-text-sec-light dark:text-text-sec-dark">
            <div className="flex justify-between">
              <span>Forma de Pagamento:</span>
              <strong className="uppercase text-text-main-light dark:text-text-main-dark">
                {localOrder.paymentMethod === 'pix'
                  ? 'Pix Instantâneo'
                  : localOrder.paymentMethod === 'credit_card'
                    ? `Cartão de Crédito Online (${localOrder.cardBrand || 'Cartão'})`
                    : localOrder.paymentMethod === 'cash'
                      ? localOrder.deliveryType === 'takeaway'
                        ? 'Dinheiro no Balcão'
                        : 'Dinheiro na Entrega'
                      : localOrder.deliveryType === 'takeaway'
                        ? 'Cartão no Balcão'
                        : 'Cartão na Entrega'}
              </strong>
            </div>

            <div className="flex justify-between">
              <span>Status do Pagamento:</span>
              <span className="font-bold text-feedback-success uppercase">
                {localOrder.paymentStatus === 'paid'
                  ? 'Aprovado / Pago'
                  : localOrder.deliveryType === 'takeaway'
                    ? 'Pendente na Retirada'
                    : 'Pendente na Entrega'}
              </span>
            </div>

            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>R$ {localOrder.subtotal.toFixed(2).replace('.', ',')}</span>
            </div>

            <div className="flex justify-between">
              <span>Taxa de Entrega:</span>
              <span>
                {localOrder.deliveryFee === 0
                  ? 'Grátis'
                  : `R$ ${localOrder.deliveryFee.toFixed(2).replace('.', ',')}`}
              </span>
            </div>

            {localOrder.discount > 0 && (
              <div className="flex justify-between text-feedback-success font-semibold">
                <span>Desconto Aplicado:</span>
                <span>- R$ {localOrder.discount.toFixed(2).replace('.', ',')}</span>
              </div>
            )}

            <div className="flex justify-between text-base font-black text-text-main-light dark:text-text-main-dark pt-3 border-t border-border-light dark:border-border-dark">
              <span>Total Pago:</span>
              <span className="text-primary text-xl font-black">
                R$ {localOrder.total.toFixed(2).replace('.', ',')}
              </span>
            </div>
          </div>
        </div>

        {/* Live Simulation Testing Bar (KDS / Kitchen Simulator) */}
        <div className="p-4 rounded-3xl bg-surface-light dark:bg-surface-dark-card border border-border-light dark:border-border-dark shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-xl">tv</span>
              <div>
                <strong className="text-xs font-bold block">
                  Painel de Demonstração (KDS & Cozinha em Tempo Real)
                </strong>
                <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark">
                  Avance as etapas para ver as animações e o canal Supabase Realtime em ação.
                </span>
              </div>
            </div>

            <span className="text-[11px] font-bold text-primary">
              Etapa atual: {currentStep + 1} de 4
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={advanceSimulation}
              className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark shadow-sm transition-all"
            >
              ▶️ Avançar Etapa
            </button>

            <button
              type="button"
              onClick={() => assignDemoCourier()}
              className="px-3 py-2 rounded-xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark hover:border-primary text-xs font-bold transition-all"
            >
              🏍️ Atribuir Motoboy
            </button>

            <button
              type="button"
              onClick={() => advanceSimulation()}
              className="px-3 py-2 rounded-xl bg-feedback-success text-white text-xs font-bold hover:opacity-90 shadow-sm transition-all col-span-2 sm:col-span-2"
            >
              ✅ Concluir / Entregar Pedido
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
