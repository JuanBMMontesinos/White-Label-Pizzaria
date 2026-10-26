'use client';

import React, { useState, useEffect } from 'react';
import type { StaffMember } from '@/lib/user-management-service';
import { getRoleLabel } from '@/lib/rbac';

export interface UserResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: StaffMember | null;
  tenantId: string;
  onSuccess?: (temporaryPassword: string) => void;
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

export function UserResetPasswordModal({
  isOpen,
  onClose,
  user,
  tenantId,
  onSuccess,
}: UserResetPasswordModalProps) {
  const [customPassword, setCustomPassword] = useState('');
  const [useCustomPassword, setUseCustomPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setCustomPassword('');
      setUseCustomPassword(false);
      setIsSubmitting(false);
      setError(null);
      setTemporaryPassword(null);
      setCopiedKey(null);
    }
  }, [isOpen]);

  if (!isOpen || !user) return null;

  const handleResetPassword = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      const passwordToSend =
        useCustomPassword && customPassword.trim().length >= 8
          ? customPassword.trim()
          : generateStrongPassword();

      const res = await fetch(`/api/v1/users/${user.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          newPassword: passwordToSend,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao redefinir a senha do colaborador.');
      }

      const generatedCred = data.temporaryPassword || passwordToSend;
      setTemporaryPassword(generatedCred);
      onSuccess?.(generatedCred);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao redefinir senha.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyPassword = async () => {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopiedKey('password');
      setTimeout(() => setCopiedKey(null), 2500);
    } catch (err) {
      console.error('Falha ao copiar senha:', err);
    }
  };

  const handleCopyWhatsAppMessage = async () => {
    if (!temporaryPassword || !user) return;
    const msg = `Olá ${user.fullName}, sua senha de acesso ao sistema da Pizzaria foi redefinida.\n\nE-mail: ${user.email}\nNova Senha: ${temporaryPassword}\n\nPor favor, faça login e altere sua senha no primeiro acesso.`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedKey('message');
      setTimeout(() => setCopiedKey(null), 2500);
    } catch (err) {
      console.error('Falha ao copiar mensagem:', err);
    }
  };

  const roleLabel = getRoleLabel(user.role);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-modal-title"
    >
      <div className="relative w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center shadow-lg">
              <span className="material-symbols-outlined text-2xl">lock_reset</span>
            </div>
            <div>
              <h2 id="reset-password-modal-title" className="text-base font-black text-white">
                Redefinir Senha de Acesso
              </h2>
              <p className="text-xs text-slate-400">
                Gere uma nova credencial temporária para o colaborador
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
        <div className="p-6 space-y-5">
          {/* Target user info card */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div>
              <div className="text-xs font-bold text-white">{user.fullName}</div>
              <div className="text-[11px] text-slate-400">{user.email}</div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {roleLabel}
            </span>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
              <span className="material-symbols-outlined text-lg shrink-0">error</span>
              <span>{error}</span>
            </div>
          )}

          {/* Success Step: Temporary password generated */}
          {temporaryPassword ? (
            <div className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                  <span className="material-symbols-outlined text-base">check_circle</span>
                  <span>Senha Redefinida com Sucesso!</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/20 flex items-center justify-between">
                  <span className="font-mono text-sm sm:text-base font-extrabold text-emerald-300 tracking-wider">
                    {temporaryPassword}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPassword}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold transition-all"
                  >
                    <span className="material-symbols-outlined text-sm">
                      {copiedKey === 'password' ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedKey === 'password' ? 'Copiada!' : 'Copiar'}</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Esta senha temporária não será exibida novamente após fechar esta janela. Envie-a
                  imediatamente ao colaborador.
                </p>
              </div>

              {/* Quick WhatsApp message action */}
              <button
                type="button"
                onClick={handleCopyWhatsAppMessage}
                className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-slate-700 text-xs font-bold text-slate-200 hover:text-white transition-all"
              >
                <span className="material-symbols-outlined text-base text-emerald-400">chat</span>
                <span>
                  {copiedKey === 'message'
                    ? 'Mensagem Formatada Copiada!'
                    : 'Copiar Mensagem Pronta para WhatsApp'}
                </span>
              </button>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors"
                >
                  Concluir
                </button>
              </div>
            </div>
          ) : (
            /* Action Step: Before generating */
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs text-slate-300 space-y-2">
                <div className="flex items-center gap-2 font-bold text-white">
                  <span className="material-symbols-outlined text-base text-sky-400">info</span>
                  <span>O que acontece ao redefinir?</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  A senha anterior será invalidada imediatamente. Uma nova credencial temporária
                  será gerada pelo motor criptográfico seguro da pizzaria.
                </p>
              </div>

              {/* Custom password toggle */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    Definir senha específica manualmente?
                  </span>
                  <button
                    type="button"
                    onClick={() => setUseCustomPassword(!useCustomPassword)}
                    className="text-xs font-bold text-orange-400 hover:text-orange-300 transition-colors"
                  >
                    {useCustomPassword ? 'Gerar automática' : 'Digitar manual'}
                  </button>
                </div>

                {useCustomPassword && (
                  <input
                    type="text"
                    value={customPassword}
                    onChange={(e) => setCustomPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none transition-all"
                  />
                )}
              </div>

              {/* Footer Buttons */}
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
                  onClick={handleResetPassword}
                  disabled={isSubmitting || (useCustomPassword && customPassword.trim().length < 8)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 text-xs font-bold text-white shadow-lg shadow-sky-950/40 hover:from-sky-500 hover:to-blue-500 transition-all disabled:opacity-50 active:scale-[0.98]"
                >
                  {isSubmitting ? (
                    <>
                      <span className="material-symbols-outlined text-base animate-spin">sync</span>
                      <span>Redefinindo...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">vpn_key</span>
                      <span>Gerar Nova Senha</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
