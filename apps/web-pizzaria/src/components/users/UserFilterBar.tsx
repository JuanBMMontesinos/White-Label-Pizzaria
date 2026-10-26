'use client';

import React from 'react';
import type { OperationalRole } from '@/lib/rbac';

export interface UserFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  selectedRole: OperationalRole | 'all';
  onRoleChange: (role: OperationalRole | 'all') => void;
  selectedStatus: 'all' | 'active' | 'inactive';
  onStatusChange: (status: 'all' | 'active' | 'inactive') => void;
  onOpenCreateModal: () => void;
  onOpenAuditLogs: () => void;
  totalFiltered?: number;
  totalTeam?: number;
  isSearching?: boolean;
}

interface RolePillOption {
  id: OperationalRole | 'all';
  label: string;
  icon: string;
}

interface StatusPillOption {
  id: 'all' | 'active' | 'inactive';
  label: string;
  icon: string;
}

const ROLE_OPTIONS: readonly RolePillOption[] = [
  { id: 'all', label: 'Todos os Cargos', icon: 'clear_all' },
  { id: 'tenant_admin', label: 'Gestor / Admin', icon: 'admin_panel_settings' },
  { id: 'attendant', label: 'Atendimento / Caixa', icon: 'point_of_sale' },
  { id: 'kitchen', label: 'Cozinha / Pizzaiolo', icon: 'local_fire_department' },
  { id: 'courier', label: 'Entregador / Expedição', icon: 'two_wheeler' },
];

const STATUS_OPTIONS: readonly StatusPillOption[] = [
  { id: 'all', label: 'Todos os Status', icon: 'filter_list' },
  { id: 'active', label: 'Ativos', icon: 'check_circle' },
  { id: 'inactive', label: 'Inativos', icon: 'block' },
];

export function UserFilterBar({
  searchValue,
  onSearchChange,
  selectedRole,
  onRoleChange,
  selectedStatus,
  onStatusChange,
  onOpenCreateModal,
  onOpenAuditLogs,
  totalFiltered,
  totalTeam,
  isSearching = false,
}: UserFilterBarProps) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-sm space-y-4">
      {/* Top action row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400 border border-orange-500/20">
            <span className="material-symbols-outlined text-xl">manage_accounts</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-white tracking-tight">
                Controle de Colaboradores & Acessos
              </h2>
              {typeof totalTeam === 'number' && (
                <span className="rounded-full bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                  {totalFiltered !== undefined && totalFiltered !== totalTeam
                    ? `${totalFiltered} de ${totalTeam}`
                    : `${totalTeam} colaboradores`}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Gerencie credenciais operacionais, permissões granulares e conformidade LGPD
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            data-testid="audit-logs-button"
            onClick={onOpenAuditLogs}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-all active:scale-[0.98]"
            title="Visualizar histórico de ações, alterações de permissão e acessos sob LGPD"
          >
            <span className="material-symbols-outlined text-base text-slate-400">policy</span>
            <span>Histórico de Auditoria (LGPD)</span>
          </button>

          <button
            type="button"
            data-testid="new-user-button"
            onClick={onOpenCreateModal}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-orange-950/40 hover:from-red-500 hover:to-orange-400 transition-all active:scale-[0.98]"
          >
            <span className="material-symbols-outlined text-base">person_add</span>
            <span>+ Novo Colaborador</span>
          </button>
        </div>
      </div>

      {/* Search Input Row */}
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
          <span className="material-symbols-outlined text-xl">
            {isSearching ? 'sync' : 'search'}
          </span>
        </div>
        <input
          type="text"
          data-testid="user-search-input"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar por nome, e-mail ou telefone..."
          className="w-full rounded-xl border border-slate-800 bg-slate-950/70 pl-11 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition-all font-sans"
        />
        {searchValue.length > 0 && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-500 hover:text-white transition-colors"
            title="Limpar busca"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        )}
      </div>

      {/* Filter Pills Row */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pt-1">
        {/* Role Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
            <span className="material-symbols-outlined text-sm">badge</span>
            Cargo:
          </span>
          {ROLE_OPTIONS.map((opt) => {
            const isSelected = selectedRole === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onRoleChange(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 hover:text-white border border-slate-700/60'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{opt.icon}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
            <span className="material-symbols-outlined text-sm">toggle_on</span>
            Status:
          </span>
          {STATUS_OPTIONS.map((opt) => {
            const isSelected = selectedStatus === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onStatusChange(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-slate-200 text-slate-900 shadow-sm'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 hover:text-white border border-slate-700/60'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{opt.icon}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
