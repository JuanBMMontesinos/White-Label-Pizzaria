/* eslint-disable security/detect-object-injection */
'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { OperationalNav } from '../../../../components/OperationalNav';
import { DEFAULT_TENANT_ID } from '../../../../lib/kds-service';
import {
  publishImportedMenuToSupabase,
  type PublishMenuResult,
} from '../../../../lib/menu-service';
import type { MenuImportPayload } from '@pizzaria/ai-engine';

interface UploadedFilePreview {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  previewUrl: string;
  base64Data: string;
}

export default function ImportarCardapioIaPage() {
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

  // Estado dos arquivos enviados
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFilePreview[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estados de processamento e dados
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [extractedData, setExtractedData] = useState<MenuImportPayload | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filtros e abas na tabela editável
  const [activeTab, setActiveTab] = useState<
    'all' | 'pizzas' | 'beverages' | 'sizes' | 'borders' | 'review'
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Estados de publicação no Supabase
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [publishProgressText, setPublishProgressText] = useState<string>('');
  const [publishSuccess, setPublishSuccess] = useState<PublishMenuResult | null>(null);

  useEffect(() => {
    return () => {
      // Limpar URLs de preview na desmontagem
      uploadedFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    };
  }, [uploadedFiles]);

  // Manipulador de upload de 1 a 5 arquivos
  const handleFilesSelected = async (filesList: FileList | null) => {
    if (!filesList || filesList.length === 0) return;
    setErrorMessage(null);

    const allowedTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
      'application/pdf',
    ];

    const currentCount = uploadedFiles.length;
    const remainingSlots = 5 - currentCount;

    if (remainingSlots <= 0) {
      setErrorMessage('Limite máximo de 5 fotos atingido.');
      return;
    }

    const filesToProcess = Array.from(filesList).slice(0, remainingSlots);
    const newPreviews: UploadedFilePreview[] = [];

    for (const file of filesToProcess) {
      if (!allowedTypes.includes(file.type.toLowerCase())) {
        setErrorMessage(
          `Formato "${file.type || file.name}" não aceito. Use fotos JPG, PNG, WebP ou PDF.`,
        );
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      const base64Data = await fileToBase64(file);

      newPreviews.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        size: file.size,
        mimeType: file.type,
        previewUrl,
        base64Data,
      });
    }

    setUploadedFiles((prev) => [...prev, ...newPreviews]);
  };

  const removeFile = (id: string) => {
    setUploadedFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((f) => f.id !== id);
      if (activeImageIndex >= next.length && next.length > 0) {
        setActiveImageIndex(next.length - 1);
      }
      return next;
    });
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const clean = result.includes(';base64,') ? result.split(';base64,')[1] : result;
        resolve(clean || '');
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Executa extração OCR Multimodal chamando o endpoint POST /api/v1/ai/parse-menu
  const handleProcessMenu = async (forceSample = false) => {
    setErrorMessage(null);
    setPublishSuccess(null);
    setIsProcessing(true);

    try {
      if (forceSample || uploadedFiles.length === 0) {
        setProcessingStep('Carregando cardápio de demonstração da IA...');
        await new Promise((r) => setTimeout(r, 600));

        // Cria imagem mock para o visualizador lateral
        const mockImgUrl =
          'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=1200&q=80';
        setUploadedFiles([
          {
            id: 'mock-1',
            name: 'cardapio_fisico_pizzaria.jpg',
            size: 1420000,
            mimeType: 'image/jpeg',
            previewUrl: mockImgUrl,
            base64Data: 'mock_base64_data',
          },
        ]);
        setActiveImageIndex(0);
      } else {
        setProcessingStep('1/4 - Enviando imagens e validando mime-types...');
        await new Promise((r) => setTimeout(r, 300));
        setProcessingStep('2/4 - Executando visão computacional (gemini-1.5-flash)...');
      }

      // Prepara payload
      const imagesPayload = uploadedFiles.map((f) => ({
        mimeType: f.mimeType,
        data: f.base64Data,
        filename: f.name,
      }));

      // Chamada HTTP para POST /api/v1/ai/parse-menu
      const res = await fetch('/api/v1/ai/parse-menu', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Slug': tenantId,
        },
        body: JSON.stringify({
          images: imagesPayload.length > 0 ? imagesPayload : undefined,
          file: imagesPayload.length === 0 ? 'demo_sample_placeholder' : undefined,
          mimeType: 'image/jpeg',
        }),
      });

      setProcessingStep('3/4 - Validando estrutura contra MenuImportPayloadSchema...');

      if (!res.ok) {
        const errorJson = await res.json().catch(() => ({}));
        throw new Error(
          errorJson.error || errorJson.detail || `Falha ao processar cardápio (HTTP ${res.status})`,
        );
      }

      const parsedMenu: MenuImportPayload = await res.json();
      setProcessingStep('4/4 - Organizando categorias e pizzas para conferência...');
      await new Promise((r) => setTimeout(r, 200));

      setExtractedData(parsedMenu);
    } catch (err: unknown) {
      console.error('[ImportarCardapioIa] Erro no OCR:', err);
      setErrorMessage(
        (err as Error)?.message ||
          'Falha na comunicação com o motor de Visão IA. Verifique sua conexão.',
      );
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
    }
  };

  // Ações de edição nos itens extraídos
  const updateProductName = (catIndex: number, prodIndex: number, name: string) => {
    if (!extractedData) return;
    const cat = extractedData.categories[catIndex];
    if (!cat) return;
    const prod = cat.items[prodIndex];
    if (!prod) return;
    prod.name = name;
    setExtractedData({ ...extractedData });
  };

  const updateProductDescription = (catIndex: number, prodIndex: number, desc: string) => {
    if (!extractedData) return;
    const cat = extractedData.categories[catIndex];
    if (!cat) return;
    const prod = cat.items[prodIndex];
    if (!prod) return;
    prod.description = desc;
    setExtractedData({ ...extractedData });
  };

  const updateProductSinglePrice = (catIndex: number, prodIndex: number, priceStr: string) => {
    if (!extractedData) return;
    const cat = extractedData.categories[catIndex];
    if (!cat) return;
    const prod = cat.items[prodIndex];
    if (!prod) return;
    const num = parseFloat(priceStr.replace(',', '.')) || 0;
    prod.price = num;
    setExtractedData({ ...extractedData });
  };

  const updateProductSizePrice = (
    catIndex: number,
    prodIndex: number,
    sizePriceIndex: number,
    priceStr: string,
  ) => {
    if (!extractedData) return;
    const cat = extractedData.categories[catIndex];
    if (!cat) return;
    const prod = cat.items[prodIndex];
    if (!prod || !prod.size_prices) return;
    const sp = prod.size_prices[sizePriceIndex];
    if (!sp) return;
    const num = parseFloat(priceStr.replace(',', '.')) || 0;
    sp.price = num;
    sp.requires_review = false;
    setExtractedData({ ...extractedData });
  };

  const approveProductReview = (catIndex: number, prodIndex: number) => {
    if (!extractedData) return;
    const cat = extractedData.categories[catIndex];
    if (!cat) return;
    const prod = cat.items[prodIndex];
    if (!prod) return;
    prod.requires_review = false;
    prod.size_prices?.forEach((sp) => {
      sp.requires_review = false;
    });
    if (extractedData.metadata) {
      extractedData.metadata.total_review_items = Math.max(
        0,
        (extractedData.metadata.total_review_items || 1) - 1,
      );
    }
    setExtractedData({ ...extractedData });
  };

  const deleteProduct = (catIndex: number, prodIndex: number) => {
    if (!extractedData) return;
    const cat = extractedData.categories[catIndex];
    if (!cat) return;
    cat.items.splice(prodIndex, 1);
    setExtractedData({ ...extractedData });
  };

  const updateSizeBasePrice = (sizeIndex: number, priceStr: string) => {
    if (!extractedData) return;
    const size = extractedData.sizes[sizeIndex];
    if (!size) return;
    const num = parseFloat(priceStr.replace(',', '.')) || 0;
    size.base_price = num;
    size.requires_review = false;
    setExtractedData({ ...extractedData });
  };

  // Publicar no Supabase
  const handlePublishToSupabase = async () => {
    if (!extractedData) return;
    setErrorMessage(null);
    setIsPublishing(true);
    setPublishProgressText('Conectando ao Supabase e iniciando transação multi-tabela...');

    try {
      setPublishProgressText('Gravando categorias e tamanhos com tenant_id...');
      const result = await publishImportedMenuToSupabase(tenantId, extractedData);

      if (!result.success) {
        throw new Error(result.error || 'Erro ao persistir itens no banco de dados');
      }

      setPublishSuccess(result);
    } catch (err: unknown) {
      console.error('[PublicarCardapio] Erro:', err);
      setErrorMessage(
        (err as Error)?.message || 'Erro inesperado ao salvar no banco. Tente novamente.',
      );
    } finally {
      setIsPublishing(false);
      setPublishProgressText('');
    }
  };

  // Contadores
  const totalProducts =
    extractedData?.categories.reduce((acc, cat) => acc + cat.items.length, 0) || 0;
  const totalReviewItems =
    extractedData?.categories.reduce((acc, cat) => {
      return (
        acc +
        cat.items.filter((i) => i.requires_review || i.size_prices?.some((s) => s.requires_review))
          .length
      );
    }, 0) || 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      <OperationalNav currentTenantId={tenantId} onSelectTenant={setTenantId} />

      <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-5 flex flex-col space-y-4">
        {/* Cabeçalho da Página */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-orange-500/20 to-amber-500/20 border border-orange-500/40 px-3 py-1 text-xs font-bold text-orange-400">
                <span className="material-symbols-outlined text-sm">auto_awesome</span>
                Motor IA Visão Computacional (gemini-1.5-flash)
              </span>
              <span className="text-xs text-slate-500">•</span>
              <span className="text-xs font-bold text-slate-400">Zod MenuImportPayloadSchema</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
              <span>📸</span> Cadastro Instantâneo de Cardápio via Foto
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Fotografe o cardápio físico de papel ou envie um PDF. Nossa IA de visão extrai
              categorias, pizzas, ingredientes, tamanhos e bordas em segundos.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/cardapio"
              className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold px-3 py-2 rounded-xl text-xs transition-colors"
            >
              <span className="material-symbols-outlined text-base">menu_book</span>
              Ver Catálogo Atual
            </Link>
            <Link
              href="/cardapio/disponibilidade"
              className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold px-3 py-2 rounded-xl text-xs transition-colors"
            >
              <span className="material-symbols-outlined text-base">pause_circle</span>
              Pausa Rápida
            </Link>
          </div>
        </div>

        {/* Mensagens de Alerta ou Sucesso */}
        {errorMessage && (
          <div className="rounded-xl bg-rose-950/70 border border-rose-500/60 p-3.5 flex items-start gap-3 text-rose-200 text-xs shadow-lg animate-fadeIn">
            <span className="material-symbols-outlined text-rose-400 text-lg">error</span>
            <div className="flex-1">
              <strong className="font-bold text-rose-300 block mb-0.5">Aviso de Execução:</strong>
              {errorMessage}
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-400 hover:text-white font-bold text-xs"
            >
              Fechar
            </button>
          </div>
        )}

        {publishSuccess && (
          <div className="rounded-2xl bg-gradient-to-r from-emerald-950/80 via-slate-900 to-teal-950/70 border border-emerald-500/50 p-4 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 text-2xl">
                ✓
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Cardápio Publicado com Sucesso!</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Populado no Supabase:{' '}
                  <span className="text-emerald-400 font-bold">
                    {publishSuccess.categoriesCount} categorias
                  </span>
                  ,{' '}
                  <span className="text-emerald-400 font-bold">
                    {publishSuccess.productsCount} produtos
                  </span>
                  ,{' '}
                  <span className="text-emerald-400 font-bold">
                    {publishSuccess.sizesCount} tamanhos
                  </span>{' '}
                  e{' '}
                  <span className="text-emerald-400 font-bold">
                    {publishSuccess.flavorsCount} sabores com tenant_id
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/cardapio"
                className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black px-4 py-2 rounded-xl text-xs transition-colors shadow-md shadow-emerald-950/40"
              >
                Ver Cardápio Atualizado
              </Link>
            </div>
          </div>
        )}

        {/* ÁREA DE UPLOAD E CONTROLES (SE NENHUM DADO EXTRAÍDO OU PARA NOVO UPLOAD) */}
        {!extractedData && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Dropzone de 1 a 5 Fotos */}
            <div className="lg:col-span-2 rounded-2xl bg-slate-900/80 border border-slate-800 p-6 flex flex-col justify-center items-center text-center space-y-4 shadow-xl">
              <input
                type="file"
                ref={fileInputRef}
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-orange-500/40 hover:border-orange-500/80 rounded-2xl p-8 bg-slate-950/60 hover:bg-orange-950/10 cursor-pointer transition-all flex flex-col items-center justify-center gap-3 group"
              >
                <div className="w-16 h-16 rounded-2xl bg-orange-500/10 group-hover:bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 transition-colors">
                  <span className="material-symbols-outlined text-3xl">add_photo_alternate</span>
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Clique ou arraste de 1 a 5 fotos do cardápio físico
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Formatos aceitos: JPG, PNG, WebP ou PDF (máx. 15MB por arquivo)
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 border border-slate-700 px-3 py-1 text-[11px] font-bold text-slate-300">
                  {uploadedFiles.length} de 5 fotos selecionadas
                </span>
              </div>

              {/* Lista de Miniaturas dos Arquivos Carregados */}
              {uploadedFiles.length > 0 && (
                <div className="w-full flex items-center gap-3 overflow-x-auto pb-2">
                  {uploadedFiles.map((file, idx) => (
                    <div
                      key={file.id}
                      className="relative rounded-xl border border-slate-700 bg-slate-950 p-2 flex-shrink-0 w-28 text-left group"
                    >
                      <div className="w-full h-16 rounded-lg bg-slate-900 overflow-hidden relative mb-1.5 flex items-center justify-center">
                        {file.mimeType === 'application/pdf' ? (
                          <span className="material-symbols-outlined text-red-400 text-3xl">
                            picture_as_pdf
                          </span>
                        ) : (
                          <img
                            src={file.previewUrl}
                            alt={file.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute top-1 left-1 bg-black/70 rounded px-1 text-[9px] font-bold text-white">
                          #{idx + 1}
                        </span>
                      </div>
                      <p className="text-[10px] font-bold text-slate-300 truncate">{file.name}</p>
                      <p className="text-[9px] text-slate-500">
                        {(file.size / 1024).toFixed(0)} KB
                      </p>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFile(file.id);
                        }}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs opacity-80 hover:opacity-100"
                        title="Remover foto"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Botões de Ação */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
                <button
                  disabled={uploadedFiles.length === 0 || isProcessing}
                  onClick={() => handleProcessMenu(false)}
                  className={`flex items-center gap-2 font-black px-6 py-3 rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg ${
                    uploadedFiles.length === 0 || isProcessing
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                      : 'bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 hover:from-orange-600 hover:to-amber-600 text-slate-950 shadow-orange-950/40 cursor-pointer active:scale-95'
                  }`}
                >
                  {isProcessing ? (
                    <>
                      <span className="animate-spin material-symbols-outlined text-base">
                        progress_activity
                      </span>
                      <span>{processingStep || 'Processando com IA...'}</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">auto_awesome</span>
                      <span>Extrair Cardápio com IA Multimodal</span>
                    </>
                  )}
                </button>

                <button
                  disabled={isProcessing}
                  onClick={() => handleProcessMenu(true)}
                  className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-400 font-extrabold px-4 py-3 rounded-xl text-xs transition-colors"
                >
                  <span className="material-symbols-outlined text-base">science</span>
                  <span>Carregar Cardápio de Exemplo (Demonstração)</span>
                </button>
              </div>
            </div>

            {/* Guia Informativo e Boas Práticas */}
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-5 space-y-4 text-xs">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <span>💡</span> Como Funciona a Extração IA
              </h3>

              <div className="space-y-3 text-slate-300">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center font-bold text-[10px] flex-shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <strong className="text-white block font-bold">Visão Multimodal Flash:</strong>O
                    modelo <code className="text-amber-400">gemini-1.5-flash</code> lê colunas de
                    preços, pizzas tradicionais, especiais, bordas e adicionais.
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center font-bold text-[10px] flex-shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    <strong className="text-white block font-bold">
                      Detecção de Preços Ambíguos:
                    </strong>
                    Se um preço estiver com borrão ou rasura no papel, a IA sinaliza com{' '}
                    <span className="text-amber-400 font-bold">requires_review: true</span> para
                    você conferir.
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center font-bold text-[10px] flex-shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    <strong className="text-white block font-bold">
                      Publicação Direta no Supabase:
                    </strong>
                    Após conferir lado a lado, com 1 clique o sistema popula as tabelas{' '}
                    <code className="text-slate-400">categories</code>,{' '}
                    <code className="text-slate-400">products</code>,{' '}
                    <code className="text-slate-400">pizza_sizes</code> e{' '}
                    <code className="text-slate-400">pizza_flavors</code>.
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-orange-950/30 border border-orange-500/30 p-3 mt-4 text-[11px] text-orange-200">
                ⭐ <strong>Dica de Foto:</strong> Fotografe o cardápio em local bem iluminado e
                evite sombras fortes sobre as colunas de preços.
              </div>
            </div>
          </div>
        )}

        {/* WORKSPACE DE REVISÃO LADO A LADO (SPLIT-VIEW) */}
        {extractedData && (
          <div className="flex flex-col space-y-4 animate-fadeIn">
            {/* Barra Superior do Workspace: KPIs e Ações de Publicação */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* KPIs de Extração */}
              <div className="flex items-center gap-3 flex-wrap">
                <div className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 flex items-center gap-2">
                  <span className="text-slate-400 text-xs font-bold">Categorias:</span>
                  <span className="text-amber-400 font-mono font-black text-sm">
                    {extractedData.categories.length}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 flex items-center gap-2">
                  <span className="text-slate-400 text-xs font-bold">Produtos:</span>
                  <span className="text-emerald-400 font-mono font-black text-sm">
                    {totalProducts}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 flex items-center gap-2">
                  <span className="text-slate-400 text-xs font-bold">Tamanhos:</span>
                  <span className="text-sky-400 font-mono font-black text-sm">
                    {extractedData.sizes.length}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 flex items-center gap-2">
                  <span className="text-slate-400 text-xs font-bold">Bordas / Extras:</span>
                  <span className="text-purple-400 font-mono font-black text-sm">
                    {extractedData.borders_and_extras.length}
                  </span>
                </div>

                {totalReviewItems > 0 ? (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-3 py-2 flex items-center gap-2 text-amber-400 animate-pulse">
                    <span className="material-symbols-outlined text-base">warning</span>
                    <span className="text-xs font-bold">{totalReviewItems} requerem revisão</span>
                  </div>
                ) : (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-3 py-2 flex items-center gap-2 text-emerald-400">
                    <span className="material-symbols-outlined text-base">check_circle</span>
                    <span className="text-xs font-bold">Todos os itens conferidos</span>
                  </div>
                )}
              </div>

              {/* Botões de Ação: Resetar e Salvar no Supabase */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    if (confirm('Deseja descartar a extração atual e reenviar outras fotos?')) {
                      setExtractedData(null);
                      setUploadedFiles([]);
                    }
                  }}
                  className="text-slate-400 hover:text-white text-xs font-bold px-3 py-2 rounded-xl hover:bg-slate-800 transition-colors"
                >
                  Nova Foto
                </button>

                <button
                  disabled={isPublishing}
                  onClick={handlePublishToSupabase}
                  className={`flex items-center gap-2 font-black px-6 py-2.5 rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg ${
                    isPublishing
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                      : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-slate-950 shadow-emerald-950/40 cursor-pointer active:scale-95'
                  }`}
                >
                  {isPublishing ? (
                    <>
                      <span className="animate-spin material-symbols-outlined text-base">
                        progress_activity
                      </span>
                      <span>{publishProgressText || 'Salvando no Supabase...'}</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">cloud_upload</span>
                      <span>Salvar e Publicar Cardápio</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* LAYOUT LADO A LADO (SPLIT-VIEW) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* COLUNA ESQUERDA: VISUALIZADOR DA FOTO DO CARDÁPIO (5 colunas) */}
              <div className="lg:col-span-5 sticky top-16 rounded-2xl bg-slate-900 border border-slate-800 p-4 shadow-2xl flex flex-col space-y-3 max-h-[calc(100vh-5rem)] overflow-hidden">
                {/* Cabeçalho do Visualizador */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-orange-400 text-lg">image</span>
                    <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                      Foto do Cardápio Original
                    </h3>
                  </div>

                  {/* Controles de Zoom */}
                  <div className="flex items-center gap-1 bg-slate-950 rounded-lg p-0.5 border border-slate-800">
                    <button
                      onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.2))}
                      className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 text-xs"
                      title="Diminuir Zoom"
                    >
                      −
                    </button>
                    <span className="text-[10px] font-mono text-slate-300 px-1 font-bold">
                      {Math.round(zoomLevel * 100)}%
                    </span>
                    <button
                      onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
                      className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 text-xs"
                      title="Aumentar Zoom"
                    >
                      +
                    </button>
                    <button
                      onClick={() => setZoomLevel(1)}
                      className="px-1.5 h-7 rounded text-[10px] text-slate-400 hover:text-white hover:bg-slate-800"
                      title="Resetar Zoom"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {/* Seletor de Páginas (caso haja mais de 1 arquivo) */}
                {uploadedFiles.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {uploadedFiles.map((file, idx) => (
                      <button
                        key={file.id}
                        onClick={() => setActiveImageIndex(idx)}
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all ${
                          activeImageIndex === idx
                            ? 'bg-orange-500/20 text-orange-400 border-orange-500/50 shadow-sm'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        Página {idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                {/* Área da Imagem com Zoom e Pan */}
                <div className="flex-1 w-full bg-slate-950 rounded-xl border border-slate-800/80 overflow-auto min-h-[380px] max-h-[600px] flex items-center justify-center relative p-2">
                  {uploadedFiles[activeImageIndex] ? (
                    <div
                      style={{
                        transform: `scale(${zoomLevel})`,
                        transformOrigin: 'top center',
                        transition: 'transform 0.15s ease-out',
                      }}
                      className="max-w-full flex items-center justify-center"
                    >
                      {uploadedFiles[activeImageIndex].mimeType === 'application/pdf' ? (
                        <div className="p-8 text-center text-slate-400">
                          <span className="material-symbols-outlined text-red-400 text-6xl block mb-2">
                            picture_as_pdf
                          </span>
                          <span className="text-xs font-bold text-white block">
                            Documento PDF do Cardápio
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {uploadedFiles[activeImageIndex].name}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={uploadedFiles[activeImageIndex].previewUrl}
                          alt="Cardápio Original"
                          className="rounded-lg shadow-2xl object-contain max-h-[750px] w-auto"
                        />
                      )}
                    </div>
                  ) : (
                    <div className="text-center text-slate-500 text-xs">Nenhuma foto ativa</div>
                  )}
                </div>

                <div className="text-[10px] text-slate-400 text-center flex items-center justify-center gap-1">
                  <span className="material-symbols-outlined text-xs">touch_app</span>
                  <span>
                    Use o scroll e zoom para conferir os preços do cardápio físico de papel
                  </span>
                </div>
              </div>

              {/* COLUNA DIREITA: TABELA EDITÁVEL DOS ITENS EXTRAÍDOS (7 colunas) */}
              <div className="lg:col-span-7 flex flex-col space-y-4">
                {/* Abas e Filtros */}
                <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      onClick={() => setActiveTab('all')}
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                        activeTab === 'all'
                          ? 'bg-orange-500 text-slate-950 border-orange-500 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      Todos ({totalProducts})
                    </button>
                    <button
                      onClick={() => setActiveTab('pizzas')}
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                        activeTab === 'pizzas'
                          ? 'bg-orange-500 text-slate-950 border-orange-500 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      🍕 Pizzas
                    </button>
                    <button
                      onClick={() => setActiveTab('beverages')}
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                        activeTab === 'beverages'
                          ? 'bg-orange-500 text-slate-950 border-orange-500 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      🥤 Bebidas & Outros
                    </button>
                    <button
                      onClick={() => setActiveTab('sizes')}
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                        activeTab === 'sizes'
                          ? 'bg-orange-500 text-slate-950 border-orange-500 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      📏 Tamanhos ({extractedData.sizes.length})
                    </button>
                    <button
                      onClick={() => setActiveTab('borders')}
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                        activeTab === 'borders'
                          ? 'bg-orange-500 text-slate-950 border-orange-500 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      🧀 Bordas & Extras ({extractedData.borders_and_extras.length})
                    </button>
                    {totalReviewItems > 0 && (
                      <button
                        onClick={() => setActiveTab('review')}
                        className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                          activeTab === 'review'
                            ? 'bg-amber-500 text-slate-950 border-amber-500 font-black'
                            : 'bg-amber-950/40 text-amber-300 border-amber-500/40 hover:bg-amber-900/50'
                        }`}
                      >
                        ⚠️ Revisão ({totalReviewItems})
                      </button>
                    )}
                  </div>

                  {/* Campo de Busca Rápida */}
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Filtrar por nome ou ingrediente..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 w-48 sm:w-60"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2 top-1.5 text-slate-500 hover:text-white text-xs"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Banner de Revisão Ativa */}
                {totalReviewItems > 0 && (
                  <div className="rounded-xl bg-amber-950/50 border border-amber-500/50 p-3.5 flex items-start gap-3 shadow-lg">
                    <span className="material-symbols-outlined text-amber-400 text-xl flex-shrink-0">
                      help
                    </span>
                    <div className="text-xs text-amber-200">
                      <strong className="text-amber-300 font-bold block mb-0.5">
                        {totalReviewItems} item(ns) exigem sua validação visual:
                      </strong>
                      A IA sugeriu o valor mais provável baseado na categoria, mas o cardápio
                      apresentava borrão ou rasura. Clique em{' '}
                      <span className="font-bold underline">"Aprovar"</span> ou ajuste o valor no
                      campo antes de publicar.
                    </div>
                  </div>
                )}

                {/* ABA DE TAMANHOS DE PIZZA (pizza_sizes) */}
                {activeTab === 'sizes' && (
                  <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-4 shadow-xl">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                      <div>
                        <h3 className="text-sm font-black text-white flex items-center gap-2">
                          <span>📏</span> Tamanhos de Pizza Cadastrados (tabela pizza_sizes)
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Tamanhos e preços base cobrados na confecção das pizzas.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {extractedData.sizes.map((size, sIdx) => (
                        <div
                          key={sIdx}
                          className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-black text-white text-sm">{size.name}</span>
                            <span className="text-[10px] font-bold text-slate-400 bg-slate-900 px-2 py-0.5 rounded-full border border-slate-800">
                              {size.slices} fatias • até {size.max_flavors} sabor(es)
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800">
                            <span className="text-xs text-slate-400">Preço Base:</span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-slate-400 font-bold">R$</span>
                              <input
                                type="number"
                                step="0.50"
                                value={size.base_price}
                                onChange={(e) => updateSizeBasePrice(sIdx, e.target.value)}
                                className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-amber-400 text-right focus:outline-none focus:border-orange-500"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ABA DE BORDAS RECHEADAS E EXTRAS */}
                {activeTab === 'borders' && (
                  <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-4 shadow-xl">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                      <div>
                        <h3 className="text-sm font-black text-white flex items-center gap-2">
                          <span>🧀</span> Bordas Recheadas e Opcionais Extra
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Adicionais configurados no cardápio de papel.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {extractedData.borders_and_extras.map((extra, bIdx) => (
                        <div
                          key={bIdx}
                          className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-center justify-between gap-3"
                        >
                          <div>
                            <span className="font-extrabold text-white text-xs block">
                              {extra.name}
                            </span>
                            <span className="text-[10px] text-slate-400 uppercase">
                              Tipo: {extra.category}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-400 font-bold">+ R$</span>
                            <span className="text-xs font-mono font-bold text-emerald-400">
                              {extra.price.toFixed(2).replace('.', ',')}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* LISTAGEM DE CATEGORIAS E PRODUTOS (TABELAS EDITÁVEIS) */}
                {['all', 'pizzas', 'beverages', 'review'].includes(activeTab) && (
                  <div className="space-y-4">
                    {extractedData.categories.map((cat, catIdx) => {
                      // Filtra produtos de acordo com a aba e busca
                      const filteredItems = cat.items.filter((item) => {
                        if (activeTab === 'pizzas' && !item.is_pizza) return false;
                        if (activeTab === 'beverages' && item.is_pizza) return false;
                        if (
                          activeTab === 'review' &&
                          !item.requires_review &&
                          !item.size_prices?.some((s) => s.requires_review)
                        ) {
                          return false;
                        }

                        if (searchQuery.trim().length > 0) {
                          const query = searchQuery.toLowerCase();
                          const matchesName = item.name.toLowerCase().includes(query);
                          const matchesDesc = (item.description || '')
                            .toLowerCase()
                            .includes(query);
                          return matchesName || matchesDesc;
                        }
                        return true;
                      });

                      if (filteredItems.length === 0) return null;

                      return (
                        <div
                          key={catIdx}
                          className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl"
                        >
                          {/* Cabeçalho da Categoria */}
                          <div className="bg-slate-950/80 px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="material-symbols-outlined text-orange-400 text-base">
                                local_pizza
                              </span>
                              <input
                                type="text"
                                value={cat.name}
                                onChange={(e) => {
                                  const targetCat = extractedData.categories[catIdx];
                                  if (targetCat) {
                                    targetCat.name = e.target.value;
                                    setExtractedData({ ...extractedData });
                                  }
                                }}
                                className="bg-transparent font-black text-white text-sm focus:outline-none focus:bg-slate-900 rounded px-1.5 py-0.5 border border-transparent focus:border-slate-700"
                              />
                              <span className="text-[10px] font-bold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                                {filteredItems.length} itens
                              </span>
                            </div>

                            {cat.description && (
                              <span className="text-xs text-slate-400 italic hidden sm:inline truncate max-w-xs">
                                {cat.description}
                              </span>
                            )}
                          </div>

                          {/* Lista de Produtos da Categoria */}
                          <div className="divide-y divide-slate-800/60">
                            {filteredItems.map((prod) => {
                              const originalIdx = cat.items.indexOf(prod);
                              const hasReviewAlert =
                                prod.requires_review ||
                                prod.size_prices?.some((s) => s.requires_review);

                              return (
                                <div
                                  key={originalIdx}
                                  className={`p-4 transition-colors ${
                                    hasReviewAlert
                                      ? 'bg-amber-950/20 border-l-4 border-amber-500'
                                      : 'hover:bg-slate-800/30'
                                  }`}
                                >
                                  {/* Linha Principal do Produto */}
                                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="flex-1 space-y-1.5">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <input
                                          type="text"
                                          value={prod.name}
                                          onChange={(e) =>
                                            updateProductName(catIdx, originalIdx, e.target.value)
                                          }
                                          className="font-extrabold text-white text-sm bg-slate-950/60 border border-slate-800 rounded-lg px-2.5 py-1 focus:outline-none focus:border-orange-500 w-full sm:w-auto min-w-[240px]"
                                        />

                                        <span
                                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                            prod.is_pizza
                                              ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                                              : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                                          }`}
                                        >
                                          {prod.is_pizza ? 'Pizza' : 'Item Avulso'}
                                        </span>

                                        {hasReviewAlert && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-500/50 px-2 py-0.5 text-[10px] font-bold text-amber-400 animate-pulse">
                                            ⚠️ Preço Sugerido (Conferir)
                                          </span>
                                        )}
                                      </div>

                                      {/* Ingredientes / Descrição */}
                                      <textarea
                                        rows={2}
                                        value={prod.description || ''}
                                        onChange={(e) =>
                                          updateProductDescription(
                                            catIdx,
                                            originalIdx,
                                            e.target.value,
                                          )
                                        }
                                        placeholder="Ingredientes / Descrição da receita..."
                                        className="w-full text-xs text-slate-300 bg-slate-950/40 border border-slate-800/80 rounded-lg p-2 focus:outline-none focus:border-orange-500 resize-none font-sans"
                                      />

                                      {/* Motivo do Requerimento de Revisão */}
                                      {hasReviewAlert && prod.review_reason && (
                                        <div className="text-[11px] text-amber-300 bg-amber-950/40 rounded-lg px-2.5 py-1 border border-amber-500/30 flex items-center justify-between gap-2">
                                          <span>
                                            <strong>Motivo da IA:</strong> {prod.review_reason}
                                          </span>
                                          <button
                                            onClick={() =>
                                              approveProductReview(catIdx, originalIdx)
                                            }
                                            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors"
                                          >
                                            Confirmar e Aprovar
                                          </button>
                                        </div>
                                      )}
                                    </div>

                                    {/* Preços e Ações */}
                                    <div className="flex flex-col items-end gap-2 sm:min-w-[180px]">
                                      {/* Preços por Tamanho para Pizzas */}
                                      {prod.is_pizza &&
                                      prod.size_prices &&
                                      prod.size_prices.length > 0 ? (
                                        <div className="w-full space-y-1">
                                          <span className="text-[10px] font-bold text-slate-400 block text-right uppercase">
                                            Preços por Tamanho:
                                          </span>
                                          <div className="grid grid-cols-2 gap-1.5">
                                            {prod.size_prices.map((sp, spIdx) => (
                                              <div
                                                key={spIdx}
                                                className={`rounded bg-slate-950 border px-1.5 py-0.5 flex items-center justify-between gap-1 text-[11px] ${
                                                  sp.requires_review
                                                    ? 'border-amber-500/60 bg-amber-950/30'
                                                    : 'border-slate-800'
                                                }`}
                                              >
                                                <span className="text-slate-400 font-bold truncate">
                                                  {sp.size_name}:
                                                </span>
                                                <input
                                                  type="number"
                                                  step="0.50"
                                                  value={sp.price}
                                                  onChange={(e) =>
                                                    updateProductSizePrice(
                                                      catIdx,
                                                      originalIdx,
                                                      spIdx,
                                                      e.target.value,
                                                    )
                                                  }
                                                  className="w-12 bg-transparent text-right font-mono font-bold text-amber-400 focus:outline-none"
                                                />
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      ) : (
                                        /* Preço Único para Não-Pizzas */
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-xs text-slate-400 font-bold">
                                            R$
                                          </span>
                                          <input
                                            type="number"
                                            step="0.50"
                                            value={prod.price ?? 0}
                                            onChange={(e) =>
                                              updateProductSinglePrice(
                                                catIdx,
                                                originalIdx,
                                                e.target.value,
                                              )
                                            }
                                            className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-emerald-400 text-right focus:outline-none focus:border-orange-500"
                                          />
                                        </div>
                                      )}

                                      <div className="flex items-center gap-2 mt-1">
                                        <button
                                          onClick={() => deleteProduct(catIdx, originalIdx)}
                                          className="text-slate-500 hover:text-rose-400 text-[11px] font-bold transition-colors"
                                          title="Excluir este sabor"
                                        >
                                          Excluir
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
