'use client';

import { useState, useEffect } from 'react';
import { Navbar } from '../../components/Navbar';
import { TenantListTable } from '../../components/TenantListTable';
import { TenantOnboardingWizard } from '../../components/TenantOnboardingWizard';
import { SecurityBlockModal } from '../../components/SecurityBlockModal';
import { StorePreviewModal } from '../../components/StorePreviewModal';
import { AuditLogsModal } from '../../components/AuditLogsModal';
import { Badge, Button } from '@pizzaria/ui';
import type { TenantWithDetails } from '../../lib/data/types';

export default function TenantsManagementPage() {
  const [tenants, setTenants] = useState<TenantWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modals state
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [selectedSecurityTenant, setSelectedSecurityTenant] = useState<TenantWithDetails | null>(
    null,
  );
  const [selectedPreviewTenant, setSelectedPreviewTenant] = useState<TenantWithDetails | null>(
    null,
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadTenants = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/tenants');
      const data = await res.json();
      if (data.success && data.data) {
        setTenants(data.data);
      }
    } catch (err) {
      console.error('Erro ao listar pizzarias', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTenants();
  }, []);

  const handleSecurityAction = async (tenantId: string, active: boolean, reason: string) => {
    try {
      const res = await fetch(`/api/tenants/${tenantId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active, reason }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao atualizar status de segurança');
      }

      setToastMessage(
        active
          ? 'Instância reativada com sucesso! O cardápio público e acesso ao painel foram liberados.'
          : 'Instância suspensa por inadimplência! Cardápio público desativado e log de auditoria gravado.',
      );
      setTimeout(() => setToastMessage(null), 6000);

      // Reload tenants
      await loadTenants();
    } catch (err) {
      console.error('Erro ao executar ação de segurança', err);
      alert(err instanceof Error ? err.message : 'Erro na operação de segurança');
    }
  };

  const activeCount = tenants.filter((t) => t.active).length;
  const suspendedCount = tenants.filter(
    (t) => !t.active || t.subscription_status === 'suspended_overdue',
  ).length;
  const trialCount = tenants.filter((t) => t.subscription_status === 'trial').length;

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark font-body text-text-main-light dark:text-text-main-dark transition-colors">
      <Navbar
        onOpenAuditLogs={() => setIsAuditModalOpen(true)}
        onOpenNewTenant={() => setIsWizardOpen(true)}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-light/80 dark:border-border-dark/80 pb-6">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-text-main-light dark:text-text-main-dark">
                Gestão de Pizzarias & Onboarding White-Label
              </h1>
              <Badge variant="primary" size="md">
                Multi-Tenant Master
              </Badge>
            </div>
            <p className="mt-1 text-sm text-text-sec-light dark:text-text-sec-dark max-w-3xl">
              Gerencie todas as lojas contratantes, monitore faturamento acumulado, datas de
              renovação, bloqueie instâncias inadimplentes em 1 clique e crie novos clientes com
              identidade visual própria.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsAuditModalOpen(true)}
              className="text-xs"
            >
              🛡️ Logs Auditoria
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsWizardOpen(true)}
              className="text-xs font-bold shadow-sm"
            >
              + Nova Pizzaria (Onboarding)
            </Button>
          </div>
        </div>

        {/* Action Toast Alert */}
        {toastMessage && (
          <div className="p-3.5 rounded-xl border border-primary/40 bg-primary/10 dark:bg-primary/20 text-primary-dark dark:text-primary-light text-xs font-bold flex items-center justify-between animate-in fade-in duration-200 shadow-sm">
            <span>🛡️ {toastMessage}</span>
            <button onClick={() => setToastMessage(null)} className="text-sm font-bold">
              ✕
            </button>
          </div>
        )}

        {/* Quick Health Summary Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark shadow-sm">
            <span className="text-[11px] font-bold text-text-sec-light dark:text-text-sec-dark uppercase tracking-wider block">
              Total de Instâncias
            </span>
            <span className="text-2xl font-extrabold text-text-main-light dark:text-text-main-dark block mt-1">
              {tenants.length} Lojas
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark shadow-sm">
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
              Operação Normal
            </span>
            <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 block mt-1">
              {activeCount} Ativas
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark shadow-sm">
            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
              Inadimplência / Bloqueadas
            </span>
            <span className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 block mt-1">
              {suspendedCount} Suspensas
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark shadow-sm">
            <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block">
              Em Avaliação
            </span>
            <span className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 block mt-1">
              {trialCount} Trial (14d)
            </span>
          </div>
        </div>

        {/* Tenant List Table with 1-Click Security Controls */}
        <section aria-label="Tabela de Lojas e Inadimplência">
          {isLoading && tenants.length === 0 ? (
            <div className="h-64 rounded-2xl bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark flex items-center justify-center text-xs text-text-sec-light dark:text-text-sec-dark font-medium animate-pulse">
              Carregando instâncias de pizzarias...
            </div>
          ) : (
            <TenantListTable
              tenants={tenants}
              onOpenSecurityBlock={(tenant) => setSelectedSecurityTenant(tenant)}
              onOpenNewTenant={() => setIsWizardOpen(true)}
              onPreviewStore={(tenant) => setSelectedPreviewTenant(tenant)}
            />
          )}
        </section>
      </main>

      {/* Onboarding Wizard Modal */}
      <TenantOnboardingWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onSuccess={(newTenant) => {
          setToastMessage(
            `Nova instância "${newTenant.business_name}" (${newTenant.slug}.pizzaria.app) provisionada com sucesso!`,
          );
          setTimeout(() => setToastMessage(null), 6000);
          loadTenants();
        }}
      />

      {/* Security Block / Reactivation Confirmation Modal */}
      <SecurityBlockModal
        tenant={selectedSecurityTenant}
        isOpen={!!selectedSecurityTenant}
        onClose={() => setSelectedSecurityTenant(null)}
        onConfirm={handleSecurityAction}
      />

      {/* White-Label Store & Menu Live Preview Modal */}
      <StorePreviewModal
        tenant={selectedPreviewTenant}
        isOpen={!!selectedPreviewTenant}
        onClose={() => setSelectedPreviewTenant(null)}
        onToggleSecurityBlock={(tenant) => setSelectedSecurityTenant(tenant)}
        onUpdateTenantUrls={(updatedTenant) => {
          setSelectedPreviewTenant(updatedTenant);
          setTenants((prev) => prev.map((t) => (t.id === updatedTenant.id ? updatedTenant : t)));
        }}
      />

      {/* Audit Logs SIEM Modal */}
      <AuditLogsModal isOpen={isAuditModalOpen} onClose={() => setIsAuditModalOpen(false)} />
    </div>
  );
}
