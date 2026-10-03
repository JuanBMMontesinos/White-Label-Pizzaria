'use client';

import { useState } from 'react';
import { Modal, Button, Badge } from '@pizzaria/ui';
import type { TenantWithDetails } from '../lib/data/types';

interface SecurityBlockModalProps {
  tenant: TenantWithDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (tenantId: string, active: boolean, reason: string) => Promise<void>;
}

const PRESET_SUSPENSION_REASONS = [
  'Inadimplência financeira de mensalidade vencida há mais de 10 dias',
  'Falha reiterada de conciliação bancária / Split suspenso',
  'Pausa operacional solicitada pelo proprietário',
  'Suspeita de atividade não autorizada / Fraude em pedidos',
  'Descumprimento de termos de serviço White-Label',
];

export function SecurityBlockModal({
  tenant,
  isOpen,
  onClose,
  onConfirm,
}: SecurityBlockModalProps) {
  const [selectedReason, setSelectedReason] = useState(PRESET_SUSPENSION_REASONS[0]!);
  const [customNotes, setCustomNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (!tenant) return null;

  const isSuspending = tenant.active; // If currently active, we are suspending; if already suspended, we are reactivating.

  const handleAction = async () => {
    setIsLoading(true);
    try {
      const fullReason = isSuspending
        ? customNotes.trim()
          ? `${selectedReason} - ${customNotes}`
          : selectedReason
        : 'Regularização financeira confirmada pelo superadmin';

      await onConfirm(tenant.id, !tenant.active, fullReason);
      onClose();
    } catch (err) {
      console.error('Falha ao alterar status de segurança', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title={
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-lg text-white shadow-md ${
              isSuspending ? 'bg-rose-600' : 'bg-emerald-600'
            }`}
          >
            {isSuspending ? '🔒' : '🔓'}
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-text-main-light dark:text-text-main-dark">
              {isSuspending ? 'Bloqueio de Segurança por Inadimplência' : 'Reativação de Instância'}
            </h3>
            <p className="text-xs text-text-sec-light dark:text-text-sec-dark font-medium">
              {tenant.business_name} ({tenant.slug}.pizzaria.app)
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Warning Callout Box */}
        {isSuspending ? (
          <div className="p-4 rounded-xl border border-rose-300 bg-rose-50/90 dark:border-rose-900/70 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs">
            <div className="flex items-center gap-2 font-extrabold mb-1">
              <span>⚠️ ATENÇÃO: AÇÃO IMEDIATA DE ALTO IMPACTO</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] leading-relaxed">
              <li>
                <strong>Cardápio público desativado:</strong> Clientes finais verão tela de
                manutenção.
              </li>
              <li>
                <strong>Acesso ao painel suspenso:</strong> Acesso da cozinha e atendimento
                bloqueados.
              </li>
              <li>
                <strong>Auditoria gravada:</strong> Esta ação gera evento criptográfico imutável em{' '}
                <code className="bg-rose-100 dark:bg-rose-900 px-1 py-0.5 rounded font-mono">
                  audit_logs
                </code>
                .
              </li>
            </ul>
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50/90 dark:border-emerald-900/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs">
            <div className="flex items-center gap-2 font-extrabold mb-1">
              <span>✅ RESTAURAÇÃO DE OPERAÇÃO</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              O cardápio público da pizzaria voltará ao ar imediatamente e o lojista poderá voltar a
              receber pedidos e operar o painel de atendimento.
            </p>
          </div>
        )}

        {/* Tenant Summary Card */}
        <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark flex items-center justify-between text-xs">
          <div>
            <span className="font-bold text-text-main-light dark:text-text-main-dark block">
              {tenant.business_name}
            </span>
            <span className="text-text-sec-light dark:text-text-sec-dark text-[11px]">
              CNPJ: {tenant.cnpj} • Plano: {tenant.plan}
            </span>
          </div>
          <Badge variant={tenant.active ? 'success' : 'error'} size="sm">
            {tenant.active ? 'Ativa' : 'Suspensa'}
          </Badge>
        </div>

        {/* Reason Selector (only for suspension) */}
        {isSuspending && (
          <div className="space-y-2">
            <label className="text-xs font-bold text-text-main-light dark:text-text-main-dark block">
              Motivo do Bloqueio de Segurança *
            </label>
            <select
              value={selectedReason}
              onChange={(e) => setSelectedReason(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-text-main-light dark:text-text-main-dark focus:ring-2 focus:ring-rose-500"
            >
              {PRESET_SUSPENSION_REASONS.map((r, i) => (
                <option key={i} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <textarea
              placeholder="Observações complementares para o log de auditoria..."
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-text-main-light dark:text-text-main-dark focus:ring-2 focus:ring-rose-500"
            />
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-3 border-t border-border-light dark:border-border-dark flex items-center justify-end gap-3">
          <Button type="button" variant="ghost" size="md" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>

          <Button
            type="button"
            variant={isSuspending ? 'danger' : 'primary'}
            size="md"
            isLoading={isLoading}
            onClick={handleAction}
            className={`font-extrabold shadow-md ${
              isSuspending
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {isSuspending ? '🔒 Suspender e Bloquear em 1 Clique' : '🔓 Reativar Instância Agora'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
