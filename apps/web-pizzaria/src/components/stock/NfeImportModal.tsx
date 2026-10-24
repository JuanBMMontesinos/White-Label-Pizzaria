'use client';

import { useState } from 'react';
import {
  parseNfeXmlRemote,
  confirmNfeImport,
  type ConfirmNfePayload,
} from '../../lib/stock-service';
import { SAMPLE_NFE_XML, type ParsedNfeData } from '../../lib/nfe-parser';

interface NfeImportModalProps {
  isOpen: boolean;
  tenantId: string;
  onClose: () => void;
  onSuccess: (updatedStocks: Array<{ key: string; newStock: number }>, message: string) => void;
}

interface EditableNfeRow {
  itemIndex: number;
  originalDescription: string;
  originalUnit: string;
  quantity: number;
  unitPrice: number;
  selected: boolean;
  mappedKey: string;
  isAutoMatched: boolean;
}

const CANONICAL_INVENTORY_OPTIONS = [
  { key: 'cheese', name: '🧀 Queijo Muçarela (kg)' },
  { key: 'flour', name: '🌾 Farinha de Trigo Especial (kg)' },
  { key: 'boxes_total', name: '📦 Caixas de Pizza - Geral (un)' },
  { key: 'sauce', name: '🥫 Molho de Tomate Artesanal (litros)' },
  { key: 'calabresa', name: '🥓 Calabresa Fatiada (kg)' },
  { key: 'bacon', name: '🥓 Bacon em Cubos (kg)' },
  { key: 'catupiry', name: '🧀 Requeijão Catupiry (kg)' },
  { key: 'frango', name: '🍗 Frango Desfiado (kg)' },
  { key: '_ignore_', name: '✕ Ignorar / Não estocar este item' },
];

export function NfeImportModal({ isOpen, tenantId, onClose, onSuccess }: NfeImportModalProps) {
  const [parsedData, setParsedData] = useState<ParsedNfeData | null>(null);
  const [rows, setRows] = useState<EditableNfeRow[]>([]);
  const [alreadyImported, setAlreadyImported] = useState<boolean>(false);
  const [previousImport, setPreviousImport] = useState<{
    importedAt: string;
    importedBy: string;
    invoiceNumber: string;
    supplierName: string;
  } | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleProcessXml = async (xmlString: string) => {
    if (!xmlString.trim()) {
      setErrorMessage('O conteúdo do arquivo XML está vazio.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const res = await parseNfeXmlRemote(xmlString, tenantId);
    setIsLoading(false);

    if (res.success && res.data) {
      setParsedData(res.data);
      setAlreadyImported(Boolean(res.alreadyImported));
      setPreviousImport(res.previousImport || null);

      setRows(
        res.data.items.map((it) => ({
          itemIndex: it.itemIndex,
          originalDescription: it.description,
          originalUnit: it.commercialUnit,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          selected: it.suggestedKey !== null,
          mappedKey: it.suggestedKey || '_ignore_',
          isAutoMatched: it.suggestedKey !== null,
        })),
      );
    } else {
      setErrorMessage(res.error || 'Falha ao processar o arquivo XML da NF-e.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      handleProcessXml(text);
    };
    reader.onerror = () => {
      setErrorMessage('Erro ao ler arquivo do computador.');
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleLoadSample = () => {
    handleProcessXml(SAMPLE_NFE_XML);
  };

  const handleToggleRow = (idx: number) => {
    setRows((prev) => prev.map((r) => (r.itemIndex === idx ? { ...r, selected: !r.selected } : r)));
  };

  const handleMappingChange = (idx: number, newKey: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.itemIndex === idx
          ? {
              ...r,
              mappedKey: newKey,
              selected: newKey !== '_ignore_',
            }
          : r,
      ),
    );
  };

  const handleConfirmImport = async () => {
    if (!parsedData) return;

    const itemsToImport = rows.filter((r) => r.selected && r.mappedKey !== '_ignore_');
    if (itemsToImport.length === 0) {
      setErrorMessage('Selecione pelo menos um insumo para dar entrada.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const payload: ConfirmNfePayload = {
      tenantId,
      nfeKey: parsedData.nfeKey,
      invoiceNumber: parsedData.invoiceNumber,
      supplierName: parsedData.supplierName,
      supplierCnpj: parsedData.supplierCnpj,
      issuedAt: parsedData.issuedAt,
      totalAmount: parsedData.totalAmount,
      items: itemsToImport.map((r) => ({
        itemKey: r.mappedKey,
        quantity: r.quantity,
        costPerUnit: r.unitPrice,
        description: r.originalDescription,
      })),
      createdBy: 'Gerência Web (NF-e XML)',
    };

    const res = await confirmNfeImport(payload);
    setIsSubmitting(false);

    if (res.success && res.updatedItems) {
      onSuccess(
        res.updatedItems,
        `✅ NF-e ${parsedData.invoiceNumber} (${parsedData.supplierName}) importada com sucesso! ${res.updatedCount || itemsToImport.length} insumos abastecidos e custos unitários atualizados.`,
      );
      handleClose();
    } else {
      setErrorMessage(res.error || 'Erro ao confirmar importação da NF-e.');
    }
  };

  const handleClose = () => {
    setParsedData(null);
    setRows([]);
    setErrorMessage(null);
    setAlreadyImported(false);
    onClose();
  };

  const activeSelectedCount = rows.filter((r) => r.selected && r.mappedKey !== '_ignore_').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 p-5 bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-950/40">
              <span className="material-symbols-outlined text-2xl">description</span>
            </span>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Importador de XML de Nota Fiscal (NF-e)
                <span className="rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 text-[10px] font-mono font-bold">
                  FASE 3 • DE-PARA INTELIGENTE
                </span>
              </h2>
              <p className="text-xs text-slate-400 font-sans">
                Carregue o arquivo XML da fatura para abastecer insumos e atualizar custos sem
                digitação.
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Se ainda não carregou o XML */}
          {!parsedData ? (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-slate-700 hover:border-orange-500/70 rounded-2xl p-8 sm:p-12 text-center transition-colors bg-slate-950/40 space-y-4">
                <span className="material-symbols-outlined text-5xl text-blue-400 block">
                  cloud_upload
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Arraste o arquivo XML da NF-e aqui
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 font-sans">
                    Suporta arquivos padrão SEFAZ Modelo 55 (Distribuidoras) ou 65 (NFC-e)
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <label className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 font-bold text-xs text-white shadow-md cursor-pointer transition-all">
                    <span>Selecionar Arquivo .XML</span>
                    <input
                      type="file"
                      accept=".xml,text/xml"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm text-amber-400">
                      play_circle
                    </span>
                    <span>Testar com XML de Exemplo (Scala - NF 4521)</span>
                  </button>
                </div>
              </div>

              {isLoading && (
                <div className="py-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-base animate-spin text-orange-500">
                    progress_activity
                  </span>
                  <span>Analisando estrutura SEFAZ e mapeando insumos...</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in">
              {/* Alerta de Duplicidade */}
              {alreadyImported && (
                <div className="p-4 rounded-xl border border-red-700/60 bg-red-950/60 text-red-200 text-xs space-y-1">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <span className="material-symbols-outlined text-lg text-red-400">warning</span>
                    <span>ATENÇÃO: Nota Fiscal Já Importada Anteriormente!</span>
                  </div>
                  <p className="text-xs text-red-300 font-sans">
                    Esta NF-e (Chave{' '}
                    <code className="font-mono bg-red-900/50 px-1 py-0.5 rounded text-[11px]">
                      {parsedData.nfeKey}
                    </code>
                    ) já consta registrada no histórico por{' '}
                    <strong>{previousImport?.importedBy || 'outro usuário'}</strong>. Importar
                    novamente duplicará o saldo físico de estoque.
                  </p>
                </div>
              )}

              {/* Card de Resumo da NF-e */}
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/70 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-sans block">Número da NF-e</span>
                  <span className="font-mono font-bold text-white text-sm">
                    № {parsedData.invoiceNumber}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-sans block">
                    Fornecedor / Emitente
                  </span>
                  <span
                    className="font-sans font-bold text-slate-200 truncate block"
                    title={parsedData.supplierName}
                  >
                    {parsedData.supplierName}
                  </span>
                  {parsedData.supplierCnpj && (
                    <span className="text-[10px] font-mono text-slate-500">
                      CNPJ: {parsedData.supplierCnpj}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-sans block">Emissão</span>
                  <span className="font-mono text-slate-300">
                    {parsedData.issuedAt
                      ? new Date(parsedData.issuedAt).toLocaleDateString('pt-BR')
                      : 'Data não informada'}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-sans block">
                    Valor Total Faturado
                  </span>
                  <span className="font-mono font-bold text-emerald-400 text-sm">
                    R$ {parsedData.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Tabela De-Para dos Produtos da Nota */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-orange-400 text-sm">
                      compare_arrows
                    </span>
                    <span>Conferência & De-Para de Insumos</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {activeSelectedCount} de {rows.length} insumos mapeados para entrada
                  </span>
                </div>

                <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-950/50">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 font-semibold uppercase text-[10px]">
                        <th className="py-2.5 px-3 w-8">OK</th>
                        <th className="py-2.5 px-3">Produto na NF-e</th>
                        <th className="py-2.5 px-3 text-right">Qtd NF</th>
                        <th className="py-2.5 px-3 text-right">V. Unitário</th>
                        <th className="py-2.5 px-3">Mapear para Insumo no Estoque</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {rows.map((row) => {
                        const isMapped = row.mappedKey !== '_ignore_';

                        return (
                          <tr
                            key={row.itemIndex}
                            className={`transition-colors ${
                              row.selected && isMapped
                                ? 'bg-slate-900/60'
                                : 'bg-slate-950/20 opacity-50'
                            }`}
                          >
                            <td className="py-3 px-3">
                              <input
                                type="checkbox"
                                checked={row.selected}
                                onChange={() => handleToggleRow(row.itemIndex)}
                                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 bg-slate-900 border-slate-700 cursor-pointer"
                              />
                            </td>

                            <td className="py-3 px-3 font-sans">
                              <div className="font-bold text-white text-xs">
                                {row.originalDescription}
                              </div>
                              {row.isAutoMatched && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                                  <span>🎯 Sugerido por regras IA</span>
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <span className="font-bold text-slate-200">{row.quantity}</span>{' '}
                              <span className="text-[10px] text-slate-400 uppercase">
                                {row.originalUnit}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-right whitespace-nowrap text-slate-300">
                              R$ {row.unitPrice.toFixed(2)}
                            </td>

                            <td className="py-3 px-3 font-sans">
                              <select
                                value={row.mappedKey}
                                onChange={(e) => handleMappingChange(row.itemIndex, e.target.value)}
                                className={`w-full text-xs rounded-lg px-2.5 py-1.5 border font-medium focus:outline-none focus:ring-1 focus:ring-orange-500 ${
                                  isMapped
                                    ? 'bg-slate-900 border-orange-500/50 text-white'
                                    : 'bg-slate-950 border-slate-800 text-slate-500'
                                }`}
                              >
                                {CANONICAL_INVENTORY_OPTIONS.map((opt) => (
                                  <option key={opt.key} value={opt.key}>
                                    {opt.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Mensagem de Erro */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 p-4 bg-slate-950/60 shrink-0">
          <div>
            {parsedData && (
              <button
                type="button"
                onClick={() => {
                  setParsedData(null);
                  setRows([]);
                  setAlreadyImported(false);
                }}
                className="text-xs text-slate-400 hover:text-white underline font-sans"
              >
                ← Carregar outro arquivo XML
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors"
            >
              Cancelar
            </button>

            {parsedData && (
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={isSubmitting || activeSelectedCount === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 font-bold text-xs text-white shadow-lg shadow-blue-950/40 disabled:opacity-50 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">save_alt</span>
                {isSubmitting
                  ? 'Abastecendo Estoque...'
                  : `Confirmar Entrada da NF-e (${activeSelectedCount} insumos)`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
