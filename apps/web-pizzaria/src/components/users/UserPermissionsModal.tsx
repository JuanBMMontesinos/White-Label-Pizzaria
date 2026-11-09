'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { StaffMember, UserPermissionsMatrix } from '@/lib/user-management-service';
import {
  PERMISSION_CATALOG,
  getDefaultPermissionsForRole,
  type PermissionKey,
  type PermissionModuleId,
  type PermissionDefinition,
} from '@/lib/permissions';
import { getRoleLabel, getRoleBadgeClass } from '@/lib/rbac';

export interface UserPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: StaffMember | null;
  tenantId: string;
  onSuccess: (updatedStaff: StaffMember) => void;
}

export interface ModuleGroup {
  id: PermissionModuleId;
  label: string;
  icon: string;
  permissions: PermissionDefinition[];
}

const TOTAL_PERMISSIONS_COUNT = 34;

/**
 * Returns exact operational group title according to technical guidelines.
 * Implemented using exhaustive switch to avoid object injection sinks.
 */
function getOperationalModuleName(moduleId: PermissionModuleId): string {
  switch (moduleId) {
    case 'dashboard':
      return 'Painel Geral';
    case 'pos':
      return 'Frente de Caixa PDV';
    case 'cash':
      return 'Caixa & Turno';
    case 'orders':
      return 'Consulta & Histórico de Pedidos';
    case 'customers':
      return 'Base de Clientes & CRM';
    case 'kds':
      return 'KDS Cozinha';
    case 'expedition':
      return 'Expedição & Entregas';
    case 'menu':
      return 'Cardápio & IA';
    case 'stock':
      return 'Estoque & NFe';
    case 'pricing':
      return 'Precificação Dinâmica IA';
    case 'users':
      return 'Equipe & Acessos';
    case 'channels':
      return 'Canais & Atendente IA';
  }
}

/**
 * Returns module icon from Material Symbols.
 */
function getOperationalModuleIcon(moduleId: PermissionModuleId): string {
  switch (moduleId) {
    case 'dashboard':
      return 'dashboard';
    case 'pos':
      return 'point_of_sale';
    case 'cash':
      return 'account_balance_wallet';
    case 'orders':
      return 'receipt_long';
    case 'customers':
      return 'groups';
    case 'kds':
      return 'local_fire_department';
    case 'expedition':
      return 'two_wheeler';
    case 'menu':
      return 'menu_book';
    case 'stock':
      return 'inventory_2';
    case 'pricing':
      return 'trending_up';
    case 'users':
      return 'admin_panel_settings';
    case 'channels':
      return 'smart_toy';
  }
}

const ORDERED_MODULE_IDS: readonly PermissionModuleId[] = [
  'dashboard',
  'pos',
  'cash',
  'orders',
  'customers',
  'kds',
  'expedition',
  'menu',
  'stock',
  'pricing',
  'users',
  'channels',
];

export function UserPermissionsModal({
  isOpen,
  onClose,
  user,
  tenantId,
  onSuccess,
}: UserPermissionsModalProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  // Local state for active permissions (as a Set of granted keys)
  const [activePermissions, setActivePermissions] = useState<Set<PermissionKey>>(new Set());
  const [defaultPermissionsSet, setDefaultPermissionsSet] = useState<Set<PermissionKey>>(new Set());

  const loadPermissions = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await fetch(`/api/v1/users/${user.id}/permissions?tenantId=${tenantId}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao carregar permissões do colaborador.');
      }

      const matrix = data.data as UserPermissionsMatrix;
      setActivePermissions(new Set(matrix.effectivePermissions));
      setDefaultPermissionsSet(new Set(matrix.defaultPermissions));
    } catch (err) {
      // Fallback: load defaults from catalog
      const defaults = getDefaultPermissionsForRole(user.role);
      setDefaultPermissionsSet(new Set(defaults));
      setActivePermissions(new Set(user.effectivePermissions || defaults));
      setError(err instanceof Error ? err.message : 'Falha ao obter permissões do servidor.');
    } finally {
      setIsLoading(false);
    }
  }, [user, tenantId]);

  useEffect(() => {
    if (isOpen && user) {
      loadPermissions();
    }
  }, [isOpen, user, loadPermissions]);

  // Group permission catalog by the 11 ordered operational modules
  const moduleGroups = useMemo<ModuleGroup[]>(() => {
    const query = searchFilter.trim().toLowerCase();

    return ORDERED_MODULE_IDS.map((moduleId) => {
      const label = getOperationalModuleName(moduleId);
      const icon = getOperationalModuleIcon(moduleId);

      const permissions = PERMISSION_CATALOG.filter((def) => {
        if (def.moduleId !== moduleId) return false;
        if (!query) return true;

        return (
          def.label.toLowerCase().includes(query) ||
          def.key.toLowerCase().includes(query) ||
          def.description.toLowerCase().includes(query) ||
          label.toLowerCase().includes(query)
        );
      });

      return {
        id: moduleId,
        label,
        icon,
        permissions,
      };
    }).filter((group) => group.permissions.length > 0);
  }, [searchFilter]);

  if (!isOpen || !user) return null;

  const togglePermission = (key: PermissionKey) => {
    setActivePermissions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleResetToRoleDefaults = () => {
    const defaults = getDefaultPermissionsForRole(user.role);
    setActivePermissions(new Set(defaults));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      // Calculate explicit overrides against role defaults
      const defaults = getDefaultPermissionsForRole(user.role);
      const defaultsSet = new Set(defaults);

      const overrides: Array<{ permissionKey: PermissionKey; granted: boolean }> = [];

      for (const def of PERMISSION_CATALOG) {
        const isGranted = activePermissions.has(def.key);
        const wasDefault = defaultsSet.has(def.key);

        if (isGranted !== wasDefault) {
          overrides.push({
            permissionKey: def.key,
            granted: isGranted,
          });
        }
      }

      const res = await fetch(`/api/v1/users/${user.id}/permissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          overrides,
          resetToDefault: overrides.length === 0,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Falha ao salvar permissões granulares.');
      }

      const updatedMatrix = data.data as UserPermissionsMatrix;

      // Update user with new customPermissionsCount & effectivePermissions
      const updatedStaff: StaffMember = {
        ...user,
        customPermissionsCount: updatedMatrix.overrides.length,
        overrides: updatedMatrix.overrides,
        effectivePermissions: updatedMatrix.effectivePermissions,
      };

      setSuccessMessage('Controle de acessos salvo com sucesso!');
      onSuccess(updatedStaff);
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao salvar permissões.');
    } finally {
      setIsSaving(false);
    }
  };

  // Check custom diff count against role defaults
  let customOverridesCount = 0;
  for (const def of PERMISSION_CATALOG) {
    const isGranted = activePermissions.has(def.key);
    const wasDefault = defaultPermissionsSet.has(def.key);
    if (isGranted !== wasDefault) {
      customOverridesCount++;
    }
  }

  const roleLabel = getRoleLabel(user.role);
  const roleBadgeClass = getRoleBadgeClass(user.role);
  const activeCount = activePermissions.size;
  const activePercentage = Math.round((activeCount / TOTAL_PERMISSIONS_COUNT) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-permissions-modal-title"
    >
      <div
        data-testid="user-permissions-modal"
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shadow-lg">
              <span className="material-symbols-outlined text-2xl">lock_person</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="user-permissions-modal-title"
                  className="text-base sm:text-lg font-black text-white"
                >
                  Matriz Granular de Controle de Acessos
                </h2>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${roleBadgeClass}`}
                >
                  {roleLabel}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Colaborador selecionado:{' '}
                <span className="text-white font-semibold">{user.fullName}</span> ({user.email})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors disabled:opacity-50"
            aria-label="Fechar modal"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Resumo de Permissões Ativas e Estatísticas */}
        <div className="px-6 py-3 bg-slate-950/40 border-b border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="text-slate-400">Permissões ativas:</span>
              <span className="text-emerald-400 font-mono text-sm">
                {activeCount} de {TOTAL_PERMISSIONS_COUNT}
              </span>
              <span className="text-slate-500">({activePercentage}%)</span>
            </div>

            <div className="hidden sm:block w-32 h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700/60">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300 rounded-full"
                style={{ width: `${Math.min(100, activePercentage)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400">Modificações manuais:</span>
            {customOverridesCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold">
                <span className="material-symbols-outlined text-xs">tune</span>
                {customOverridesCount} personalizada{customOverridesCount > 1 ? 's' : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-medium">
                <span className="material-symbols-outlined text-xs">verified</span>
                100% Padrão do Cargo
              </span>
            )}
          </div>
        </div>

        {/* Toolbar: Search + Reset to defaults */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 px-6 py-3 border-b border-slate-800 bg-slate-950/20">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-base text-slate-500">
              search
            </span>
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Buscar por nome, chave técnica (ex: pos.access) ou módulo operacional..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/80 pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none transition-all"
            />
          </div>

          <button
            type="button"
            onClick={handleResetToRoleDefaults}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-700 bg-slate-800/90 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-all shrink-0 active:scale-[0.98]"
            title="Restaura exatamente o conjunto padrão de permissões deste cargo operacional"
          >
            <span className="material-symbols-outlined text-sm text-amber-400">restart_alt</span>
            <span>Restaurar Padrão do Cargo</span>
          </button>
        </div>

        {/* Scrollable Matrix Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
              <span className="material-symbols-outlined text-lg shrink-0">error</span>
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2.5">
              <span className="material-symbols-outlined text-lg shrink-0">check_circle</span>
              <span>{successMessage}</span>
            </div>
          )}

          {isLoading ? (
            <div className="p-12 text-center space-y-3">
              <span className="material-symbols-outlined text-3xl text-amber-400 animate-spin">
                sync
              </span>
              <p className="text-xs text-slate-400">
                Carregando catálogo e matriz de 34 permissões...
              </p>
            </div>
          ) : moduleGroups.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <span className="material-symbols-outlined text-3xl text-slate-600">search_off</span>
              <p className="text-xs text-slate-400">
                Nenhuma permissão encontrada para &ldquo;{searchFilter}&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {moduleGroups.map((group) => (
                <div
                  key={group.id}
                  className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 space-y-3 shadow-sm"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-lg text-amber-400">
                        {group.icon}
                      </span>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                        {group.label}
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {group.permissions.filter((p) => activePermissions.has(p.key)).length}/
                      {group.permissions.length} ativas
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {group.permissions.map((def) => {
                      const isGranted = activePermissions.has(def.key);
                      const isDefault = defaultPermissionsSet.has(def.key);
                      const isExtraGranted = isGranted && !isDefault;
                      const isRevoked = !isGranted && isDefault;

                      return (
                        <div
                          key={def.key}
                          className={`flex items-start justify-between p-3 rounded-2xl border transition-all ${
                            isGranted
                              ? 'bg-slate-900/90 border-slate-700/80 hover:border-amber-500/50'
                              : 'bg-slate-950/40 border-slate-800/60 opacity-65 hover:opacity-100 hover:border-slate-700'
                          }`}
                        >
                          <div className="pr-3 space-y-1.5 flex-1 min-w-0">
                            {/* Nome e Badges */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-white leading-tight">
                                {def.label}
                              </span>

                              {/* Badges de Origem */}
                              {isExtraGranted && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                  <span className="material-symbols-outlined text-[10px]">
                                    add_circle
                                  </span>
                                  Concedido Manualmente (+)
                                </span>
                              )}

                              {isRevoked && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  <span className="material-symbols-outlined text-[10px]">
                                    remove_circle
                                  </span>
                                  Revogado Manualmente (-)
                                </span>
                              )}

                              {!isExtraGranted && !isRevoked && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-md bg-slate-800/80 text-slate-300 border border-slate-700/80">
                                  <span className="material-symbols-outlined text-[10px] text-slate-400">
                                    verified
                                  </span>
                                  Padrão do Cargo
                                </span>
                              )}
                            </div>

                            {/* Chave Técnica */}
                            <div>
                              <code className="text-[10px] font-mono text-slate-400 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800/80">
                                {def.key}
                              </code>
                            </div>

                            {/* Descrição Operacional */}
                            <p className="text-[11px] text-slate-400 leading-tight">
                              {def.description}
                            </p>
                          </div>

                          {/* Toggle Switch Acessível */}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isGranted}
                            aria-label={`Permissão ${def.label} (${def.key})`}
                            onClick={() => togglePermission(def.key)}
                            onKeyDown={(e) => {
                              if (e.key === ' ' || e.key === 'Enter') {
                                e.preventDefault();
                                togglePermission(def.key);
                              }
                            }}
                            className={`w-11 h-6 rounded-full flex items-center p-0.5 shrink-0 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                              isGranted ? 'bg-amber-500' : 'bg-slate-800'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                                isGranted ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            Modificações entram em vigor no próximo login ou sincronização de sessão.
          </span>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl border border-slate-800 bg-slate-950/80 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-all disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isLoading}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-xs font-bold text-white shadow-lg shadow-amber-950/40 hover:from-amber-400 hover:to-orange-400 transition-all disabled:opacity-50 active:scale-[0.98]"
            >
              {isSaving ? (
                <>
                  <span className="material-symbols-outlined text-base animate-spin">sync</span>
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">save</span>
                  <span>Salvar Controle de Acessos</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
