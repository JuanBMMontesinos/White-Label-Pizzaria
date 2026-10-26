'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import type {
  TenantCustomer,
  CreateCustomerInput,
  UpdateCustomerInput,
} from '@/lib/customer-service';

export interface CustomerFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer?: TenantCustomer | null;
  tenantId?: string;
  onSuccess?: (savedCustomer: TenantCustomer) => void;
}

interface FormState {
  fullName: string;
  phone: string;
  email: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  referencePoint: string;
}

interface FormErrors {
  fullName?: string;
  phone?: string;
  email?: string;
  cep?: string;
  number?: string;
  general?: string;
}

interface CepApiResponse {
  success?: boolean;
  data?: {
    cep?: string;
    street?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    rua?: string;
    bairro?: string;
    cidade?: string;
    uf?: string;
  };
  error?: string;
}

/**
 * Formats digits into interactive Brazilian phone mask: (99) 99999-9999 or (99) 9999-9999
 */
export function formatPhoneMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

/**
 * Formats digits into Brazilian CEP mask: 99999-999
 */
export function formatCepMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`;
}

const INITIAL_FORM_STATE: FormState = {
  fullName: '',
  phone: '',
  email: '',
  cep: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: 'São Paulo',
  state: 'SP',
  referencePoint: '',
};

export function CustomerFormModal({
  isOpen,
  onClose,
  customer,
  tenantId,
  onSuccess,
}: CustomerFormModalProps) {
  const isEditing = Boolean(customer);

  const [form, setForm] = useState<FormState>(INITIAL_FORM_STATE);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [cepNotice, setCepNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [toastMessage, setToastMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const numberInputRef = useRef<HTMLInputElement>(null);
  const lastSearchedCepRef = useRef<string>('');

  // Synchronize form when opened or customer changes
  useEffect(() => {
    if (!isOpen) {
      setToastMessage(null);
      setErrors({});
      setCepNotice(null);
      lastSearchedCepRef.current = '';
      return;
    }

    if (customer) {
      setForm({
        fullName: customer.fullName || '',
        phone: formatPhoneMask(customer.phone || ''),
        email: customer.email || '',
        cep: customer.cep ? formatCepMask(customer.cep) : '',
        street: customer.street || '',
        number: customer.number || '',
        complement: customer.complement || '',
        neighborhood: customer.neighborhood || '',
        city: customer.city || 'São Paulo',
        state: customer.state || 'SP',
        referencePoint: customer.referencePoint || '',
      });
      lastSearchedCepRef.current = customer.cep ? customer.cep.replace(/\D/g, '') : '';
    } else {
      setForm(INITIAL_FORM_STATE);
      lastSearchedCepRef.current = '';
    }
    setErrors({});
    setCepNotice(null);
    setToastMessage(null);
  }, [isOpen, customer]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Safe field updater with switch statement to prevent Object Injection sinks (GEMINI.md rule 1)
  const updateFormField = useCallback((field: keyof FormState, value: string) => {
    setForm((prev) => {
      switch (field) {
        case 'fullName':
          return { ...prev, fullName: value };
        case 'phone':
          return { ...prev, phone: value };
        case 'email':
          return { ...prev, email: value };
        case 'cep':
          return { ...prev, cep: value };
        case 'street':
          return { ...prev, street: value };
        case 'number':
          return { ...prev, number: value };
        case 'complement':
          return { ...prev, complement: value };
        case 'neighborhood':
          return { ...prev, neighborhood: value };
        case 'city':
          return { ...prev, city: value };
        case 'state':
          return { ...prev, state: value };
        case 'referencePoint':
          return { ...prev, referencePoint: value };
        default:
          return prev;
      }
    });

    // Clear individual field errors dynamically without object injection sink
    setErrors((prevErrors) => {
      switch (field) {
        case 'fullName':
          return { ...prevErrors, fullName: undefined };
        case 'phone':
          return { ...prevErrors, phone: undefined };
        case 'email':
          return { ...prevErrors, email: undefined };
        case 'cep':
          return { ...prevErrors, cep: undefined };
        case 'number':
          return { ...prevErrors, number: undefined };
        default:
          return prevErrors;
      }
    });
  }, []);

  // Handler for Phone with interactive mask
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhoneMask(e.target.value);
    updateFormField('phone', formatted);
  };

  // Search CEP trigger function
  const searchCepAddress = useCallback(async (cepDigits: string, autoFocusNumber = true) => {
    if (cepDigits.length !== 8) {
      setErrors((prev) => ({
        ...prev,
        cep: 'O CEP deve conter 8 dígitos numéricos.',
      }));
      return;
    }

    setIsSearchingCep(true);
    setCepNotice(null);
    setErrors((prev) => ({ ...prev, cep: undefined }));

    try {
      let street = '';
      let neighborhood = '';
      let city = '';
      let state = '';

      // 1. Try our internal cached route
      const url = `/api/v1/customers/cep?cep=${encodeURIComponent(cepDigits)}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        const json = (await response.json()) as CepApiResponse;
        if (json.data) {
          street = json.data.street || json.data.rua || '';
          neighborhood = json.data.neighborhood || json.data.bairro || '';
          city = json.data.city || json.data.cidade || '';
          state = json.data.state || json.data.uf || '';
        }
      } else {
        // Fallback directly to ViaCEP in case of auth issues or standalone testing
        const viaCepRes = await fetch(`https://viacep.com.br/ws/${cepDigits}/json/`);
        if (viaCepRes.ok) {
          const viaCepData = (await viaCepRes.json()) as {
            logradouro?: string;
            bairro?: string;
            localidade?: string;
            uf?: string;
            erro?: boolean;
          };
          if (!viaCepData.erro) {
            street = viaCepData.logradouro || '';
            neighborhood = viaCepData.bairro || '';
            city = viaCepData.localidade || '';
            state = viaCepData.uf || '';
          }
        }
      }

      if (street || neighborhood || city) {
        setForm((prev) => ({
          ...prev,
          street: street || prev.street,
          neighborhood: neighborhood || prev.neighborhood,
          city: city || prev.city || 'São Paulo',
          state: state || prev.state || 'SP',
        }));
        setCepNotice({
          type: 'success',
          message: 'Endereço localizado com sucesso!',
        });
        if (autoFocusNumber) {
          setTimeout(() => {
            numberInputRef.current?.focus();
          }, 100);
        }
      } else {
        setCepNotice({
          type: 'error',
          message: 'CEP não encontrado. Preencha o endereço manualmente.',
        });
      }
    } catch (err) {
      console.warn('[CustomerFormModal] Erro ao buscar CEP:', err);
      setCepNotice({
        type: 'error',
        message: 'Falha ao consultar CEP. Preencha os campos de endereço.',
      });
    } finally {
      setIsSearchingCep(false);
    }
  }, []);

  // Handler for CEP with auto-trigger
  const handleCepChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const formatted = formatCepMask(rawVal);
    updateFormField('cep', formatted);

    const cleanDigits = rawVal.replace(/\D/g, '').slice(0, 8);
    if (cleanDigits.length === 8 && cleanDigits !== lastSearchedCepRef.current) {
      lastSearchedCepRef.current = cleanDigits;
      searchCepAddress(cleanDigits, true);
    }
  };

  const handleManualSearchCep = () => {
    const cleanDigits = form.cep.replace(/\D/g, '');
    if (cleanDigits.length !== 8) {
      setErrors((prev) => ({
        ...prev,
        cep: 'Informe os 8 dígitos do CEP para buscar.',
      }));
      return;
    }
    searchCepAddress(cleanDigits, true);
  };

  // Form submission & validation
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: FormErrors = {};
    const trimmedName = form.fullName.trim();
    const cleanPhone = form.phone.replace(/\D/g, '');
    const cleanCep = form.cep.replace(/\D/g, '');

    // Name validation
    if (!trimmedName) {
      newErrors.fullName = 'O nome completo do cliente é obrigatório.';
    } else if (trimmedName.length < 3) {
      newErrors.fullName = 'O nome deve ter pelo menos 3 caracteres.';
    }

    // Phone validation (at least 10 digits: DDD + 8 or 9 digits)
    if (!cleanPhone) {
      newErrors.phone = 'O WhatsApp / telefone é obrigatório.';
    } else if (cleanPhone.length < 10) {
      newErrors.phone = 'Telefone incompleto. Informe DDD + número (10 ou 11 dígitos).';
    }

    // Email validation (optional, but must be valid if filled)
    if (form.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(form.email.trim())) {
        newErrors.email = 'Formato de e-mail inválido.';
      }
    }

    // CEP validation (optional, but must have 8 digits if filled)
    if (cleanCep && cleanCep.length !== 8) {
      newErrors.cep = 'O CEP deve conter exatamente 8 dígitos.';
    }

    // Number validation: if street is specified, number is required for delivery
    if (form.street.trim() && !form.number.trim()) {
      newErrors.number = 'O número é obrigatório para entrega.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setToastMessage({
        type: 'error',
        text: 'Por favor, corrija os campos indicados antes de continuar.',
      });
      return;
    }

    setIsSubmitting(true);
    setToastMessage(null);

    try {
      if (isEditing && customer) {
        // Mode: Edition (PUT)
        const updatePayload: UpdateCustomerInput & { tenantId?: string } = {
          fullName: trimmedName,
          phone: form.phone,
          email: form.email.trim() || null,
          cep: form.cep.trim() || null,
          street: form.street.trim() || null,
          number: form.number.trim() || null,
          complement: form.complement.trim() || null,
          neighborhood: form.neighborhood.trim() || null,
          city: form.city.trim() || null,
          state: form.state.trim().toUpperCase() || null,
          referencePoint: form.referencePoint.trim() || null,
          tenantId: tenantId || customer.tenantId,
        };

        const response = await fetch(`/api/v1/customers/${encodeURIComponent(customer.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatePayload),
        });

        const data = (await response.json()) as {
          success?: boolean;
          customer?: TenantCustomer;
          error?: string;
          message?: string;
        };

        if (!response.ok || !data.success || !data.customer) {
          throw new Error(data.error || 'Erro ao atualizar dados do cliente.');
        }

        setToastMessage({
          type: 'success',
          text: `Cliente "${data.customer.fullName}" atualizado com sucesso!`,
        });

        if (onSuccess) {
          onSuccess(data.customer);
        }

        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        // Mode: Inclusion (POST)
        const createPayload: CreateCustomerInput & { tenantId?: string } = {
          fullName: trimmedName,
          phone: form.phone,
          email: form.email.trim() || null,
          cep: form.cep.trim() || null,
          street: form.street.trim() || null,
          number: form.number.trim() || null,
          complement: form.complement.trim() || null,
          neighborhood: form.neighborhood.trim() || null,
          city: form.city.trim() || 'São Paulo',
          state: form.state.trim().toUpperCase() || 'SP',
          referencePoint: form.referencePoint.trim() || null,
          tenantId,
        };

        const response = await fetch('/api/v1/customers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(createPayload),
        });

        const data = (await response.json()) as {
          success?: boolean;
          customer?: TenantCustomer;
          error?: string;
        };

        if (!response.ok || !data.success || !data.customer) {
          throw new Error(data.error || 'Erro ao cadastrar novo cliente.');
        }

        setToastMessage({
          type: 'success',
          text: `Cliente "${data.customer.fullName}" cadastrado com sucesso!`,
        });

        if (onSuccess) {
          onSuccess(data.customer);
        }

        setTimeout(() => {
          onClose();
        }, 1200);
      }
    } catch (err) {
      console.error('[CustomerFormModal] Erro ao submeter:', err);
      const msg = err instanceof Error ? err.message : 'Falha ao processar solicitação.';
      setToastMessage({ type: 'error', text: msg });
      setErrors((prev) => ({ ...prev, general: msg }));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        data-testid="customer-form-modal"
        className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-500/20 text-white">
              <span className="material-symbols-outlined text-2xl">
                {isEditing ? 'manage_accounts' : 'person_add'}
              </span>
            </div>
            <div>
              <h2 id="customer-form-modal-title" className="text-lg font-black text-white">
                {isEditing ? 'Editar Cliente' : 'Novo Cliente'}
              </h2>
              <p className="text-xs text-slate-400">
                {isEditing
                  ? `Atualizando cadastro de ${customer?.fullName}`
                  : 'Cadastre um cliente no diretório unificado da pizzaria'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors disabled:opacity-50"
            aria-label="Fechar modal"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Floating Toast Notification inside Modal */}
        {toastMessage && (
          <div
            className={`mx-6 mt-4 p-3.5 rounded-2xl flex items-center gap-3 text-xs font-semibold border transition-all animate-in fade-in slide-in-from-top-2 ${
              toastMessage.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
            }`}
          >
            <span className="material-symbols-outlined text-lg shrink-0">
              {toastMessage.type === 'success' ? 'check_circle' : 'error'}
            </span>
            <span className="flex-1">{toastMessage.text}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-slate-400 hover:text-white"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        )}

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Informative Badge in Creation Mode */}
          {!isEditing ? (
            <div className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 border border-amber-500/30 flex items-start gap-3.5 shadow-sm">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-lg">vpn_key</span>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                    Geração Automática de User ID
                  </span>
                </div>
                <p className="text-xs text-amber-200/90 leading-relaxed mt-1">
                  O identificador de usuário (
                  <code className="px-1 py-0.5 rounded bg-slate-950/60 font-mono text-[11px] text-amber-300 border border-amber-500/20">
                    user_id
                  </code>
                  ) será gerado automaticamente e de forma transparente pelo sistema, vinculando
                  este cliente ao programa de fidelidade e pedidos da unidade.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Identificador no Sistema:</span>
                <span className="font-mono text-slate-300 font-semibold px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                  {customer?.userId || customer?.id}
                </span>
              </div>
              {customer?.createdAt && (
                <span className="text-[11px] text-slate-400">
                  Cadastrado em {new Date(customer.createdAt).toLocaleDateString('pt-BR')}
                </span>
              )}
            </div>
          )}

          {/* Section: Dados Pessoais */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
              <span className="material-symbols-outlined text-sm text-orange-400">badge</span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Identificação do Cliente
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Nome Completo */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Nome Completo <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) => updateFormField('fullName', e.target.value)}
                    placeholder="Ex: Carlos Eduardo Silva"
                    disabled={isSubmitting}
                    className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-colors ${
                      errors.fullName
                        ? 'border-rose-500 focus:ring-rose-500/40'
                        : 'border-slate-800 focus:border-orange-500 focus:ring-orange-500/30'
                    }`}
                  />
                  <span className="absolute right-3.5 top-2.5 material-symbols-outlined text-slate-500 text-lg pointer-events-none">
                    person
                  </span>
                </div>
                {errors.fullName && (
                  <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1 font-medium">
                    <span className="material-symbols-outlined text-xs">error</span>
                    {errors.fullName}
                  </p>
                )}
              </div>

              {/* WhatsApp / Telefone */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  WhatsApp / Celular <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={handlePhoneChange}
                    placeholder="(11) 98765-4321"
                    disabled={isSubmitting}
                    maxLength={15}
                    className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-colors font-mono ${
                      errors.phone
                        ? 'border-rose-500 focus:ring-rose-500/40'
                        : 'border-slate-800 focus:border-orange-500 focus:ring-orange-500/30'
                    }`}
                  />
                  <span className="absolute right-3.5 top-2.5 material-symbols-outlined text-emerald-500 text-lg pointer-events-none">
                    chat
                  </span>
                </div>
                {errors.phone && (
                  <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1 font-medium">
                    <span className="material-symbols-outlined text-xs">error</span>
                    {errors.phone}
                  </p>
                )}
              </div>

              {/* E-mail (Opcional) */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  E-mail <span className="text-slate-500 text-[10px] font-normal">(Opcional)</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateFormField('email', e.target.value)}
                    placeholder="cliente@exemplo.com.br"
                    disabled={isSubmitting}
                    className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-colors ${
                      errors.email
                        ? 'border-rose-500 focus:ring-rose-500/40'
                        : 'border-slate-800 focus:border-orange-500 focus:ring-orange-500/30'
                    }`}
                  />
                  <span className="absolute right-3.5 top-2.5 material-symbols-outlined text-slate-500 text-lg pointer-events-none">
                    mail
                  </span>
                </div>
                {errors.email && (
                  <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1 font-medium">
                    <span className="material-symbols-outlined text-xs">error</span>
                    {errors.email}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section: Endereço de Entrega */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-sm text-orange-400">
                  location_on
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Endereço Completo para Entregas
                </h3>
              </div>
              <span className="text-[10px] text-slate-500">Busca rápida via CEP</span>
            </div>

            {/* CEP with Interactive Search Button */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  CEP{' '}
                  <span className="text-slate-500 text-[10px] font-normal">(Busca automática)</span>
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={form.cep}
                      onChange={handleCepChange}
                      placeholder="01310-100"
                      disabled={isSubmitting}
                      maxLength={9}
                      className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-colors font-mono ${
                        errors.cep
                          ? 'border-rose-500 focus:ring-rose-500/40'
                          : 'border-slate-800 focus:border-orange-500 focus:ring-orange-500/30'
                      }`}
                    />
                    {isSearchingCep && (
                      <span className="absolute right-3.5 top-2.5 material-symbols-outlined text-amber-400 text-lg animate-spin">
                        progress_activity
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleManualSearchCep}
                    disabled={isSearchingCep || isSubmitting}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
                    title="Buscar endereço por este CEP"
                  >
                    <span className="material-symbols-outlined text-base">search</span>
                    <span>Buscar CEP</span>
                  </button>
                </div>
                {errors.cep && (
                  <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1 font-medium">
                    <span className="material-symbols-outlined text-xs">error</span>
                    {errors.cep}
                  </p>
                )}
                {cepNotice && (
                  <p
                    className={`text-[11px] mt-1.5 flex items-center gap-1 font-medium ${
                      cepNotice.type === 'success' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    <span className="material-symbols-outlined text-xs">
                      {cepNotice.type === 'success' ? 'check_circle' : 'info'}
                    </span>
                    {cepNotice.message}
                  </p>
                )}
              </div>
            </div>

            {/* Logradouro e Número */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Logradouro / Rua
                </label>
                <input
                  type="text"
                  value={form.street}
                  onChange={(e) => updateFormField('street', e.target.value)}
                  placeholder="Ex: Avenida Paulista"
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Número {form.street.trim() && <span className="text-rose-400">*</span>}
                </label>
                <input
                  ref={numberInputRef}
                  type="text"
                  value={form.number}
                  onChange={(e) => updateFormField('number', e.target.value)}
                  placeholder="Ex: 1578"
                  disabled={isSubmitting}
                  className={`w-full bg-slate-950 border rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-colors font-mono ${
                    errors.number
                      ? 'border-rose-500 focus:ring-rose-500/40'
                      : 'border-slate-800 focus:border-orange-500 focus:ring-orange-500/30'
                  }`}
                />
                {errors.number && (
                  <p className="text-[11px] text-rose-400 mt-1 font-medium">{errors.number}</p>
                )}
              </div>
            </div>

            {/* Complemento e Bairro */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Complemento{' '}
                  <span className="text-slate-500 text-[10px] font-normal">
                    (Apto, Bloco, etc.)
                  </span>
                </label>
                <input
                  type="text"
                  value={form.complement}
                  onChange={(e) => updateFormField('complement', e.target.value)}
                  placeholder="Ex: Bloco B, Apto 42"
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Bairro</label>
                <input
                  type="text"
                  value={form.neighborhood}
                  onChange={(e) => updateFormField('neighborhood', e.target.value)}
                  placeholder="Ex: Bela Vista"
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 transition-colors"
                />
              </div>
            </div>

            {/* Cidade e UF */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Cidade</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => updateFormField('city', e.target.value)}
                  placeholder="São Paulo"
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">UF</label>
                <input
                  type="text"
                  value={form.state}
                  onChange={(e) => updateFormField('state', e.target.value.toUpperCase())}
                  placeholder="SP"
                  maxLength={2}
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 uppercase text-center focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 transition-colors font-mono"
                />
              </div>
            </div>

            {/* Ponto de Referência */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Ponto de Referência{' '}
                <span className="text-slate-500 text-[10px] font-normal">
                  (Facilita a localização do entregador)
                </span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={form.referencePoint}
                  onChange={(e) => updateFormField('referencePoint', e.target.value)}
                  placeholder="Ex: Em frente ao Colégio São José, portão preto"
                  disabled={isSubmitting}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 transition-colors"
                />
                <span className="absolute right-3.5 top-2.5 material-symbols-outlined text-slate-500 text-lg pointer-events-none">
                  near_me
                </span>
              </div>
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-800 bg-slate-950/70">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white font-bold text-xs transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs shadow-lg shadow-orange-500/20 flex items-center gap-2 transition-all disabled:opacity-50 active:scale-[0.98]"
          >
            {isSubmitting ? (
              <>
                <span className="material-symbols-outlined text-base animate-spin">
                  progress_activity
                </span>
                <span>Salvando...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-base">
                  {isEditing ? 'save' : 'person_add'}
                </span>
                <span>{isEditing ? 'Salvar Alterações' : 'Cadastrar Cliente'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
