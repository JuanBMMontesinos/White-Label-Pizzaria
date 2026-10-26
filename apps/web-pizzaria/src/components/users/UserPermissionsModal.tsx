'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { StaffMember, UserPermissionsMatrix } from '@/lib/user-management-service';
import {
  PERMISSION_CATALOG,
  getDefaultPermissionsForRole,
  type PermissionKey,
  type PermissionModuleId,
} from '@/lib/permissions';
import { getRoleLabel, getRoleBadgeClass } from '@/lib/rbac';

export interface UserPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: StaffMember | null;
  tenantId: string;
  onSuccess: (updatedStaff: StaffMember) => void;
}

interface ModuleGroup {
  id: PermissionModuleId;
  label: string;
  icon: string;
  permissions: typeof PERMISSION_CATALOG;
}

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

  // Group permission catalog by module
  const moduleGroups = useMemo(() => {
    const groupsMap = new Map<PermissionModuleId, ModuleGroup>();

    for (const def of PERMISSION_CATALOG) {
      if (searchFilter.trim().length > 0) {
        const query = searchFilter.toLowerCase();
        const matches =
          def.label.toLowerCase().includes(query) ||
          def.description.toLowerCase().includes(query) ||
          def.moduleLabel.toLowerCase().includes(query) ||
          def.key.toLowerCase().includes(query);
        if (!matches) continue;
      }

      const existing = groupsMap.get(def.moduleId);
      if (existing) {
        groupsMap.set(def.moduleId, {
          ...existing,
          permissions: [...existing.permissions, def],
        });
      } else {
        groupsMap.set(def.moduleId, {
          id: def.moduleId,
          label: def.moduleLabel,
          icon: def.moduleIcon,
          permissions: [def],
        });
      }
    }

    return Array.from(groupsMap.values());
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

      setSuccessMessage('Permissões salvas com sucesso!');
      onSuccess(updatedStaff);
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao salvar permissões.');
    } finally {
      setIsSaving(false);
    }
  };

  // Check diff count against role defaults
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-permissions-modal-title"
    >
      <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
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
                  Permissões Granulares (RBAC)
                </h2>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${roleBadgeClass}`}
                >
                  {roleLabel}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Personalize os acessos do colaborador{' '}
                <span className="text-white font-semibold">{user.fullName}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors disabled:opacity-50"
            aria-label="Fechar"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Toolbar: Search + Reset to defaults */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 px-6 py-3 border-b border-slate-800 bg-slate-950/30">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-base text-slate-500">
              search
            </span>
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filtrar módulos ou ações (ex: caixa, desconto, kds)..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/80 pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none transition-all"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetToRoleDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800/80 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-all"
              title="Restaura exatamente o conjunto padrão de permissões deste cargo"
            >
              <span className="material-symbols-outlined text-sm">restart_alt</span>
              <span>Restaurar Padrão do Cargo</span>
            </button>
            <span className="text-xs text-slate-400 px-1">
              {customOverridesCount > 0 ? (
                <span className="text-amber-400 font-bold">
                  {customOverridesCount} customizada{customOverridesCount > 1 ? 's' : ''}
                </span>
              ) : (
                <span className="text-slate-400">100% Padrão</span>
              )}
            </span>
          </div>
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
                Carregando catálogo e matriz de permissões...
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {moduleGroups.map((group) => (
                <div
                  key={group.id}
                  className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 space-y-3 shadow-sm"
                >
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-800/80">
                    <span className="material-symbols-outlined text-lg text-amber-400">
                      {group.icon}
                    </span>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                      {group.label}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {group.permissions.map((def) => {
                      const isGranted = activePermissions.has(def.key);
                      const isDefault = defaultPermissionsSet.has(def.key);
                      const isModified = isGranted !== isDefault;

                      return (
                        <div
                          key={def.key}
                          onClick={() => togglePermission(def.key)}
                          className={`flex items-start justify-between p-3 rounded-xl border cursor-pointer select-none transition-all ${
                            isGranted
                              ? 'bg-slate-900/90 border-slate-700/80 hover:border-amber-500/50'
                              : 'bg-slate-950/40 border-slate-800/60 opacity-60 hover:opacity-100 hover:border-slate-700'
                          }`}
                        >
                          <div className="pr-2 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-white leading-tight">
                                {def.label}
                              </span>
                              {isModified && (
                                <span
                                  className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded ${
                                    isGranted
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-rose-500/20 text-rose-300'
                                  }`}
                                >
                                  {isGranted ? '+ Extra' : '- Revogada'}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 leading-tight">
                              {def.description}
                            </p>
                          </div>

                          {/* Toggle Switch */}
                          <div
                            className={`w-9 h-5 rounded-full flex items-center p-0.5 shrink-0 transition-colors ${
                              isGranted ? 'bg-amber-500' : 'bg-slate-800'
                            }`}
                          >
                            <div
                              className={`w-4 h-4 rounded-full bg-white shadow-md transform transition-transform ${
                                isGranted ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </div>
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
                  <span>Salvar Permissões</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
