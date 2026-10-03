'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useOrderRealtime } from '../../../../lib/useOrderRealtime';
import { getOrderFromStorage, generatePixBrCode } from '../../../../lib/order-service';
import QRCode from 'qrcode';

export default function OrderPaymentPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = (params?.id as string) || '';

  const { order, status, simulatePixApproval } = useOrderRealtime(orderId);

  // QR Code Data URL state
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isSimulatingWebhook, setIsSimulatingWebhook] = useState(false);

  // 15-minute countdown timer (900 seconds)
  const [secondsRemaining, setSecondsRemaining] = useState<number>(900);

  // Initial local order check
  const localOrder = useMemo(() => {
    return order || getOrderFromStorage(orderId);
  }, [order, orderId]);

  // Compute or generate QR Code
  useEffect(() => {
    if (localOrder?.pix?.qrCodeDataUrl) {
      setQrDataUrl(localOrder.pix.qrCodeDataUrl);
    } else if (localOrder) {
      const code = generatePixBrCode(
        'contato@pizzariabellanapoli.com.br',
        localOrder.total,
        localOrder.tenantName || 'Pizzaria Bella Napoli',
        localOrder.deliveryAddress?.city || 'Sao Paulo',
        localOrder.orderNumber,
      );
      QRCode.toDataURL(code, {
        width: 320,
        margin: 2,
        color: { dark: '#181311', light: '#FFFFFF' },
      }).then(setQrDataUrl);
    }
  }, [localOrder]);

  // 15-minute countdown interval
  useEffect(() => {
    if (!localOrder?.pix?.expiresAt) {
      const interval = setInterval(() => {
        setSecondsRemaining((prev) => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(interval);
    }

    const expiresTime = new Date(localOrder.pix.expiresAt).getTime();
    const updateCountdown = () => {
      const now = Date.now();
      const diffSec = Math.max(0, Math.floor((expiresTime - now) / 1000));
      setSecondsRemaining(diffSec);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [localOrder?.pix?.expiresAt]);

  // Auto-redirect to tracking when payment is confirmed by webhook or realtime
  const redirectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasRedirectedRef = useRef(false);

  useEffect(() => {
    const isPaid =
      localOrder?.paymentStatus === 'paid' ||
      status === 'confirmed' ||
      status === 'preparing' ||
      status === 'in_transit' ||
      status === 'delivered';

    if (isPaid && !hasRedirectedRef.current) {
      hasRedirectedRef.current = true;
      setIsRedirecting(true);
      redirectTimerRef.current = setTimeout(() => {
        router.push(`/order/${orderId}/tracking`);
      }, 1000);
    }
  }, [localOrder?.paymentStatus, status, orderId, router]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Copy to clipboard with visual and tactile feedback
  const handleCopyCode = async () => {
    const pixCode =
      localOrder?.pix?.qrCodeText ||
      (localOrder
        ? generatePixBrCode(
            'contato@pizzariabellanapoli.com.br',
            localOrder.total,
            localOrder.tenantName || 'Pizzaria Bella Napoli',
            localOrder.deliveryAddress?.city || 'Sao Paulo',
            localOrder.orderNumber,
          )
        : '');

    if (!pixCode) return;

    try {
      await navigator.clipboard.writeText(pixCode);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([60, 40, 60]);
      }
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 3000);
    } catch {
      // Fallback
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 3000);
    }
  };

  // Simulate Webhook bank approval
  const handleSimulateWebhook = async () => {
    setIsSimulatingWebhook(true);
    await simulatePixApproval();
    setIsSimulatingWebhook(false);
  };

  // Format MM:SS
  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const formattedTime = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  const progressPct = Math.max(0, Math.min(100, (secondsRemaining / 900) * 100));

  if (!localOrder) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background-light dark:bg-background-dark font-body">
        <div className="max-w-md w-full bg-surface-light dark:bg-surface-dark-card rounded-3xl p-8 border border-border-light dark:border-border-dark text-center space-y-4">
          <div className="w-12 h-12 mx-auto border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <h2 className="text-lg font-bold">Localizando seu pedido...</h2>
          <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
            Carregando os dados de pagamento Pix em alta segurança.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark font-body text-text-main-light dark:text-text-main-dark pb-20">
      {/* Top Header */}
      <header className="bg-surface-light dark:bg-surface-dark border-b border-border-light dark:border-border-dark py-4 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-text-sec-light dark:text-text-sec-dark hover:text-primary font-bold text-xs sm:text-sm transition-colors"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
            <span>Cardápio</span>
          </Link>

          <div className="text-center">
            <span
              data-testid="order-number-header"
              className="text-[11px] font-bold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider block"
            >
              Pedido {localOrder.orderNumber}
            </span>
            <h1 className="text-sm sm:text-base font-black font-display text-primary flex items-center justify-center gap-1">
              <span>Pagamento Pix Instantâneo</span>
            </h1>
          </div>

          <div className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-feedback-success/15 text-feedback-success flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-feedback-success animate-ping" />
            <span>Aguardando Pix</span>
          </div>
        </div>
      </header>

      {/* Main Payment Container */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Payment Confirmation Banner (when webhook approves) */}
        {isRedirecting && (
          <div className="p-5 rounded-3xl bg-feedback-success text-white text-center space-y-2 shadow-2xl animate-fade-in">
            <div className="w-12 h-12 rounded-full bg-white/20 text-white flex items-center justify-center text-3xl mx-auto animate-bounce">
              <span className="material-symbols-outlined text-2xl">check_circle</span>
            </div>
            <h2 className="text-xl font-black">Pagamento Pix Aprovado pelo Banco! 🎉</h2>
            <p className="text-xs text-white/90">
              Recebemos a confirmação instantânea. Redirecionando para o rastreamento ao vivo...
            </p>
            <Link
              href={`/order/${orderId}/tracking`}
              className="inline-flex items-center gap-1 mt-2 px-3.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-all"
            >
              <span>Acessar Rastreamento ao Vivo</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </div>
        )}

        {/* Central QR Code Card */}
        <div className="bg-surface-light dark:bg-surface-dark-card rounded-3xl p-6 sm:p-8 border border-border-light dark:border-border-dark shadow-card space-y-6">
          {/* Header & Total */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-light dark:border-border-dark">
            <div>
              <span className="text-xs font-semibold text-text-sec-light dark:text-text-sec-dark block">
                Valor Total a Pagar
              </span>
              <strong className="text-3xl sm:text-4xl font-black text-primary font-display">
                R$ {localOrder.total.toFixed(2).replace('.', ',')}
              </strong>
            </div>

            {/* Countdown Badge */}
            <div className="p-3.5 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-xl">timer</span>
              </div>
              <div>
                <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark font-semibold block">
                  Tempo restante:
                </span>
                <span
                  className={`text-lg font-black font-mono ${
                    secondsRemaining < 180 ? 'text-feedback-error animate-pulse' : 'text-primary'
                  }`}
                >
                  {formattedTime}
                </span>
              </div>
            </div>
          </div>

          {/* Progress Bar of 15 Minutes */}
          <div className="w-full bg-border-light/40 dark:bg-border-dark rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full transition-all duration-1000 ${
                secondsRemaining < 180 ? 'bg-feedback-error' : 'bg-primary'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Prominent QR Code Display */}
          <div className="flex flex-col items-center justify-center space-y-4 py-2">
            <div className="relative p-4 rounded-3xl bg-white border-2 border-primary/30 shadow-2xl transition-transform hover:scale-[1.02]">
              {qrDataUrl ? (
                <img
                  data-testid="pix-qr-code"
                  src={qrDataUrl}
                  alt="QR Code Pix para Pagamento"
                  className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded-xl"
                />
              ) : (
                <div className="w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              )}

              {/* Central Pix Logo Overlay */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-11 h-11 rounded-2xl bg-white shadow-md border border-border-light flex items-center justify-center text-xl">
                  💠
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-text-sec-light dark:text-text-sec-dark text-center max-w-sm">
              Abra o app do seu banco ou carteira digital e{' '}
              <strong className="text-text-main-light dark:text-text-main-dark">
                aponte a câmera para o QR Code
              </strong>{' '}
              acima.
            </p>
          </div>

          {/* Pix Copia e Cola Box */}
          <div className="space-y-2 pt-2">
            <label className="block text-xs font-bold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider">
              Chave Pix Copia e Cola
            </label>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  data-testid="pix-copia-cola-input"
                  type="text"
                  readOnly
                  value={
                    localOrder.pix?.qrCodeText ||
                    generatePixBrCode(
                      'contato@pizzariabellanapoli.com.br',
                      localOrder.total,
                      localOrder.tenantName || 'Pizzaria Bella Napoli',
                      localOrder.deliveryAddress?.city || 'Sao Paulo',
                      localOrder.orderNumber,
                    )
                  }
                  className="w-full px-3.5 py-3 text-xs rounded-2xl border border-border-light dark:border-border-dark bg-surface-light-subtle dark:bg-surface-dark font-mono text-text-sec-light dark:text-text-sec-dark truncate focus:outline-none"
                />
              </div>

              <button
                data-testid="copy-pix-btn"
                type="button"
                onClick={handleCopyCode}
                className={`px-5 py-3 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                  copyFeedback
                    ? 'bg-feedback-success text-white shadow-lg scale-105'
                    : 'bg-primary text-white hover:bg-primary-dark shadow-brand'
                }`}
              >
                <span className="material-symbols-outlined text-base">
                  {copyFeedback ? 'check_circle' : 'content_copy'}
                </span>
                <span>{copyFeedback ? 'Código Copiado com Sucesso! 🎉' : 'Copiar Código Pix'}</span>
              </button>
            </div>
          </div>

          {/* Realtime Waiting Indicator */}
          <div className="p-4 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark flex items-center gap-3">
            <div className="relative flex items-center justify-center">
              <span className="w-3 h-3 rounded-full bg-feedback-success animate-ping" />
              <span className="w-2.5 h-2.5 rounded-full bg-feedback-success absolute" />
            </div>
            <div className="flex-1 text-xs">
              <strong className="text-text-main-light dark:text-text-main-dark block">
                Monitorando confirmação bancária em tempo real...
              </strong>
              <span className="text-text-sec-light dark:text-text-sec-dark">
                Não é necessário recarregar a página. O redirecionamento para o rastreamento é
                automático assim que o banco aprovar.
              </span>
            </div>
          </div>
        </div>

        {/* Step by Step Instructions */}
        <div className="bg-surface-light dark:bg-surface-dark-card rounded-3xl p-6 border border-border-light dark:border-border-dark shadow-card space-y-4">
          <h3 className="text-sm font-bold font-display flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">info</span>
            <span>Como pagar com Pix?</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-text-sec-light dark:text-text-sec-dark">
            <div className="p-3 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark space-y-1">
              <strong className="text-text-main-light dark:text-text-main-dark block">
                1. Abra o app do seu Banco
              </strong>
              <span>Acesse sua conta bancária pelo celular e escolha a área Pix.</span>
            </div>

            <div className="p-3 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark space-y-1">
              <strong className="text-text-main-light dark:text-text-main-dark block">
                2. Escaneie ou Cole o Código
              </strong>
              <span>Escolha "Pagar com QR Code" ou use a opção "Pix Copia e Cola".</span>
            </div>

            <div className="p-3 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark space-y-1">
              <strong className="text-text-main-light dark:text-text-main-dark block">
                3. Confira o Valor e Destinatário
              </strong>
              <span>
                Confira o valor de R$ {localOrder.total.toFixed(2).replace('.', ',')} e confirme o
                envio.
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark space-y-1">
              <strong className="text-text-main-light dark:text-text-main-dark block">
                4. Confirmação Imediata
              </strong>
              <span>O webhook do banco aprova a transação e a tela atualiza na hora!</span>
            </div>
          </div>
        </div>

        {/* Webhook Demo Simulator (Requirement 2 test helper) */}
        <div className="p-4 rounded-3xl bg-primary/10 border border-primary/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-xl">bolt</span>
            <div>
              <strong className="text-primary block font-bold">
                Painel de Demonstração (Webhook Bancário)
              </strong>
              <span className="text-text-sec-light dark:text-text-sec-dark">
                Simule a notificação de aprovação imediata do Pix para testar o
                auto-redirecionamento.
              </span>
            </div>
          </div>

          <button
            data-testid="simulate-pix-approval-btn"
            type="button"
            onClick={handleSimulateWebhook}
            disabled={isSimulatingWebhook || isRedirecting}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-primary text-white font-bold hover:bg-primary-dark shadow-brand transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            {isSimulatingWebhook ? (
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <span className="material-symbols-outlined text-sm">verified</span>
            )}
            <span>Simular Aprovação do Pix</span>
          </button>
        </div>
      </main>
    </div>
  );
}
