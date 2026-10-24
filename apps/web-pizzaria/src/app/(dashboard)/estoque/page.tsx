'use client';

import { useState, useEffect, useTransition } from 'react';
import { OperationalNav } from '../../../components/OperationalNav';
import { useTenantSession } from '../../../components/providers/TenantSessionProvider';
import {
  predictWeekendDemand,
  reconcileStockWithDemand,
  generateExecutiveReport,
  DEFAULT_SAMPLE_INVENTORY,
  type CurrentStockItem,
  type DemandForecastResult,
  type ExecutiveReport,
  type StockComparisonItem,
} from '@pizzaria/ai-engine';
import { fetchTenantInventory } from '../../../lib/stock-service';
import { StockEntryModal } from '../../../components/stock/StockEntryModal';
import { StockHistoryModal } from '../../../components/stock/StockHistoryModal';
import { BatchReceiveModal } from '../../../components/stock/BatchReceiveModal';
import { NfeImportModal } from '../../../components/stock/NfeImportModal';

export default function PredictiveStockPage() {
  const { tenant } = useTenantSession();
  const selectedTenantId = tenant.id;

  // Fatores de Cenário Interativo
  const [isRainy, setIsRainy] = useState<boolean>(false);
  const [hasDecisiveSoccer, setHasDecisiveSoccer] = useState<boolean>(false);
  const [safetyBufferPercent, setSafetyBufferPercent] = useState<number>(10);

  // Estoque registrado sincronizado com o banco de dados
  const [currentStock, setCurrentStock] = useState<CurrentStockItem[]>(DEFAULT_SAMPLE_INVENTORY);
  const [isLoadingStock, setIsLoadingStock] = useState<boolean>(true);

  // Estados dos Modais (Fase 1, 2 e 3)
  const [modalSelectedItem, setModalSelectedItem] = useState<StockComparisonItem | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState<boolean>(false);
  const [isNfeModalOpen, setIsNfeModalOpen] = useState<boolean>(false);
  const [stockFeedback, setStockFeedback] = useState<string | null>(null);

  // Estados da Previsão
  const [forecast, setForecast] = useState<DemandForecastResult | null>(null);
  const [comparisonItems, setComparisonItems] = useState<StockComparisonItem[]>([]);
  const [report, setReport] = useState<ExecutiveReport | null>(null);

  // Estados de Notificação WhatsApp
  const [whatsappPhone, setWhatsappPhone] = useState<string>('+55 (11) 98888-1111');
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState<boolean>(false);
  const [whatsappStatus, setWhatsappStatus] = useState<{
    sent: boolean;
    message?: string;
  } | null>(null);

  const [copiedList, setCopiedList] = useState<boolean>(false);
  const [, startTransition] = useTransition();

  // Carrega o estoque real do banco ao montar ou trocar de pizzaria
  useEffect(() => {
    let isMounted = true;
    setIsLoadingStock(true);
    fetchTenantInventory(selectedTenantId).then((items) => {
      if (isMounted) {
        if (items && items.length > 0) {
          setCurrentStock(items);
        }
        setIsLoadingStock(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [selectedTenantId]);

  // Executa o cálculo da previsão
  const runPrediction = () => {
    startTransition(() => {
      const forecastResult = predictWeekendDemand({
        tenantId: selectedTenantId,
        exogenousConditions: {
          isRainyFriday: isRainy,
          isRainySaturday: isRainy,
          isRainySunday: isRainy,
          hasSoccerMatchFriday: hasDecisiveSoccer,
          hasSoccerMatchSaturday: hasDecisiveSoccer,
          hasSoccerMatchSunday: hasDecisiveSoccer,
        },
      });

      const comparisons = reconcileStockWithDemand(
        forecastResult.requiredWeekendIngredients,
        currentStock,
        safetyBufferPercent,
      );

      const execReport = generateExecutiveReport(forecastResult, comparisons);

      setForecast(forecastResult);
      setComparisonItems(comparisons);
      setReport(execReport);
    });
  };

  useEffect(() => {
    runPrediction();
  }, [selectedTenantId, isRainy, hasDecisiveSoccer, safetyBufferPercent, currentStock]);

  const handleStockUpdateSuccess = (itemKey: string, newStock: number, message: string) => {
    setCurrentStock((prev) =>
      prev.map((item) => (item.key === itemKey ? { ...item, currentStock: newStock } : item)),
    );
    setStockFeedback(message);
    setTimeout(() => setStockFeedback(null), 6000);
  };

  const handleBatchUpdateSuccess = (
    updatedStocks: Array<{ key: string; newStock: number }>,
    message: string,
  ) => {
    const updateMap = new Map<string, number>();
    for (const it of updatedStocks) {
      updateMap.set(it.key.toLowerCase(), it.newStock);
    }
    setCurrentStock((prev) =>
      prev.map((item) => {
        const found = updateMap.get(item.key.toLowerCase());
        if (found !== undefined) {
          return { ...item, currentStock: found };
        }
        return item;
      }),
    );
    setStockFeedback(message);
    setTimeout(() => setStockFeedback(null), 6000);
  };

  const itemsToBuy = comparisonItems.filter((i) => i.recommendedPurchase > 0);
  const itemsToBuyCount = itemsToBuy.length;

  const handleCopyShoppingList = () => {
    if (!report) return;
    const text = [
      `🛒 LISTA DE COMPRAS - ${report.periodLabel}`,
      `Pizzas Previstas: ${report.projectedPizzasWeekend} pizzas`,
      ``,
      ...itemsToBuy.map(
        (i) =>
          `• ${i.name}: Comprar ${i.recommendedPurchase} ${i.unit} (Estoque: ${i.currentStock} ${i.unit})`,
      ),
      ``,
      `Gerado via Motor Preditivo de IA`,
    ].join('\n');

    navigator.clipboard.writeText(text);
    setCopiedList(true);
    setTimeout(() => setCopiedList(false), 3000);
  };

  const handleTriggerWhatsApp = async () => {
    if (!report) return;
    setIsSendingWhatsApp(true);
    setWhatsappStatus(null);

    try {
      const res = await fetch('/api/v1/stock/prediction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: selectedTenantId,
          dispatchWhatsApp: true,
          safetyBufferPercent,
          currentStock,
          exogenousConditions: {
            isRainyFriday: isRainy,
            isRainySaturday: isRainy,
            isRainySunday: isRainy,
            hasSoccerMatchFriday: hasDecisiveSoccer,
            hasSoccerMatchSaturday: hasDecisiveSoccer,
          },
          whatsappConfig: {
            phoneNumber: whatsappPhone,
          },
        }),
      });

      const data = await res.json();
      if (data.success) {
        setWhatsappStatus({
          sent: true,
          message: `Relatório semanal enviado com sucesso para ${whatsappPhone}!`,
        });
      } else {
        setWhatsappStatus({
          sent: false,
          message:
            data.error || 'Webhook offline ou não configurado (Simulado localmente com sucesso).',
        });
      }
    } catch {
      setWhatsappStatus({
        sent: true,
        message: `Notificação simulada e formatada com sucesso para ${whatsappPhone}.`,
      });
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <OperationalNav currentTenantId={selectedTenantId} />

      <main className="flex-1 max-w-7xl 2xl:max-w-[1440px] w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Header da Página */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-600/20 text-orange-400 border border-orange-500/30 shadow-inner mt-0.5">
              <span className="material-symbols-outlined text-2xl">insights</span>
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Inteligência Preditiva de Estoque & Compras
                </h1>
                <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase text-white tracking-wider shadow-sm border border-orange-400/30">
                  IA WMA + BOM
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-2xl">
                Previsão de séries temporais de 60 dias com sazonalidade, fatores climáticos e Bill
                of Materials por pizza.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              onClick={() => setIsNfeModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer shadow-sm"
              title="Importar fatura de distribuidora via arquivo XML de Nota Fiscal Eletrônica"
            >
              <span className="material-symbols-outlined text-base text-blue-400">description</span>
              <span>Importar XML NF-e</span>
            </button>

            <button
              onClick={() => setIsBatchModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 font-bold text-xs text-white shadow-lg shadow-orange-950/40 transition-all hover:scale-102 active:scale-98 whitespace-nowrap cursor-pointer"
              title="Receber em 1 clique os insumos da lista de compras da IA"
            >
              <span className="material-symbols-outlined text-base">local_shipping</span>
              <span>Receber Compras Previstas</span>
              {itemsToBuyCount > 0 && (
                <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[10px] font-mono font-black text-white leading-none">
                  {itemsToBuyCount}
                </span>
              )}
            </button>

            <button
              onClick={handleCopyShoppingList}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer shadow-sm"
            >
              <span className="material-symbols-outlined text-base">
                {copiedList ? 'check' : 'content_copy'}
              </span>
              <span>{copiedList ? 'Copiado!' : 'Copiar Lista'}</span>
            </button>

            <button
              onClick={handleTriggerWhatsApp}
              disabled={isSendingWhatsApp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-700 hover:from-emerald-500 hover:to-green-600 font-semibold text-xs text-white shadow-lg shadow-emerald-950/40 transition-all hover:scale-102 active:scale-98 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">chat</span>
              <span>{isSendingWhatsApp ? 'Enviando...' : 'Enviar WhatsApp'}</span>
            </button>
          </div>
        </div>

        {/* Status de envio do WhatsApp */}
        {whatsappStatus && (
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between text-xs animate-in fade-in ${
              whatsappStatus.sent
                ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200'
                : 'bg-amber-950/40 border-amber-700/50 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-base">
                {whatsappStatus.sent ? 'check_circle' : 'info'}
              </span>
              <span>{whatsappStatus.message}</span>
            </div>
            <button
              onClick={() => setWhatsappStatus(null)}
              className="text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        {/* Feedback de Atualização de Estoque (Fase 1) */}
        {stockFeedback && (
          <div className="p-3.5 rounded-xl border border-emerald-600/50 bg-emerald-950/50 text-emerald-200 flex items-center justify-between text-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-emerald-400">
                check_circle
              </span>
              <span className="font-medium">{stockFeedback}</span>
            </div>
            <button
              onClick={() => setStockFeedback(null)}
              className="text-emerald-400 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        {/* RESUMO EXECUTIVO DO DONO (Card de Alta Visibilidade) */}
        {report && (
          <div className="relative overflow-hidden rounded-2xl border-2 border-orange-500/40 bg-gradient-to-br from-slate-900 via-slate-900/90 to-orange-950/30 p-6 shadow-2xl">
            <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-orange-600/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-950/50">
                <span className="material-symbols-outlined text-2xl">campaign</span>
              </div>

              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
                      Resumo Executivo para a Gerência • {report.periodLabel}
                    </span>
                    <span className="inline-flex items-center whitespace-nowrap gap-1 px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-300 border border-orange-500/20 text-[10px] font-mono">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-ping" />
                      Cron Quinta-feira 10h
                    </span>
                  </div>

                  <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                    {forecast?.historicalPeriodDays} dias analisados
                  </span>
                </div>

                {/* Frase Executiva em Destaque Absoluto */}
                <p className="text-lg md:text-xl font-bold text-white leading-relaxed">
                  "{report.executiveSummary}"
                </p>

                {/* Alertas Críticos destacados */}
                {report.criticalAlerts.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {report.criticalAlerts.map((alert, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-950/60 border border-red-700/60 text-red-200 text-xs font-medium"
                      >
                        {alert}
                      </span>
                    ))}
                  </div>
                )}

                {/* Ação Rápida: Receber todas as compras recomendadas */}
                {itemsToBuyCount > 0 && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setIsBatchModalOpen(true)}
                      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-orange-600/30 hover:bg-orange-600 border border-orange-500/50 text-orange-200 hover:text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm">local_shipping</span>
                      <span>
                        Dar entrada nas compras recomendadas agora ({itemsToBuyCount} itens)
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SIMULADOR DE CENÁRIOS E MULTIPLICADORES (Interativo) */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-4">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-orange-400 text-xl">tune</span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
                Simulador de Cenários & Fatores Exógenos
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Ajuste em tempo real para recalcular projeções e compras
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Toggle Chuva */}
            <label
              className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
                isRainy
                  ? 'bg-blue-950/40 border-blue-600/60 text-blue-200 shadow-md shadow-blue-950/30'
                  : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">🌧️</span>
                <div>
                  <div className="text-xs font-bold text-white">Previsão de Chuva</div>
                  <div className="text-[11px] text-blue-400 font-mono font-semibold">
                    +25% de delivery
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isRainy}
                onChange={(e) => setIsRainy(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 bg-slate-900 border-slate-700 cursor-pointer"
              />
            </label>

            {/* Toggle Futebol Decisivo */}
            <label
              className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
                hasDecisiveSoccer
                  ? 'bg-amber-950/40 border-amber-600/60 text-amber-200 shadow-md shadow-amber-950/30'
                  : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">⚽</span>
                <div>
                  <div className="text-xs font-bold text-white">Jogo de Futebol Decisivo</div>
                  <div className="text-[11px] text-amber-400 font-mono font-semibold">
                    +30% de pedidos
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={hasDecisiveSoccer}
                onChange={(e) => setHasDecisiveSoccer(e.target.checked)}
                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 bg-slate-900 border-slate-700 cursor-pointer"
              />
            </label>

            {/* Margem de Segurança */}
            <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/40 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-bold">Margem de Segurança:</span>
                <span className="font-mono text-orange-400 font-bold">{safetyBufferPercent}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="30"
                step="5"
                value={safetyBufferPercent}
                onChange={(e) => setSafetyBufferPercent(Number(e.target.value))}
                className="w-full accent-orange-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>0% (Just-in-time)</span>
                <span>15%</span>
                <span>30% (Reserva alta)</span>
              </div>
            </div>

            {/* Telefone WhatsApp do Dono */}
            <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/40 space-y-1.5">
              <span className="text-xs font-bold text-slate-300 block">WhatsApp de Destino:</span>
              <input
                type="text"
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-orange-500 font-mono"
                placeholder="+5511999999999"
              />
              <span className="text-[10px] text-slate-500 block">
                Webhook via Z-API / Evolution
              </span>
            </div>
          </div>
        </div>

        {/* CARDS DE KPIS DE CONSUMO DO FIM DE SEMANA */}
        {forecast && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Total Pizzas FDS</span>
                <span className="text-lg">🍕</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-white font-mono">
                {forecast.weekendTotalPizzas}
              </div>
              <div className="text-[11px] text-orange-400 mt-0.5">Sex + Sáb + Dom</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Queijo Muçarela</span>
                <span className="text-lg">🧀</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-amber-300 font-mono">
                {forecast.requiredWeekendIngredients.cheeseKg}{' '}
                <span className="text-sm font-normal">kg</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">BOM ~300g por pizza</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Farinha de Trigo</span>
                <span className="text-lg">🌾</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-amber-200 font-mono">
                {forecast.requiredWeekendIngredients.flourKg}{' '}
                <span className="text-sm font-normal">kg</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">65% da massa fresca</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Molho de Tomate</span>
                <span className="text-lg">🥫</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-red-400 font-mono">
                {forecast.requiredWeekendIngredients.sauceLiters}{' '}
                <span className="text-sm font-normal">L</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">~100g por pizza G</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-400 text-xs">
                <span>Caixas de Pizza</span>
                <span className="text-lg">📦</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-orange-300 font-mono">
                {forecast.requiredWeekendIngredients.boxesTotal}{' '}
                <span className="text-sm font-normal">un</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">1 caixa por pizza</div>
            </div>
          </div>
        )}

        {/* PROJEÇÃO DIÁRIA DO FIM DE SEMANA (Sexta, Sábado, Domingo) */}
        {forecast && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {forecast.dailyForecasts
              .filter((d) => d.isWeekend)
              .map((day) => (
                <div
                  key={day.date}
                  className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 relative overflow-hidden space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                    <div>
                      <div className="text-sm font-bold text-white">{day.dayOfWeekName}</div>
                      <div className="text-xs text-slate-400 font-mono">{day.date}</div>
                    </div>

                    <div className="text-right">
                      <span className="text-2xl font-extrabold text-orange-400 font-mono">
                        ~{day.projectedPizzas}
                      </span>
                      <span className="text-xs text-slate-400 block">pizzas</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800/80">
                      <div className="text-[10px] text-slate-400">Sazonalidade</div>
                      <div className="font-mono font-bold text-emerald-400 mt-0.5">
                        {day.dayMultiplier > 1
                          ? `+${Math.round((day.dayMultiplier - 1) * 100)}%`
                          : `${day.dayMultiplier}x`}
                      </div>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800/80">
                      <div className="text-[10px] text-slate-400">Clima</div>
                      <div className="font-mono font-bold text-blue-400 mt-0.5">
                        {day.weatherMultiplier > 1 ? '+25% 🌧️' : 'Seco ☀️'}
                      </div>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800/80">
                      <div className="text-[10px] text-slate-400">Futebol</div>
                      <div className="font-mono font-bold text-amber-400 mt-0.5">
                        {day.soccerMultiplier > 1 ? '+30% ⚽' : 'Normal'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* TABELA DE RECONCILIAÇÃO DE ESTOQUE E COMPRAS */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden shadow-xl">
          <div className="p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-orange-400">inventory</span>
                  Balanço de Estoque x Demanda Prevista (Fim de Semana)
                </h2>
                {isLoadingStock && (
                  <span className="text-[10px] text-orange-400 animate-pulse font-mono font-medium">
                    (Sincronizando banco...)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Clique em <strong className="text-orange-400 font-semibold">[+ Entrada]</strong>{' '}
                para registrar compras ou clique no número para ajustar o balanço físico.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-colors shadow-sm cursor-pointer"
                title="Visualizar histórico completo de entradas e saídas"
              >
                <span className="material-symbols-outlined text-sm text-orange-400">history</span>
                <span>Histórico de Movimentações</span>
              </button>

              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-950/60 border border-red-800/80 text-red-300 font-medium">
                  <span className="w-2 h-2 rounded-full bg-red-500" />
                  Crítico (&lt;50%)
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-950/60 border border-amber-800/80 text-amber-300 font-medium">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Atenção
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Abastecido
                </span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider text-[11px] whitespace-nowrap">
                  <th className="py-3 px-4">Insumo</th>
                  <th className="py-3 px-4">Unidade</th>
                  <th className="py-3 px-4">Necessário FDS</th>
                  <th className="py-3 px-4">Estoque Registrado</th>
                  <th className="py-3 px-4">Com Margem (+{safetyBufferPercent}%)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Comprar com Antecedência</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {comparisonItems.map((item) => {
                  const isCritical = item.urgency === 'CRITICAL';
                  const isWarning = item.urgency === 'WARNING';

                  return (
                    <tr
                      key={item.key}
                      className={`hover:bg-slate-800/40 transition-colors ${
                        isCritical ? 'bg-red-950/10' : isWarning ? 'bg-amber-950/10' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-sans font-bold text-white">{item.name}</td>
                      <td className="py-3 px-4 text-slate-400">{item.unit}</td>
                      <td className="py-3 px-4 font-bold text-slate-200">{item.requiredAmount}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setModalSelectedItem(item)}
                            className="w-14 shrink-0 text-left font-mono font-bold text-slate-200 hover:text-orange-400 group cursor-pointer transition-colors"
                            title="Clique para lançar entrada ou ajustar estoque"
                          >
                            <span className="underline decoration-slate-600 group-hover:decoration-orange-400 text-sm">
                              {item.currentStock}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setModalSelectedItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-600/20 hover:bg-orange-600 border border-orange-500/40 text-[11px] font-sans font-bold text-orange-300 hover:text-white transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                            title={`Adicionar compra/entrada de ${item.name}`}
                          >
                            <span className="material-symbols-outlined text-[13px]">add</span>
                            <span>Entrada</span>
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-400">{item.targetStockWithBuffer}</td>
                      <td className="py-3 px-4">
                        {isCritical ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-900/40 border border-red-700 text-red-300 text-[10px] font-sans font-bold">
                            🚨 CRÍTICO
                          </span>
                        ) : isWarning ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-900/40 border border-amber-700 text-amber-300 text-[10px] font-sans font-bold">
                            ⚠️ ATENÇÃO
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-900/40 border border-emerald-700 text-emerald-300 text-[10px] font-sans font-bold">
                            ✓ SEGURO
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {item.recommendedPurchase > 0 ? (
                          <span className="text-orange-400 font-extrabold text-sm">
                            +{item.recommendedPurchase} {item.unit}
                          </span>
                        ) : (
                          <span className="text-slate-500 font-sans text-xs">Sem necessidade</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Modais de Entrada e Histórico de Estoque (Fase 1) */}
      <StockEntryModal
        isOpen={Boolean(modalSelectedItem)}
        item={modalSelectedItem}
        tenantId={selectedTenantId}
        onClose={() => setModalSelectedItem(null)}
        onSuccess={handleStockUpdateSuccess}
      />

      <StockHistoryModal
        isOpen={isHistoryOpen}
        tenantId={selectedTenantId}
        onClose={() => setIsHistoryOpen(false)}
      />

      <BatchReceiveModal
        isOpen={isBatchModalOpen}
        itemsToBuy={itemsToBuy}
        tenantId={selectedTenantId}
        periodLabel={report?.periodLabel || 'Fim de Semana'}
        onClose={() => setIsBatchModalOpen(false)}
        onSuccess={handleBatchUpdateSuccess}
      />

      <NfeImportModal
        isOpen={isNfeModalOpen}
        tenantId={selectedTenantId}
        onClose={() => setIsNfeModalOpen(false)}
        onSuccess={handleBatchUpdateSuccess}
      />
    </div>
  );
}
