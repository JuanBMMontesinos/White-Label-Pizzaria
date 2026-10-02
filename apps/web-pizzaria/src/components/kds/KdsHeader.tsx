'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { kdsAudio } from '../../lib/kds-audio';
import { KNOWN_TENANTS } from '../../lib/kds-service';

interface KdsHeaderProps {
  currentTenantId: string;
  onSelectTenant: (tenantId: string) => void;
  onSimulateNewOrder: () => void;
  counts: {
    new: number;
    preparing: number;
    ready: number;
  };
}

export function KdsHeader({
  currentTenantId,
  onSelectTenant,
  onSimulateNewOrder,
  counts,
}: KdsHeaderProps) {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Initialize clock and audio state
  useEffect(() => {
    setIsMuted(kdsAudio.getIsMuted());

    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Listen to fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleToggleMute = () => {
    const newMuted = kdsAudio.toggleMute();
    setIsMuted(newMuted);
  };

  const handleTestSound = () => {
    kdsAudio.playDing();
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('[KDS] Fullscreen toggle error:', err);
    }
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-950 px-6 py-3.5 shadow-md print:hidden">
      {/* ---------------- LEFT: LOGO & TENANT SELECTOR ---------------- */}
      <div className="flex items-center gap-4">
        <Link
          href="/"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 text-2xl shadow-lg shadow-orange-500/20 hover:scale-105 active:scale-95 transition-all"
          title="Voltar ao Painel Geral"
        >
          🍕
        </Link>

        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight text-white flex items-center gap-2">
              KDS Cozinha & Expedição
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[11px] font-bold text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Forno Ativo
            </span>
          </div>

          {/* Tenant Switcher dropdown */}
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-slate-400">Unidade:</span>
            <select
              value={currentTenantId}
              onChange={(e) => onSelectTenant(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-md px-2 py-0.5 text-xs font-semibold text-orange-400 focus:outline-none focus:ring-1 focus:ring-orange-500 cursor-pointer"
            >
              {KNOWN_TENANTS.map((tenant) => (
                <option key={tenant.id} value={tenant.id} className="bg-slate-900 text-white">
                  {tenant.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ---------------- CENTER: LIVE QUEUE STATS ---------------- */}
      <div className="hidden lg:flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-xl bg-slate-900/80 border border-slate-800 px-3.5 py-1.5">
          <span className="text-xs font-bold text-slate-400">Novos:</span>
          <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-black text-amber-300">
            {counts.new}
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-slate-900/80 border border-slate-800 px-3.5 py-1.5">
          <span className="text-xs font-bold text-slate-400">No Forno:</span>
          <span className="rounded-md bg-orange-500/20 px-2 py-0.5 text-xs font-black text-orange-300">
            {counts.preparing}
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-slate-900/80 border border-slate-800 px-3.5 py-1.5">
          <span className="text-xs font-bold text-slate-400">Prontos:</span>
          <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-xs font-black text-emerald-300">
            {counts.ready}
          </span>
        </div>
      </div>

      {/* ---------------- RIGHT: CLOCK & CONTROLS ---------------- */}
      <div className="flex items-center gap-3">
        {/* Digital Clock */}
        <div className="hidden sm:flex flex-col items-end rounded-xl bg-slate-900/90 border border-slate-800 px-3.5 py-1">
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Horário Cozinha
          </span>
          <span className="text-base font-black font-mono tracking-widest text-slate-200">
            {currentTime || '--:--:--'}
          </span>
        </div>

        {/* Web Audio Mute/Unmute Button */}
        <button
          onClick={handleToggleMute}
          title={isMuted ? 'Ativar alerta sonoro' : 'Silenciar alerta sonoro'}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all active:scale-95 ${
            isMuted
              ? 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800'
              : 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/60 shadow-sm shadow-emerald-950'
          }`}
        >
          <span>{isMuted ? '🔇' : '🔊'}</span>
          <span className="hidden md:inline">{isMuted ? 'Silenciado' : 'Som Ativo'}</span>
        </button>

        {/* Test Chime Button */}
        <button
          onClick={handleTestSound}
          title="Tocar sino de cozinha (Web Audio API)"
          className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-all active:scale-95"
        >
          <span>🔔</span>
          <span className="hidden md:inline">Testar Sino</span>
        </button>

        {/* Fullscreen Toggle */}
        <button
          onClick={handleToggleFullscreen}
          title={
            isFullscreen ? 'Sair do Modo Tela Cheia' : 'Entrar em Modo Tela Cheia (Fullscreen)'
          }
          className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-all active:scale-95"
        >
          <span>{isFullscreen ? '🗗' : '⛶'}</span>
          <span className="hidden xl:inline">{isFullscreen ? 'Janela' : 'Tela Cheia'}</span>
        </button>

        {/* Simulate New Order Button for Live Verification */}
        <button
          onClick={onSimulateNewOrder}
          title="Disparar novo pedido em tempo real para a cozinha"
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-md shadow-orange-500/20 hover:from-orange-600 hover:to-amber-700 active:scale-95 transition-all"
        >
          <span>+</span>
          <span className="hidden sm:inline">Simular Pedido</span>
        </button>
      </div>
    </header>
  );
}
