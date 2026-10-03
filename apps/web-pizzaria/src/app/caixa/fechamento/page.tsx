'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { OperationalNav } from '../../../components/OperationalNav';
import {
  fetchDailyCashSummary,
  recordCashMovement,
  finalizeShiftClosing,
  type DailyCashSummary,
} from '../../../lib/cash-service';
import { DEFAULT_TENANT_ID, KNOWN_TENANTS } from '../../../lib/kds-service';

export default function FechamentoCaixaPage() {
  const [tenantId, setTenantId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('kds_selected_tenant_id') || DEFAULT_TENANT_ID;
      } catch {
        return DEFAULT_TENANT_ID;
      }
    }
    return DEFAULT_TENANT_ID;
  });

  const [summary, setSummary] = useState<DailyCashSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [countedCashInput, setCountedCashInput] = useState<string>('');
  const [closureNotes, setClosureNotes] = useState<string>('');

  // Modals state
  const [showMovementModal, setShowMovementModal] = useState<boolean>(false);
  const [movementType, setMovementType] = useState<'sangria' | 'suprimento'>('sangria');
  const [movementAmount, setMovementAmount] = useState<string>('');
  const [movementReason, setMovementReason] = useState<string>('');
  const [movementOperator, setMovementOperator] = useState<string>('Santino Corleone');

  // Closed shift notification
  const [shiftClosedResult, setShiftClosedResult] = useState<{
    closedAt: string;
    difference: number;
  } | null>(null);

  const loadData = useCallback(async (tenant: string) => {
    setIsLoading(true);
    try {
      const data = await fetchDailyCashSummary(tenant);
      setSummary(data);
    } catch (err) {
      console.error('[Fechamento] Erro ao carregar dados:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(tenantId);
  }, [tenantId, loadData]);

  // Handle cash difference
  const expectedCash = summary?.drawerReconciliation.expectedInDrawer || 0;
  const countedCash = parseFloat(countedCashInput.replace(',', '.')) || 0;
  const hasCounted = countedCashInput.trim().length > 0;
  const cashDifference = countedCash - expectedCash;

  // Add Sangria or Suprimento
  const handleSaveMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(movementAmount.replace(',', '.'));
    if (!amountNum || amountNum <= 0 || !movementReason.trim()) {
      alert('Informe um valor válido e a justificativa da operação.');
      return;
    }

    try {
      await recordCashMovement(tenantId, {
        type: movementType,
        amount: amountNum,
        reason: movementReason.trim(),
        operatorName: movementOperator.trim() || 'Operador Caixa',
      });

      setShowMovementModal(false);
      setMovementAmount('');
      setMovementReason('');
      await loadData(tenantId);
    } catch (err) {
      console.error('[Fechamento] Erro ao registrar movimentação:', err);
    }
  };

  // Close Shift
  const handleCloseShift = async () => {
    if (!summary) return;
    if (!hasCounted) {
      alert('Informe a contagem física do dinheiro em gaveta antes de fechar o turno.');
      return;
    }

    const confirmClose = window.confirm(
      `Deseja realmente encerrar o caixa do turno com ${
        cashDifference === 0
          ? 'saldo perfeito (R$ 0,00 de diferença)'
          : cashDifference > 0
            ? `sobra de R$ ${cashDifference.toFixed(2)}`
            : `quebra de R$ ${Math.abs(cashDifference).toFixed(2)}`
      }?`,
    );

    if (!confirmClose) return;

    try {
      const res = await finalizeShiftClosing(tenantId, summary, countedCash, closureNotes);
      setShiftClosedResult(res);
      await loadData(tenantId);
    } catch (err) {
      console.error('[Fechamento] Erro ao fechar turno:', err);
    }
  };

  const handlePrintReport = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const currentTenantObj = useMemo(() => {
    return KNOWN_TENANTS.find((t) => t.id === tenantId) || KNOWN_TENANTS[0];
  }, [tenantId]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Top Operational Navigation */}
      <OperationalNav currentTenantId={tenantId} onSelectTenant={setTenantId} />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800 print:hidden">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <span className="text-amber-400">💰</span> Fechamento de Caixa Diário
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-xs font-bold text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {isLoading ? 'Atualizando...' : 'Caixa Operacional Aberto'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Conferência financeira do turno, conciliação de gaveta, sangrias, suprimentos e
              relatório fiscal
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setMovementType('sangria');
                setShowMovementModal(true);
              }}
              className="flex items-center gap-1.5 bg-rose-950/60 hover:bg-rose-900 border border-rose-800 text-rose-300 font-bold px-3 py-2 rounded-xl text-xs transition-colors"
            >
              <span className="material-symbols-outlined text-sm">remove_circle</span>
              Nova Sangria
            </button>

            <button
              onClick={() => {
                setMovementType('suprimento');
                setShowMovementModal(true);
              }}
              className="flex items-center gap-1.5 bg-emerald-950/60 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 font-bold px-3 py-2 rounded-xl text-xs transition-colors"
            >
              <span className="material-symbols-outlined text-sm">add_circle</span>
              Novo Suprimento
            </button>

            <button
              onClick={handlePrintReport}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs transition-colors border border-slate-700"
            >
              <span className="material-symbols-outlined text-sm">print</span>
              Imprimir Relatório
            </button>
          </div>
        </div>

        {/* Shift Closed Success Banner */}
        {shiftClosedResult && (
          <div className="p-4 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 flex items-center justify-between text-xs print:hidden animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-emerald-400 text-2xl">verified</span>
              <div>
                <strong className="text-white block font-bold text-sm">
                  Turno e Caixa Encerrados com Sucesso!
                </strong>
                <span>
                  Fechamento registrado às{' '}
                  {new Date(shiftClosedResult.closedAt).toLocaleTimeString('pt-BR')} com{' '}
                  {shiftClosedResult.difference === 0
                    ? 'saldo 100% conciliado'
                    : shiftClosedResult.difference > 0
                      ? `sobra de R$ ${shiftClosedResult.difference.toFixed(2)}`
                      : `diferença de R$ ${Math.abs(shiftClosedResult.difference).toFixed(2)}`}
                  . Relatório pronto para impressão.
                </span>
              </div>
            </div>
            <button
              onClick={handlePrintReport}
              className="bg-emerald-500 hover:bg-emerald-600 text-black font-extrabold px-3.5 py-1.5 rounded-xl text-xs whitespace-nowrap transition-colors"
            >
              Imprimir Fechamento
            </button>
          </div>
        )}

        {/* ----------------- KPIS CARDS ROW ----------------- */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm">
            <div className="flex justify-between items-center text-slate-400 text-xs mb-2">
              <span className="font-bold">Faturamento Total do Dia</span>
              <span className="material-symbols-outlined text-emerald-400 text-lg">
                trending_up
              </span>
            </div>
            <div className="text-2xl font-black text-white font-mono">
              R$ {(summary?.grossRevenue || 0).toFixed(2).replace('.', ',')}
            </div>
            <span className="text-[11px] text-emerald-400 mt-1 inline-block font-semibold">
              {summary?.totalOrders || 0} pedidos faturados hoje
            </span>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm">
            <div className="flex justify-between items-center text-slate-400 text-xs mb-2">
              <span className="font-bold">Ticket Médio por Pedido</span>
              <span className="material-symbols-outlined text-amber-400 text-lg">receipt</span>
            </div>
            <div className="text-2xl font-black text-amber-400 font-mono">
              R$ {(summary?.averageTicket || 0).toFixed(2).replace('.', ',')}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 inline-block">
              Média por comanda / pedido
            </span>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm">
            <div className="flex justify-between items-center text-slate-400 text-xs mb-2">
              <span className="font-bold">Saldo Dinheiro em Gaveta</span>
              <span className="material-symbols-outlined text-amber-400 text-lg">
                point_of_sale
              </span>
            </div>
            <div className="text-2xl font-black text-emerald-300 font-mono">
              R${' '}
              {(summary?.drawerReconciliation.expectedInDrawer || 0).toFixed(2).replace('.', ',')}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 inline-block">
              Fundo (R$ 200) + Vendas - Sangrias
            </span>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm">
            <div className="flex justify-between items-center text-slate-400 text-xs mb-2">
              <span className="font-bold">Turno & Operador</span>
              <span className="material-symbols-outlined text-sky-400 text-lg">badge</span>
            </div>
            <div className="text-sm font-black text-white truncate">
              {summary?.operatorName || 'Santino Corleone'}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 inline-block">
              Aberto hoje às {summary?.openedAt || '17:30'}
            </span>
          </div>
        </div>

        {/* ----------------- PAYMENT BREAKDOWN & DRAWER CONCILIATION ----------------- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
          {/* Breakdown por Meio de Pagamento */}
          <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-orange-400 text-xl">
                  credit_card
                </span>
                <h2 className="text-sm font-extrabold text-white">
                  Faturamento por Método de Pagamento
                </h2>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">100% Conciliado</span>
            </div>

            <div className="space-y-3">
              {summary &&
                Object.values(summary.paymentBreakdown).map((item) => (
                  <div
                    key={item.methodKey}
                    className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`p-2 rounded-lg border ${item.badgeColor}`}>
                        <span className="material-symbols-outlined text-lg leading-none">
                          {item.icon}
                        </span>
                      </span>
                      <div>
                        <span className="font-bold text-white block">{item.label}</span>
                        <span className="text-[10px] text-slate-400">
                          {item.count} transações ({item.percentage.toFixed(1)}% do total)
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-mono font-black text-sm text-white block">
                        R$ {item.totalAmount.toFixed(2).replace('.', ',')}
                      </span>
                      <div className="w-24 bg-slate-800 rounded-full h-1.5 mt-1 overflow-hidden">
                        <div
                          className="bg-amber-400 h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, item.percentage)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Conferência da Gaveta de Dinheiro */}
          <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-400 text-xl">
                    account_balance_wallet
                  </span>
                  <h2 className="text-sm font-extrabold text-white">
                    Conferência da Gaveta (Espécie)
                  </h2>
                </div>
                <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded font-mono text-slate-400">
                  Gaveta Física
                </span>
              </div>

              {/* Step-by-step drawer math */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-800/60 text-slate-300">
                  <span>Fundo de Troco (Abertura):</span>
                  <span className="font-mono font-bold text-white">
                    R${' '}
                    {(summary?.drawerReconciliation.initialFloat || 0).toFixed(2).replace('.', ',')}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/60 text-emerald-400 font-medium">
                  <span>(+) Vendas em Dinheiro:</span>
                  <span className="font-mono font-bold">
                    + R${' '}
                    {(summary?.drawerReconciliation.cashSalesAmount || 0)
                      .toFixed(2)
                      .replace('.', ',')}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/60 text-emerald-400 font-medium">
                  <span>(+) Suprimentos (Aportes):</span>
                  <span className="font-mono font-bold">
                    + R${' '}
                    {(summary?.drawerReconciliation.totalSuprimentos || 0)
                      .toFixed(2)
                      .replace('.', ',')}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/60 text-rose-400 font-medium">
                  <span>(-) Sangrias (Retiradas):</span>
                  <span className="font-mono font-bold">
                    - R${' '}
                    {(summary?.drawerReconciliation.totalSangrias || 0)
                      .toFixed(2)
                      .replace('.', ',')}
                  </span>
                </div>
                <div className="flex justify-between py-2 text-sm font-black text-amber-300 bg-slate-950/80 px-2.5 rounded-lg border border-slate-800">
                  <span>(=) Saldo Esperado em Gaveta:</span>
                  <span className="font-mono">R$ {expectedCash.toFixed(2).replace('.', ',')}</span>
                </div>
              </div>

              {/* Operator Count Input */}
              <div className="mt-4 pt-3 border-t border-slate-800">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Valor Físico Real Contado na Gaveta (R$):
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder={`Ex: ${expectedCash.toFixed(2)}`}
                    value={countedCashInput}
                    onChange={(e) => setCountedCashInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-base font-mono font-bold text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setCountedCashInput(expectedCash.toFixed(2))}
                    className="absolute right-2 top-2 px-2 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold rounded-lg"
                  >
                    Bateu Exato
                  </button>
                </div>

                {/* Live Difference Badge */}
                {hasCounted && (
                  <div
                    className={`mt-3 p-3 rounded-xl border flex items-center justify-between text-xs ${
                      cashDifference === 0
                        ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                        : cashDifference > 0
                          ? 'bg-sky-950/40 border-sky-500/30 text-sky-300'
                          : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-xl">
                        {cashDifference === 0
                          ? 'check_circle'
                          : cashDifference > 0
                            ? 'add_box'
                            : 'warning'}
                      </span>
                      <div>
                        <span className="font-bold block uppercase">
                          {cashDifference === 0
                            ? 'Caixa Perfeito (Bateu 100%)'
                            : cashDifference > 0
                              ? 'Sobra de Caixa'
                              : 'Quebra de Caixa (Falta)'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {cashDifference === 0
                            ? 'Nenhuma discrepância encontrada'
                            : `Diferença de R$ ${Math.abs(cashDifference).toFixed(2).replace('.', ',')}`}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono font-black text-sm">
                      {cashDifference > 0 ? '+' : ''} R${' '}
                      {cashDifference.toFixed(2).replace('.', ',')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Close Shift CTA & Notes */}
            <div className="mt-4 pt-3 border-t border-slate-800 space-y-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Observações do Fechamento (opcional):
                </label>
                <textarea
                  value={closureNotes}
                  onChange={(e) => setClosureNotes(e.target.value)}
                  placeholder="Ex: Tudo conferido com o gerente, sangrias conferidas no cofre..."
                  rows={2}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <button
                type="button"
                onClick={handleCloseShift}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-700 hover:to-amber-700 text-white font-extrabold py-3 px-4 rounded-xl text-xs shadow-lg shadow-rose-950/50 transition-all active:scale-[0.99]"
              >
                <span className="material-symbols-outlined text-base">lock</span>
                <span>Encerrar Turno & Fechar Caixa</span>
              </button>
            </div>
          </div>
        </div>

        {/* ----------------- MOVEMENTS TABLE (SANGRIAS & SUPRIMENTOS) ----------------- */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm print:hidden">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400 text-xl">history</span>
              <h2 className="text-sm font-extrabold text-white">
                Histórico de Movimentações (Sangrias & Suprimentos do Dia)
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              {summary?.movements.length || 0} lançamentos registrados
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase font-bold">
                  <th className="py-2.5 px-3">Horário</th>
                  <th className="py-2.5 px-3">Tipo</th>
                  <th className="py-2.5 px-3">Valor</th>
                  <th className="py-2.5 px-3">Justificativa / Motivo</th>
                  <th className="py-2.5 px-3">Operador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {summary?.movements.map((mov) => (
                  <tr key={mov.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-400">
                      {new Date(mov.timestamp).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          mov.type === 'suprimento'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {mov.type === 'suprimento' ? 'ENTRADA / SUPRIMENTO' : 'SAÍDA / SANGRIA'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-white">
                      {mov.type === 'suprimento' ? '+' : '-'} R${' '}
                      {mov.amount.toFixed(2).replace('.', ',')}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{mov.reason}</td>
                    <td className="py-2.5 px-3 text-slate-400">{mov.operatorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* =========================================================================
            PRINT-ONLY FISCAL & MANAGERIAL CLOSING STATEMENT
            Renders cleanly in window.print() or PDF export
           ========================================================================= */}
        <div
          id="fechamento-print-mount"
          className="hidden print:block text-black p-4 font-mono text-xs"
        >
          <div className="text-center border-b-2 border-black pb-2 mb-3">
            <h1 className="text-base font-black uppercase">
              {currentTenantObj?.name || 'Forneria Napoletana Artesanal'}
            </h1>
            <p className="text-[11px] font-bold">RELATÓRIO DE FECHAMENTO DE CAIXA E TURNO</p>
            <p className="text-[10px]">
              Data: {new Date().toLocaleDateString('pt-BR')} às{' '}
              {new Date().toLocaleTimeString('pt-BR')}
            </p>
            <p className="text-[10px]">Operador: {summary?.operatorName}</p>
          </div>

          <div className="border-b border-black pb-2 mb-2">
            <h2 className="font-bold text-xs mb-1 uppercase">1. Resumo Consolidado</h2>
            <div className="flex justify-between">
              <span>Total de Pedidos:</span>
              <span className="font-bold">{summary?.totalOrders}</span>
            </div>
            <div className="flex justify-between">
              <span>Ticket Médio:</span>
              <span className="font-bold">
                R$ {(summary?.averageTicket || 0).toFixed(2).replace('.', ',')}
              </span>
            </div>
            <div className="flex justify-between text-sm font-black pt-1">
              <span>FATURAMENTO BRUTO:</span>
              <span>R$ {(summary?.grossRevenue || 0).toFixed(2).replace('.', ',')}</span>
            </div>
          </div>

          <div className="border-b border-black pb-2 mb-2">
            <h2 className="font-bold text-xs mb-1 uppercase">2. Vendas por Forma de Pagamento</h2>
            {summary &&
              Object.values(summary.paymentBreakdown).map((item) => (
                <div key={item.methodKey} className="flex justify-between text-[11px] py-0.5">
                  <span>
                    {item.label} ({item.count}x):
                  </span>
                  <span className="font-bold">
                    R$ {item.totalAmount.toFixed(2).replace('.', ',')}
                  </span>
                </div>
              ))}
          </div>

          <div className="border-b border-black pb-2 mb-2">
            <h2 className="font-bold text-xs mb-1 uppercase">
              3. Conciliação da Gaveta em Espécie
            </h2>
            <div className="flex justify-between">
              <span>Fundo de Troco Inicial:</span>
              <span>
                R$ {(summary?.drawerReconciliation.initialFloat || 0).toFixed(2).replace('.', ',')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>(+) Vendas em Dinheiro:</span>
              <span>
                + R${' '}
                {(summary?.drawerReconciliation.cashSalesAmount || 0).toFixed(2).replace('.', ',')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>(+) Total Suprimentos:</span>
              <span>
                + R${' '}
                {(summary?.drawerReconciliation.totalSuprimentos || 0).toFixed(2).replace('.', ',')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>(-) Total Sangrias:</span>
              <span>
                - R${' '}
                {(summary?.drawerReconciliation.totalSangrias || 0).toFixed(2).replace('.', ',')}
              </span>
            </div>
            <div className="flex justify-between font-bold pt-1 border-t border-gray-400">
              <span>SALDO ESPERADO EM GAVETA:</span>
              <span>R$ {expectedCash.toFixed(2).replace('.', ',')}</span>
            </div>
            {hasCounted && (
              <>
                <div className="flex justify-between font-bold">
                  <span>VALOR FÍSICO CONTADO:</span>
                  <span>R$ {countedCash.toFixed(2).replace('.', ',')}</span>
                </div>
                <div className="flex justify-between font-black text-sm">
                  <span>DIFERENÇA (SOBRA/FALTA):</span>
                  <span>
                    {cashDifference >= 0 ? '+' : ''} R${' '}
                    {cashDifference.toFixed(2).replace('.', ',')}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Signatures */}
          <div className="mt-8 pt-4 grid grid-cols-2 gap-8 text-center text-[10px]">
            <div>
              <div className="border-t border-black pt-1 mb-0.5">_____________________________</div>
              <p className="font-bold">Assinatura do Operador de Caixa</p>
            </div>
            <div>
              <div className="border-t border-black pt-1 mb-0.5">_____________________________</div>
              <p className="font-bold">Assinatura do Gerente de Operações</p>
            </div>
          </div>
        </div>
      </main>

      {/* ---------------- SANGRIAS / SUPRIMENTOS MODAL ---------------- */}
      {showMovementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-white animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xl">{movementType === 'sangria' ? '🔻' : '🔺'}</span>
                <h3 className="text-base font-extrabold text-white">
                  Lançar {movementType === 'sangria' ? 'Sangria (Retirada)' : 'Suprimento (Aporte)'}
                </h3>
              </div>
              <button
                onClick={() => setShowMovementModal(false)}
                className="text-slate-400 hover:text-white rounded-lg p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveMovement} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Tipo de Operação:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMovementType('sangria')}
                    className={`py-2 rounded-xl font-bold border transition-all ${
                      movementType === 'sangria'
                        ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    Sangria (Saída)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMovementType('suprimento')}
                    className={`py-2 rounded-xl font-bold border transition-all ${
                      movementType === 'suprimento'
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    Suprimento (Entrada)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Valor (R$):</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: 150,00"
                  value={movementAmount}
                  onChange={(e) => setMovementAmount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  Justificativa / Motivo:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Sangria para cofre ou pagamento emergencial"
                  value={movementReason}
                  onChange={(e) => setMovementReason(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Operador Responsável:</label>
                <input
                  type="text"
                  value={movementOperator}
                  onChange={(e) => setMovementOperator(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMovementModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`font-bold px-5 py-2 rounded-xl text-white transition-all shadow-md ${
                    movementType === 'sangria'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  Confirmar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
