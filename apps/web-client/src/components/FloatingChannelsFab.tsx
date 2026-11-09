'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { TenantChannelsInfo } from '../lib/types';

export interface FloatingChannelsFabProps {
  channels?: TenantChannelsInfo;
  tenantName: string;
  hasFloatingCart?: boolean;
}

export function FloatingChannelsFab({
  channels,
  tenantName,
  hasFloatingCart = false,
}: FloatingChannelsFabProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // If no channels are enabled, do not render
  if (!channels || (!channels.whatsappEnabled && !channels.telegramEnabled)) {
    return null;
  }

  const agentName = channels.agentName || 'Luigi';
  const whatsappClean =
    channels.whatsappPhoneNumberClean ||
    (channels.whatsappPhoneNumber
      ? channels.whatsappPhoneNumber.replace(/\D/g, '')
      : '5511999998888');

  const defaultGreeting = encodeURIComponent(
    `Olá! Gostaria de consultar o cardápio e fazer um pedido na ${tenantName}.`,
  );
  const whatsappUrl = `https://wa.me/${whatsappClean}?text=${defaultGreeting}`;

  const telegramUser = channels.telegramBotUsername
    ? channels.telegramBotUsername.replace('@', '')
    : 'PizzariaLuigiBot';
  const telegramUrl = `https://t.me/${telegramUser}`;

  return (
    <div
      ref={containerRef}
      className={`fixed z-40 transition-all duration-300 right-4 sm:right-6 md:right-8 ${
        hasFloatingCart ? 'bottom-20 md:bottom-8' : 'bottom-6 md:bottom-8'
      }`}
    >
      {/* POPUP / MENU SUSPENSO */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Canais de Atendimento e Pedidos por Inteligência Artificial"
          className="absolute bottom-16 right-0 w-[310px] sm:w-[340px] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-4 text-zinc-900 dark:text-zinc-100 animate-slide-in-up transition-all"
        >
          {/* Header do Card */}
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-black text-lg">
                🤖
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-extrabold text-sm leading-tight text-zinc-900 dark:text-zinc-50">
                    Atendente {agentName}
                  </h4>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Online agora • Pedidos & Dúvidas
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              aria-label="Fechar opções de canais"
            >
              <span className="material-symbols-outlined text-lg leading-none">close</span>
            </button>
          </div>

          <p className="text-xs text-zinc-600 dark:text-zinc-300 my-3 leading-relaxed">
            {channels.agentWelcomeMessage ||
              `Olá! Sou o ${agentName}, atendente virtual da ${tenantName}. Posso anotar seu pedido, consultar sabores ou chamar um atendente!`}
          </p>

          {/* Opções de Canais */}
          <div className="space-y-2">
            {/* Opção WhatsApp */}
            {channels.whatsappEnabled && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="whatsapp-order-fab-link"
                className="group flex items-center gap-3 p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/60 transition-all text-emerald-950 dark:text-emerald-100"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.586 1.761.884 2.791.884h.002c3.18 0 5.767-2.586 5.768-5.766.001-3.18-2.587-5.77-5.77-5.77zm0 10.455h-.002c-.93 0-1.743-.284-2.531-.75l-.181-.108-1.579.414.421-1.538-.118-.188c-.524-.834-.84-1.644-.84-2.519 0-2.42 1.968-4.388 4.389-4.388 2.421 0 4.389 1.968 4.39 4.388 0 2.421-1.968 4.389-4.389 4.389zM12.002 0C5.385 0 0 5.385 0 12c0 2.115.551 4.101 1.517 5.828L0 24l6.335-1.488C8.016 23.468 9.948 24 12.002 24c6.617 0 12-5.385 12-12s-5.383-12-12-12z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-xs text-emerald-900 dark:text-emerald-100">
                      Pedir pelo WhatsApp
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                      IA + Humano
                    </span>
                  </div>
                  <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 block truncate">
                    {channels.whatsappPhoneNumber || 'Atendimento rápido e direto'}
                  </span>
                </div>
                <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-sm group-hover:translate-x-0.5 transition-transform">
                  arrow_forward
                </span>
              </a>
            )}

            {/* Opção Telegram */}
            {channels.telegramEnabled && (
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="telegram-order-fab-link"
                className="group flex items-center gap-3 p-3 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800/60 transition-all text-sky-950 dark:text-sky-100"
              >
                <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.295-.6.295-.002 0-.003 0-.005 0l.213-3.054 5.56-5.022c.24-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.458c.538-.196 1.006.128.832.939z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-xs text-sky-900 dark:text-sky-100">
                      Pedir pelo Telegram
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-700 dark:text-sky-300">
                      Robô Oficial
                    </span>
                  </div>
                  <span className="text-[11px] text-sky-700/80 dark:text-sky-300/80 block truncate">
                    @{telegramUser}
                  </span>
                </div>
                <span className="material-symbols-outlined text-sky-600 dark:text-sky-400 text-sm group-hover:translate-x-0.5 transition-transform">
                  arrow_forward
                </span>
              </a>
            )}
          </div>

          <div className="mt-3 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-center">
            <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
              ⚡ Pedidos enviados diretamente para a cozinha (KDS)
            </span>
          </div>
        </div>
      )}

      {/* BOTÃO PRINCIPAL FLUTUANTE (FAB) */}
      <button
        type="button"
        data-testid="channels-fab-toggle-btn"
        onClick={() => setIsOpen(!isOpen)}
        className="relative group flex items-center gap-2 pl-3.5 pr-4 py-3 rounded-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 text-white font-extrabold text-sm shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-white/30"
        aria-expanded={isOpen}
        aria-label="Abrir canais de atendimento pelo WhatsApp ou Telegram"
      >
        <span className="relative flex items-center justify-center w-6 h-6">
          <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-40 animate-ping" />
          <span className="text-xl">🤖</span>
        </span>
        <span className="hidden sm:inline font-black tracking-wide text-xs">
          Peça pelo WhatsApp / Telegram
        </span>
        <span className="sm:hidden font-black text-xs">Atendimento</span>
        <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
      </button>
    </div>
  );
}
