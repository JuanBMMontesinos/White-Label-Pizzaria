'use client';

import React, { useState, useEffect } from 'react';
import type {
  TenantChannelSettings,
  UpdateTenantChannelSettings,
  AgentTone,
} from '@pizzaria/api-contracts';

interface ChannelConnectionCardsProps {
  settings: TenantChannelSettings;
  tenantId: string;
  onRefresh: () => Promise<void>;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ChannelConnectionCards({
  settings,
  tenantId,
  onRefresh,
  onShowToast,
}: ChannelConnectionCardsProps) {
  // WhatsApp State
  const [isConnectingWhatsApp, setIsConnectingWhatsApp] = useState(false);
  const [isDisconnectingWhatsApp, setIsDisconnectingWhatsApp] = useState(false);
  const [qrCodeData, setQrCodeData] = useState<string | null>(
    settings.whatsappQrcodeBase64 || null,
  );

  // Sincroniza o QR Code quando as configurações do tenant forem atualizadas externamente
  useEffect(() => {
    if (settings.whatsappQrcodeBase64) {
      setQrCodeData(settings.whatsappQrcodeBase64);
    }
  }, [settings.whatsappQrcodeBase64]);

  // Polling automático a cada 20 segundos enquanto estiver aguardando leitura do QR Code
  useEffect(() => {
    if (settings.whatsappConnectionStatus === 'connected') {
      return undefined;
    }
    if (settings.whatsappConnectionStatus === 'qrcode' || qrCodeData) {
      const interval = setInterval(() => {
        void onRefresh();
      }, 20000);
      return () => clearInterval(interval);
    }
    return undefined;
  }, [settings.whatsappConnectionStatus, qrCodeData, onRefresh]);

  const safeQrCode = React.useMemo(() => {
    if (!qrCodeData) return null;
    if (qrCodeData.startsWith('iVBORw0KGgo')) {
      return `data:image/png;base64,${qrCodeData}`;
    }
    if (qrCodeData.startsWith('data:image/svg+xml;utf8,')) {
      const rawSvg = qrCodeData.replace('data:image/svg+xml;utf8,', '');
      try {
        if (typeof window !== 'undefined' && typeof window.btoa === 'function') {
          return `data:image/svg+xml;base64,${window.btoa(unescape(encodeURIComponent(rawSvg)))}`;
        }
      } catch {
        return qrCodeData;
      }
    }
    return qrCodeData;
  }, [qrCodeData]);

  // Form State
  const [agentName, setAgentName] = useState(settings.agentName || 'Luigi');
  const [agentTone, setAgentTone] = useState<AgentTone>(settings.agentTone || 'cordial_e_agil');
  const [agentWelcomeMessage, setAgentWelcomeMessage] = useState(
    settings.agentWelcomeMessage || '',
  );
  const [telegramToken, setTelegramToken] = useState(settings.telegramBotToken || '');
  const [telegramUsername, setTelegramUsername] = useState(settings.telegramBotUsername || '');
  const [allowAiOrders, setAllowAiOrders] = useState(settings.allowAiOrders ?? true);
  const [proactiveOrderUpdates, setProactiveOrderUpdates] = useState(
    settings.proactiveOrderUpdates ?? true,
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleConnectWhatsApp = async () => {
    try {
      setIsConnectingWhatsApp(true);
      const res = await fetch(`/api/v1/channels/whatsapp/connect?tenantId=${tenantId}`, {
        method: 'POST',
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Erro ao conectar WhatsApp');
      }
      const data = await res.json();
      if (data.qrcodeBase64) {
        setQrCodeData(data.qrcodeBase64);
      }
      onShowToast('success', 'Instância WhatsApp inicializada! Escaneie o QR Code.');
      await onRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao conectar WhatsApp';
      onShowToast('error', msg);
    } finally {
      setIsConnectingWhatsApp(false);
    }
  };

  const handleDisconnectWhatsApp = async () => {
    if (!confirm('Deseja realmente desconectar o WhatsApp da pizzaria?')) return;
    try {
      setIsDisconnectingWhatsApp(true);
      const res = await fetch(`/api/v1/channels/whatsapp/disconnect?tenantId=${tenantId}`, {
        method: 'POST',
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Erro ao desconectar');
      }
      setQrCodeData(null);
      onShowToast('info', 'WhatsApp desconectado com sucesso.');
      await onRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao desconectar';
      onShowToast('error', msg);
    } finally {
      setIsDisconnectingWhatsApp(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      const payload: UpdateTenantChannelSettings = {
        agentName,
        agentTone,
        agentWelcomeMessage: agentWelcomeMessage || null,
        telegramEnabled: Boolean(telegramToken.trim() && telegramUsername.trim()),
        telegramBotToken: telegramToken.trim() || null,
        telegramBotUsername: telegramUsername.trim() || null,
        allowAiOrders,
        proactiveOrderUpdates,
      };

      const res = await fetch(`/api/v1/channels/settings?tenantId=${tenantId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Falha ao salvar configurações');
      }

      onShowToast('success', 'Configurações de canais e IA salvas com sucesso!');
      await onRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao salvar';
      onShowToast('error', msg);
    } finally {
      setIsSaving(false);
    }
  };

  const getWhatsAppStatusBadge = () => {
    switch (settings.whatsappConnectionStatus) {
      case 'connected':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Conectado
          </span>
        );
      case 'qrcode':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
            Aguardando QR Code
          </span>
        );
      case 'connecting':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20">
            Conectando...
          </span>
        );
      case 'disconnected':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
            Desconectado
          </span>
        );
    }
  };

  const getTelegramStatusBadge = () => {
    const isConfigured = Boolean(settings.telegramBotToken && settings.telegramBotUsername);
    if (isConfigured) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20">
          <span className="h-2 w-2 rounded-full bg-sky-400" />
          Ativo (@{settings.telegramBotUsername})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
        Não configurado
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* Grid de Canais de Mensageria */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* CARD WHATSAPP */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-2xl text-emerald-400 border border-emerald-500/20">
                  📱
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">WhatsApp Oficial</h3>
                  <p className="text-xs text-slate-400">
                    Evolution API v2 • Multi-Instância Dedicada
                  </p>
                </div>
              </div>
              {getWhatsAppStatusBadge()}
            </div>

            <p className="text-sm text-slate-300 mb-6 leading-relaxed">
              Conecte o WhatsApp exclusivo da sua pizzaria. Seus clientes poderão enviar áudios,
              consultar cardápio, cotar sabores e fechar pedidos 24h com o Luigi.
            </p>

            {/* QR Code Container */}
            {safeQrCode && settings.whatsappConnectionStatus !== 'connected' && (
              <div className="mb-6 p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col items-center">
                <p className="text-xs font-medium text-amber-400 mb-3 flex items-center gap-1.5">
                  <span>📸</span> Abra o WhatsApp &gt; Dispositivos Conectados &gt; Conectar
                  Aparelho:
                </p>
                <div className="p-3 bg-white rounded-lg shadow-inner flex items-center justify-center">
                  <img
                    src={safeQrCode}
                    alt="QR Code WhatsApp"
                    className="w-52 h-52 object-contain"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-3 text-center">
                  O QR Code é atualizado automaticamente a cada 30 segundos.
                </p>
              </div>
            )}

            {settings.whatsappConnectionStatus === 'connected' && (
              <div className="mb-6 p-4 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-emerald-300 text-sm flex items-center gap-3">
                <span className="text-2xl">✅</span>
                <div>
                  <p className="font-semibold">WhatsApp Ativo e Respondendo</p>
                  <p className="text-xs text-emerald-400/80">
                    Instância: <code className="font-mono">{settings.whatsappInstanceName}</code>
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 pt-4 border-t border-slate-800/80">
            {settings.whatsappConnectionStatus !== 'connected' ? (
              <button
                type="button"
                onClick={handleConnectWhatsApp}
                disabled={isConnectingWhatsApp}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-all shadow-lg shadow-emerald-900/30 active:scale-95 disabled:opacity-50"
              >
                {isConnectingWhatsApp ? (
                  <>
                    <span className="animate-spin text-sm">⏳</span> Conectando...
                  </>
                ) : (
                  <>
                    <span>📲</span> Conectar / Gerar QR Code
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDisconnectWhatsApp}
                disabled={isDisconnectingWhatsApp}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600/10 hover:bg-rose-600/20 text-rose-300 border border-rose-500/30 font-medium transition-all active:scale-95 disabled:opacity-50"
              >
                {isDisconnectingWhatsApp ? 'Desconectando...' : 'Desconectar WhatsApp'}
              </button>
            )}
          </div>
        </div>

        {/* CARD TELEGRAM */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/10 text-2xl text-sky-400 border border-sky-500/20">
                  ✈️
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Bot do Telegram</h3>
                  <p className="text-xs text-slate-400">Telegram Bot API • Webhook Direto</p>
                </div>
              </div>
              {getTelegramStatusBadge()}
            </div>

            <p className="text-sm text-slate-300 mb-6 leading-relaxed">
              Crie seu bot no <strong className="text-white">@BotFather</strong> do Telegram e cole
              o token abaixo para disponibilizar o canal para clientes da região.
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Bot Token (gerado no BotFather)
                </label>
                <input
                  type="password"
                  value={telegramToken}
                  onChange={(e) => setTelegramToken(e.target.value)}
                  placeholder="123456789:ABCdefGhIJKlmNoPQRstuvwxYZ"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 font-mono transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Username do Bot (com @)
                </label>
                <input
                  type="text"
                  value={telegramUsername}
                  onChange={(e) => setTelegramUsername(e.target.value.replace(/^@/, ''))}
                  placeholder="MinhaPizzariaBot"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80">
            <p className="text-xs text-slate-400">
              💡 Ao salvar o formulário abaixo, o webhook do Telegram é configurado automaticamente
              para esta pizzaria.
            </p>
          </div>
        </div>
      </div>

      {/* CARD PERSONALIZAÇÃO DA IA LUIGI */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 md:p-8 backdrop-blur-sm shadow-xl"
      >
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-800">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-2xl text-orange-400 border border-orange-500/20">
            🤖
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Personalização do Atendente IA</h3>
            <p className="text-xs text-slate-400">
              Ajuste o tom de voz, nome, regras de pedido e comportamento conversacional
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Nome do Atendente */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Nome do Atendente Virtual
            </label>
            <input
              type="text"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder="Luigi"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Nome com o qual o assistente se apresentará nas conversas (ex: Luigi, Sofia, Gennaro).
            </p>
          </div>

          {/* Tom de Voz */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Tom de Voz e Personalidade
            </label>
            <select
              value={agentTone}
              onChange={(e) => setAgentTone(e.target.value as AgentTone)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
            >
              <option value="cordial_e_agil">
                🍕 Cordial &amp; Ágil (Rápido e focado em vendas)
              </option>
              <option value="tradicional_italiano">
                🇮🇹 Tradicional Italiano (&quot;Mamma mia!&quot;, apaixonado por queijo e massa)
              </option>
              <option value="descontraido">🔥 Descontraído (Jovem, divertido e com emojis)</option>
            </select>
            <p className="text-[11px] text-slate-400 mt-1">
              O tom modula o prompt do LangGraph sem alterar as regras rígidas de cálculo
              financeiro.
            </p>
          </div>
        </div>

        {/* Mensagem de Boas-Vindas Customizada */}
        <div className="mb-6">
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Mensagem de Boas-Vindas Customizada (Opcional)
          </label>
          <textarea
            value={agentWelcomeMessage}
            onChange={(e) => setAgentWelcomeMessage(e.target.value)}
            rows={2}
            placeholder="Olá! Seja muito bem-vindo à nossa pizzaria artesanal! O que deseja pedir hoje?"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
          />
          <p className="text-[11px] text-slate-400 mt-1">
            Se deixada em branco, o agente gera uma saudação contextualizada baseada no histórico do
            cliente.
          </p>
        </div>

        {/* Toggles de Comportamento */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 pt-4 border-t border-slate-800">
          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 cursor-pointer hover:border-slate-700 transition-all">
            <input
              type="checkbox"
              checked={allowAiOrders}
              onChange={(e) => setAllowAiOrders(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 text-orange-600 focus:ring-orange-500"
            />
            <div>
              <p className="text-sm font-semibold text-white">Permitir Pedidos pelo Robô</p>
              <p className="text-xs text-slate-400">
                O agente pode cotar, adicionar itens e lançar pedidos no KDS.
              </p>
            </div>
          </label>

          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 cursor-pointer hover:border-slate-700 transition-all">
            <input
              type="checkbox"
              checked={proactiveOrderUpdates}
              onChange={(e) => setProactiveOrderUpdates(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 text-orange-600 focus:ring-orange-500"
            />
            <div>
              <p className="text-sm font-semibold text-white">Notificações Proativas de Status</p>
              <p className="text-xs text-slate-400">
                Avisa o cliente no WhatsApp quando a pizza entra no forno e sai para entrega.
              </p>
            </div>
          </label>
        </div>

        {/* Botão de Submissão */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-semibold transition-all shadow-lg shadow-orange-950/40 active:scale-95 disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <span className="animate-spin text-sm">⏳</span> Salvando...
              </>
            ) : (
              <>
                <span>💾</span> Salvar Todas as Configurações
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
