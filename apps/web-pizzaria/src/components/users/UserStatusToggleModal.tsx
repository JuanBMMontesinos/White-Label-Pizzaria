'use client';

import React, { useState } from 'react';
import type { StaffMember } from '@/lib/user-management-service';
import { getRoleLabel } from '@/lib/rbac';

export interface UserStatusToggleModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: StaffMember | null;
  tenantId: string;
  onSuccess: (updatedUser: StaffMember) => void;
}

export function UserStatusToggleModal({
  isOpen,
  onClose,
  user,
  tenantId,
  onSuccess,
}: UserStatusToggleModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user) return null;

  const isBlocking = user.isActive;
  const roleLabel = getRoleLabel(user.role);

  const handleToggle = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          isActive: !isBlocking,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.error || `Falha ao ${isBlocking ? 'bloquear' : 'reativar'} o acesso do colaborador.`,
        );
      }

      onSuccess(data.staff);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro inesperado ao alterar status do colaborador.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="toggle-status-modal-title"
    >
      <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg ${
                isBlocking
                  ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              }`}
            >
              <span className="material-symbols-outlined text-2xl">
                {isBlocking ? 'block' : 'check_circle'}
              </span>
            </div>
            <div>
              <h2 id="toggle-status-modal-title" className="text-base font-black text-white">
                {isBlocking ? 'Bloquear Colaborador' : 'Reativar Colaborador'}
              </h2>
              <p className="text-xs text-slate-400">
                {isBlocking
                  ? 'Suspensão imediata de acesso à unidade'
                  : 'Restauração de permissões e credenciais'}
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

        {/* Content */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
              <span className="material-symbols-outlined text-lg shrink-0">error</span>
              <span>{error}</span>
            </div>
          )}

          {/* User Preview */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-white block">{user.fullName}</span>
                <span className="text-xs text-slate-400">{user.email}</span>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {roleLabel}
              </span>
            </div>
          </div>

          {/* Impact message */}
          {isBlocking ? (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200/90 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-rose-300">
                <span className="material-symbols-outlined text-base">warning</span>
                <span>Impacto Operacional Imediato</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                O colaborador será impedido de realizar login no PDV, KDS e retaguarda. Sessões
                ativas em terminais de caixa ou expedição serão suspensas imediatamente.
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200/90 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                <span className="material-symbols-outlined text-base">verified_user</span>
                <span>Liberação de Acesso</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                As credenciais do colaborador serão reativadas, mantendo o cargo ({roleLabel}) e
                todas as permissões granulares anteriormente configuradas.
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-800 bg-slate-950/80 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-all disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleToggle}
              disabled={isSubmitting}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-lg transition-all disabled:opacity-50 active:scale-[0.98] ${
                isBlocking
                  ? 'bg-gradient-to-r from-red-600 to-rose-600 shadow-rose-950/40 hover:from-red-500 hover:to-rose-500'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-950/40 hover:from-emerald-500 hover:to-teal-500'
              }`}
            >
              {isSubmitting ? (
                <>
                  <span className="material-symbols-outlined text-base animate-spin">sync</span>
                  <span>Processando...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">
                    {isBlocking ? 'block' : 'check_circle'}
                  </span>
                  <span>{isBlocking ? 'Confirmar Bloqueio' : 'Reativar Acesso'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
