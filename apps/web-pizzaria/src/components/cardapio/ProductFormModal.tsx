'use client';

import { useState, useEffect, useMemo } from 'react';
import type { StockMenuItem, MenuCategory, PizzaSizeItem } from '../../lib/menu-service';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (productData: {
    id?: string;
    name: string;
    categoryId?: string;
    categoryName?: string;
    description?: string;
    imageUrl?: string;
    basePrice: number;
    isPizza: boolean;
    active: boolean;
  }) => Promise<boolean>;
  initialData?: StockMenuItem | null;
  categories: MenuCategory[];
  pizzaSizes?: PizzaSizeItem[];
}

const DEFAULT_PIZZA_SIZES: PizzaSizeItem[] = [
  { id: 'size-broto', name: 'Broto', slices: 4, maxFlavors: 1, basePrice: 42.0, active: true },
  { id: 'size-media', name: 'Média', slices: 6, maxFlavors: 2, basePrice: 54.0, active: true },
  { id: 'size-grande', name: 'Grande', slices: 8, maxFlavors: 2, basePrice: 68.0, active: true },
  { id: 'size-gigante', name: 'Gigante', slices: 12, maxFlavors: 4, basePrice: 79.0, active: true },
  { id: 'size-familia', name: 'Família', slices: 12, maxFlavors: 3, basePrice: 82.0, active: true },
];

export function ProductFormModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  categories,
  pizzaSizes,
}: ProductFormModalProps) {
  const isEditing = Boolean(initialData);

  const availableSizes = useMemo(() => {
    const list = pizzaSizes && pizzaSizes.length > 0 ? pizzaSizes : DEFAULT_PIZZA_SIZES;
    return list.filter((s) => s.active);
  }, [pizzaSizes]);

  const minSizePrice = useMemo(() => {
    return availableSizes.length > 0 ? Math.min(...availableSizes.map((s) => s.basePrice)) : 42.0;
  }, [availableSizes]);

  const minSizeObj = useMemo(() => {
    return availableSizes.find((s) => s.basePrice === minSizePrice) || availableSizes[0];
  }, [availableSizes, minSizePrice]);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [basePrice, setBasePrice] = useState('58.00');
  const [isPizza, setIsPizza] = useState(true);
  const [active, setActive] = useState(true);

  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync state with initialData when opened
  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setCategoryId(initialData.categoryId || '');
      setCustomCategory('');
      setDescription(initialData.description || '');
      setImageUrl(initialData.imageUrl || '');
      const rawPrice = initialData.price !== undefined ? initialData.price : 42.0;
      const effectiveInitialPrice =
        initialData.isPizza && rawPrice < minSizePrice ? minSizePrice : rawPrice;
      setBasePrice(effectiveInitialPrice.toFixed(2));
      setIsPizza(
        initialData.isPizza ??
          (initialData.category === 'pizzas_salgadas' || initialData.category === 'pizzas_doces'),
      );
      setActive(initialData.active ?? true);
    } else {
      setName('');
      setCategoryId(categories[0]?.id ?? '');
      setCustomCategory('');
      setDescription('');
      setImageUrl('');
      setBasePrice(minSizePrice.toFixed(2));
      setIsPizza(true);
      setActive(true);
    }
    setAiNotice(null);
    setErrorMessage(null);
  }, [initialData, categories, isOpen, minSizePrice]);

  const currentNumPrice = useMemo(() => {
    const val = parseFloat(basePrice.replace(',', '.'));
    return isNaN(val) ? 0 : val;
  }, [basePrice]);

  const flavorAdditional = useMemo(() => {
    if (!isPizza) return 0;
    return Math.max(0, Math.round((currentNumPrice - minSizePrice) * 100) / 100);
  }, [isPizza, currentNumPrice, minSizePrice]);

  if (!isOpen) return null;

  const handleGenerateAiImage = async () => {
    if (!name.trim()) {
      setErrorMessage('Digite o nome do produto antes de gerar a imagem com IA.');
      return;
    }

    setIsGeneratingAi(true);
    setAiNotice(null);
    setErrorMessage(null);

    const selectedCategory = categories.find((c) => c.id === categoryId);
    const categoryName =
      customCategory.trim() || selectedCategory?.name || (isPizza ? 'Pizzas' : 'Bebidas');

    try {
      const res = await fetch('/api/v1/ai/generate-product-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: name.trim(),
          categoryName,
          description: description.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Não foi possível gerar a foto gastronômica no momento.');
      }

      setImageUrl(data.imageUrl);
      setAiNotice(data.note || '✨ Foto gastronômica gerada com sucesso pela IA!');
    } catch (err: unknown) {
      setErrorMessage(
        (err as Error)?.message || 'Erro ao comunicar com o gerador de imagem por IA.',
      );
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const processSelectedFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Por favor, selecione um arquivo de imagem válido (PNG, JPG, WEBP, AVIF).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('A imagem deve ter no máximo 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setImageUrl(dataUrl);
        setAiNotice(`📁 Foto "${file.name}" carregada do seu dispositivo com sucesso!`);
        setErrorMessage(null);
      }
    };
    reader.onerror = () => {
      setErrorMessage('Falha ao processar o arquivo de imagem.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage('O nome do produto é obrigatório.');
      return;
    }

    const priceNum = parseFloat(basePrice.replace(',', '.'));
    if (isNaN(priceNum) || priceNum <= 0) {
      setErrorMessage('Informe um preço válido maior que zero (ex: 42.00).');
      return;
    }

    if (isPizza && priceNum < minSizePrice) {
      setErrorMessage(
        `Para pizzas, o preço inicial deve ser no mínimo R$ ${minSizePrice.toFixed(2).replace('.', ',')} (valor do menor tamanho ativo: ${minSizeObj?.name || 'Broto'}).`,
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const selectedCategory = categories.find((c) => c.id === categoryId);
    const categoryName =
      customCategory.trim() ||
      selectedCategory?.name ||
      (isPizza ? 'Pizzas Salgadas' : 'Bebidas & Outros');

    try {
      const success = await onSave({
        id: initialData?.id,
        name: name.trim(),
        categoryId: categoryId || undefined,
        categoryName,
        description: description.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        basePrice: priceNum,
        isPizza,
        active,
      });

      if (success) {
        onClose();
      }
    } catch (err: unknown) {
      setErrorMessage((err as Error)?.message || 'Erro ao salvar o produto.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30">
              <span className="material-symbols-outlined text-2xl">
                {isEditing ? 'edit_note' : 'add_circle'}
              </span>
            </div>
            <div>
              <h2 className="text-lg font-black text-white">
                {isEditing ? 'Editar Produto do Cardápio' : 'Novo Produto no Cardápio'}
              </h2>
              <p className="text-xs text-slate-400">
                {isEditing
                  ? 'Atualize preços, descrições e fotos do item.'
                  : 'Cadastre pizzas artesanais, bebidas ou sobremesas com suporte a IA.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Nome e Preço */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1">
                Nome do Produto <span className="text-orange-400">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Pizza Margherita Verace D.O.C."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white text-sm transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1">
                  {isPizza ? 'Preço Inicial (A partir de)' : 'Preço Unitário'}{' '}
                  <span className="text-orange-400">*</span>
                </label>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs text-slate-500 font-bold">R$</span>
                <input
                  type="text"
                  required
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  placeholder="42,00"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-amber-400 font-mono font-bold text-sm transition-all"
                />
              </div>
              {isPizza && (
                <p className="text-[10px] text-slate-400">
                  Base menor tamanho ({minSizeObj?.name || 'Broto'}):{' '}
                  <strong className="text-orange-400">
                    R$ {minSizePrice.toFixed(2).replace('.', ',')}
                  </strong>
                </p>
              )}
            </div>
          </div>

          {/* Categoria e Tipo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">Categoria do Cardápio</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  if (e.target.value !== 'new') setCustomCategory('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white text-sm transition-all"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
                <option value="new">+ Cadastrar Nova Categoria</option>
              </select>

              {categoryId === 'new' && (
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Digite o nome da nova categoria"
                  className="w-full mt-2 px-3.5 py-2 rounded-xl bg-slate-950 border border-amber-500/50 text-white text-xs"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">Tipo de Item</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsPizza(true)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${
                    isPizza
                      ? 'bg-orange-500/20 border-orange-500 text-orange-400 shadow-sm'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">local_pizza</span>
                  Pizza (Sabor)
                </button>
                <button
                  type="button"
                  onClick={() => setIsPizza(false)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${
                    !isPizza
                      ? 'bg-amber-500/20 border-amber-500 text-amber-400 shadow-sm'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">local_drink</span>
                  Item Unitário
                </button>
              </div>
            </div>
          </div>

          {/* Grade / Simulador de Preços por Tamanho na Vitrine do Cliente */}
          {isPizza && (
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-orange-500/30 space-y-3 shadow-inner">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg text-orange-400">
                    calculate
                  </span>
                  <span className="text-xs font-extrabold text-white">
                    Simulador de Preço por Tamanho no Portal do Cliente
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400">Adicional de Sabor:</span>
                  <span
                    className={`text-[11px] font-black px-2 py-0.5 rounded-lg border ${
                      flavorAdditional > 0
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    }`}
                  >
                    {flavorAdditional > 0
                      ? `+ R$ ${flavorAdditional.toFixed(2).replace('.', ',')}`
                      : 'R$ 0,00 (Padrão)'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                O cliente verá esta pizza como{' '}
                <strong className="text-amber-400">
                  &quot;A partir de R$ {currentNumPrice.toFixed(2).replace('.', ',')}&quot;
                </strong>{' '}
                no cardápio. No modal &quot;Monte sua Pizza&quot;, cada tamanho custará:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {availableSizes.map((size) => {
                  const finalPrice = size.basePrice + flavorAdditional;
                  return (
                    <div
                      key={size.id}
                      className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-center flex flex-col justify-between"
                    >
                      <div>
                        <span className="text-xs font-bold text-slate-200 block truncate">
                          {size.name}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          {size.slices} fatias
                        </span>
                      </div>
                      <div className="mt-2 pt-1 border-t border-slate-800/80">
                        <span className="text-sm font-black text-amber-400 block font-mono">
                          R$ {finalPrice.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Descrição e Ingredientes */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Descrição / Ingredientes</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva a receita, queijos, molhos e detalhes especiais..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white text-sm transition-all"
            />
          </div>

          {/* Seção de Imagem com Upload do Dispositivo, Drag & Drop e Gerador de IA */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <label className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base text-orange-400">
                    photo_camera
                  </span>
                  Imagem do Produto
                </label>
                <p className="text-[11px] text-slate-400">
                  Faça upload do seu dispositivo, arraste um arquivo ou gere com IA.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* Botão de Upload do Dispositivo */}
                <label className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer border border-slate-700 shadow-sm">
                  <span className="material-symbols-outlined text-base text-amber-400">
                    upload_file
                  </span>
                  <span>Fazer Upload</span>
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/webp, image/avif"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                </label>

                {/* Botão de Geração com IA */}
                <button
                  type="button"
                  disabled={isGeneratingAi}
                  onClick={handleGenerateAiImage}
                  className="flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs shadow-md shadow-orange-950/40 transition-all cursor-pointer"
                >
                  {isGeneratingAi ? (
                    <>
                      <span className="material-symbols-outlined text-base animate-spin">
                        progress_activity
                      </span>
                      <span>Gerando...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">auto_awesome</span>
                      <span>Gerar com IA</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {aiNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
                <span className="material-symbols-outlined text-base">check_circle</span>
                <span>{aiNotice}</span>
              </div>
            )}

            {/* Drag & Drop Zone and Preview */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative rounded-2xl border-2 border-dashed p-4 transition-all flex flex-col sm:flex-row items-center gap-4 ${
                isDragging
                  ? 'border-orange-500 bg-orange-500/10'
                  : imageUrl
                    ? 'border-slate-800 bg-slate-950/80'
                    : 'border-slate-800 bg-slate-950/40 hover:border-slate-700'
              }`}
            >
              {imageUrl ? (
                <>
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden border border-slate-700 bg-slate-900 shrink-0 shadow-md">
                    <img
                      src={imageUrl}
                      alt="Preview"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <span className="text-xs font-bold text-emerald-400 flex items-center justify-center sm:justify-start gap-1">
                      <span className="material-symbols-outlined text-sm">verified</span>
                      Foto pronta para salvar
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Você pode trocar a foto a qualquer momento escolhendo outro arquivo, gerando
                      por IA ou colando uma URL.
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                      <label className="text-[11px] font-bold text-orange-400 hover:text-orange-300 cursor-pointer underline underline-offset-2">
                        Trocar arquivo
                        <input
                          type="file"
                          accept="image/png, image/jpeg, image/webp, image/avif"
                          onChange={handleFileInputChange}
                          className="hidden"
                        />
                      </label>
                      <span className="text-slate-600">•</span>
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="text-[11px] font-bold text-rose-400 hover:text-rose-300 underline underline-offset-2"
                      >
                        Remover foto
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="w-full py-4 flex flex-col items-center justify-center text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
                    <span className="material-symbols-outlined text-2xl text-orange-400">
                      cloud_upload
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">
                      Arraste e solte uma imagem do seu prato aqui
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      ou clique no botão <strong>Fazer Upload</strong> acima (PNG, JPG, WEBP até
                      5MB)
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* URL Input (Alternative Option) */}
            <div className="pt-1">
              <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
                Ou cole uma URL externa da imagem
              </label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/photo-..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white text-xs font-mono transition-all"
              />
            </div>
          </div>

          {/* Status Ativo / Pausado */}
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
            <div>
              <span className="text-xs font-extrabold text-white block">
                Disponibilidade no Cardápio
              </span>
              <span className="text-[11px] text-slate-400">
                {active
                  ? 'Item visível para pedidos dos clientes'
                  : 'Item pausado/esgotado no momento'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActive(!active)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                active ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  active ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-800 bg-slate-950/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-extrabold px-5 py-2.5 rounded-xl text-xs shadow-md transition-all cursor-pointer"
          >
            {isSubmitting && (
              <span className="material-symbols-outlined text-base animate-spin">
                progress_activity
              </span>
            )}
            <span>{isEditing ? 'Salvar Alterações' : 'Cadastrar Produto'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
