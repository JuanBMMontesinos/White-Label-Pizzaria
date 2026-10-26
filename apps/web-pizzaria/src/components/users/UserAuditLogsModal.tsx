'use client';

import React, { useState, useEffect, useCallback } from 'react';
import type { StaffAuditLogEntry } from '@/lib/user-management-service';

export interface UserAuditLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
}

/**
 * Returns formatted date & time in Brazilian locale
 */
function formatDateTimeBR(iso: string | null | undefined): string {
  if (!iso) return 'Data não informada';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Data inválida';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return 'Data inválida';
  }
}

/**
 * Returns friendly action description and badge styling using exhaustive switch
 * complying with GEMINI.md security rules against object injection sinks.
 */
function getActionBadge(action: string): { label: string; badgeClass: string; icon: string } {
  switch (action) {
    case 'user_created':
      return {
        label: 'Colaborador Criado',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        icon: 'person_add',
      };
    case 'user_updated':
      return {
        label: 'Cadastro Atualizado',
        badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
        icon: 'edit',
      };
    case 'user_status_changed':
    case 'user_deactivated':
      return {
        label: 'Status Alterado',
        badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
        icon: 'block',
      };
    case 'password_reset':
      return {
        label: 'Senha Redefinida',
        badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
        icon: 'lock_reset',
      };
    case 'permissions_updated':
      return {
        label: 'Permissões Alteradas',
        badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        icon: 'lock_person',
      };
    default:
      return {
        label: action,
        badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
        icon: 'info',
      };
  }
}

export function UserAuditLogsModal({ isOpen, onClose, tenantId }: UserAuditLogsModalProps) {
  const [logs, setLogs] = useState<StaffAuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/users?tenantId=${tenantId}&includeAuditLogs=true&limit=1`);
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao buscar logs de auditoria.');
      }

      setLogs(data.auditLogs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao consultar auditoria.');
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen, fetchLogs]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-logs-modal-title"
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center shadow-lg">
              <span className="material-symbols-outlined text-2xl">policy</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="audit-logs-modal-title"
                  className="text-base sm:text-lg font-black text-white"
                >
                  Histórico de Auditoria & Conformidade LGPD
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  Imutável
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Registro de criação, alteração de permissões e redefinição de senhas da unidade
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
            aria-label="Fechar"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 flex items-start gap-2.5">
            <span className="material-symbols-outlined text-base text-slate-300 shrink-0 mt-0.5">
              verified
            </span>
            <span>
              Conformidade com o Art. 6º da Lei Geral de Proteção de Dados (LGPD - Lei 13.709/2018).
              Todas as ações de privilégio, concessão de acesso e redefinição são rastreadas com IP,
              autor e timestamp.
            </span>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
              <span className="material-symbols-outlined text-lg shrink-0">error</span>
              <span>{error}</span>
            </div>
          )}

          {isLoading ? (
            <div className="p-12 text-center space-y-3">
              <span className="material-symbols-outlined text-3xl text-slate-400 animate-spin">
                sync
              </span>
              <p className="text-xs text-slate-400">Consultando trilha de auditoria...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <span className="material-symbols-outlined text-3xl text-slate-600">history</span>
              <p className="text-xs text-slate-400">
                Nenhum registro de auditoria encontrado para esta unidade.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => {
                const actionInfo = getActionBadge(log.action);
                const formattedDate = formatDateTimeBR(log.timestamp);

                return (
                  <div
                    key={log.id}
                    className="p-4 rounded-2xl border border-slate-800 bg-slate-950/50 hover:bg-slate-950/80 transition-colors space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${actionInfo.badgeClass}`}
                        >
                          <span className="material-symbols-outlined text-xs">
                            {actionInfo.icon}
                          </span>
                          {actionInfo.label}
                        </span>
                        <span className="text-xs font-semibold text-white">
                          Por: {log.actorName || 'Gestor Autorizado'}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">{formattedDate}</span>
                    </div>

                    <div className="text-xs text-slate-300 font-mono bg-slate-900/80 p-2.5 rounded-xl border border-slate-800/80 overflow-x-auto">
                      <span className="text-slate-400">Alvo: </span>
                      <span className="text-white">{log.resource}</span>
                      {log.details && (
                        <div className="mt-1 text-[11px] text-slate-400">
                          {JSON.stringify(log.details)}
                        </div>
                      )}
                    </div>

                    {log.ipAddress && (
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">lan</span>
                        <span>IP de Origem: {log.ipAddress}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-slate-800 bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
