'use client';

import React, { useState, useEffect, useRef } from 'react';
import type { StaffMember } from '@/lib/user-management-service';
import type { OperationalRole } from '@/lib/rbac';

export interface UserFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: StaffMember | null;
  tenantId: string;
  onSuccess: (savedUser: StaffMember, temporaryPassword?: string) => void;
}

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  role: OperationalRole;
  password?: string;
  isActive: boolean;
}

interface FormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  general?: string;
}

interface RoleVisualCard {
  role: OperationalRole;
  title: string;
  icon: string;
  badge: string;
  summary: string;
  badgeColor: string;
  includedModules: string[];
}

const OPERATIONAL_ROLES: readonly RoleVisualCard[] = [
  {
    role: 'tenant_admin',
    title: 'Gestor / Administrador',
    icon: 'admin_panel_settings',
    badge: 'Acesso Total',
    badgeColor: 'bg-red-500/20 text-red-300 border-red-500/30',
    summary: 'Controle irrestrito da pizzaria, financeiro, equipe e inteligência.',
    includedModules: [
      'Painel & BI',
      'PDV & Caixa',
      'Pedidos',
      'Clientes',
      'KDS Cozinha',
      'Estoque & NFe',
      'Precificação IA',
      'Gestão de Equipe',
    ],
  },
  {
    role: 'attendant',
    title: 'Atendimento / Caixa',
    icon: 'point_of_sale',
    badge: 'Frente de Loja',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    summary: 'Operação de caixa balcão, criação de pedidos e atendimento a clientes.',
    includedModules: [
      'PDV Balcão',
      'Fluxo de Caixa',
      'Pedidos',
      'Base de Clientes',
      'WhatsApp Direto',
      'KDS Visualização',
      'Pausa 86',
    ],
  },
  {
    role: 'kitchen',
    title: 'Cozinha / Pizzaiolo',
    icon: 'local_fire_department',
    badge: 'Produção',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    summary: 'Esteira de preparo de pizzas, montagem, forno e controle de esgotados.',
    includedModules: [
      'KDS Produção',
      'Avanço de Preparo',
      'Priorização',
      'Pausa Itens (86)',
      'Consulta Estoque',
    ],
  },
  {
    role: 'courier',
    title: 'Entregador / Expedição',
    icon: 'two_wheeler',
    badge: 'Logística',
    badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
    summary: 'Prontidão de entregas, conferência de comandas e despacho de motoboys.',
    includedModules: ['KDS Expedição', 'Despacho de Pedidos', 'Vias de Entrega'],
  },
];

/**
 * Interactive Brazilian phone mask: (99) 99999-9999 or (99) 9999-9999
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
 * Generates an ergonomic, strong temporary password
 */
function generateStrongPassword(): string {
  const lettersUpper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lettersLower = 'abcdefghijkmnopqrstuvwxyz';
  const numbers = '23456789';
  const symbols = '!@#$%&*';
  const allPool = `${lettersUpper}${lettersLower}${numbers}${symbols}`;

  const pick = (set: string) => set.charAt(Math.floor(Math.random() * set.length));

  return (
    pick(lettersUpper) +
    pick(lettersLower) +
    pick(numbers) +
    pick(symbols) +
    pick(lettersUpper) +
    pick(lettersLower) +
    pick(numbers) +
    pick(symbols) +
    pick(allPool) +
    pick(allPool) +
    pick(allPool) +
    pick(allPool)
  );
}

const INITIAL_FORM_STATE: FormState = {
  fullName: '',
  email: '',
  phone: '',
  role: 'attendant',
  password: '',
  isActive: true,
};

export function UserFormModal({ isOpen, onClose, user, tenantId, onSuccess }: UserFormModalProps) {
  const isEditing = Boolean(user);

  const [form, setForm] = useState<FormState>(INITIAL_FORM_STATE);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const firstInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setErrors({});
      setCopiedPassword(false);
      setCopiedAll(false);
      setShowPassword(false);
      return;
    }

    if (user) {
      setForm({
        fullName: user.fullName || '',
        email: user.email || '',
        phone: user.phone ? formatPhoneMask(user.phone) : '',
        role: user.role || 'attendant',
        password: '',
        isActive: user.isActive,
      });
    } else {
      const generated = generateStrongPassword();
      setForm({
        ...INITIAL_FORM_STATE,
        password: generated,
      });
    }

    // Auto-focus first input
    const timer = setTimeout(() => {
      firstInputRef.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [isOpen, user]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!form.fullName.trim()) {
      newErrors.fullName = 'O nome completo do colaborador é obrigatório.';
    } else if (form.fullName.trim().length < 3) {
      newErrors.fullName = 'Informe ao menos 3 caracteres.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!form.email.trim()) {
      newErrors.email = 'O e-mail de acesso é obrigatório.';
    } else if (!emailRegex.test(form.email.trim())) {
      newErrors.email = 'Informe um endereço de e-mail válido.';
    }

    if (form.phone.trim()) {
      const phoneDigits = form.phone.replace(/\D/g, '');
      if (phoneDigits.length < 10 || phoneDigits.length > 11) {
        newErrors.phone = 'Telefone deve conter DDD + 8 ou 9 dígitos.';
      }
    }

    if (!isEditing && form.password && form.password.trim().length < 8) {
      newErrors.password = 'A senha inicial deve ter no mínimo 8 caracteres.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleGeneratePassword = () => {
    const generated = generateStrongPassword();
    setForm((prev) => ({ ...prev, password: generated }));
    setCopiedPassword(false);
  };

  const handleCopyPassword = async () => {
    if (!form.password) return;
    try {
      await navigator.clipboard.writeText(form.password);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch (err) {
      console.error('Falha ao copiar senha:', err);
    }
  };

  const handleCopyCredentials = async () => {
    const creds = `Credenciais de Acesso Pizzaria:\nE-mail: ${form.email}\nSenha: ${form.password}\nCargo: ${form.role}`;
    try {
      await navigator.clipboard.writeText(creds);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch (err) {
      console.error('Falha ao copiar credenciais:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setErrors({});

    try {
      if (isEditing && user) {
        // PATCH /api/v1/users/[id]
        const res = await fetch(`/api/v1/users/${user.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId,
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            role: form.role,
            phone: form.phone.trim() || null,
            isActive: form.isActive,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Falha ao atualizar colaborador.');
        }

        onSuccess(data.staff);
        onClose();
      } else {
        // POST /api/v1/users
        const res = await fetch('/api/v1/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId,
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            role: form.role,
            phone: form.phone.trim() || null,
            password: form.password?.trim() || undefined,
            isActive: true,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Falha ao cadastrar colaborador.');
        }

        onSuccess(data.staff, data.temporaryPassword || form.password);
        onClose();
      }
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        general:
          err instanceof Error ? err.message : 'Erro inesperado ao salvar cadastro do colaborador.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-modal-title"
    >
      <div
        data-testid="user-form-modal"
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-red-600 flex items-center justify-center shadow-lg shadow-orange-500/20 text-white">
              <span className="material-symbols-outlined text-2xl">
                {isEditing ? 'manage_accounts' : 'person_add'}
              </span>
            </div>
            <div>
              <h2 id="user-form-modal-title" className="text-base sm:text-lg font-black text-white">
                {isEditing ? 'Editar Colaborador' : 'Novo Colaborador'}
              </h2>
              <p className="text-xs text-slate-400">
                {isEditing
                  ? `Atualizando credencial e cargo de ${user?.fullName}`
                  : 'Cadastro de membro da equipe com isolamento estrito da unidade'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors disabled:opacity-50"
            aria-label="Fechar"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {errors.general && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
              <span className="material-symbols-outlined text-lg shrink-0">error</span>
              <span>{errors.general}</span>
            </div>
          )}

          {/* Dados Principais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Nome Completo */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Nome Completo <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                  <span className="material-symbols-outlined text-lg">badge</span>
                </div>
                <input
                  ref={firstInputRef}
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  placeholder="Ex: Carlos Eduardo Silveira"
                  className={`w-full rounded-xl border bg-slate-950/70 pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-all ${
                    errors.fullName
                      ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500'
                      : 'border-slate-800 focus:border-orange-500 ring-orange-500'
                  }`}
                />
              </div>
              {errors.fullName && (
                <p className="mt-1 text-[11px] text-rose-400">{errors.fullName}</p>
              )}
            </div>

            {/* E-mail de Acesso */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                E-mail de Acesso <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                  <span className="material-symbols-outlined text-lg">mail</span>
                </div>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="carlos@pizzaria.com.br"
                  className={`w-full rounded-xl border bg-slate-950/70 pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-all ${
                    errors.email
                      ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500'
                      : 'border-slate-800 focus:border-orange-500 ring-orange-500'
                  }`}
                />
              </div>
              {errors.email && <p className="mt-1 text-[11px] text-rose-400">{errors.email}</p>}
            </div>

            {/* Telefone / WhatsApp */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Telefone / WhatsApp
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                  <span className="material-symbols-outlined text-lg">phone</span>
                </div>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, phone: formatPhoneMask(e.target.value) }))
                  }
                  placeholder="(11) 99999-9999"
                  className={`w-full rounded-xl border bg-slate-950/70 pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-all ${
                    errors.phone
                      ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500'
                      : 'border-slate-800 focus:border-orange-500 ring-orange-500'
                  }`}
                />
              </div>
              {errors.phone && <p className="mt-1 text-[11px] text-rose-400">{errors.phone}</p>}
            </div>
          </div>

          {/* Seletor Visual de Cargo Operacional */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
              Cargo Operacional & Módulos Inclusos <span className="text-red-400">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OPERATIONAL_ROLES.map((item) => {
                const isSelected = form.role === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, role: item.role }))}
                    className={`relative p-3.5 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'border-orange-500 bg-orange-500/10 ring-1 ring-orange-500 shadow-md shadow-orange-950/30'
                        : 'border-slate-800 bg-slate-950/60 hover:bg-slate-800/40 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                            isSelected ? 'bg-orange-500 text-white' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">{item.icon}</span>
                        </div>
                        <span className="text-xs font-bold text-white">{item.title}</span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${item.badgeColor}`}
                      >
                        {item.badge}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-400 leading-snug mb-2.5">{item.summary}</p>

                    <div className="pt-2 border-t border-slate-800/80">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                        Módulos padrão:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {item.includedModules.map((mod) => (
                          <span
                            key={mod}
                            className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-900 border border-slate-800 text-slate-300"
                          >
                            {mod}
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Senha Inicial (apenas na Criação) */}
          {!isEditing && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Senha Inicial de Acesso
                  </span>
                  <p className="text-[11px] text-slate-400">
                    O colaborador poderá alterá-la no primeiro acesso
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-400 hover:text-orange-300 bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 px-2.5 py-1 rounded-lg transition-colors"
                >
                  <span className="material-symbols-outlined text-sm">autorenew</span>
                  <span>Gerar Senha Forte</span>
                </button>
              </div>

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                  placeholder="Defina ou gere uma senha segura"
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/90 pl-3 pr-20 py-2.5 text-sm font-mono text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none transition-all"
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 text-slate-400 hover:text-white transition-colors"
                    title={showPassword ? 'Ocultar senha' : 'Ver senha'}
                  >
                    <span className="material-symbols-outlined text-base">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPassword}
                    className="p-1 text-slate-400 hover:text-white transition-colors"
                    title="Copiar senha"
                  >
                    <span className="material-symbols-outlined text-base">
                      {copiedPassword ? 'check' : 'content_copy'}
                    </span>
                  </button>
                </div>
              </div>

              {errors.password && <p className="text-[11px] text-rose-400">{errors.password}</p>}

              {/* Botão de copiar credenciais completas */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-slate-400">
                  {copiedPassword ? '✓ Senha copiada para a área de transferência!' : ''}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                >
                  <span className="material-symbols-outlined text-sm">share</span>
                  <span>
                    {copiedAll ? 'Credenciais Copiadas!' : 'Copiar Credenciais (E-mail + Senha)'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Modal Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-800 bg-slate-950/80 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-all disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 text-xs font-bold text-white shadow-lg shadow-orange-950/40 hover:from-red-500 hover:to-orange-400 transition-all disabled:opacity-50 active:scale-[0.98]"
            >
              {isSubmitting ? (
                <>
                  <span className="material-symbols-outlined text-base animate-spin">sync</span>
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">
                    {isEditing ? 'save' : 'person_add'}
                  </span>
                  <span>{isEditing ? 'Salvar Alterações' : 'Criar Colaborador'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
