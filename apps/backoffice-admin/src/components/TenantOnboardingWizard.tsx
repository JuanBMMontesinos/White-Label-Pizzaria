'use client';

import { useState, useId } from 'react';
import { Modal, Input, Button, Badge } from '@pizzaria/ui';
import { maskCNPJ, maskPhone, sanitizeSlug } from '../lib/utils/formatters';
import { getTenantAllUrls } from '../lib/utils/tenant-urls';
import type { CreateTenantInput, PlanPricingModel, TenantWithDetails } from '../lib/data/types';

interface TenantOnboardingWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newTenant: TenantWithDetails) => void;
}

const PRESET_LOGOS = [
  {
    name: 'Forno Tradizionale',
    url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Gourmet Artesanal',
    url: 'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Classic Napoletana',
    url: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Focaccia & Pizza Bar',
    url: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=400&q=80',
  },
];

const PRESET_COLOR_PALETTES = [
  { name: 'Napoletana Red', primary: '#C1121F', secondary: '#780000' },
  { name: 'Sicília Green', primary: '#1B4332', secondary: '#2D6A4F' },
  { name: 'Gourmet Gold', primary: '#D97706', secondary: '#78350F' },
  { name: 'Modern Indigo', primary: '#4F46E5', secondary: '#312E81' },
  { name: 'Dark Carbon', primary: '#1E293B', secondary: '#0F172A' },
];

export function TenantOnboardingWizard({
  isOpen,
  onClose,
  onSuccess,
}: TenantOnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Form State
  const [businessName, setBusinessName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [phone, setPhone] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('PizzariaPass123!');
  const [showPassword, setShowPassword] = useState(false);

  // Slug & Custom URLs State
  const [slug, setSlug] = useState('');
  const [isSlugManual, setIsSlugManual] = useState(false);
  const [customStoreUrl, setCustomStoreUrl] = useState('');
  const [customAdminUrl, setCustomAdminUrl] = useState('');
  const [showCustomUrlFields, setShowCustomUrlFields] = useState(false);

  // Visual Branding State
  const [primaryColor, setPrimaryColor] = useState('#C1121F');
  const [secondaryColor, setSecondaryColor] = useState('#780000');
  const [logoUrl, setLogoUrl] = useState(PRESET_LOGOS[0]!.url);

  // Plan State
  const [planType, setPlanType] = useState<PlanPricingModel>('fixed');
  const [saasFeeFixed, setSaasFeeFixed] = useState(149.0);
  const [saasFeePerOrder, setSaasFeePerOrder] = useState(0.75);

  const primaryColorInputId = useId();
  const secondaryColorInputId = useId();

  // Dynamic white-label URLs matching the active environment (Localhost vs Vercel)
  const wizardUrls = getTenantAllUrls(
    slug || 'pizzasxpto',
    undefined,
    customStoreUrl,
    customAdminUrl,
  );

  // Auto-generate slug when typing business name if not manually modified
  const handleBusinessNameChange = (val: string) => {
    setBusinessName(val);
    if (!isSlugManual) {
      setSlug(sanitizeSlug(val));
    }
  };

  const handleSlugChange = (val: string) => {
    setIsSlugManual(true);
    setSlug(sanitizeSlug(val));
  };

  const handleCnpjChange = (val: string) => {
    setCnpj(maskCNPJ(val));
  };

  const handlePhoneChange = (val: string) => {
    setPhone(maskPhone(val));
  };

  const handleApplyPalette = (primary: string, secondary: string) => {
    setPrimaryColor(primary);
    setSecondaryColor(secondary);
  };

  const validateStep1 = () => {
    if (!businessName.trim()) {
      setErrorMessage('Informe o nome fantasia da pizzaria.');
      return false;
    }
    if (cnpj.replace(/\D/g, '').length < 14) {
      setErrorMessage('CNPJ deve conter 14 dígitos válidos.');
      return false;
    }
    if (!phone.trim()) {
      setErrorMessage('Informe o telefone de contato do proprietário.');
      return false;
    }
    if (!ownerEmail.trim() || !ownerEmail.includes('@')) {
      setErrorMessage('Informe um e-mail válido para o proprietário.');
      return false;
    }
    if (!ownerPassword.trim() || ownerPassword.trim().length < 6) {
      setErrorMessage(
        'A senha inicial de acesso ao painel do lojista deve ter no mínimo 6 caracteres.',
      );
      return false;
    }
    setErrorMessage('');
    return true;
  };

  const validateStep2 = () => {
    if (!slug.trim() || slug.length < 3) {
      setErrorMessage('Defina um subdomínio/slug com pelo menos 3 caracteres.');
      return false;
    }
    setErrorMessage('');
    return true;
  };

  const handleGeneratePassword = () => {
    const cleanPart = (slug || sanitizeSlug(businessName) || 'pizzaria').slice(0, 8);
    const randomDigits = Math.floor(100 + Math.random() * 900);
    setOwnerPassword(`Pizza@${cleanPart}${randomDigits}!`);
    setShowPassword(true);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const saasMonthlyFee =
        planType === 'fixed' ? saasFeeFixed : planType === 'hybrid' ? saasFeeFixed : 0.0;
      const saasFeeFixedPayload = planType === 'order_fee' ? saasFeePerOrder : 0.0;
      const saasFeePercentPayload = planType === 'hybrid' ? 0.02 : 0.0;

      const payload: CreateTenantInput = {
        business_name: businessName,
        cnpj,
        phone,
        owner_name: ownerName || businessName,
        owner_email: ownerEmail,
        owner_password: ownerPassword,
        slug,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        logo_url: logoUrl,
        plan_type: planType,
        saas_monthly_fee: saasMonthlyFee,
        saas_fee_fixed: saasFeeFixedPayload,
        saas_fee_percent: saasFeePercentPayload,
        custom_store_url: customStoreUrl.trim() || undefined,
        custom_admin_url: customAdminUrl.trim() || undefined,
      };

      const res = await fetch('/api/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao criar instância da pizzaria.');
      }

      onSuccess(data.data);
      onClose();
      // Reset form
      setStep(1);
      setBusinessName('');
      setCnpj('');
      setPhone('');
      setOwnerEmail('');
      setSlug('');
      setCustomStoreUrl('');
      setCustomAdminUrl('');
      setShowCustomUrlFields(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro inesperado na criação.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="full"
      title={
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-lg shadow-sm">
            🚀
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-text-main-light dark:text-text-main-dark">
              Assistente de Onboarding White-Label
            </h2>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
              Provisionamento completo de nova instância para cliente contratante
            </p>
          </div>
        </div>
      }
    >
      {/* Step Progress Bar */}
      <div className="mb-6">
        <div className="grid grid-cols-4 gap-2">
          {[
            { num: 1, label: '1. Cadastro' },
            { num: 2, label: '2. Subdomínio' },
            { num: 3, label: '3. Marca & Preview' },
            { num: 4, label: '4. Plano SaaS' },
          ].map((s) => (
            <button
              key={s.num}
              onClick={() => {
                if (s.num === 1) setStep(1);
                else if (s.num === 2 && validateStep1()) setStep(2);
                else if (s.num === 3 && validateStep1() && validateStep2()) setStep(3);
                else if (s.num === 4 && validateStep1() && validateStep2()) setStep(4);
              }}
              className={`py-2 px-3 rounded-xl text-left border transition-all text-xs font-semibold ${
                step === s.num
                  ? 'border-primary bg-primary/10 text-primary dark:bg-primary/20 font-bold shadow-sm'
                  : step > s.num
                    ? 'border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400'
                    : 'border-border-light dark:border-border-dark text-text-sec-light dark:text-text-sec-dark'
              }`}
            >
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="mb-4 p-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300 text-xs font-semibold flex items-center justify-between">
          <span>⚠️ {errorMessage}</span>
          <button onClick={() => setErrorMessage('')} className="text-sm font-bold">
            ✕
          </button>
        </div>
      )}

      {/* STEP 1: DADOS CADASTRAIS */}
      {step === 1 && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="border-b border-border-light dark:border-border-dark pb-3">
            <h3 className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
              Dados Empresariais e do Proprietário
            </h3>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
              Identificação jurídica e dados de contato para emissão e gestão do contrato
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nome Fantasia da Pizzaria *"
              placeholder="Ex: Pizzaria Bella Roma Gourmet"
              value={businessName}
              onChange={(e) => handleBusinessNameChange(e.target.value)}
              required
            />

            <Input
              label="CNPJ do Estabelecimento *"
              placeholder="00.000.000/0001-00"
              value={cnpj}
              onChange={(e) => handleCnpjChange(e.target.value)}
              maxLength={18}
              required
            />

            <Input
              label="Telefone / WhatsApp do Proprietário *"
              placeholder="(11) 98765-4321"
              value={phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              maxLength={15}
              required
            />

            <Input
              label="Nome do Proprietário / Responsável"
              placeholder="Ex: Carlos Eduardo Rossi"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
            />

            <div>
              <Input
                label="E-mail Administrativo do Lojista *"
                type="email"
                placeholder="contato@bellaromapizzas.com.br"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                helperText="Login que o proprietário usará no Portal Operacional da Pizzaria"
                required
              />
            </div>

            <div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label="Senha Inicial de Acesso ao Painel *"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Mínimo de 6 caracteres"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    helperText="Credencial inicial criada automaticamente para o lojista"
                    required
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="mb-5 text-xs shrink-0"
                  title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? '🙈' : '👁️'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleGeneratePassword}
                  className="mb-5 text-xs font-bold shrink-0"
                  title="Gerar senha segura automaticamente"
                >
                  🔑 Gerar
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: SUBDOMÍNIO & SLUG */}
      {step === 2 && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="border-b border-border-light dark:border-border-dark pb-3">
            <h3 className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
              Definição de Subdomínio / Slug White-Label & Cardápio Base
            </h3>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
              Endereços exclusivos para a Vitrine de Clientes e Portal Administrativo da Pizzaria (
              {wizardUrls.isLocal
                ? 'Ambiente Local :3000 e :3001'
                : 'Ambiente Produção Web & Local'}
              )
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark space-y-3">
            <Input
              label="Slug do Subdomínio (identificador da URL) *"
              placeholder="ex: pizzasxpto"
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              helperText="Apenas letras minúsculas, números e hífens."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider block">
                    🍕 Loja / Cardápio do Cliente {wizardUrls.isLocal ? '(:3000)' : '(Web)'}
                  </span>
                  <span className="font-mono text-xs font-extrabold text-primary block">
                    {wizardUrls.storeUrl}
                  </span>
                  {!wizardUrls.isLocal && (
                    <span className="text-[10px] font-mono text-text-sec-light dark:text-text-sec-dark block mt-0.5">
                      Dev Local: {wizardUrls.localStoreUrl}
                    </span>
                  )}
                </div>
                <Badge variant="success" size="sm" dot>
                  Pronto
                </Badge>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider block">
                    🏪 Painel Admin & KDS da Pizzaria {wizardUrls.isLocal ? '(:3001)' : '(Web)'}
                  </span>
                  <span className="font-mono text-xs font-extrabold text-indigo-600 dark:text-indigo-400 block">
                    {wizardUrls.adminUrl}
                  </span>
                  {!wizardUrls.isLocal && (
                    <span className="text-[10px] font-mono text-text-sec-light dark:text-text-sec-dark block mt-0.5">
                      Dev Local: {wizardUrls.localAdminUrl}
                    </span>
                  )}
                </div>
                <Badge variant="info" size="sm" dot>
                  Acesso Lojista
                </Badge>
              </div>
            </div>

            {/* Optional Custom Vercel / Production URLs */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowCustomUrlFields(!showCustomUrlFields)}
                className="text-xs font-semibold text-brand-primary hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>{showCustomUrlFields ? '▾' : '▸'}</span>
                <span>⚙️ Customizar Links do Vercel / Produção (Opcional)</span>
              </button>

              {showCustomUrlFields && (
                <div className="mt-3 p-3.5 rounded-xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-3 animate-in fade-in duration-150">
                  <p className="text-[11px] text-text-sec-light dark:text-text-sec-dark">
                    Caso sua hospedagem na Vercel utilize outra URL ou query param (ex:{' '}
                    <code className="font-mono bg-black/5 dark:bg-white/10 px-1 py-0.5 rounded">
                      ?tenant={slug || 'pizzasxpto'}
                    </code>
                    ), você pode personalizar os links de produção agora:
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Input
                      label="URL Personalizada da Loja (Vercel)"
                      placeholder={`ex: https://${slug || 'pizzasxpto'}.vercel.app ou https://meu-projeto.vercel.app/?tenant=${slug || 'pizzasxpto'}`}
                      value={customStoreUrl}
                      onChange={(e) => setCustomStoreUrl(e.target.value)}
                    />
                    <Input
                      label="URL Personalizada do Painel Admin (Vercel)"
                      placeholder={`ex: https://${slug || 'pizzasxpto'}-gestao.vercel.app ou https://meu-admin.vercel.app/?tenant=${slug || 'pizzasxpto'}`}
                      value={customAdminUrl}
                      onChange={(e) => setCustomAdminUrl(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200">
              <strong>📦 Cardápio Base Inicial Incluso:</strong> Ao provisionar a pizzaria, serão
              cadastrados automaticamente 4 categorias (Tradicionais, Especiais, Doces e Bebidas), 4
              tamanhos (Broto a Gigante), 4 tipos de massa/borda, 5 produtos iniciais e 5 itens de
              estoque para que o lojista possa editar e adicionar novos produtos imediatamente.
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: PERSONALIZAÇÃO VISUAL & PREVIEW EM TEMPO REAL */}
      {step === 3 && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="border-b border-border-light dark:border-border-dark pb-3">
            <h3 className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
              Personalização Visual & Preview em Tempo Real
            </h3>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
              Defina as cores e o logotipo da pizzaria. O preview ao lado renderiza o cardápio em
              tempo real!
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Color Controls (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              {/* Preset Palettes */}
              <div>
                <label className="text-xs font-bold text-text-main-light dark:text-text-main-dark block mb-2">
                  Paletas Pré-definidas Recomendadas:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRESET_COLOR_PALETTES.map((palette) => (
                    <button
                      key={palette.name}
                      type="button"
                      onClick={() => handleApplyPalette(palette.primary, palette.secondary)}
                      className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all ${
                        primaryColor === palette.primary
                          ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
                          : 'border-border-light dark:border-border-dark hover:border-text-sec-light'
                      }`}
                    >
                      <div className="flex -space-x-1 shrink-0">
                        <span
                          className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
                          style={{ backgroundColor: palette.primary }}
                        />
                        <span
                          className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
                          style={{ backgroundColor: palette.secondary }}
                        />
                      </div>
                      <span className="text-xs font-semibold truncate">{palette.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Color Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label
                    htmlFor={primaryColorInputId}
                    className="text-xs font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                  >
                    Cor Primária (Header & Botões)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={primaryColorInputId}
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-10 h-10 rounded-xl cursor-pointer border border-border-light dark:border-border-dark p-0.5 bg-transparent"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={secondaryColorInputId}
                    className="text-xs font-bold text-text-main-light dark:text-text-main-dark block mb-1"
                  >
                    Cor Secundária (Destaques & Acentos)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={secondaryColorInputId}
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-10 h-10 rounded-xl cursor-pointer border border-border-light dark:border-border-dark p-0.5 bg-transparent"
                    />
                    <input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark"
                    />
                  </div>
                </div>
              </div>

              {/* Logo Selector */}
              <div className="pt-2">
                <label className="text-xs font-bold text-text-main-light dark:text-text-main-dark block mb-1">
                  Logotipo da Pizzaria
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {PRESET_LOGOS.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLogoUrl(item.url)}
                      className={`h-14 rounded-xl border overflow-hidden relative transition-all ${
                        logoUrl === item.url
                          ? 'border-primary ring-2 ring-primary/30 scale-102'
                          : 'border-border-light dark:border-border-dark opacity-70 hover:opacity-100'
                      }`}
                    >
                      <div
                        className="w-full h-full bg-cover bg-center"
                        style={{ backgroundImage: `url(${item.url})` }}
                      />
                    </button>
                  ))}
                </div>
                <Input
                  label="Ou informe URL da Imagem da Logo"
                  placeholder="https://sua-empresa.com/logo.png"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                />
              </div>
            </div>

            {/* REAL-TIME PREVIEW PHONE MOCKUP (5 cols) */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="text-center mb-2">
                <Badge variant="info" size="sm" dot>
                  Preview Interativo em Tempo Real
                </Badge>
              </div>

              {/* Smartphone Frame Mockup */}
              <div className="w-[280px] sm:w-[300px] rounded-[36px] p-3 bg-neutral-900 border-4 border-neutral-700 shadow-2xl overflow-hidden transition-all duration-300">
                {/* Speaker notch */}
                <div className="w-24 h-4 bg-neutral-800 rounded-full mx-auto mb-2 flex items-center justify-center">
                  <div className="w-3 h-3 rounded-full bg-neutral-900 mr-2" />
                  <div className="w-8 h-1.5 rounded-full bg-neutral-700" />
                </div>

                {/* Screen Content */}
                <div className="rounded-[24px] bg-neutral-950 text-white overflow-hidden shadow-inner flex flex-col h-[420px]">
                  {/* Mock Navbar in Primary Color */}
                  <div
                    className="p-3 text-white flex items-center justify-between transition-colors duration-300"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-8 h-8 rounded-full bg-white/20 bg-cover bg-center border border-white/40 shadow-sm"
                        style={{ backgroundImage: `url(${logoUrl})` }}
                      />
                      <span className="font-extrabold text-xs tracking-tight truncate max-w-[130px]">
                        {businessName || 'Pizzaria Express'}
                      </span>
                    </div>
                    <span className="text-xs bg-black/25 px-2 py-0.5 rounded-full text-[10px] font-bold">
                      Aberto
                    </span>
                  </div>

                  {/* Mock Hero Banner */}
                  <div
                    className="p-3 text-center text-white transition-colors duration-300"
                    style={{ backgroundColor: secondaryColor }}
                  >
                    <span className="text-[10px] uppercase tracking-widest font-extrabold opacity-80 block">
                      Cardápio Digital Oficial
                    </span>
                    <p className="text-xs font-bold mt-0.5">
                      {slug ? `${slug}.pizzaria.app` : 'sua-pizzaria.pizzaria.app'}
                    </p>
                  </div>

                  {/* Mock Pizza Items */}
                  <div className="p-3 space-y-2.5 overflow-y-auto flex-1 bg-neutral-900/90 text-neutral-100">
                    <div className="p-2.5 rounded-xl bg-neutral-800 border border-neutral-700/60 flex items-center justify-between gap-2 shadow-sm">
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs text-white truncate">
                          Margherita Tradizionale
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          Molho pelati, mozzarella e manjericão
                        </div>
                        <div className="text-xs font-bold text-amber-400 mt-1">R$ 58,00</div>
                      </div>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold text-white shrink-0 shadow-sm transition-colors duration-300"
                        style={{ backgroundColor: primaryColor }}
                      >
                        + Pedir
                      </button>
                    </div>

                    <div className="p-2.5 rounded-xl bg-neutral-800 border border-neutral-700/60 flex items-center justify-between gap-2 shadow-sm">
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs text-white truncate">
                          Calabresa Especial Gourmet
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          Calabresa artesanal e cebola roxa
                        </div>
                        <div className="text-xs font-bold text-amber-400 mt-1">R$ 64,00</div>
                      </div>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold text-white shrink-0 shadow-sm transition-colors duration-300"
                        style={{ backgroundColor: primaryColor }}
                      >
                        + Pedir
                      </button>
                    </div>
                  </div>

                  {/* Mock Order Bar */}
                  <div className="p-2.5 bg-neutral-900 border-t border-neutral-800 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-neutral-300">
                      1 item • R$ 58,00
                    </span>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-xl text-xs font-extrabold text-white shadow-md transition-colors duration-300"
                      style={{ backgroundColor: primaryColor }}
                    >
                      Finalizar Pedido
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: CONFIGURAÇÃO DO PLANO SAAS */}
      {step === 4 && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="border-b border-border-light dark:border-border-dark pb-3">
            <h3 className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
              Modelo de Tarifação & Plano Contratado
            </h3>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
              Escolha a estrutura de cobrança do SaaS: mensalidade fixa, split por pedido ou híbrido
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Plan 1: Mensalidade Fixa */}
            <div
              onClick={() => {
                setPlanType('fixed');
                setSaasFeeFixed(149.0);
              }}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                planType === 'fixed'
                  ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-md'
                  : 'border-border-light dark:border-border-dark hover:border-text-sec-light'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-primary uppercase">Plano Tradicional</span>
                {planType === 'fixed' && <span className="text-primary text-sm font-bold">✓</span>}
              </div>
              <h4 className="font-extrabold text-lg text-text-main-light dark:text-text-main-dark">
                Mensalidade Fixa
              </h4>
              <div className="my-2">
                <span className="text-2xl font-extrabold text-text-main-light dark:text-text-main-dark">
                  R$ 149
                </span>
                <span className="text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
                  /mês
                </span>
              </div>
              <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                Ideal para pizzarias com alto volume de vendas que preferem custo previsível mensal.
              </p>
            </div>

            {/* Plan 2: Taxa por Pedido */}
            <div
              onClick={() => {
                setPlanType('order_fee');
                setSaasFeeFixed(0);
                setSaasFeePerOrder(0.75);
              }}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                planType === 'order_fee'
                  ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-md'
                  : 'border-border-light dark:border-border-dark hover:border-text-sec-light'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                  Zero Mensalidade
                </span>
                {planType === 'order_fee' && (
                  <span className="text-primary text-sm font-bold">✓</span>
                )}
              </div>
              <h4 className="font-extrabold text-lg text-text-main-light dark:text-text-main-dark">
                Taxa por Pedido
              </h4>
              <div className="my-2">
                <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  R$ 0,75
                </span>
                <span className="text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
                  /pedido
                </span>
              </div>
              <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                Retido automaticamente no split bancário do gateway por pedido pago (D+0).
              </p>
            </div>

            {/* Plan 3: Híbrido Pro */}
            <div
              onClick={() => {
                setPlanType('hybrid');
                setSaasFeeFixed(99.0);
              }}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                planType === 'hybrid'
                  ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-md'
                  : 'border-border-light dark:border-border-dark hover:border-text-sec-light'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase">
                  Recomendado
                </span>
                {planType === 'hybrid' && <span className="text-primary text-sm font-bold">✓</span>}
              </div>
              <h4 className="font-extrabold text-lg text-text-main-light dark:text-text-main-dark">
                Plano Pro Híbrido
              </h4>
              <div className="my-2">
                <span className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  R$ 99
                </span>
                <span className="text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
                  /mês + 2.0%
                </span>
              </div>
              <p className="text-xs text-text-sec-light dark:text-text-sec-dark">
                Mensalidade reduzida com take-rate split inteligente em pedidos online.
              </p>
            </div>
          </div>

          {/* Plan Summary Box */}
          <div className="p-4 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark text-xs space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-extrabold text-text-main-light dark:text-text-main-dark block">
                  Resumo do Provisionamento White-Label
                </span>
                <span className="text-text-sec-light dark:text-text-sec-dark">
                  Pizzaria:{' '}
                  <strong className="text-text-main-light dark:text-text-main-dark">
                    {businessName || 'Nova Loja'}
                  </strong>{' '}
                  • Loja: <strong className="text-primary font-mono">{wizardUrls.storeUrl}</strong>{' '}
                  • Admin:{' '}
                  <strong className="text-indigo-600 dark:text-indigo-400 font-mono">
                    {wizardUrls.adminUrl}
                  </strong>
                  {!wizardUrls.isLocal && (
                    <span className="block text-[10px] font-mono text-text-sec-light dark:text-text-sec-dark mt-0.5">
                      (Acesso Localhost: {wizardUrls.localStoreUrl} • {wizardUrls.localAdminUrl})
                    </span>
                  )}
                </span>
              </div>
              <Badge variant="primary" size="md">
                Primeira fatura em 30 dias
              </Badge>
            </div>
            <div className="pt-2 border-t border-border-light/70 dark:border-border-dark/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-text-sec-light dark:text-text-sec-dark">
              <span>
                👤 <strong>Login do Lojista:</strong>{' '}
                <code className="font-mono text-text-main-light dark:text-text-main-dark">
                  {ownerEmail}
                </code>
              </span>
              <span>
                🔑 <strong>Senha Inicial:</strong>{' '}
                <code className="font-mono text-text-main-light dark:text-text-main-dark">
                  {ownerPassword}
                </code>
              </span>
              <span>🍕 Cardápio base inicial + estoque prontos para edição</span>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER ACTIONS */}
      <div className="mt-8 pt-4 border-t border-border-light dark:border-border-dark flex items-center justify-between">
        <div>
          {step > 1 && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : 1))}
            >
              ← Voltar
            </Button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Button type="button" variant="ghost" size="md" onClick={onClose}>
            Cancelar
          </Button>

          {step < 4 ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                if (step === 1 && validateStep1()) setStep(2);
                else if (step === 2 && validateStep2()) setStep(3);
                else if (step === 3) setStep(4);
              }}
            >
              Avançar →
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              onClick={handleSubmit}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow-md"
            >
              🚀 Provisionar Instância White-Label
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
