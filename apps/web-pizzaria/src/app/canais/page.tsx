'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { OperationalNav } from '@/components/OperationalNav';
import { useTenantSession } from '@/components/providers/TenantSessionProvider';
import { ChannelConnectionCards, LiveChatPanel } from '@/components/channels';
import type { TenantChannelSettings } from '@pizzaria/api-contracts';

interface ToastNotice {
  type: 'success' | 'error' | 'info';
  message: string;
}

export default function CanaisPage() {
  const { tenant } = useTenantSession();
  const [activeTab, setActiveTab] = useState<'live_chat' | 'settings'>('live_chat');
  const [settings, setSettings] = useState<TenantChannelSettings | null>(null);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);
  const [toastNotice, setToastNotice] = useState<ToastNotice | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToastNotice({ type, message });
    setTimeout(() => {
      setToastNotice((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const fetchSettings = useCallback(async () => {
    if (!tenant?.id) return;
    try {
      setIsLoadingSettings(true);
      const res = await fetch(`/api/v1/channels/settings?tenantId=${tenant.id}`);
      if (!res.ok) {
        throw new Error('Falha ao carregar configurações de canais');
      }
      const data: TenantChannelSettings = await res.json();
      setSettings(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao buscar configurações';
      showToast('error', msg);
    } finally {
      setIsLoadingSettings(false);
    }
  }, [tenant?.id, showToast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  return (
    <OperationalNav currentTenantId={tenant?.id}>
      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Toast Notification */}
        {toastNotice && (
          <div
            className={`fixed top-16 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-md transition-all animate-bounce ${
              toastNotice.type === 'success'
                ? 'bg-emerald-950/80 border-emerald-800 text-emerald-200 shadow-emerald-950/50'
                : toastNotice.type === 'error'
                  ? 'bg-rose-950/80 border-rose-800 text-rose-200 shadow-rose-950/50'
                  : 'bg-sky-950/80 border-sky-800 text-sky-200 shadow-sky-950/50'
            }`}
          >
            <span className="text-xl">
              {toastNotice.type === 'success' ? '✅' : toastNotice.type === 'error' ? '❌' : 'ℹ️'}
            </span>
            <p className="text-xs font-medium">{toastNotice.message}</p>
          </div>
        )}

        {/* Top Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">🤖</span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Canais de Atendimento &amp; Luigi (IA)
              </h1>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Atendimento autônomo e humanizado por WhatsApp e Telegram exclusivo para{' '}
              <strong className="text-white">{tenant?.name || 'sua pizzaria'}</strong>.
            </p>
          </div>

          {/* Abas Superiores com whitespace-nowrap para não quebrar feio em tablets */}
          <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-slate-900 border border-slate-800 self-start lg:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('live_chat')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === 'live_chat'
                  ? 'bg-orange-600 text-white shadow-lg shadow-orange-950/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>💬</span>
              <span>Atendimento ao Vivo</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === 'settings'
                  ? 'bg-orange-600 text-white shadow-lg shadow-orange-950/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>⚙️</span>
              <span>Conexões &amp; Personalização IA</span>
            </button>
          </div>
        </div>

        {/* Conteúdo Dinâmico */}
        {activeTab === 'live_chat' && (
          <LiveChatPanel tenantId={tenant?.id || ''} onShowToast={showToast} />
        )}

        {activeTab === 'settings' && (
          <>
            {isLoadingSettings && !settings ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Carregando configurações da pizzaria...
              </div>
            ) : settings ? (
              <ChannelConnectionCards
                settings={settings}
                tenantId={tenant?.id || ''}
                onRefresh={fetchSettings}
                onShowToast={showToast}
              />
            ) : (
              <div className="p-12 text-center text-sm text-slate-500">
                Configurações não encontradas.
              </div>
            )}
          </>
        )}
      </main>
    </OperationalNav>
  );
}
