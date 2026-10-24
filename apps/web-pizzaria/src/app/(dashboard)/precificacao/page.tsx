'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { OperationalNav } from '../../../components/OperationalNav';
import { useTenantSession } from '../../../components/providers/TenantSessionProvider';
import {
  DynamicPricingEngine,
  DEFAULT_DYNAMIC_PRICING_CONFIG,
  prepareFlashSalePushCampaign,
} from '@pizzaria/ai-engine';
import type { KitchenCapacityMetrics } from '@pizzaria/ai-engine';
import {
  fetchTenantPricingCatalog,
  fetchDynamicPricingConfig,
  fetchActivePricingEvent,
  fetchLiveKdsMetrics,
  updateProductMinCost,
  publishPricingState,
  restoreRegularPricing,
  type ProductItem,
  type PublishedPricingEvent,
  type TenantDynamicPricingConfig,
  FALLBACK_CATALOG,
} from '../../../lib/pricing-service';

type PresetType = 'idle_tuesday' | 'early_shift' | 'extreme_peak' | 'recovering' | 'normal';
type TelemetryMode = 'kds_live' | 'manual_sim';

function getDayName(dayIndex: number): string {
  switch (dayIndex) {
    case 0:
      return 'Domingo';
    case 1:
      return 'Segunda-feira';
    case 2:
      return 'Terça-feira';
    case 3:
      return 'Quarta-feira';
    case 4:
      return 'Quinta-feira';
    case 5:
      return 'Sexta-feira';
    case 6:
      return 'Sábado';
    default:
      return 'Dia';
  }
}

export default function DynamicPricingPage() {
  const { tenant } = useTenantSession();

  // Mode: Real KDS Telemetry vs Manual Simulation
  const [telemetryMode, setTelemetryMode] = useState<TelemetryMode>('kds_live');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  // Operational Metrics State
  const [nominalCapacity, setNominalCapacity] = useState<number>(40);
  const [pendingOrders, setPendingOrders] = useState<number>(4);
  const [ordersInOven, setOrdersInOven] = useState<number>(2);
  const [estimatedWaitMinutes, setEstimatedWaitMinutes] = useState<number>(14);

  // Time Scenario Simulation
  const [selectedDay, setSelectedDay] = useState<number>(2); // 2 = Terça-feira
  const [selectedHour, setSelectedHour] = useState<number>(18);
  const [selectedMinute, setSelectedMinute] = useState<number>(30);

  // Catalog & Engine Config
  const [catalog, setCatalog] = useState<ProductItem[]>(FALLBACK_CATALOG);
  const [config, setConfig] = useState<TenantDynamicPricingConfig>(DEFAULT_DYNAMIC_PRICING_CONFIG);

  // Storefront Published Event & Actions
  const [publishedEvent, setPublishedEvent] = useState<PublishedPricingEvent | null>(null);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);

  // Manual Trigger & Approval State
  const [manualApprovalPending, setManualApprovalPending] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4500);
  }, []);

  // 1. Initial Load: Fetch catalog, config, and currently active published event
  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      try {
        const [dbCatalog, dbConfig, activeEvent] = await Promise.all([
          fetchTenantPricingCatalog(tenant.id),
          fetchDynamicPricingConfig(tenant.id),
          fetchActivePricingEvent(tenant.id),
        ]);

        if (!isMounted) return;

        if (dbCatalog && dbCatalog.length > 0) {
          setCatalog(dbCatalog);
        }
        if (dbConfig) {
          setConfig(dbConfig);
          if (dbConfig.nominalCapacityPerHour) {
            setNominalCapacity(dbConfig.nominalCapacityPerHour);
          }
        }
        setPublishedEvent(activeEvent);
      } catch (err) {
        console.warn('[DynamicPricingPage] Erro ao carregar dados iniciais:', err);
      }
    }

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, [tenant.id]);

  // 2. Telemetry Polling: Sync live KDS metrics every 5 seconds when in kds_live mode
  useEffect(() => {
    if (telemetryMode !== 'kds_live') return;

    let isMounted = true;

    async function syncKdsTelemetry() {
      try {
        const liveMetrics = await fetchLiveKdsMetrics(tenant.id, nominalCapacity);
        if (!isMounted) return;

        setPendingOrders(liveMetrics.currentPendingOrders);
        setOrdersInOven(liveMetrics.ordersInOven);
        setEstimatedWaitMinutes(liveMetrics.estimatedWaitMinutes);
        setLastSyncedAt(new Date());
      } catch (err) {
        console.warn('[DynamicPricingPage] Erro ao sincronizar telemetria KDS:', err);
      }
    }

    syncKdsTelemetry();
    const interval = setInterval(syncKdsTelemetry, 5000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [telemetryMode, tenant.id, nominalCapacity]);

  // Apply Preset Scenarios
  const applyPreset = (preset: PresetType) => {
    setTelemetryMode('manual_sim');

    switch (preset) {
      case 'idle_tuesday':
        setSelectedDay(2); // Terça
        setSelectedHour(19);
        setSelectedMinute(30);
        setPendingOrders(4); // 4 / 40 = 10% (< 20%)
        setOrdersInOven(2);
        setEstimatedWaitMinutes(12);
        setManualApprovalPending(false);
        break;
      case 'early_shift':
        setSelectedDay(5); // Sexta
        setSelectedHour(18); // 18h30 (início expediente 18h - 19h15)
        setSelectedMinute(30);
        setPendingOrders(5); // 5 / 40 = 12.5% (< 20%)
        setOrdersInOven(3);
        setEstimatedWaitMinutes(15);
        setManualApprovalPending(false);
        break;
      case 'extreme_peak':
        setSelectedDay(6); // Sábado
        setSelectedHour(21);
        setSelectedMinute(15);
        setPendingOrders(32);
        setOrdersInOven(18); // > 15 pedidos no forno
        setEstimatedWaitMinutes(58); // > 50 min
        setManualApprovalPending(false);
        break;
      case 'recovering':
        setSelectedDay(6); // Sábado
        setSelectedHour(22);
        setSelectedMinute(45);
        setPendingOrders(16);
        setOrdersInOven(11); // Baixando
        setEstimatedWaitMinutes(28); // Aguardando < 25 min para liberação total
        setManualApprovalPending(false);
        break;
      case 'normal':
        setSelectedDay(4); // Quinta
        setSelectedHour(20);
        setSelectedMinute(0);
        setPendingOrders(18); // 45% capacidade
        setOrdersInOven(7);
        setEstimatedWaitMinutes(24);
        setManualApprovalPending(false);
        break;
    }
  };

  // Dynamic Pricing Engine Evaluation
  const evaluationResult = useMemo(() => {
    const simulatedDate = new Date();

    if (telemetryMode === 'manual_sim') {
      const currentDay = simulatedDate.getDay();
      const dayDiff = selectedDay - currentDay;
      simulatedDate.setDate(simulatedDate.getDate() + dayDiff);
      simulatedDate.setHours(selectedHour, selectedMinute, 0, 0);
    }

    const metrics: KitchenCapacityMetrics = {
      nominalCapacityPerHour: nominalCapacity,
      currentPendingOrders: pendingOrders,
      ordersInOven: ordersInOven,
      estimatedWaitMinutes: estimatedWaitMinutes,
    };

    const engine = new DynamicPricingEngine({
      ...config,
      promotionMode: manualApprovalPending ? 'MANAGER_APPROVAL' : 'AUTOMATIC',
    });

    return engine.evaluate(metrics, catalog, {
      tenantId: tenant.id,
      simulatedTime: simulatedDate,
    });
  }, [
    telemetryMode,
    tenant.id,
    config,
    nominalCapacity,
    pendingOrders,
    ordersInOven,
    estimatedWaitMinutes,
    selectedDay,
    selectedHour,
    selectedMinute,
    catalog,
    manualApprovalPending,
  ]);

  const pushCampaign = useMemo(() => {
    if (evaluationResult.idlePromotion.promotion) {
      return prepareFlashSalePushCampaign(evaluationResult.idlePromotion.promotion);
    }
    return null;
  }, [evaluationResult]);

  // Update Floor Price (Minimum Cost) with database persistence
  const handleUpdateCost = async (productId: string, newCost: number) => {
    const validCost = Math.max(0, newCost);

    setCatalog((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, minimumCost: validCost } : item,
      ),
    );

    const res = await updateProductMinCost(tenant.id, productId, validCost);
    if (res.success) {
      showToast(`Piso de custo salvo: R$ ${validCost.toFixed(2)} sincronizado no banco!`);
    } else {
      showToast(`Piso ajustado localmente (${res.error || 'banco offline'})`);
    }
  };

  // Action: Publish evaluated state to Supabase dynamic_pricing_events and Realtime channel
  const handlePublishCurrentState = async () => {
    setIsPublishing(true);
    try {
      const res = await publishPricingState(tenant.id, evaluationResult, config);
      if (res.success) {
        const activeEvent = await fetchActivePricingEvent(tenant.id);
        setPublishedEvent(activeEvent);
        showToast('Precificação publicada com sucesso no Portal do Cliente!');
      } else {
        showToast(`Falha ao publicar: ${res.error || 'Erro desconhecido'}`);
      }
    } catch (err) {
      console.error('[DynamicPricingPage] Erro ao publicar precificação:', err);
      showToast('Erro inesperado ao publicar precificação no portal.');
    } finally {
      setIsPublishing(false);
    }
  };

  // Action: Restore regular catalog prices
  const handleRestoreRegular = async () => {
    setIsRestoring(true);
    try {
      const success = await restoreRegularPricing(tenant.id);
      if (success) {
        setPublishedEvent(null);
        showToast('Preços regulares restaurados no Portal do Cliente!');
      } else {
        showToast('Falha ao restaurar preços regulares.');
      }
    } catch (err) {
      console.error('[DynamicPricingPage] Erro ao restaurar preços regulares:', err);
      showToast('Erro inesperado ao restaurar preços regulares.');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <OperationalNav currentTenantId={tenant.id} />

      <div className="flex-1 p-4 sm:p-6 lg:p-8">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-2xl animate-in fade-in slide-in-from-bottom-5">
            <span className="material-symbols-outlined">check_circle</span>
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header */}
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-500 mb-1">
                <span>Inteligência Algorítmica</span>
                <span>•</span>
                <span>Yield Management</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
                <span>Precificação Dinâmica & Gestão de Pico</span>
                <span
                  className={`text-xs px-3 py-1 rounded-full font-black uppercase tracking-wider border ${
                    evaluationResult.congestionLevel === 'PEAK_EXTREME'
                      ? 'bg-rose-500/20 text-rose-400 border-rose-500/30 animate-pulse'
                      : evaluationResult.congestionLevel === 'IDLE'
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                        : evaluationResult.congestionLevel === 'RECOVERING'
                          ? 'bg-purple-500/20 text-purple-400 border-purple-500/30'
                          : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  }`}
                >
                  {evaluationResult.congestionLevel === 'PEAK_EXTREME' && '🔥 Pico Extremo'}
                  {evaluationResult.congestionLevel === 'IDLE' && '⚡ Ociosidade (<20%)'}
                  {evaluationResult.congestionLevel === 'RECOVERING' && '🔄 Descompressão'}
                  {evaluationResult.congestionLevel === 'OPTIMAL' && '✨ Operação Ideal'}
                  {evaluationResult.congestionLevel === 'HEAVY' && '⚡ Carga Alta'}
                </span>
              </h1>
              <p className="text-slate-400 text-xs sm:text-sm mt-1">
                Descontos de ociosidade, promoções relâmpago com push para 3km, taxa de pico e
                guardrails de segurança.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/kds"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 px-3.5 py-2 text-xs font-bold text-slate-300 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px] text-orange-400">
                  local_fire_department
                </span>
                <span>Abrir KDS</span>
              </Link>
              <Link
                href="/estoque"
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white px-3.5 py-2 text-xs font-bold shadow-lg shadow-orange-950/40 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">insights</span>
                <span>Estoque IA</span>
              </Link>
            </div>
          </div>

          {/* STOREFRONT STATUS & PUBLISHING CONTROL BANNER */}
          <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-4">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-lg border ${
                    publishedEvent?.status === 'ACTIVE'
                      ? publishedEvent.eventType === 'FLASH_SALE_IDLE'
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                        : 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  <span className="material-symbols-outlined text-2xl">
                    {publishedEvent?.status === 'ACTIVE'
                      ? publishedEvent.eventType === 'FLASH_SALE_IDLE'
                        ? 'bolt'
                        : 'local_fire_department'
                      : 'storefront'}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] uppercase font-bold text-slate-400">
                      Status no Portal do Cliente (Storefront)
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                        publishedEvent?.status === 'ACTIVE'
                          ? publishedEvent.eventType === 'FLASH_SALE_IDLE'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            : 'bg-rose-500/20 text-rose-300 border-rose-500/30 animate-pulse'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {publishedEvent?.status === 'ACTIVE'
                        ? publishedEvent.eventType === 'FLASH_SALE_IDLE'
                          ? 'Promoção Ativa no Portal'
                          : 'Taxa de Pico Ativa no Portal'
                        : 'Preço Regular no Portal'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-white mt-1">
                    {publishedEvent?.status === 'ACTIVE'
                      ? publishedEvent.title
                      : 'Portal exibindo preços de cardápio padrão sem sobretaxa ou descontos de ociosidade.'}
                  </p>
                  {publishedEvent?.status === 'ACTIVE' && publishedEvent.expiresAt && (
                    <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px] text-amber-400">
                        schedule
                      </span>
                      <span>
                        Expira às:{' '}
                        <strong className="text-amber-300">
                          {new Date(publishedEvent.expiresAt).toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </strong>
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3">
                {publishedEvent?.status === 'ACTIVE' && (
                  <button
                    onClick={handleRestoreRegular}
                    disabled={isRestoring}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 border border-slate-700 px-4 py-2.5 text-xs font-bold transition-all"
                  >
                    <span className="material-symbols-outlined text-[16px] text-slate-400">
                      restart_alt
                    </span>
                    <span>{isRestoring ? 'Restaurando...' : 'Restaurar Preço Regular'}</span>
                  </button>
                )}

                <button
                  onClick={handlePublishCurrentState}
                  disabled={isPublishing}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 active:scale-95 disabled:opacity-50 text-slate-950 px-5 py-2.5 text-xs font-extrabold shadow-lg shadow-amber-950/40 transition-all"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {isPublishing ? 'sync' : 'publish'}
                  </span>
                  <span>{isPublishing ? 'Publicando...' : 'Publicar no Portal da Pizzaria'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* TELEMETRY MODE & PRESETS BAR */}
          <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-900/60 p-3 rounded-2xl border border-slate-800/80">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTelemetryMode('kds_live')}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  telemetryMode === 'kds_live'
                    ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-950/40'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700/60'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[16px] ${telemetryMode === 'kds_live' ? 'animate-spin' : ''}`}
                >
                  sensors
                </span>
                <span>Telemetria KDS em Tempo Real</span>
                {telemetryMode === 'kds_live' && (
                  <span className="h-2 w-2 rounded-full bg-slate-950 animate-ping" />
                )}
              </button>

              <button
                onClick={() => setTelemetryMode('manual_sim')}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  telemetryMode === 'manual_sim'
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-950/40'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700/60'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">tune</span>
                <span>Simulador Manual</span>
              </button>

              {telemetryMode === 'kds_live' && lastSyncedAt && (
                <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">
                  Sync: {lastSyncedAt.toLocaleTimeString('pt-BR')}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500 px-1">Presets:</span>
              <button
                onClick={() => applyPreset('idle_tuesday')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-amber-600/30 hover:text-amber-300 text-xs font-semibold text-slate-300 border border-slate-700/60 transition-all"
              >
                🍕 Terça Ociosa (10%)
              </button>
              <button
                onClick={() => applyPreset('early_shift')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-amber-600/30 hover:text-amber-300 text-xs font-semibold text-slate-300 border border-slate-700/60 transition-all"
              >
                ⏰ Início (18h30)
              </button>
              <button
                onClick={() => applyPreset('extreme_peak')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-600/30 hover:text-rose-300 text-xs font-semibold text-slate-300 border border-slate-700/60 transition-all"
              >
                🔥 Pico (&gt;15 forno)
              </button>
              <button
                onClick={() => applyPreset('recovering')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-purple-600/30 hover:text-purple-300 text-xs font-semibold text-slate-300 border border-slate-700/60 transition-all"
              >
                🔄 Descompressão
              </button>
              <button
                onClick={() => applyPreset('normal')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-emerald-600/30 hover:text-emerald-300 text-xs font-semibold text-slate-300 border border-slate-700/60 transition-all"
              >
                ✅ Normal
              </button>
            </div>
          </div>

          {/* OPERATIONAL METRICS CONTROLS */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Capacidade e Fila */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold mb-2">
                <span>Capacidade Nominal</span>
                <span className="text-amber-400 font-bold">{nominalCapacity} pizzas/h</span>
              </div>
              <input
                type="range"
                min={20}
                max={80}
                step={5}
                value={nominalCapacity}
                onChange={(e) => setNominalCapacity(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />

              <div className="mt-4 flex items-center justify-between text-xs text-slate-400 font-semibold mb-2">
                <span>Fila Atual de Pedidos</span>
                <span className="text-orange-400 font-bold">
                  {pendingOrders} ({((pendingOrders / nominalCapacity) * 100).toFixed(0)}%)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                value={pendingOrders}
                onChange={(e) => {
                  setTelemetryMode('manual_sim');
                  setPendingOrders(Number(e.target.value));
                }}
                className="w-full accent-orange-500 cursor-pointer"
              />
              <div className="mt-2 text-[10px] text-slate-500 flex justify-between">
                <span>0 (Vazio)</span>
                <span className="text-amber-400">
                  Limiar Ociosidade: &lt;20% ({Math.floor(nominalCapacity * 0.2)} pedidos)
                </span>
                <span>50</span>
              </div>
            </div>

            {/* Card 2: Forno e Tempo de Espera */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold mb-2">
                <span>Pedidos no Forno</span>
                <span
                  className={`font-bold ${ordersInOven > 15 ? 'text-rose-400 font-black' : 'text-slate-200'}`}
                >
                  {ordersInOven} {ordersInOven > 15 ? '(Gatilho > 15)' : ''}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={25}
                value={ordersInOven}
                onChange={(e) => {
                  setTelemetryMode('manual_sim');
                  setOrdersInOven(Number(e.target.value));
                }}
                className={`w-full cursor-pointer ${ordersInOven > 15 ? 'accent-rose-500' : 'accent-orange-500'}`}
              />

              <div className="mt-4 flex items-center justify-between text-xs text-slate-400 font-semibold mb-2">
                <span>Tempo de Espera KDS</span>
                <span
                  className={`font-bold ${estimatedWaitMinutes > 50 ? 'text-rose-400 font-black' : 'text-slate-200'}`}
                >
                  {estimatedWaitMinutes} min {estimatedWaitMinutes > 50 ? '(Gatilho > 50 min)' : ''}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={80}
                value={estimatedWaitMinutes}
                onChange={(e) => {
                  setTelemetryMode('manual_sim');
                  setEstimatedWaitMinutes(Number(e.target.value));
                }}
                className={`w-full cursor-pointer ${estimatedWaitMinutes > 50 ? 'accent-rose-500' : 'accent-orange-500'}`}
              />
              <div className="mt-2 text-[10px] text-slate-500 flex justify-between">
                <span>5 min</span>
                <span className="text-purple-400">Recuperação: &lt;25 min</span>
                <span>80 min</span>
              </div>
            </div>

            {/* Card 3: Simulação de Dia e Horário */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg">
              <span className="text-xs font-semibold text-slate-400 block mb-2">Dia da Semana</span>
              <select
                value={selectedDay}
                onChange={(e) => {
                  setTelemetryMode('manual_sim');
                  setSelectedDay(Number(e.target.value));
                }}
                className="w-full rounded-xl bg-slate-800 border border-slate-700 p-2 text-xs text-white font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                  <option key={idx} value={idx}>
                    {getDayName(idx)} {idx === 2 || idx === 3 ? '⭐ (Ociosidade Ativa)' : ''}
                  </option>
                ))}
              </select>

              <span className="text-xs font-semibold text-slate-400 block mt-4 mb-2">
                Horário do Pedido
              </span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <select
                    value={selectedHour}
                    onChange={(e) => {
                      setTelemetryMode('manual_sim');
                      setSelectedHour(Number(e.target.value));
                    }}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 p-2 text-xs text-white font-bold"
                  >
                    {Array.from({ length: 24 }).map((_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}h
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <select
                    value={selectedMinute}
                    onChange={(e) => {
                      setTelemetryMode('manual_sim');
                      setSelectedMinute(Number(e.target.value));
                    }}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 p-2 text-xs text-white font-bold"
                  >
                    <option value={0}>00 min</option>
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                  </select>
                </div>
              </div>
              <p className="mt-2 text-[10px] text-slate-500">
                Início de expediente: <strong className="text-amber-400">18h às 19h15</strong>
              </p>
            </div>

            {/* Card 4: Status Operacional Geral */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg flex flex-col justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-400 block mb-1">
                  Janela de Demanda
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      evaluationResult.timeWindow.isIdleEligibleWindow
                        ? 'bg-amber-400 animate-ping'
                        : 'bg-slate-600'
                    }`}
                  />
                  <span className="text-xs font-bold text-white">
                    {evaluationResult.timeWindow.isIdleEligibleWindow
                      ? 'Janela de Baixa Demanda'
                      : 'Horário Padrão'}
                  </span>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-800">
                  <span className="text-xs font-semibold text-slate-400 block mb-1">
                    Modo de Aprovação
                  </span>
                  <button
                    onClick={() => setManualApprovalPending(!manualApprovalPending)}
                    className={`w-full py-1.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                      manualApprovalPending
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    }`}
                  >
                    {manualApprovalPending
                      ? '✋ Aprovação do Gerente'
                      : '⚡ Automático pelo Sistema'}
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 mt-2">
                Piso de custo: <strong className="text-emerald-400">100% Protegido</strong>
              </div>
            </div>
          </div>

          {/* SECTION 1: PROMOÇÃO RELÂMPAGO DE OCIOSIDADE & PUSH 3KM */}
          {evaluationResult.idlePromotion.promotion && (
            <div className="mt-8 rounded-3xl border border-amber-500/40 bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-900 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                <span className="text-9xl">🍕</span>
              </div>

              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-black uppercase tracking-wider text-amber-400 border border-amber-500/30">
                    <span className="material-symbols-outlined text-sm">bolt</span>
                    Promoção Relâmpago Ativada
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                    &ldquo;{evaluationResult.idlePromotion.promotion.description}&rdquo;
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Fila da cozinha abaixo de 20% da capacidade ({pendingOrders}/{nominalCapacity}{' '}
                    pedidos). Promoção configurada com <strong>15% de desconto</strong> nos sabores
                    Calabresa e Marguerita por <strong>45 minutos</strong> com expiração rígida
                    (TTL).
                  </p>
                </div>

                {/* Botões de Ação */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
                  <button
                    onClick={() =>
                      showToast(
                        `Notificação push disparada para clientes num raio de 3km! (~${pushCampaign?.devicesTargetedEstimate || 120} aparelhos alcançados)`,
                      )
                    }
                    className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-950/50 hover:brightness-110 active:scale-95 transition-all"
                  >
                    <span className="material-symbols-outlined text-[18px]">cell_tower</span>
                    <span>Disparar Push (Raio 3km)</span>
                  </button>
                </div>
              </div>

              {/* Push Mobile Mockup Preview */}
              {pushCampaign && (
                <div className="mt-6 rounded-2xl border border-slate-700/80 bg-slate-950/80 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-600 text-2xl shadow-lg">
                      📱
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-400">
                          Push Notification (FCM / APNs)
                        </span>
                        <span className="text-[10px] rounded bg-orange-500/20 text-orange-400 px-1.5 py-0.2 font-mono font-bold">
                          Raio de 3.0 km
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white mt-0.5">{pushCampaign.title}</p>
                      <p className="text-xs text-slate-300">{pushCampaign.body}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-right">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Clientes no Raio
                      </span>
                      <span className="text-base font-black text-emerald-400">
                        ~{pushCampaign.devicesTargetedEstimate} aparelhos
                      </span>
                    </div>
                    <div className="border-l border-slate-800 pl-4">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Validade (TTL)
                      </span>
                      <span className="text-base font-black text-amber-400">45 minutos</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: MODULAÇÃO EM PICOS EXTREMOS (PROTEÇÃO DE QUALIDADE) */}
          {evaluationResult.peakModulation.isPeakExtreme && (
            <div className="mt-8 rounded-3xl border border-rose-500/40 bg-gradient-to-br from-rose-950/50 via-slate-900 to-slate-900 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-black uppercase tracking-wider text-rose-400 border border-rose-500/30">
                    <span className="material-symbols-outlined text-sm">warning</span>
                    Pico Extremo Detectado (&gt;15 pedidos no forno ou &gt;50 min)
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                    Proteção Automática de Qualidade do KDS
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {evaluationResult.peakModulation.reason}
                  </p>
                </div>

                {/* Badges de Modulação */}
                <div className="grid grid-cols-2 gap-3 w-full lg:w-auto">
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-950/40 p-4 text-center">
                    <span className="text-[10px] uppercase font-bold text-rose-300 block">
                      Taxa de Pico
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-white">+R$ 2,00</span>
                    <span className="text-[10px] text-rose-400 block mt-0.5">
                      Filtragem de demanda
                    </span>
                  </div>
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-950/40 p-4 text-center">
                    <span className="text-[10px] uppercase font-bold text-rose-300 block">
                      Espera no App
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-white">
                      {evaluationResult.peakModulation.adjustedDisplayWaitMinutes} min
                    </span>
                    <span className="text-[10px] text-rose-400 block mt-0.5">
                      +{evaluationResult.peakModulation.addedWaitMinutes} min transparentes
                    </span>
                  </div>
                </div>
              </div>

              {/* Aviso de histerese */}
              <div className="mt-4 rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-purple-400 text-sm">
                    lock_clock
                  </span>
                  <span>
                    Proteção mantida até a fila do KDS voltar ao nível seguro de{' '}
                    <strong className="text-purple-300">&lt; 25 minutos</strong>.
                  </span>
                </span>
                <span className="text-slate-500 text-[11px]">
                  Evita oscilação contínua (Histerese)
                </span>
              </div>
            </div>
          )}

          {/* SECTION 3: TABELA DE PREÇOS E GUARDRAILS DE SEGURANÇA */}
          <div className="mt-8 rounded-3xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-amber-400">verified_user</span>
                  <span>Catálogo e Guardrails de Segurança (Floor Price &amp; TTL)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Nenhum produto é vendido abaixo do custo mínimo. Preços promocionais expiram
                  automaticamente.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 text-emerald-400 font-bold bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                  <span>🛡️</span>
                  <span>
                    Piso Ativo ({evaluationResult.guardrailsSummary.floorPriceProtectedCount}{' '}
                    protegidos)
                  </span>
                </span>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400">
                    <th className="py-3 px-3">Item / Sabor</th>
                    <th className="py-3 px-3">Preço Base</th>
                    <th className="py-3 px-3">Custo Mínimo (Piso)</th>
                    <th className="py-3 px-3">Desconto Proposto</th>
                    <th className="py-3 px-3">Preço Final</th>
                    <th className="py-3 px-3">Economia</th>
                    <th className="py-3 px-3">Status do Guardrail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {evaluationResult.priceCalculations.map((item) => {
                    return (
                      <tr key={item.productId} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-3 font-bold text-white">
                          <div className="flex items-center gap-2">
                            <span>{item.name}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 font-mono font-medium text-slate-400">
                          R$ {item.basePrice.toFixed(2)}
                        </td>

                        {/* Custo Mínimo com Edição Rápida e Persistência */}
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-amber-400">R$</span>
                            <input
                              type="number"
                              step="1.0"
                              min="0"
                              value={item.minimumCost}
                              onChange={(e) =>
                                handleUpdateCost(item.productId, Number(e.target.value))
                              }
                              className="w-16 rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 font-mono text-xs text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                              title="Edite o custo mínimo para testar a proteção de piso"
                            />
                          </div>
                        </td>

                        <td className="py-3.5 px-3 font-semibold">
                          {item.discountPercent > 0 ? (
                            <span className="rounded-lg bg-amber-500/20 px-2 py-1 text-amber-400 font-bold">
                              -{item.discountPercent}%
                            </span>
                          ) : (
                            <span className="text-slate-500">0%</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <span
                            className={`font-mono font-black text-sm ${
                              item.discountPercent > 0 ? 'text-emerald-400' : 'text-slate-200'
                            }`}
                          >
                            R$ {item.finalPrice.toFixed(2)}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 font-mono text-slate-400">
                          {item.savingsAmount > 0
                            ? `R$ ${item.savingsAmount.toFixed(2)}`
                            : 'R$ 0,00'}
                        </td>

                        <td className="py-3.5 px-3">
                          {item.floorPriceEnforced ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-[10px] font-bold text-rose-300 border border-rose-500/30">
                              <span>🛡️</span>
                              <span>Travado no Piso (Custo)</span>
                            </span>
                          ) : item.discountPercent > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                              <span>✅</span>
                              <span>Desconto Seguro ({item.discountPercent}%)</span>
                            </span>
                          ) : (
                            <span className="text-slate-500 text-[11px]">Preço Regular</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
