'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { OperationalNav } from '@/components/OperationalNav';
import { useTenantSession } from '@/components/providers/TenantSessionProvider';
import {
  UserMetricsSummary,
  UserFilterBar,
  UserListTable,
  UserFormModal,
  UserResetPasswordModal,
  UserStatusToggleModal,
  UserPermissionsModal,
  UserAuditLogsModal,
} from '@/components/users';
import type { StaffMember, StaffMetricsSummary } from '@/lib/user-management-service';
import type { OperationalRole } from '@/lib/rbac';

interface ToastNotice {
  type: 'success' | 'error' | 'info';
  message: string;
}

export default function UsuariosPage() {
  const { tenant } = useTenantSession();

  // Search & Filter State
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState<OperationalRole | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Data State
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [metrics, setMetrics] = useState<StaffMetricsSummary | null>(null);
  const [totalStaff, setTotalStaff] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [toastNotice, setToastNotice] = useState<ToastNotice | null>(null);

  // Modal States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);

  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [targetResetStaff, setTargetResetStaff] = useState<StaffMember | null>(null);

  const [isStatusToggleModalOpen, setIsStatusToggleModalOpen] = useState(false);
  const [targetStatusStaff, setTargetStatusStaff] = useState<StaffMember | null>(null);

  const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState(false);
  const [targetPermissionsStaff, setTargetPermissionsStaff] = useState<StaffMember | null>(null);

  const [isAuditLogsModalOpen, setIsAuditLogsModalOpen] = useState(false);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 300ms Search Debounce
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setCurrentPage(1);
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchInput]);

  // Load Staff Members & Metrics from API
  const loadStaff = useCallback(async () => {
    if (!tenant?.id) return;
    setIsLoading(true);

    try {
      const params = new URLSearchParams();
      params.set('tenantId', tenant.id);
      params.set('page', String(currentPage));
      params.set('limit', '15');

      if (debouncedSearch) {
        params.set('search', debouncedSearch);
      }

      if (selectedRole !== 'all') {
        params.set('role', selectedRole);
      }

      if (selectedStatus !== 'all') {
        params.set('status', selectedStatus);
      }

      const res = await fetch(`/api/v1/users?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || 'Falha ao buscar equipe de colaboradores.');
      }

      const json = (await res.json()) as {
        success?: boolean;
        staff?: StaffMember[];
        pagination?: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
        metrics?: StaffMetricsSummary;
      };

      if (json.success && json.staff) {
        setStaffList(json.staff);
        setTotalStaff(json.pagination?.total ?? json.staff.length);
        setTotalPages(json.pagination?.totalPages ?? 1);
        if (json.metrics) {
          setMetrics(json.metrics);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar colaboradores:', err);
      setToastNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erro ao carregar colaboradores.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [tenant?.id, currentPage, debouncedSearch, selectedRole, selectedStatus]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastNotice) return;
    const timer = setTimeout(() => setToastNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [toastNotice]);

  // Handlers for Modals
  const handleOpenCreateModal = () => {
    setEditingStaff(null);
    setIsFormModalOpen(true);
  };

  const handleEditUser = (staff: StaffMember) => {
    setEditingStaff(staff);
    setIsFormModalOpen(true);
  };

  const handleResetPassword = (staff: StaffMember) => {
    setTargetResetStaff(staff);
    setIsResetPasswordModalOpen(true);
  };

  const handleToggleStatus = (staff: StaffMember) => {
    setTargetStatusStaff(staff);
    setIsStatusToggleModalOpen(true);
  };

  const handleManagePermissions = (staff: StaffMember) => {
    setTargetPermissionsStaff(staff);
    setIsPermissionsModalOpen(true);
  };

  const handleUserSaved = (saved: StaffMember, temporaryPassword?: string) => {
    loadStaff();
    if (temporaryPassword) {
      setToastNotice({
        type: 'success',
        message: `Colaborador ${saved.fullName} cadastrado com sucesso! Credenciais geradas.`,
      });
    } else {
      setToastNotice({
        type: 'success',
        message: `Dados de ${saved.fullName} atualizados com sucesso.`,
      });
    }
  };

  const handlePasswordResetSuccess = () => {
    loadStaff();
    setToastNotice({
      type: 'success',
      message: 'Nova senha gerada e disponibilizada para cópia.',
    });
  };

  const handleStatusToggleSuccess = (updatedStaff: StaffMember) => {
    loadStaff();
    setToastNotice({
      type: 'success',
      message: `Acesso de ${updatedStaff.fullName} foi ${
        updatedStaff.isActive ? 'reativado' : 'bloqueado'
      } com sucesso.`,
    });
  };

  const handlePermissionsSaved = (updatedStaff: StaffMember) => {
    loadStaff();
    setToastNotice({
      type: 'success',
      message: `Permissões de ${updatedStaff.fullName} atualizadas com sucesso.`,
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col">
      {/* Top Navigation */}
      <OperationalNav currentTenantId={tenant?.id} />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Toast Notice */}
        {toastNotice && (
          <div
            className={`fixed top-16 right-4 sm:right-8 z-50 p-4 rounded-2xl flex items-center gap-3 text-xs font-bold border shadow-2xl transition-all animate-in slide-in-from-top-4 ${
              toastNotice.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40'
                : toastNotice.type === 'error'
                  ? 'bg-rose-950/90 text-rose-300 border-rose-500/40'
                  : 'bg-slate-900/90 text-slate-200 border-slate-700'
            }`}
          >
            <span className="material-symbols-outlined text-lg shrink-0">
              {toastNotice.type === 'success'
                ? 'check_circle'
                : toastNotice.type === 'error'
                  ? 'error'
                  : 'info'}
            </span>
            <span>{toastNotice.message}</span>
            <button
              type="button"
              onClick={() => setToastNotice(null)}
              className="text-slate-400 hover:text-white ml-2"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        )}

        {/* Header Title & Breadcrumb */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
                Operação & Retaguarda
              </span>
              <span className="text-slate-600">•</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 border border-orange-500/30 px-2 py-0.2 text-[10px] font-bold text-orange-400">
                <span className="material-symbols-outlined text-[11px]">security</span>
                Multi-Tenant RBAC
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Equipe & Gestão de Acessos
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Gerencie colaboradores da unidade{' '}
              <span className="text-white font-semibold">{tenant?.name || 'Pizzaria'}</span>, cargos
              operacionais e permissões granulares de sistema.
            </p>
          </div>
        </div>

        {/* 1. Métricas da Unidade */}
        <UserMetricsSummary metrics={metrics} isLoading={isLoading && staffList.length === 0} />

        {/* 2. Barra de Filtros e Ações */}
        <UserFilterBar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          selectedRole={selectedRole}
          onRoleChange={setSelectedRole}
          selectedStatus={selectedStatus}
          onStatusChange={setSelectedStatus}
          onOpenCreateModal={handleOpenCreateModal}
          onOpenAuditLogs={() => setIsAuditLogsModalOpen(true)}
          totalFiltered={totalStaff}
          totalTeam={metrics?.totalStaff}
          isSearching={isLoading}
        />

        {/* 3. Tabela de Colaboradores */}
        <UserListTable
          users={staffList}
          isLoading={isLoading}
          pizzeriaName={tenant?.name}
          onEditUser={handleEditUser}
          onResetPassword={handleResetPassword}
          onToggleStatus={handleToggleStatus}
          onManagePermissions={handleManagePermissions}
          currentPage={currentPage}
          totalPages={totalPages}
          totalUsers={totalStaff}
          onPageChange={setCurrentPage}
          onOpenCreateModal={handleOpenCreateModal}
        />
      </main>

      {/* Modals */}
      <UserFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        user={editingStaff}
        tenantId={tenant?.id || ''}
        onSuccess={handleUserSaved}
      />

      <UserResetPasswordModal
        isOpen={isResetPasswordModalOpen}
        onClose={() => setIsResetPasswordModalOpen(false)}
        user={targetResetStaff}
        tenantId={tenant?.id || ''}
        onSuccess={handlePasswordResetSuccess}
      />

      <UserStatusToggleModal
        isOpen={isStatusToggleModalOpen}
        onClose={() => setIsStatusToggleModalOpen(false)}
        user={targetStatusStaff}
        tenantId={tenant?.id || ''}
        onSuccess={handleStatusToggleSuccess}
      />

      <UserPermissionsModal
        isOpen={isPermissionsModalOpen}
        onClose={() => setIsPermissionsModalOpen(false)}
        user={targetPermissionsStaff}
        tenantId={tenant?.id || ''}
        onSuccess={handlePermissionsSaved}
      />

      <UserAuditLogsModal
        isOpen={isAuditLogsModalOpen}
        onClose={() => setIsAuditLogsModalOpen(false)}
        tenantId={tenant?.id || ''}
      />
    </div>
  );
}
