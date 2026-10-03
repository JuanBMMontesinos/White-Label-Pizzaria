'use client';

import { useState, useEffect } from 'react';
import { Modal, Badge } from '@pizzaria/ui';
import { formatDateTime } from '../lib/utils/formatters';
import type { AuditLogItem } from '../lib/data/types';

interface AuditLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AuditLogsModal({ isOpen, onClose }: AuditLogsModalProps) {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setIsLoading(true);
    fetch('/api/audit-logs')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setLogs(data.data);
        }
      })
      .catch((err) => console.error('Erro ao carregar logs de auditoria', err))
      .finally(() => setIsLoading(false));
  }, [isOpen]);

  const getActionBadge = (action: string) => {
    if (action.includes('SUSPENSION') || action.includes('BLOCK')) {
      return (
        <Badge variant="error" size="sm">
          🔒 Bloqueio de Segurança
        </Badge>
      );
    }
    if (action.includes('REACTIVATION')) {
      return (
        <Badge variant="success" size="sm">
          🔓 Reativação de Instância
        </Badge>
      );
    }
    if (action.includes('CREATE')) {
      return (
        <Badge variant="info" size="sm">
          🚀 Onboarding White-Label
        </Badge>
      );
    }
    return (
      <Badge variant="default" size="sm">
        ⚙️ {action}
      </Badge>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-neutral-800 text-white flex items-center justify-center font-bold text-lg shadow-sm">
            🛡️
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-text-main-light dark:text-text-main-dark">
              Trilha de Auditoria & Segurança Global (SIEM)
            </h3>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
              Registro imutável em conformidade com LGPD e rastreabilidade de ações executivas
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {isLoading ? (
          <div className="py-12 text-center text-xs text-text-sec-light dark:text-text-sec-dark font-medium animate-pulse">
            Carregando registros de auditoria em tempo real...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-xs text-text-sec-light dark:text-text-sec-dark">
            Nenhum evento de auditoria registrado no período.
          </div>
        ) : (
          <div className="divide-y divide-border-light dark:divide-border-dark max-h-[500px] overflow-y-auto">
            {logs.map((log) => (
              <div
                key={log.id}
                className="py-3 px-2 transition-colors hover:bg-surface-light-subtle/60 dark:hover:bg-surface-dark-subtle/60 rounded-xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {getActionBadge(log.action)}
                      <span className="font-extrabold text-xs text-text-main-light dark:text-text-main-dark">
                        {log.tenant_name || 'Operação Global do Ecossistema'}
                      </span>
                    </div>

                    <div className="text-[11px] text-text-sec-light dark:text-text-sec-dark flex items-center gap-2">
                      <span>
                        Ator:{' '}
                        <strong className="text-text-main-light dark:text-text-main-dark">
                          {log.actor_name}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        IP: <code className="font-mono">{log.ip_address}</code>
                      </span>
                      <span>•</span>
                      <span>{formatDateTime(log.timestamp)}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}
                    className="text-xs font-bold text-primary hover:underline shrink-0"
                  >
                    {expandedLogId === log.id ? 'Ocultar JSON' : 'Ver Detalhes'}
                  </button>
                </div>

                {/* Details Accordion */}
                {expandedLogId === log.id && (
                  <div className="mt-3 p-3 rounded-xl bg-neutral-950 text-neutral-200 font-mono text-[11px] overflow-x-auto shadow-inner border border-neutral-800">
                    <pre>{JSON.stringify(log.details, null, 2)}</pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
