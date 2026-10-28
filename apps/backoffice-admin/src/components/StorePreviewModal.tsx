'use client';

import { useState, useEffect } from 'react';
import { Modal, Badge, Button, Input } from '@pizzaria/ui';
import { formatCurrency } from '../lib/utils/formatters';
import { getTenantAllUrls } from '../lib/utils/tenant-urls';
import type {
  TenantWithDetails,
  TenantMobileBuildRecord,
  MobilePlatform,
  MobileBuildType,
  MobilePackageFormat,
} from '../lib/data/types';

interface StorePreviewModalProps {
  tenant: TenantWithDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleSecurityBlock: (tenant: TenantWithDetails) => void;
  onUpdateTenantUrls?: (updatedTenant: TenantWithDetails) => void;
}

export function StorePreviewModal({
  tenant,
  isOpen,
  onClose,
  onToggleSecurityBlock,
  onUpdateTenantUrls,
}: StorePreviewModalProps) {
  const [activeTab, setActiveTab] = useState<'web' | 'mobile'>('web');

  // Mobile build configuration form state
  const [appDisplayName, setAppDisplayName] = useState('');
  const [androidPackageId, setAndroidPackageId] = useState('');
  const [appleBundleId, setAppleBundleId] = useState('');
  const [deepLinkHost, setDeepLinkHost] = useState('');
  const [platform, setPlatform] = useState<MobilePlatform>('android');
  const [buildType, setBuildType] = useState<MobileBuildType>('Release');
  const [packageFormat, setPackageFormat] = useState<MobilePackageFormat>('aab');
  const [autoPublish, setAutoPublish] = useState(false);

  // Build execution & history state
  const [builds, setBuilds] = useState<TenantMobileBuildRecord[]>([]);
  const [isBuilding, setIsBuilding] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
    url?: string;
  } | null>(null);

  // Environment & URL state
  const [showAltUrls, setShowAltUrls] = useState(false);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [isEditingUrls, setIsEditingUrls] = useState(false);
  const [customStoreInput, setCustomStoreInput] = useState('');
  const [customAdminInput, setCustomAdminInput] = useState('');
  const [isSavingUrls, setIsSavingUrls] = useState(false);
  const [urlsFeedback, setUrlsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleCopyUrl = (url: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopiedLabel(label);
          setTimeout(() => setCopiedLabel(null), 2500);
        })
        .catch((err) => {
          console.error('Falha ao copiar URL:', err);
        });
    }
  };

  // Initialize form defaults when tenant changes
  useEffect(() => {
    if (!tenant) return;

    setCustomStoreInput(tenant.custom_store_url || '');
    setCustomAdminInput(tenant.custom_admin_url || '');
    setIsEditingUrls(false);
    setUrlsFeedback(null);

    const shortName = tenant.business_name.split(' ')[0] || tenant.slug;
    setAppDisplayName(shortName.slice(0, 12));

    const cleanSlug = tenant.slug.replace(/[^a-zA-Z0-9]/g, '');
    setAndroidPackageId(`br.com.${cleanSlug}.app`);
    setAppleBundleId(`br.com.${cleanSlug}.app`);
    setDeepLinkHost(`${tenant.slug}.vercel.app`);

    // Fetch existing builds for this tenant
    const fetchBuilds = async () => {
      try {
        const res = await fetch(
          `/api/admin/whitelabel/build?tenantSlug=${encodeURIComponent(tenant.slug)}`,
        );
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setBuilds(data.data);
        }
      } catch (err) {
        console.error('Erro ao buscar histórico de compilações mobile:', err);
      }
    };

    fetchBuilds();
  }, [tenant]);

  if (!tenant) return null;

  const handleTriggerBuild = async () => {
    setIsBuilding(true);
    setFeedbackMessage(null);

    try {
      const res = await fetch('/api/admin/whitelabel/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSlug: tenant.slug,
          platform,
          buildType,
          packageFormat,
          autoPublish,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao iniciar compilação.');
      }

      setFeedbackMessage({
        type: 'success',
        text: `Compilação de ${platform.toUpperCase()} (${buildType}) disparada no GitHub Actions!`,
        url: data.data?.workflow_url,
      });

      if (data.data) {
        setBuilds((prev) => [data.data, ...prev]);
      }
    } catch (err) {
      setFeedbackMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao disparar compilação.',
      });
    } finally {
      setIsBuilding(false);
    }
  };

  const handleSaveCustomUrls = async () => {
    setIsSavingUrls(true);
    setUrlsFeedback(null);
    try {
      const res = await fetch(`/api/tenants/${tenant.id}/urls`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_url: customStoreInput.trim() || null,
          admin_url: customAdminInput.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao salvar links customizados.');
      }

      setUrlsFeedback({
        type: 'success',
        text: 'Links do Vercel/Produção atualizados com sucesso!',
      });

      if (onUpdateTenantUrls && data.data) {
        onUpdateTenantUrls(data.data);
      }
      setTimeout(() => {
        setIsEditingUrls(false);
        setUrlsFeedback(null);
      }, 1500);
    } catch (err) {
      setUrlsFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar URLs.',
      });
    } finally {
      setIsSavingUrls(false);
    }
  };

  const handleResetDefaultUrls = async () => {
    setIsSavingUrls(true);
    setUrlsFeedback(null);
    try {
      const res = await fetch(`/api/tenants/${tenant.id}/urls`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_url: null,
          admin_url: null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao restaurar links padrão.');
      }

      setCustomStoreInput('');
      setCustomAdminInput('');
      setUrlsFeedback({
        type: 'success',
        text: 'Links restaurados para o padrão automático do Vercel!',
      });

      if (onUpdateTenantUrls && data.data) {
        onUpdateTenantUrls(data.data);
      }
      setTimeout(() => {
        setIsEditingUrls(false);
        setUrlsFeedback(null);
      }, 1500);
    } catch (err) {
      setUrlsFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao restaurar URLs.',
      });
    } finally {
      setIsSavingUrls(false);
    }
  };

  const urls = getTenantAllUrls(
    tenant.slug,
    undefined,
    tenant.custom_store_url,
    tenant.custom_admin_url,
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl bg-cover bg-center border border-border-light dark:border-border-dark shrink-0"
            style={{ backgroundImage: `url(${tenant.logo_url})` }}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold text-text-main-light dark:text-text-main-dark">
                Identidade White-Label: {tenant.business_name}
              </h3>
              <Badge variant={urls.isLocal ? 'warning' : 'primary'} size="sm">
                {urls.isLocal ? '💻 Localhost' : '🌐 Produção Vercel'}
              </Badge>
              {urls.hasCustomUrls && (
                <Badge variant="info" size="sm">
                  ✏️ Link Personalizado
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono mt-0.5">
              <a
                href={urls.storeUrl}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold"
                title={`Abrir Vitrine de Clientes (${urls.storeUrl})`}
              >
                {urls.storeUrl} ↗
              </a>
              <span className="text-text-sec-light/40 dark:text-text-sec-dark/40">•</span>
              <a
                href={urls.adminUrl}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
                title={`Abrir Painel Admin & KDS (${urls.adminUrl})`}
              >
                {urls.adminUrl} ↗
              </a>
              <button
                type="button"
                onClick={() => {
                  setShowAltUrls(!showAltUrls);
                  if (!showAltUrls) setIsEditingUrls(false);
                }}
                className="text-[11px] font-sans font-semibold text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark underline ml-1 cursor-pointer"
                title="Alternar exibição de URLs de produção e desenvolvimento local"
              >
                {showAltUrls ? 'Ocultar outros links' : 'Outros links ▾'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingUrls(!isEditingUrls);
                  if (!isEditingUrls) setShowAltUrls(false);
                }}
                className="text-[11px] font-sans font-semibold text-brand-primary hover:underline ml-1 cursor-pointer flex items-center gap-0.5"
                title="Editar os links remotos do Vercel/Produção para este restaurante"
              >
                <span>✏️</span>
                <span>{isEditingUrls ? 'Fechar edição' : 'Customizar Links Vercel'}</span>
              </button>
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* URL Customization Editing Panel */}
        {isEditingUrls && (
          <div className="p-4 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-brand-primary/40 dark:border-brand-primary/40 space-y-3 animate-in fade-in duration-150 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-light dark:border-border-dark pb-2">
              <div>
                <h4 className="font-extrabold text-xs text-text-main-light dark:text-text-main-dark flex items-center gap-1.5">
                  <span>⚙️</span> Personalizar Links Remotos do Vercel / Produção
                </h4>
                <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark mt-0.5">
                  No plano gratuito da Vercel, novos subdomínios precisam ser vinculados em{' '}
                  <code className="font-mono bg-black/5 dark:bg-white/10 px-1 py-0.5 rounded">
                    Settings &gt; Domains
                  </code>{' '}
                  ou podem utilizar query param no domínio padrão da Vercel (ex:{' '}
                  <code className="font-mono bg-black/5 dark:bg-white/10 px-1 py-0.5 rounded">
                    ?tenant={tenant.slug}
                  </code>
                  ).
                </p>
              </div>
              {urls.hasCustomUrls && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetDefaultUrls}
                  disabled={isSavingUrls}
                  className="text-[11px] text-rose-600 dark:text-rose-400 hover:text-rose-700 font-bold shrink-0"
                >
                  Restaurar Padrão Vercel
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label="URL da Vitrine de Clientes (Loja Vercel)"
                placeholder={`ex: https://${tenant.slug}.vercel.app ou https://meu-projeto.vercel.app/?tenant=${tenant.slug}`}
                value={customStoreInput}
                onChange={(e) => setCustomStoreInput(e.target.value)}
                helperText="URL direta ou com query param para o cardápio do cliente"
              />
              <Input
                label="URL do Painel Admin & KDS (Gestão Vercel)"
                placeholder={`ex: https://${tenant.slug}-gestao.vercel.app ou https://meu-admin.vercel.app/?tenant=${tenant.slug}`}
                value={customAdminInput}
                onChange={(e) => setCustomAdminInput(e.target.value)}
                helperText="URL direta ou com query param para o painel operacional do lojista"
              />
            </div>

            {urlsFeedback && (
              <div
                className={`p-2.5 rounded-lg text-xs font-medium ${
                  urlsFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                }`}
              >
                {urlsFeedback.text}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsEditingUrls(false)}
                disabled={isSavingUrls}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleSaveCustomUrls}
                disabled={isSavingUrls}
              >
                {isSavingUrls ? 'Salvando...' : '💾 Salvar Links'}
              </Button>
            </div>
          </div>
        )}
        {/* Alternate URLs Collapsible Panel */}
        {showAltUrls && (
          <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in duration-150">
            <div>
              <span className="text-text-sec-light dark:text-text-sec-dark font-medium block">
                {urls.isLocal
                  ? '🌐 Links Públicos de Produção (Vercel):'
                  : '💻 Links de Desenvolvimento Local (:3000 / :3001):'}
              </span>
              <div className="flex flex-wrap items-center gap-2 font-mono mt-1">
                <span className="text-emerald-700 dark:text-emerald-300">
                  Loja: {urls.isLocal ? urls.productionStoreUrl : urls.localStoreUrl}
                </span>
                <span className="text-text-sec-light/40 dark:text-text-sec-dark/40">•</span>
                <span className="text-indigo-700 dark:text-indigo-300">
                  Admin: {urls.isLocal ? urls.productionAdminUrl : urls.localAdminUrl}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  handleCopyUrl(urls.isLocal ? urls.productionStoreUrl : urls.localStoreUrl, 'loja')
                }
                title="Copiar URL alternativa da Loja"
              >
                {copiedLabel === 'loja' ? '✓ Copiado!' : 'Copiar Loja'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  handleCopyUrl(
                    urls.isLocal ? urls.productionAdminUrl : urls.localAdminUrl,
                    'admin',
                  )
                }
                title="Copiar URL alternativa do Admin"
              >
                {copiedLabel === 'admin' ? '✓ Copiado!' : 'Copiar Admin'}
              </Button>
            </div>
          </div>
        )}
        {/* Navigation Tabs: Web Preview vs Mobile Native Apps */}
        <div className="flex border-b border-border-light dark:border-border-dark gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('web')}
            className={`pb-2.5 px-3 text-xs font-bold transition-colors border-b-2 ${
              activeTab === 'web'
                ? 'border-brand-primary text-brand-primary'
                : 'border-transparent text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
            }`}
          >
            🌐 Cardápio Web Live
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mobile')}
            className={`pb-2.5 px-3 text-xs font-bold transition-colors border-b-2 flex items-center gap-1.5 ${
              activeTab === 'mobile'
                ? 'border-brand-primary text-brand-primary'
                : 'border-transparent text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
            }`}
          >
            📱 Aplicativos Mobile Nativos (White-Label)
            <Badge variant="primary" size="sm">
              CI/CD
            </Badge>
          </button>
        </div>

        {/* TAB 1: WEB LIVE PREVIEW */}
        {activeTab === 'web' && (
          <div className="space-y-5">
            {/* Brand Specs Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark">
                <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block">
                  Status Atual
                </span>
                <div className="mt-1">
                  <Badge variant={tenant.active ? 'success' : 'error'} size="sm" dot>
                    {tenant.active ? 'Cardápio Ativo' : 'Cardápio Desativado'}
                  </Badge>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark">
                <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block">
                  Cor Primária
                </span>
                <div className="flex items-center gap-2 mt-1 font-mono font-bold">
                  <span
                    className="w-4 h-4 rounded-full border border-black/20"
                    style={{ backgroundColor: tenant.primary_color }}
                  />
                  {tenant.primary_color}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark">
                <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block">
                  Cor Secundária
                </span>
                <div className="flex items-center gap-2 mt-1 font-mono font-bold">
                  <span
                    className="w-4 h-4 rounded-full border border-black/20"
                    style={{ backgroundColor: tenant.secondary_color }}
                  />
                  {tenant.secondary_color}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark">
                <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block">
                  Faturamento Acumulado
                </span>
                <span className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark block mt-0.5">
                  {formatCurrency(tenant.accumulated_gmv)}
                </span>
              </div>
            </div>

            {/* Live Cardápio Mockup Frame */}
            <div className="rounded-2xl border border-neutral-700 overflow-hidden shadow-xl bg-neutral-950 text-white">
              {/* Header */}
              <div
                className="p-4 text-white flex items-center justify-between"
                style={{ backgroundColor: tenant.primary_color }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full bg-cover bg-center border-2 border-white/60 shadow-md"
                    style={{ backgroundImage: `url(${tenant.logo_url})` }}
                  />
                  <div>
                    <h4 className="font-extrabold text-base tracking-tight">
                      {tenant.business_name}
                    </h4>
                    <p className="text-[11px] opacity-90 font-medium">
                      Autêntica Pizza Artesanal & Forno a Lenha
                    </p>
                  </div>
                </div>
                <span className="text-xs bg-black/30 px-3 py-1 rounded-full font-extrabold">
                  {tenant.active ? '🟢 Aberto para Pedidos' : '🔴 Loja Suspensa'}
                </span>
              </div>

              {/* Subheader Banner */}
              <div
                className="py-1.5 px-4 text-xs font-semibold text-center text-white"
                style={{ backgroundColor: tenant.secondary_color }}
              >
                Taxa de entrega base: R$ 7,50 • Entrega expressa em até 40 min
              </div>

              {/* Cardápio Preview Content */}
              <div className="p-4 space-y-3 bg-neutral-900">
                {!tenant.active && (
                  <div className="p-4 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-center text-xs">
                    <span className="text-base font-bold block mb-1">
                      🚫 Cardápio Temporariamente Indisponível
                    </span>
                    Esta instância foi suspensa por inadimplência pelo administrador da plataforma.
                  </div>
                )}

                <div className="p-3 rounded-xl bg-neutral-800 border border-neutral-700/60 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-sm text-white">
                      Pizza Margherita Verace D.O.C.
                    </div>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Molho de tomate San Marzano, mozzarella di bufala campana, manjericão fresco e
                      azeite extravirgem.
                    </p>
                    <div className="text-amber-400 font-extrabold text-sm mt-1">R$ 68,00</div>
                  </div>
                  <button
                    type="button"
                    className="px-4 py-2 rounded-xl text-xs font-extrabold text-white shrink-0 shadow-md"
                    style={{ backgroundColor: tenant.primary_color }}
                    disabled={!tenant.active}
                  >
                    + Adicionar
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-neutral-800 border border-neutral-700/60 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-sm text-white">Pizza Diavola Piccante</div>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Salame piccante artesanal, queijo mozzarella, peperoncino calabrese e orégano
                      fresco.
                    </p>
                    <div className="text-amber-400 font-extrabold text-sm mt-1">R$ 74,00</div>
                  </div>
                  <button
                    type="button"
                    className="px-4 py-2 rounded-xl text-xs font-extrabold text-white shrink-0 shadow-md"
                    style={{ backgroundColor: tenant.primary_color }}
                    disabled={!tenant.active}
                  >
                    + Adicionar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: NATIVE MOBILE WHITE-LABEL */}
        {activeTab === 'mobile' && (
          <div className="space-y-5">
            {/* App Icon & Visual Specs Card */}
            <div className="p-4 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark flex flex-col sm:flex-row items-center gap-4">
              <div className="relative group shrink-0">
                <div
                  className="w-16 h-16 rounded-2xl bg-cover bg-center border-2 border-white/60 shadow-lg flex items-center justify-center overflow-hidden"
                  style={{
                    backgroundColor: tenant.primary_color,
                    backgroundImage: `url(${tenant.logo_url})`,
                  }}
                />
                <span className="text-[10px] text-center block mt-1 font-bold text-text-main-light dark:text-text-main-dark max-w-[70px] truncate">
                  {appDisplayName || 'App'}
                </span>
              </div>

              <div className="space-y-1 text-center sm:text-left flex-1">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h4 className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
                    Aplicativo Nativo Dedicado
                  </h4>
                  <Badge variant="success" size="sm">
                    Modo White-Label Ativo
                  </Badge>
                </div>
                <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                  Compilação dedicada com ícone próprio na tela de início, paleta canônica (
                  <span className="font-mono font-bold" style={{ color: tenant.primary_color }}>
                    {tenant.primary_color}
                  </span>
                  ) e isolamento total nas lojas Google Play e Apple App Store.
                </p>
              </div>
            </div>

            {/* Mobile Metadata Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label
                  htmlFor="app-display-name-input"
                  className="font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                >
                  Nome no Ícone (Home Screen)
                  <span className="text-text-sec-light dark:text-text-sec-dark font-normal ml-1">
                    ({appDisplayName.length}/12 chars)
                  </span>
                </label>
                <input
                  id="app-display-name-input"
                  type="text"
                  maxLength={12}
                  value={appDisplayName}
                  onChange={(e) => setAppDisplayName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-text-main-light dark:text-text-main-dark text-xs focus:outline-none focus:ring-1 focus:ring-brand-primary"
                  placeholder="Ex: Forneria"
                />
              </div>

              <div>
                <label
                  htmlFor="deep-link-host-input"
                  className="font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                >
                  Domínio de Deep Link / Universal Link
                </label>
                <input
                  id="deep-link-host-input"
                  type="text"
                  value={deepLinkHost}
                  onChange={(e) => setDeepLinkHost(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-text-main-light dark:text-text-main-dark font-mono text-xs focus:outline-none focus:ring-1 focus:ring-brand-primary"
                  placeholder="ex: forneria-napoletana.vercel.app"
                />
              </div>

              <div>
                <label
                  htmlFor="android-package-id-input"
                  className="font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                >
                  Android Application ID
                </label>
                <input
                  id="android-package-id-input"
                  type="text"
                  value={androidPackageId}
                  onChange={(e) => setAndroidPackageId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-text-main-light dark:text-text-main-dark font-mono text-xs focus:outline-none focus:ring-1 focus:ring-brand-primary"
                  placeholder="br.com.fornerianapoletana.app"
                />
              </div>

              <div>
                <label
                  htmlFor="apple-bundle-id-input"
                  className="font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                >
                  iOS Bundle Identifier
                </label>
                <input
                  id="apple-bundle-id-input"
                  type="text"
                  value={appleBundleId}
                  onChange={(e) => setAppleBundleId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-text-main-light dark:text-text-main-dark font-mono text-xs focus:outline-none focus:ring-1 focus:ring-brand-primary"
                  placeholder="br.com.fornerianapoletana.app"
                />
              </div>
            </div>

            {/* Build & CI/CD Action Controls */}
            <div className="p-4 rounded-xl border border-brand-primary/30 bg-brand-primary/5 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
                    Disparo de Compilação & Automação CI/CD
                  </h4>
                  <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-0.5">
                    Gera pacotes assinados em ambiente isolado via Fastlane e GitHub Actions.
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="md"
                  onClick={handleTriggerBuild}
                  disabled={isBuilding}
                  className="font-extrabold shrink-0 shadow-md"
                >
                  {isBuilding ? '⏳ Disparando Build...' : '🚀 Gerar Compilação dos Aplicativos'}
                </Button>
              </div>

              {/* Build Options Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-brand-primary/20">
                <div>
                  <label
                    htmlFor="select-platform-mobile"
                    className="font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                  >
                    Plataforma
                  </label>
                  <select
                    id="select-platform-mobile"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as MobilePlatform)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-xs"
                  >
                    <option value="android">Android (Google Play)</option>
                    <option value="ios">iOS (App Store / TestFlight)</option>
                    <option value="both">Ambas (Android + iOS)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="select-format-mobile"
                    className="font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                  >
                    Formato Android
                  </label>
                  <select
                    id="select-format-mobile"
                    value={packageFormat}
                    onChange={(e) => setPackageFormat(e.target.value as MobilePackageFormat)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-xs"
                  >
                    <option value="aab">.aab (Google Play Bundle)</option>
                    <option value="apk">.apk (Instalação Direta)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="select-build-type-mobile"
                    className="font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                  >
                    Tipo de Compilação
                  </label>
                  <select
                    id="select-build-type-mobile"
                    value={buildType}
                    onChange={(e) => setBuildType(e.target.value as MobileBuildType)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-xs"
                  >
                    <option value="Release">Release (Produção Assinada)</option>
                    <option value="Debug">Debug (Homologação)</option>
                  </select>
                </div>
              </div>

              {/* Auto-publish checkbox */}
              <div className="flex items-center gap-2 pt-1 text-xs">
                <input
                  type="checkbox"
                  id="autoPublishCheckbox"
                  checked={autoPublish}
                  onChange={(e) => setAutoPublish(e.target.checked)}
                  className="rounded text-brand-primary focus:ring-brand-primary"
                />
                <label
                  htmlFor="autoPublishCheckbox"
                  className="font-medium text-text-main-light dark:text-text-main-dark cursor-pointer"
                >
                  Publicar automaticamente nas lojas ao concluir a compilação (Google Play Internal
                  & TestFlight)
                </label>
              </div>

              {/* Feedback Alert */}
              {feedbackMessage && (
                <div
                  className={`p-3 rounded-lg text-xs flex items-center justify-between gap-3 ${
                    feedbackMessage.type === 'success'
                      ? 'bg-emerald-950/80 border border-emerald-700 text-emerald-200'
                      : 'bg-rose-950/80 border border-rose-700 text-rose-200'
                  }`}
                >
                  <span>{feedbackMessage.text}</span>
                  {feedbackMessage.url && (
                    <a
                      href={feedbackMessage.url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-bold text-emerald-400 hover:text-emerald-300 shrink-0"
                    >
                      Acompanhar no GitHub Actions ↗
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Build History Table */}
            <div className="space-y-2">
              <h4 className="font-extrabold text-xs text-text-main-light dark:text-text-main-dark uppercase tracking-wider">
                Histórico de Compilações Recentes
              </h4>

              {builds.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-border-light dark:border-border-dark text-center text-xs text-text-sec-light dark:text-text-sec-dark">
                  Nenhuma compilação mobile registrada ainda para esta pizzaria.
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {builds.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark flex items-center justify-between text-xs gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <Badge
                          variant={
                            b.status === 'completed'
                              ? 'success'
                              : b.status === 'building'
                                ? 'warning'
                                : 'error'
                          }
                          size="sm"
                          dot
                        >
                          {b.status === 'completed'
                            ? 'Concluído'
                            : b.status === 'building'
                              ? 'Compilando...'
                              : 'Falha'}
                        </Badge>

                        <div>
                          <span className="font-bold text-text-main-light dark:text-text-main-dark">
                            {b.platform.toUpperCase()} • {b.version}
                          </span>
                          <span className="text-[10px] text-text-sec-light dark:text-text-sec-dark block">
                            {new Date(b.created_at).toLocaleString('pt-BR')} • Formato:{' '}
                            {b.package_format?.toUpperCase() || 'AAB'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {b.download_url_android && (
                          <a
                            href={b.download_url_android}
                            download
                            className="px-2 py-1 rounded bg-brand-primary text-white text-[10px] font-bold hover:opacity-90"
                          >
                            Baixar AAB/APK
                          </a>
                        )}
                        {b.download_url_ios && (
                          <a
                            href={b.download_url_ios}
                            download
                            className="px-2 py-1 rounded bg-indigo-600 text-white text-[10px] font-bold hover:opacity-90"
                          >
                            Baixar IPA
                          </a>
                        )}
                        {b.workflow_url && (
                          <a
                            href={b.workflow_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-text-sec-light dark:text-text-sec-dark hover:underline"
                          >
                            GitHub ↗
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal Footer Controls */}
        <div className="pt-3 border-t border-border-light dark:border-border-dark flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Fechar Modal
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant={tenant.active ? 'danger' : 'primary'}
              size="sm"
              onClick={() => {
                onClose();
                onToggleSecurityBlock(tenant);
              }}
              className="font-bold"
            >
              {tenant.active ? '🔒 Bloqueio Inadimplência' : '🔓 Reativar Instância'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
