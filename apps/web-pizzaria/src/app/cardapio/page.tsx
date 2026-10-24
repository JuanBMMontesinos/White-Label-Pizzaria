'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { OperationalNav } from '../../components/OperationalNav';
import {
  fetchStockMenuItems,
  fetchMenuCategories,
  toggleItemAvailability,
  createProduct,
  updateProduct,
  deleteProduct,
  type StockMenuItem,
  type MenuCategory,
} from '../../lib/menu-service';
import { useTenantSession } from '../../components/providers/TenantSessionProvider';
import { isRouteAllowedForRole } from '../../lib/rbac';
import { ProductFormModal } from '../../components/cardapio/ProductFormModal';
import { ProductDetailsModal } from '../../components/cardapio/ProductDetailsModal';
import { DeleteProductModal } from '../../components/cardapio/DeleteProductModal';
import { PizzaSizesModal } from '../../components/cardapio/PizzaSizesModal';
import { PizzaCrustsModal } from '../../components/cardapio/PizzaCrustsModal';
import { CategoriesModal } from '../../components/cardapio/CategoriesModal';

function getCategoryFallback(item: StockMenuItem) {
  const cat = `${item.categoryLabel} ${item.category}`.toLowerCase();
  if (item.type === 'crust' || cat.includes('borda')) {
    return {
      icon: 'bakery_dining',
      label: 'Borda Recheada',
      bg: 'from-amber-950/70 to-slate-950 text-amber-400',
    };
  }
  if (item.type === 'size' || cat.includes('tamanho')) {
    return {
      icon: 'straighten',
      label: 'Tamanho de Massa',
      bg: 'from-blue-950/70 to-slate-950 text-blue-400',
    };
  }
  if (cat.includes('bebida') || cat.includes('refrigerante')) {
    return {
      icon: 'local_bar',
      label: 'Bebida',
      bg: 'from-cyan-950/70 to-slate-950 text-cyan-400',
    };
  }
  if (cat.includes('doce') || cat.includes('sobremesa')) {
    return {
      icon: 'cake',
      label: 'Doce / Sobremesa',
      bg: 'from-pink-950/70 to-slate-950 text-pink-400',
    };
  }
  if (cat.includes('entrada') || cat.includes('porcao') || cat.includes('porção')) {
    return {
      icon: 'tapas',
      label: 'Entrada',
      bg: 'from-emerald-950/70 to-slate-950 text-emerald-400',
    };
  }
  return {
    icon: 'local_pizza',
    label: 'Pizza',
    bg: 'from-orange-950/70 to-slate-950 text-orange-400',
  };
}

export default function CardapioDashboardPage() {
  const { tenant, user } = useTenantSession();
  const tenantId = tenant.id;
  const canImportWithAi = isRouteAllowedForRole(
    '/cardapio/importar-ia',
    user?.role || 'tenant_admin',
  );

  const [items, setItems] = useState<StockMenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters, search & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [salesFilter, setSalesFilter] = useState<'all' | 'never_sold' | 'has_sales'>('all');
  const [sortBy, setSortBy] = useState<'name_asc' | 'price_asc' | 'price_desc' | 'recent'>(
    'name_asc',
  );
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StockMenuItem | null>(null);

  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [detailsProduct, setDetailsProduct] = useState<StockMenuItem | null>(null);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<StockMenuItem | null>(null);

  const [isSizesModalOpen, setIsSizesModalOpen] = useState(false);
  const [selectedSizeIdForEdit, setSelectedSizeIdForEdit] = useState<string | null>(null);

  const [isCrustsModalOpen, setIsCrustsModalOpen] = useState(false);
  const [selectedCrustIdForEdit, setSelectedCrustIdForEdit] = useState<string | null>(null);

  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [fetchedItems, fetchedCategories] = await Promise.all([
        fetchStockMenuItems(tenantId),
        fetchMenuCategories(tenantId),
      ]);
      setItems(fetchedItems);
      setCategories(fetchedCategories);
    } catch (err) {
      console.error('[Cardapio Page] Erro ao carregar dados:', err);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, statusFilter, salesFilter, sortBy, itemsPerPage]);

  // Metrics
  const activeCount = useMemo(() => items.filter((i) => i.active).length, [items]);
  const pausedCount = useMemo(() => items.filter((i) => !i.active).length, [items]);
  const neverSoldCount = useMemo(
    () => items.filter((i) => (i.salesCount || 0) === 0).length,
    [items],
  );

  const pizzaSizes = useMemo(() => {
    const list = items
      .filter((it) => it.type === 'size')
      .map((it) => {
        const sliceMatch = it.name.match(/\((\d+)\s*fatias\)/);
        const rawSlices = sliceMatch?.[1];
        const slices = rawSlices ? parseInt(rawSlices, 10) : 8;
        const cleanName = it.name
          .replace(/^Tamanho:\s*/i, '')
          .replace(/\s*\(\d+\s*fatias\)$/i, '')
          .trim();
        return {
          id: it.id,
          name: cleanName,
          slices,
          maxFlavors: 2,
          basePrice: it.price ?? 42.0,
          active: it.active,
        };
      });
    return list.length > 0 ? list : undefined;
  }, [items]);

  const crustsCount = useMemo(() => items.filter((i) => i.type === 'crust').length, [items]);

  // Filtering
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const nameMatch = item.name.toLowerCase().includes(q);
        const descMatch = (item.description || '').toLowerCase().includes(q);
        const catMatch = item.categoryLabel.toLowerCase().includes(q);
        if (!nameMatch && !descMatch && !catMatch) return false;
      }

      // 2. Category
      if (selectedCategory !== 'all') {
        if (selectedCategory === 'crust') {
          if (item.type !== 'crust' && !item.categoryLabel.toLowerCase().includes('borda')) {
            return false;
          }
        } else if (selectedCategory === 'size') {
          if (item.type !== 'size' && !item.categoryLabel.toLowerCase().includes('tamanho')) {
            return false;
          }
        } else {
          const matchId = item.categoryId === selectedCategory;
          const matchLabel = item.categoryLabel.toLowerCase() === selectedCategory.toLowerCase();
          const matchCategory = item.category.toLowerCase() === selectedCategory.toLowerCase();
          if (!matchId && !matchLabel && !matchCategory) return false;
        }
      }

      // 3. Status
      if (statusFilter === 'active' && !item.active) return false;
      if (statusFilter === 'paused' && item.active) return false;

      // 4. Sales History
      const sales = item.salesCount || 0;
      if (salesFilter === 'never_sold' && sales > 0) return false;
      if (salesFilter === 'has_sales' && sales === 0) return false;

      return true;
    });
  }, [items, searchQuery, selectedCategory, statusFilter, salesFilter]);

  // Sorting
  const sortedItems = useMemo(() => {
    const list = [...filteredItems];
    switch (sortBy) {
      case 'price_asc':
        return list.sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
      case 'price_desc':
        return list.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
      case 'recent':
        return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      case 'name_asc':
      default:
        return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
  }, [filteredItems, sortBy]);

  // Pagination Slice
  const totalPages = Math.max(1, Math.ceil(sortedItems.length / itemsPerPage));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedItems.slice(start, start + itemsPerPage);
  }, [sortedItems, currentPage, itemsPerPage]);

  // Handlers
  const handleOpenCreateModal = () => {
    setEditingProduct(null);
    setIsFormOpen(true);
  };

  const handleOpenEditModal = (product: StockMenuItem) => {
    if (product.type === 'size') {
      setSelectedSizeIdForEdit(product.id);
      setIsSizesModalOpen(true);
      return;
    }
    if (product.type === 'crust') {
      setSelectedCrustIdForEdit(product.id);
      setIsCrustsModalOpen(true);
      return;
    }
    setEditingProduct(product);
    setIsFormOpen(true);
  };

  const handleOpenDetailsModal = (product: StockMenuItem) => {
    setDetailsProduct(product);
    setIsDetailsOpen(true);
  };

  const handleOpenDeleteModal = (product: StockMenuItem) => {
    const sales = product.salesCount || 0;
    if (sales > 0 || product.canDelete === false) {
      setToast({
        type: 'error',
        text: `O produto "${product.name}" não pode ser excluído pois possui ${sales} venda(s) registrada(s). Pause o item para removê-lo do cardápio.`,
      });
      return;
    }
    setDeletingProduct(product);
    setIsDeleteOpen(true);
  };

  const handleSaveProduct = async (productData: {
    id?: string;
    name: string;
    categoryId?: string;
    categoryName?: string;
    description?: string;
    imageUrl?: string;
    basePrice: number;
    isPizza: boolean;
    active: boolean;
  }): Promise<boolean> => {
    if (productData.id) {
      // Update
      const res = await updateProduct(tenantId, productData.id, {
        name: productData.name,
        categoryId: productData.categoryId,
        categoryName: productData.categoryName,
        description: productData.description,
        imageUrl: productData.imageUrl,
        basePrice: productData.basePrice,
        isPizza: productData.isPizza,
        active: productData.active,
      });

      if (res.success && res.product) {
        setItems((prev) => prev.map((it) => (it.id === productData.id ? res.product! : it)));
        setToast({
          type: 'success',
          text: `Produto "${productData.name}" atualizado com sucesso!`,
        });
        return true;
      }
      setToast({ type: 'error', text: res.error || 'Erro ao atualizar produto.' });
      return false;
    }

    // Create
    const res = await createProduct(tenantId, {
      name: productData.name,
      categoryId: productData.categoryId,
      categoryName: productData.categoryName,
      description: productData.description,
      imageUrl: productData.imageUrl,
      basePrice: productData.basePrice,
      isPizza: productData.isPizza,
      active: productData.active,
    });

    if (res.success && res.product) {
      setItems((prev) => [res.product!, ...prev]);
      setToast({ type: 'success', text: `Produto "${productData.name}" criado com sucesso!` });
      return true;
    }
    setToast({ type: 'error', text: res.error || 'Erro ao cadastrar produto.' });
    return false;
  };

  const handleToggleStatus = async (item: StockMenuItem) => {
    const newActive = !item.active;
    const res = await toggleItemAvailability(tenantId, item.id, item.type, newActive);
    if (res.success) {
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, active: newActive } : it)));
      if (detailsProduct && detailsProduct.id === item.id) {
        setDetailsProduct((prev) => (prev ? { ...prev, active: newActive } : null));
      }
      setToast({
        type: 'success',
        text: `Item "${item.name}" ${newActive ? 'reativado' : 'pausado no estoque'} com sucesso!`,
      });
    }
  };

  const handleConfirmDelete = async (productId: string): Promise<boolean> => {
    const res = await deleteProduct(tenantId, productId);
    if (res.success) {
      setItems((prev) => prev.filter((it) => it.id !== productId));
      if (detailsProduct?.id === productId) setIsDetailsOpen(false);
      setToast({ type: 'success', text: 'Produto excluído permanentemente com sucesso!' });
      return true;
    }
    setToast({ type: 'error', text: res.error || 'Falha ao excluir produto.' });
    return false;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      <OperationalNav currentTenantId={tenantId} />

      {/* Floating Notification Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-3 text-xs font-bold transition-all animate-in slide-in-from-bottom-5 duration-200 ${
            toast.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
              : 'bg-rose-950/90 border-rose-500/50 text-rose-200'
          }`}
        >
          <span className="material-symbols-outlined text-lg">
            {toast.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 hover:opacity-75 transition-opacity"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Header & Quick Action Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <span>📋</span> Gestão de Cardápio & Produtos
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-bold text-emerald-400">
                {activeCount} Ativos
              </span>
              {pausedCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 border border-rose-500/40 px-2.5 py-0.5 text-xs font-bold text-rose-400">
                  {pausedCount} Esgotados
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-xs font-bold text-slate-300">
                {items.length} Total
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Gerencie catálogo, preços, receitas e fotos por IA com controle de integridade de
              vendas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Main Action: + Novo Produto */}
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs shadow-md shadow-orange-950/40 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">add_circle</span>
              <span>+ Novo Produto</span>
            </button>

            {/* Action: Tamanhos de Pizza */}
            <button
              type="button"
              onClick={() => {
                setSelectedSizeIdForEdit(null);
                setIsSizesModalOpen(true);
              }}
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-extrabold px-3.5 py-2.5 rounded-xl text-xs transition-all cursor-pointer"
              title="Gerenciar diâmetros, fatias, limites de sabores e preços base"
            >
              <span className="material-symbols-outlined text-base text-orange-400">
                straighten
              </span>
              <span>Tamanhos ({pizzaSizes?.length ?? 0})</span>
            </button>

            {/* Action: Bordas Recheadas */}
            <button
              type="button"
              onClick={() => {
                setSelectedCrustIdForEdit(null);
                setIsCrustsModalOpen(true);
              }}
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-extrabold px-3.5 py-2.5 rounded-xl text-xs transition-all cursor-pointer"
              title="Gerenciar opções de massa e bordas recheadas"
            >
              <span className="material-symbols-outlined text-base text-amber-400">
                bakery_dining
              </span>
              <span>Bordas ({crustsCount})</span>
            </button>

            {/* Action: Categorias de Cardápio */}
            <button
              type="button"
              onClick={() => setIsCategoriesModalOpen(true)}
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-extrabold px-3.5 py-2.5 rounded-xl text-xs transition-all cursor-pointer"
              title="Gerenciar seções e categorias de produtos do cardápio"
            >
              <span className="material-symbols-outlined text-base text-yellow-400">category</span>
              <span>Categorias ({categories.length})</span>
            </button>

            {canImportWithAi && (
              <Link
                href="/cardapio/importar-ia"
                className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-extrabold px-3.5 py-2.5 rounded-xl text-xs transition-all"
              >
                <span className="material-symbols-outlined text-base text-amber-400">
                  auto_awesome
                </span>
                <span>Importar Foto (IA)</span>
              </Link>
            )}

            <Link
              href="/cardapio/disponibilidade"
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-extrabold px-3.5 py-2.5 rounded-xl text-xs transition-all"
            >
              <span className="material-symbols-outlined text-base text-rose-400">
                pause_circle
              </span>
              <span>Pausar Esgotados</span>
            </Link>
          </div>
        </div>

        {/* Featured Callout Banner for Fast Stock Pause */}
        <div className="rounded-2xl bg-gradient-to-r from-orange-950/50 via-slate-900 to-amber-950/40 border border-orange-500/40 p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 shrink-0">
              <span className="material-symbols-outlined text-2xl">flash_on</span>
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Acabou um ingrediente no meio da noite?
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Use a tela de pausa rápida para remover produtos do cardápio dos clientes web e
                mobile instantaneamente.
              </p>
            </div>
          </div>

          <Link
            href="/cardapio/disponibilidade"
            className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-black font-extrabold px-4 py-2 rounded-xl text-xs whitespace-nowrap transition-colors"
          >
            <span>Acessar Pausa de Cardápio</span>
            <span className="material-symbols-outlined text-sm">arrow_forward</span>
          </Link>
        </div>

        {/* Interactive Filters & Search Toolbar */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-4 shadow-md">
          {/* Top Row: Search and View Mode Switcher */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-slate-500 text-lg">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar por nome do produto, ingredientes ou categoria..."
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white text-xs transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              )}
            </div>

            {/* View Mode Toggle (Cards vs Table) */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewMode === 'cards'
                    ? 'bg-orange-500 text-black shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Visualização em Grade de Cards Gourmet"
              >
                <span className="material-symbols-outlined text-base">grid_view</span>
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewMode === 'table'
                    ? 'bg-orange-500 text-black shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Visualização em Tabela Operacional"
              >
                <span className="material-symbols-outlined text-base">table_rows</span>
                <span>Tabela</span>
              </button>
            </div>
          </div>

          {/* Bottom Row: Dynamic Filter Selectors */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {/* Category Filter */}
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Categoria
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-orange-500"
              >
                <option value="all">Todas as Categorias</option>
                <optgroup label="Categorias de Cardápio">
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Opções e Configurações">
                  <option value="crust">Bordas Recheadas</option>
                  <option value="size">Tamanhos de Massa</option>
                </optgroup>
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Disponibilidade
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'paused')}
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-orange-500"
              >
                <option value="all">Todos os Status</option>
                <option value="active">Apenas Ativos</option>
                <option value="paused">Apenas Esgotados</option>
              </select>
            </div>

            {/* Sales History Filter (Strict Business Rule) */}
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Histórico de Vendas
              </label>
              <select
                value={salesFilter}
                onChange={(e) =>
                  setSalesFilter(e.target.value as 'all' | 'never_sold' | 'has_sales')
                }
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-orange-500"
              >
                <option value="all">Todos os Itens</option>
                <option value="never_sold">✨ Nunca Vendidos (Excluíveis: {neverSoldCount})</option>
                <option value="has_sales">🔥 Já Vendidos (Protegidos)</option>
              </select>
            </div>

            {/* Sort Selector */}
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Ordenar Por
              </label>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'name_asc' | 'price_asc' | 'price_desc' | 'recent')
                }
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-orange-500"
              >
                <option value="name_asc">Nome (A - Z)</option>
                <option value="price_asc">Menor Preço</option>
                <option value="price_desc">Maior Preço</option>
                <option value="recent">Adicionados Recentemente</option>
              </select>
            </div>
          </div>

          {/* Results Summary & Clear Action */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
            <span>
              Exibindo <strong>{paginatedItems.length}</strong> de{' '}
              <strong>{filteredItems.length}</strong> produtos
              {filteredItems.length !== items.length && ` (filtrados de ${items.length} no total)`}
            </span>

            {(searchQuery ||
              selectedCategory !== 'all' ||
              statusFilter !== 'all' ||
              salesFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setStatusFilter('all');
                  setSalesFilter('all');
                }}
                className="text-orange-400 hover:text-orange-300 font-bold underline underline-offset-2"
              >
                Limpar todos os filtros
              </button>
            )}
          </div>
        </div>

        {/* Content Section: Cards or Table */}
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-500 space-y-3">
            <span className="material-symbols-outlined text-4xl animate-spin text-orange-500">
              progress_activity
            </span>
            <p className="text-xs font-bold">
              Carregando catálogo e calculando histórico de vendas...
            </p>
          </div>
        ) : paginatedItems.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-slate-800 rounded-3xl bg-slate-900/30 space-y-3 p-6">
            <span className="material-symbols-outlined text-5xl text-slate-600">search_off</span>
            <h3 className="text-base font-extrabold text-white">Nenhum produto encontrado</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Nenhum item do cardápio corresponde aos filtros atuais. Tente ajustar a busca ou
              cadastre um novo produto.
            </p>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-black font-extrabold px-4 py-2 rounded-xl text-xs transition-colors"
            >
              <span className="material-symbols-outlined text-base">add</span>
              Cadastrar Primeiro Produto
            </button>
          </div>
        ) : viewMode === 'cards' ? (
          /* Cards Grid Mode */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedItems.map((item) => {
              const sales = item.salesCount || 0;
              const canDel = item.canDelete ?? sales === 0;

              return (
                <div
                  key={item.id}
                  className={`rounded-3xl border overflow-hidden bg-slate-900/90 shadow-md transition-all hover:border-slate-700 flex flex-col justify-between ${
                    item.active ? 'border-slate-800' : 'border-rose-900/60 bg-rose-950/10'
                  }`}
                >
                  {/* Card Image Banner */}
                  <div className="relative h-44 w-full bg-slate-950 overflow-hidden group">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      (() => {
                        const fallback = getCategoryFallback(item);
                        return (
                          <div
                            className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr ${fallback.bg}`}
                          >
                            <span className="material-symbols-outlined text-4xl">
                              {fallback.icon}
                            </span>
                            <span className="text-[10px] font-extrabold mt-1 tracking-wider uppercase opacity-90">
                              {fallback.label}
                            </span>
                          </div>
                        );
                      })()
                    )}

                    {/* Category & Status Overlay Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                      <span className="text-[10px] uppercase font-extrabold px-2.5 py-0.5 rounded-full bg-slate-950/90 text-amber-400 border border-amber-500/30 backdrop-blur-md">
                        {item.categoryLabel}
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full backdrop-blur-md border ${
                          item.active
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {item.active ? 'Ativo' : 'Esgotado'}
                      </span>
                    </div>

                    {/* Sales Tag in bottom right of image */}
                    <div className="absolute bottom-2 right-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-lg backdrop-blur-md border ${
                          sales > 0
                            ? 'bg-orange-950/80 text-orange-300 border-orange-500/30'
                            : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30'
                        }`}
                      >
                        {sales > 0 ? `🔥 ${sales} vendidos` : '✨ Nunca vendido'}
                      </span>
                    </div>
                  </div>

                  {/* Card Content Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-black text-white text-base line-clamp-1">{item.name}</h3>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[32px]">
                        {item.description || 'Sem descrição informada.'}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">
                          Preço
                        </span>
                        <span className="font-mono font-black text-amber-400 text-sm">
                          {item.price
                            ? `R$ ${item.price.toFixed(2).replace('.', ',')}`
                            : 'Sob consulta'}
                        </span>
                      </div>

                      {/* Fast Toggle Availability */}
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(item)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors ${
                          item.active
                            ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                            : 'border-emerald-500/40 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                        }`}
                      >
                        {item.active ? 'Pausar' : 'Reativar'}
                      </button>
                    </div>
                  </div>

                  {/* Card Footer Actions (Details, Edit, Delete) */}
                  <div className="px-4 py-3 bg-slate-950/60 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleOpenDetailsModal(item)}
                      className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
                      title="Ver Ficha Completa do Produto"
                    >
                      <span className="material-symbols-outlined text-base">visibility</span>
                      <span>Detalhes</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(item)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-orange-400 hover:bg-slate-800 transition-colors"
                        title="Editar Produto"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>

                      {canDel ? (
                        <button
                          type="button"
                          onClick={() => handleOpenDeleteModal(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Excluir Produto (Nunca vendido)"
                        >
                          <span className="material-symbols-outlined text-base">delete</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="p-1.5 rounded-lg text-slate-600 cursor-not-allowed opacity-50"
                          title="Exclusão bloqueada: este produto já possui vendas no histórico. Use a opção Pausar."
                        >
                          <span className="material-symbols-outlined text-base">lock</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table View Mode */
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 overflow-hidden shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 border-b border-slate-800 uppercase font-extrabold text-[10px] text-slate-400 tracking-wider">
                  <tr>
                    <th scope="col" className="px-4 py-3.5">
                      Item
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Categoria
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Preço
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Vendas
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {paginatedItems.map((item) => {
                    const sales = item.salesCount || 0;
                    const canDel = item.canDelete ?? sales === 0;

                    return (
                      <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shrink-0">
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (() => {
                                  const fallback = getCategoryFallback(item);
                                  return (
                                    <div
                                      className={`w-full h-full flex items-center justify-center bg-gradient-to-tr ${fallback.bg}`}
                                      title={fallback.label}
                                    >
                                      <span className="material-symbols-outlined text-lg">
                                        {fallback.icon}
                                      </span>
                                    </div>
                                  );
                                })()
                              )}
                            </div>
                            <div>
                              <span className="font-extrabold text-white text-xs block">
                                {item.name}
                              </span>
                              <span className="text-[11px] text-slate-400 line-clamp-1 max-w-xs">
                                {item.description || 'Sem descrição'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-lg">
                            {item.categoryLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-white text-xs">
                          {item.price
                            ? `R$ ${item.price.toFixed(2).replace('.', ',')}`
                            : 'Sob consulta'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                              item.active
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            }`}
                          >
                            {item.active ? 'Ativo' : 'Esgotado'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${
                              sales > 0
                                ? 'bg-orange-950/60 text-orange-300 border-orange-500/30'
                                : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            {sales > 0 ? `🔥 ${sales}` : '✨ 0'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDetailsModal(item)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                              title="Visualizar Detalhes"
                            >
                              <span className="material-symbols-outlined text-base">
                                visibility
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(item)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-orange-400 hover:bg-slate-800"
                              title="Editar Produto"
                            >
                              <span className="material-symbols-outlined text-base">edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(item)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                item.active
                                  ? 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/10'
                                  : 'text-emerald-400 hover:bg-emerald-500/10'
                              }`}
                              title={item.active ? 'Pausar no Estoque' : 'Reativar no Cardápio'}
                            >
                              <span className="material-symbols-outlined text-base">
                                {item.active ? 'pause_circle' : 'play_circle'}
                              </span>
                            </button>

                            {canDel ? (
                              <button
                                type="button"
                                onClick={() => handleOpenDeleteModal(item)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                                title="Excluir Produto"
                              >
                                <span className="material-symbols-outlined text-base">delete</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="p-1.5 rounded-lg text-slate-600 cursor-not-allowed opacity-50"
                                title="Não pode ser excluído pois possui histórico de vendas"
                              >
                                <span className="material-symbols-outlined text-base">lock</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination Controls */}
        {sortedItems.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs shadow-md">
            {/* Page Size Selector */}
            <div className="flex items-center gap-2 text-slate-400">
              <span>Itens por página:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="px-2 py-1 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:border-orange-500"
              >
                <option value={6}>6</option>
                <option value={12}>12</option>
                <option value={24}>24</option>
                <option value={48}>48</option>
              </select>
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(1)}
                className="p-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                title="Primeira Página"
              >
                <span className="material-symbols-outlined text-base">first_page</span>
              </button>
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                title="Página Anterior"
              >
                <span className="material-symbols-outlined text-base">chevron_left</span>
              </button>

              <span className="px-3.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-slate-300">
                Página <strong className="text-orange-400">{currentPage}</strong> de {totalPages}
              </span>

              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                title="Próxima Página"
              >
                <span className="material-symbols-outlined text-base">chevron_right</span>
              </button>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(totalPages)}
                className="p-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                title="Última Página"
              >
                <span className="material-symbols-outlined text-base">last_page</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      <ProductFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
        initialData={editingProduct}
        categories={categories}
        pizzaSizes={pizzaSizes}
      />

      <ProductDetailsModal
        isOpen={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false);
          setDetailsProduct(null);
        }}
        product={detailsProduct}
        onEdit={(p) => {
          setEditingProduct(p);
          setIsFormOpen(true);
        }}
        onToggleStatus={handleToggleStatus}
        onDelete={handleOpenDeleteModal}
      />

      <DeleteProductModal
        isOpen={isDeleteOpen}
        onClose={() => {
          setIsDeleteOpen(false);
          setDeletingProduct(null);
        }}
        product={deletingProduct}
        onConfirmDelete={handleConfirmDelete}
      />

      <PizzaSizesModal
        isOpen={isSizesModalOpen}
        onClose={() => {
          setIsSizesModalOpen(false);
          setSelectedSizeIdForEdit(null);
        }}
        tenantId={tenantId}
        onSizesChanged={loadData}
        initialSelectedSizeId={selectedSizeIdForEdit}
      />

      <PizzaCrustsModal
        isOpen={isCrustsModalOpen}
        onClose={() => {
          setIsCrustsModalOpen(false);
          setSelectedCrustIdForEdit(null);
        }}
        tenantId={tenantId}
        onCrustsChanged={loadData}
        initialSelectedCrustId={selectedCrustIdForEdit}
      />

      <CategoriesModal
        isOpen={isCategoriesModalOpen}
        onClose={() => setIsCategoriesModalOpen(false)}
        tenantId={tenantId}
        onCategoriesChanged={loadData}
      />
    </div>
  );
}
