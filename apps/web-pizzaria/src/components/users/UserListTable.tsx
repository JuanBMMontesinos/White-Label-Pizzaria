'use client';

import React from 'react';
import type { StaffMember } from '@/lib/user-management-service';
import { getRoleLabel, getRoleBadgeClass } from '@/lib/rbac';

export interface UserListTableProps {
  users: StaffMember[];
  isLoading?: boolean;
  pizzeriaName?: string;
  onEditUser: (user: StaffMember) => void;
  onResetPassword: (user: StaffMember) => void;
  onToggleStatus: (user: StaffMember) => void;
  onManagePermissions: (user: StaffMember) => void;
  currentPage?: number;
  totalPages?: number;
  totalUsers?: number;
  onPageChange?: (page: number) => void;
  onOpenCreateModal?: () => void;
}

/**
 * Generates 2 initials from user full name
 */
function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return 'OP';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1];
  const firstChar = first[0] || '';
  const lastChar = (last && last[0]) || '';
  return `${firstChar}${lastChar}`.toUpperCase();
}

/**
 * Deterministic avatar gradient selector using an exhaustive switch statement
 * strictly complying with GEMINI.md security rules against object injection sinks.
 */
function getAvatarGradientClass(name: string): string {
  const firstCode = name.charCodeAt(0) || 0;
  const lastCode = name.charCodeAt(name.length - 1) || 0;
  const mod = (firstCode + lastCode) % 5;

  switch (mod) {
    case 0:
      return 'from-orange-500 to-amber-600 text-white';
    case 1:
      return 'from-rose-500 to-red-600 text-white';
    case 2:
      return 'from-purple-500 to-indigo-600 text-white';
    case 3:
      return 'from-sky-500 to-blue-600 text-white';
    case 4:
    default:
      return 'from-emerald-500 to-teal-600 text-white';
  }
}

/**
 * Formats telephone digits into readable Brazilian format (11) 99999-9999
 */
function formatPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) return 'Não informado';
  const digits = phone.replace(/\D/g, '');

  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 13 && digits.startsWith('55')) {
    const local = digits.slice(2);
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  return phone;
}

/**
 * Returns safe direct WhatsApp URL
 */
function getWhatsAppUrl(
  phone: string | null | undefined,
  name: string,
  pizzeriaName?: string,
): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return null;

  if (!digits.startsWith('55')) {
    digits = `55${digits}`;
  }

  const store = pizzeriaName ? ` da ${pizzeriaName}` : '';
  const text = encodeURIComponent(`Olá ${name}! Contato da gestão operacional${store}.`);
  return `https://wa.me/${digits}?text=${text}`;
}

export function UserListTable({
  users,
  isLoading = false,
  pizzeriaName,
  onEditUser,
  onResetPassword,
  onToggleStatus,
  onManagePermissions,
  currentPage = 1,
  totalPages = 1,
  totalUsers = 0,
  onPageChange,
  onOpenCreateModal,
}: UserListTableProps) {
  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden shadow-sm">
        <div className="p-4 space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 animate-pulse"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-800" />
                <div className="space-y-1.5">
                  <div className="h-4 w-40 rounded bg-slate-800" />
                  <div className="h-3 w-28 rounded bg-slate-800/70" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-6 w-24 rounded bg-slate-800" />
                <div className="h-6 w-20 rounded bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-12 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-400 border border-orange-500/20 mb-4">
          <span className="material-symbols-outlined text-3xl">group_off</span>
        </div>
        <h3 className="text-base font-extrabold text-white">Nenhum colaborador encontrado</h3>
        <p className="mt-1 text-xs text-slate-400 max-w-md mx-auto">
          Não localizamos nenhum membro da equipe correspondente aos filtros atuais. Tente buscar
          por outro termo ou cadastre um novo colaborador.
        </p>
        {onOpenCreateModal && (
          <div className="mt-6">
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-orange-950/40 hover:from-red-500 hover:to-orange-400 transition-all active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-base">person_add</span>
              <span>+ Adicionar Primeiro Colaborador</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden shadow-sm">
      {/* Responsive Table Wrapper */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <th scope="col" className="py-3.5 pl-6 pr-4">
                Colaborador
              </th>
              <th scope="col" className="py-3.5 px-4">
                Cargo Operacional
              </th>
              <th scope="col" className="py-3.5 px-4">
                Permissões (RBAC)
              </th>
              <th scope="col" className="py-3.5 px-4">
                Status de Acesso
              </th>
              <th scope="col" className="py-3.5 pl-4 pr-6 text-right">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-slate-200">
            {users.map((staff) => {
              const initials = getUserInitials(staff.fullName);
              const gradientClass = getAvatarGradientClass(staff.fullName);
              const roleBadgeClass = getRoleBadgeClass(staff.role);
              const roleLabel = getRoleLabel(staff.role);
              const formattedPhone = formatPhoneDisplay(staff.phone);
              const whatsAppUrl = getWhatsAppUrl(staff.phone, staff.fullName, pizzeriaName);
              const hasCustomPerms = staff.customPermissionsCount > 0;

              return (
                <tr
                  key={staff.id}
                  className="hover:bg-slate-800/40 transition-colors group"
                  data-testid={`user-row-${staff.id}`}
                >
                  {/* Colaborador (Avatar + Nome + Email + WhatsApp) */}
                  <td className="py-4 pl-6 pr-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr font-black text-xs shadow-md shadow-slate-950/50 ${gradientClass}`}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm truncate max-w-[200px] sm:max-w-[260px]">
                            {staff.fullName}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 truncate max-w-[200px] sm:max-w-[260px]">
                          {staff.email}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-slate-400">{formattedPhone}</span>
                          {whatsAppUrl && (
                            <a
                              href={whatsAppUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                              title="Iniciar conversa no WhatsApp"
                            >
                              <span className="material-symbols-outlined text-[13px]">chat</span>
                              <span>Whats</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Cargo Operacional */}
                  <td className="py-4 px-4 align-middle">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${roleBadgeClass}`}
                    >
                      <span className="material-symbols-outlined text-xs">badge</span>
                      {roleLabel}
                    </span>
                  </td>

                  {/* Permissões RBAC Indicator */}
                  <td className="py-4 px-4 align-middle">
                    {hasCustomPerms ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                        <span className="material-symbols-outlined text-xs">tune</span>
                        {staff.customPermissionsCount} customizada
                        {staff.customPermissionsCount > 1 ? 's' : ''}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 border border-slate-700/80 px-2.5 py-0.5 text-xs font-semibold text-slate-400">
                        <span className="material-symbols-outlined text-xs">verified</span>
                        Padrão do Cargo
                      </span>
                    )}
                  </td>

                  {/* Status de Acesso */}
                  <td className="py-4 px-4 align-middle">
                    {staff.isActive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/60 border border-emerald-800/60 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Ativo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-950/60 border border-rose-800/60 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                        Bloqueado
                      </span>
                    )}
                  </td>

                  {/* Botões de Ação por Linha */}
                  <td className="py-4 pl-4 pr-6 align-middle text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {/* 1. Permissões RBAC */}
                      <button
                        type="button"
                        onClick={() => onManagePermissions(staff)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800/80 border border-slate-700/70 text-slate-300 hover:bg-amber-500/20 hover:text-amber-300 hover:border-amber-500/40 transition-all"
                        title="Configurar Permissões Granulares (RBAC)"
                        aria-label={`Configurar permissões de ${staff.fullName}`}
                      >
                        <span className="material-symbols-outlined text-base">lock_person</span>
                      </button>

                      {/* 2. Editar */}
                      <button
                        type="button"
                        onClick={() => onEditUser(staff)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800/80 border border-slate-700/70 text-slate-300 hover:bg-slate-700 hover:text-white transition-all"
                        title="Editar Informações do Colaborador"
                        aria-label={`Editar ${staff.fullName}`}
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>

                      {/* 3. Redefinir Senha */}
                      <button
                        type="button"
                        onClick={() => onResetPassword(staff)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800/80 border border-slate-700/70 text-slate-300 hover:bg-sky-500/20 hover:text-sky-300 hover:border-sky-500/40 transition-all"
                        title="Redefinir Senha de Acesso"
                        aria-label={`Redefinir senha de ${staff.fullName}`}
                      >
                        <span className="material-symbols-outlined text-base">lock_reset</span>
                      </button>

                      {/* 4. Ativar / Desativar */}
                      <button
                        type="button"
                        onClick={() => onToggleStatus(staff)}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-all ${
                          staff.isActive
                            ? 'bg-slate-800/80 border-slate-700/70 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 hover:border-rose-500/40'
                            : 'bg-emerald-950/40 border-emerald-800/50 text-emerald-400 hover:bg-emerald-900/50 hover:text-emerald-200'
                        }`}
                        title={staff.isActive ? 'Bloquear Colaborador' : 'Reativar Colaborador'}
                        aria-label={
                          staff.isActive
                            ? `Bloquear acesso de ${staff.fullName}`
                            : `Reativar acesso de ${staff.fullName}`
                        }
                      >
                        <span className="material-symbols-outlined text-base">
                          {staff.isActive ? 'block' : 'check_circle'}
                        </span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && onPageChange && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-800 bg-slate-950/50 text-xs text-slate-400">
          <div>
            Página <span className="font-bold text-white">{currentPage}</span> de{' '}
            <span className="font-bold text-white">{totalPages}</span> • Total de{' '}
            <span className="font-bold text-white">{totalUsers}</span> colaboradores
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 bg-slate-800/80 border border-slate-700/70 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <span className="material-symbols-outlined text-sm">chevron_left</span>
              Anterior
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 bg-slate-800/80 border border-slate-700/70 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              Próxima
              <span className="material-symbols-outlined text-sm">chevron_right</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
