'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { AiAgentConversation, AiAgentMessage } from '@pizzaria/api-contracts';

interface LiveChatPanelProps {
  tenantId: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function LiveChatPanel({ tenantId, onShowToast }: LiveChatPanelProps) {
  // State
  const [conversations, setConversations] = useState<AiAgentConversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiAgentMessage[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'handoff' | 'whatsapp' | 'telegram'>(
    'all',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isTogglingHandoff, setIsTogglingHandoff] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const prevHandoffCountRef = useRef<number>(0);

  // Play chime for incoming human handoff
  const playHandoffChime = useCallback(() => {
    try {
      if (typeof window === 'undefined') return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioContextRef.current && AudioCtx) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now); // A5
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.15); // E6

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.5);
    } catch {
      // Audio autoplay policy handled silently
    }
  }, []);

  // Fetch Conversations
  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/channels/conversations?tenantId=${tenantId}`);
      if (!res.ok) throw new Error('Falha ao listar conversas');
      const data: AiAgentConversation[] = await res.json();
      setConversations(data);

      const handoffCount = data.filter((c) => c.isHumanHandoff).length;
      if (handoffCount > prevHandoffCountRef.current) {
        playHandoffChime();
        onShowToast('info', '🚨 Um cliente solicitou atendimento humano no canal!');
      }
      prevHandoffCountRef.current = handoffCount;

      if (!selectedConversationId && data.length > 0 && data[0]) {
        setSelectedConversationId(data[0].id);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao atualizar conversas';
      console.error(msg);
    } finally {
      setIsLoadingConversations(false);
    }
  }, [tenantId, selectedConversationId, playHandoffChime, onShowToast]);

  // Fetch Messages for Selected Conversation
  const fetchMessages = useCallback(
    async (convId: string) => {
      try {
        setIsLoadingMessages(true);
        const res = await fetch(
          `/api/v1/channels/conversations/${convId}/messages?tenantId=${tenantId}`,
        );
        if (!res.ok) throw new Error('Falha ao carregar mensagens');
        const data: AiAgentMessage[] = await res.json();
        setMessages(data);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erro ao buscar mensagens';
        console.error(msg);
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [tenantId],
  );

  // Initial load & Polling every 4 seconds
  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 4000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  // When selected conversation changes
  useEffect(() => {
    if (selectedConversationId) {
      fetchMessages(selectedConversationId);
    }
  }, [selectedConversationId, fetchMessages]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Send Manual Message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !selectedConversationId || isSending) return;

    const content = messageInput.trim();
    setMessageInput('');
    setIsSending(true);

    try {
      const res = await fetch(
        `/api/v1/channels/conversations/${selectedConversationId}/messages?tenantId=${tenantId}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content }),
        },
      );

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Erro ao enviar mensagem');
      }

      await fetchMessages(selectedConversationId);
      await fetchConversations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao enviar mensagem';
      onShowToast('error', msg);
      setMessageInput(content); // Restore input on failure
    } finally {
      setIsSending(false);
    }
  };

  // Toggle Human Handoff
  const handleToggleHandoff = async () => {
    if (!selectedConversationId || isTogglingHandoff) return;

    const selected = conversations.find((c) => c.id === selectedConversationId);
    if (!selected) return;

    const newHandoffState = !selected.isHumanHandoff;
    setIsTogglingHandoff(true);

    try {
      const res = await fetch(
        `/api/v1/channels/conversations/${selectedConversationId}/handoff?tenantId=${tenantId}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isHumanHandoff: newHandoffState }),
        },
      );

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Erro ao alterar handoff');
      }

      onShowToast(
        'success',
        newHandoffState
          ? '🚨 Atendimento assumido! O robô foi pausado nesta conversa.'
          : '🤖 Atendimento devolvido com sucesso ao assistente Luigi.',
      );

      await fetchMessages(selectedConversationId);
      await fetchConversations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao alterar handoff';
      onShowToast('error', msg);
    } finally {
      setIsTogglingHandoff(false);
    }
  };

  // Filter conversations
  const filteredConversations = conversations.filter((c) => {
    // Channel / Handoff filter
    if (activeFilter === 'handoff' && !c.isHumanHandoff) return false;
    if (activeFilter === 'whatsapp' && c.channel !== 'whatsapp') return false;
    if (activeFilter === 'telegram' && c.channel !== 'telegram') return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const name = c.contactName?.toLowerCase() || '';
      const phone = c.externalContactId.toLowerCase();
      return name.includes(q) || phone.includes(q);
    }

    return true;
  });

  const selectedConversation = conversations.find((c) => c.id === selectedConversationId);
  const handoffCount = conversations.filter((c) => c.isHumanHandoff).length;

  const getStageLabel = (stage: string) => {
    switch (stage) {
      case 'greeting':
        return 'Início / Saudação';
      case 'browsing_menu':
        return 'Cardápio';
      case 'configuring_pizza':
        return 'Montando Pizza';
      case 'reviewing_cart':
        return 'Revisando Carrinho';
      case 'collecting_address':
        return 'Endereço';
      case 'calculating_delivery':
        return 'Calculando Frete';
      case 'selecting_payment':
        return 'Pagamento';
      case 'awaiting_payment':
        return 'Aguardando PIX';
      case 'tracking_order':
        return 'Rastreio do Pedido';
      case 'human_handoff':
        return '🚨 Transbordo Humano';
      case 'completed':
        return 'Finalizado';
      default:
        return stage;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[720px] rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-2xl backdrop-blur-sm">
      {/* COLUNA ESQUERDA: LISTA DE CONVERSAS (4 Colunas) */}
      <div className="lg:col-span-4 border-r border-slate-800 flex flex-col h-full bg-slate-950/40">
        {/* Barra de Busca e Filtros */}
        <div className="p-4 border-b border-slate-800 space-y-3">
          <div className="relative">
            <span className="absolute left-3.5 top-2.5 text-slate-500 text-sm">🔍</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por cliente ou telefone..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-orange-500 transition-all"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`px-2 py-1.5 rounded-xl font-bold transition-all text-center flex items-center justify-center gap-1 border ${
                activeFilter === 'all'
                  ? 'bg-orange-600 text-white border-orange-500 shadow-md shadow-orange-950/40'
                  : 'bg-slate-900/90 text-slate-400 hover:text-white border-slate-800 hover:bg-slate-800'
              }`}
            >
              <span>Todas</span>
              <span className="text-[10px] font-mono opacity-80">({conversations.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('handoff')}
              className={`px-2 py-1.5 rounded-xl font-bold transition-all flex items-center justify-center gap-1 border ${
                activeFilter === 'handoff'
                  ? 'bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-950/40'
                  : 'bg-slate-900/90 text-slate-400 hover:text-white border-slate-800 hover:bg-slate-800'
              }`}
            >
              <span>🚨</span>
              <span>Humano</span>
              <span className="text-[10px] font-mono opacity-80">({handoffCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('whatsapp')}
              className={`px-2 py-1.5 rounded-xl font-bold transition-all flex items-center justify-center gap-1 border ${
                activeFilter === 'whatsapp'
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-950/40'
                  : 'bg-slate-900/90 text-slate-400 hover:text-white border-slate-800 hover:bg-slate-800'
              }`}
            >
              <span className="text-emerald-400">🟢</span>
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('telegram')}
              className={`px-2 py-1.5 rounded-xl font-bold transition-all flex items-center justify-center gap-1 border ${
                activeFilter === 'telegram'
                  ? 'bg-sky-600 text-white border-sky-500 shadow-md shadow-sky-950/40'
                  : 'bg-slate-900/90 text-slate-400 hover:text-white border-slate-800 hover:bg-slate-800'
              }`}
            >
              <span className="text-sky-400">🔵</span>
              <span>Telegram</span>
            </button>
          </div>
        </div>

        {/* Lista Scrollável */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
          {isLoadingConversations && conversations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">Carregando conversas...</div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Nenhuma conversa encontrada neste filtro.
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === selectedConversationId;
              const isWhatsApp = conv.channel === 'whatsapp';
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedConversationId(conv.id)}
                  className={`w-full text-left p-3.5 transition-all flex items-start gap-3 relative ${
                    isSelected
                      ? 'bg-orange-950/20 border-l-4 border-orange-500'
                      : 'hover:bg-slate-900/60'
                  }`}
                >
                  {/* Avatar do Canal */}
                  <div
                    className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center text-lg ${
                      isWhatsApp
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : 'bg-sky-500/10 text-sky-400'
                    }`}
                  >
                    {isWhatsApp ? '📱' : '✈️'}
                  </div>

                  {/* Informações da Conversa */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <p className="text-sm font-semibold text-white truncate">
                        {conv.contactName || conv.externalContactId}
                      </p>
                      {conv.isHumanHandoff && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500 text-white animate-pulse">
                          HUMANO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate mb-1">
                      {conv.lastMessagePreview || 'Início da conversa'}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{getStageLabel(conv.currentStage)}</span>
                      <span>
                        {new Date(conv.updatedAt).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* COLUNA CENTRAL & DIREITA: CHAT AO VIVO & DETALHES (8 Colunas) */}
      {selectedConversation ? (
        <div className="lg:col-span-8 flex flex-col h-full bg-slate-950/20">
          {/* Header do Chat */}
          <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
            <div className="flex items-center gap-3">
              <div
                className={`h-11 w-11 rounded-xl flex items-center justify-center text-xl ${
                  selectedConversation.channel === 'whatsapp'
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-sky-500/10 text-sky-400'
                }`}
              >
                {selectedConversation.channel === 'whatsapp' ? '📱' : '✈️'}
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>
                    {selectedConversation.contactName || selectedConversation.externalContactId}
                  </span>
                  <span className="text-xs font-normal text-slate-400">
                    ({selectedConversation.externalContactId})
                  </span>
                </h4>
                <p className="text-xs text-slate-400 flex items-center gap-2">
                  <span>Canal: {selectedConversation.channel.toUpperCase()}</span>
                  <span>•</span>
                  <span className="text-orange-400">
                    {getStageLabel(selectedConversation.currentStage)}
                  </span>
                </p>
              </div>
            </div>

            {/* Botão de Handoff */}
            <div>
              <button
                type="button"
                onClick={handleToggleHandoff}
                disabled={isTogglingHandoff}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-semibold text-xs transition-all shadow-md active:scale-95 disabled:opacity-50 ${
                  selectedConversation.isHumanHandoff
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/30'
                    : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-950/30'
                }`}
              >
                {isTogglingHandoff ? (
                  'Alterando...'
                ) : selectedConversation.isHumanHandoff ? (
                  <>
                    <span>🤖</span> Devolver para Luigi (IA)
                  </>
                ) : (
                  <>
                    <span>🚨</span> Assumir Conversa
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Banner de Aviso de Transbordo */}
          {selectedConversation.isHumanHandoff && (
            <div className="px-4 py-2 bg-rose-950/40 border-b border-rose-900/60 text-rose-300 text-xs flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-400 animate-ping" />
                <strong>Atendimento Humano Ativo:</strong> O robô Luigi está pausado. Digite abaixo
                para responder diretamente ao cliente no WhatsApp/Telegram.
              </span>
            </div>
          )}

          {/* Área de Mensagens */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
            {isLoadingMessages && messages.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">Carregando histórico...</div>
            ) : messages.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Nenhuma mensagem nesta conversa ainda.
              </div>
            ) : (
              messages.map((msg) => {
                const isCustomer = msg.senderType === 'customer';
                const isAgent = msg.senderType === 'ai_agent';
                const isSystem = msg.senderType === 'system';

                if (isSystem) {
                  return (
                    <div key={msg.id} className="text-center my-2">
                      <span className="inline-block px-3 py-1 rounded-full text-[11px] bg-slate-900 text-amber-300 border border-amber-900/40">
                        {msg.content}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-md ${
                        isCustomer
                          ? 'bg-slate-800 text-slate-100 rounded-tl-sm'
                          : isAgent
                            ? 'bg-emerald-950/70 border border-emerald-800/40 text-emerald-100 rounded-tr-sm'
                            : 'bg-sky-950/70 border border-sky-800/40 text-sky-100 rounded-tr-sm'
                      }`}
                    >
                      {/* Badge do Remetente */}
                      <div className="text-[10px] font-bold mb-1 opacity-80 flex items-center gap-1">
                        {isCustomer ? (
                          <span>👤 Cliente</span>
                        ) : isAgent ? (
                          <span className="text-emerald-400">🤖 Luigi (IA)</span>
                        ) : (
                          <span className="text-sky-400">👤 Atendente Humano</span>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      <div className="text-[10px] opacity-60 text-right mt-1">
                        {new Date(msg.createdAt).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Campo de Envio de Mensagem */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-slate-800 bg-slate-950/60 flex items-center gap-2"
          >
            <input
              type="text"
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder={
                selectedConversation.isHumanHandoff
                  ? 'Digite sua resposta para o cliente...'
                  : 'Assuma a conversa para responder diretamente ao cliente...'
              }
              disabled={!selectedConversation.isHumanHandoff || isSending}
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-orange-500 transition-all disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!selectedConversation.isHumanHandoff || !messageInput.trim() || isSending}
              className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-semibold text-xs transition-all shadow-md active:scale-95 disabled:opacity-50"
            >
              {isSending ? 'Enviando...' : 'Enviar'}
            </button>
          </form>
        </div>
      ) : (
        <div className="lg:col-span-8 flex items-center justify-center p-8 text-center text-slate-500 text-sm">
          Selecione uma conversa à esquerda para visualizar o histórico de atendimento.
        </div>
      )}
    </div>
  );
}
