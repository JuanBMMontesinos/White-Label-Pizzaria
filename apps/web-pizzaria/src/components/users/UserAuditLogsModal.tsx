'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { StaffAuditLogEntry } from '@/lib/user-management-service';

export interface UserAuditLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
}

/**
 * Returns formatted date & time in Brazilian locale (pt-BR)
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
 * Returns friendly action description, badge styling and icon using exhaustive switch
 * complying with GEMINI.md security rules against object injection sinks.
 */
function getActionBadge(action: string): { label: string; badgeClass: string; icon: string } {
  switch (action) {
    case 'USER_CREATED':
    case 'user_created':
      return {
        label: 'Colaborador Criado',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        icon: 'person_add',
      };
    case 'USER_UPDATED':
    case 'user_updated':
      return {
        label: 'Cadastro Atualizado',
        badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
        icon: 'edit',
      };
    case 'USER_STATUS_CHANGED':
    case 'user_status_changed':
    case 'user_deactivated':
      return {
        label: 'Status Operacional',
        badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
        icon: 'toggle_on',
      };
    case 'USER_PASSWORD_RESET':
    case 'password_reset':
      return {
        label: 'Senha Redefinida',
        badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
        icon: 'lock_reset',
      };
    case 'USER_PERMISSIONS_UPDATED':
    case 'permissions_updated':
      return {
        label: 'Permissões Atualizadas',
        badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        icon: 'admin_panel_settings',
      };
    default:
      return {
        label: action,
        badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
        icon: 'info',
      };
  }
}

/**
 * Formats a summarized, human-readable description of the audit action
 */
function formatAuditSummary(action: string, details: Record<string, unknown> | null): string {
  if (!details) return 'Ação operacional registrada no sistema.';

  switch (action) {
    case 'USER_CREATED':
    case 'user_created': {
      const name = typeof details.full_name === 'string' ? details.full_name : '';
      const email = typeof details.email === 'string' ? details.email : '';
      const role = typeof details.role === 'string' ? details.role : '';
      return `Colaborador ${name || 'N/A'}${email ? ` (${email})` : ''} cadastrado com cargo "${role || 'N/A'}".`;
    }
    case 'USER_UPDATED':
    case 'user_updated': {
      const name = typeof details.target_user_name === 'string' ? details.target_user_name : '';
      const changes = Array.isArray(details.updated_fields)
        ? details.updated_fields.join(', ')
        : '';
      return `Dados cadastrais de ${name || 'colaborador'} alterados.${changes ? ` Campos: ${changes}.` : ''}`;
    }
    case 'USER_STATUS_CHANGED':
    case 'user_status_changed':
    case 'user_deactivated': {
      const name = typeof details.target_user_name === 'string' ? details.target_user_name : '';
      const isNowActive = details.new_status === true || details.is_active === true;
      return `Acesso de ${name || 'colaborador'} foi ${isNowActive ? 'REATIVADO' : 'BLOQUEADO'}.`;
    }
    case 'USER_PASSWORD_RESET':
    case 'password_reset': {
      const name = typeof details.target_user_name === 'string' ? details.target_user_name : '';
      return `Senha de acesso do colaborador ${name || 'alvo'} redefinida com nova credencial provisória.`;
    }
    case 'USER_PERMISSIONS_UPDATED':
    case 'permissions_updated': {
      const name = typeof details.target_user_name === 'string' ? details.target_user_name : '';
      const isReset = details.reset_to_default === true;
      const count = typeof details.overrides_count === 'number' ? details.overrides_count : 0;
      if (isReset) {
        return `Permissões de ${name || 'colaborador'} restauradas para o padrão do cargo.`;
      }
      return `Controle de acessos de ${name || 'colaborador'} atualizado (${count} permissão(ões) customizada(s)).`;
    }
    default:
      return JSON.stringify(details);
  }
}

export function UserAuditLogsModal({ isOpen, onClose, tenantId }: UserAuditLogsModalProps) {
  const [logs, setLogs] = useState<StaffAuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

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

  // Filter logs by search query
  const filteredLogs = useMemo(() => {
    if (!searchFilter.trim()) return logs;
    const query = searchFilter.toLowerCase();

    return logs.filter((log) => {
      const actionInfo = getActionBadge(log.action);
      const summary = formatAuditSummary(log.action, log.details);
      const actor = log.actorName || '';
      const ip = log.ipAddress || '';

      return (
        actionInfo.label.toLowerCase().includes(query) ||
        summary.toLowerCase().includes(query) ||
        actor.toLowerCase().includes(query) ||
        ip.toLowerCase().includes(query) ||
        log.resource.toLowerCase().includes(query)
      );
    });
  }, [logs, searchFilter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-logs-modal-title"
    >
      <div
        data-testid="audit-logs-modal"
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden"
      >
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
            aria-label="Fechar modal"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Toolbar: Busca e Atualização */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 px-6 py-3 border-b border-slate-800 bg-slate-950/30">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-base text-slate-500">
              search
            </span>
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Buscar por colaborador, gestor, ação ou IP..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/80 pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none transition-all"
            />
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-all disabled:opacity-50"
          >
            <span
              className={`material-symbols-outlined text-sm ${isLoading ? 'animate-spin' : ''}`}
            >
              sync
            </span>
            <span>Atualizar</span>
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
              Todas as ações de criação, concessão de acesso, alteração de status e redefinição de
              senhas são rastreadas com IP, autor e timestamp imutável.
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
              <p className="text-xs text-slate-400">
                Consultando trilha de auditoria da unidade...
              </p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <span className="material-symbols-outlined text-3xl text-slate-600">history</span>
              <p className="text-xs text-slate-400">
                {searchFilter
                  ? `Nenhum registro encontrado para "${searchFilter}".`
                  : 'Nenhum registro de auditoria encontrado para esta unidade.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLogs.map((log) => {
                const actionInfo = getActionBadge(log.action);
                const formattedDate = formatDateTimeBR(log.timestamp);
                const summary = formatAuditSummary(log.action, log.details);

                return (
                  <div
                    key={log.id}
                    className="p-4 rounded-2xl border border-slate-800 bg-slate-950/50 hover:bg-slate-950/80 transition-colors space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${actionInfo.badgeClass}`}
                        >
                          <span className="material-symbols-outlined text-xs">
                            {actionInfo.icon}
                          </span>
                          {actionInfo.label}
                        </span>
                        <span className="text-xs font-semibold text-white">
                          Por:{' '}
                          <span className="text-amber-300">
                            {log.actorName || 'Gestor Autorizado'}
                          </span>
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">{formattedDate}</span>
                    </div>

                    {/* Resumo da Ação */}
                    <p className="text-xs text-slate-200 font-medium">{summary}</p>

                    {/* Detalhes Técnicos & Metadados */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/60 text-[10px] text-slate-400">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1 font-mono">
                          <span className="text-slate-500">Recurso:</span>
                          <span className="text-slate-300">{log.resource}</span>
                        </span>
                        {log.ipAddress && (
                          <span className="flex items-center gap-1 font-mono">
                            <span className="material-symbols-outlined text-xs text-slate-500">
                              lan
                            </span>
                            <span>IP: {log.ipAddress}</span>
                          </span>
                        )}
                      </div>

                      <span className="font-mono text-slate-600 text-[9px]">
                        ID: {log.id.slice(0, 8)}...
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-500">
            {filteredLogs.length} registro(s) exibido(s)
          </span>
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
