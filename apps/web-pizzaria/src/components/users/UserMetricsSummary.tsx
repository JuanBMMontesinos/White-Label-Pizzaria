'use client';

import React from 'react';
import type { StaffMetricsSummary } from '@/lib/user-management-service';

export interface UserMetricsSummaryProps {
  metrics?: StaffMetricsSummary | null;
  isLoading?: boolean;
}

export function UserMetricsSummary({ metrics, isLoading = false }: UserMetricsSummaryProps) {
  const total = metrics?.totalStaff ?? 0;
  const active = metrics?.activeStaff ?? 0;
  const inactive = metrics?.inactiveStaff ?? 0;
  const admins = metrics?.adminsCount ?? 0;
  const attendants = metrics?.attendantsCount ?? 0;
  const kitchen = metrics?.kitchenCount ?? 0;
  const couriers = metrics?.couriersCount ?? 0;

  const managersAndSupport = admins + attendants;
  const kitchenAndCouriers = kitchen + couriers;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {/* 1. Total da Equipe */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm hover:border-slate-700/80 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Total da Equipe
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
            <span className="material-symbols-outlined text-lg">groups</span>
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          {isLoading ? (
            <div className="h-8 w-14 animate-pulse rounded bg-slate-800" />
          ) : (
            <span className="text-2xl font-black text-white tracking-tight">{total}</span>
          )}
          <span className="text-[11px] font-semibold text-slate-400">cadastros</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400 truncate">Quadro completo da unidade</p>
      </div>

      {/* 2. Acessos Ativos */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm hover:border-slate-700/80 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Acessos Ativos
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <span className="material-symbols-outlined text-lg">check_circle</span>
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          {isLoading ? (
            <div className="h-8 w-14 animate-pulse rounded bg-slate-800" />
          ) : (
            <span className="text-2xl font-black text-emerald-400 tracking-tight">{active}</span>
          )}
          <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Liberados
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400 truncate">Acessam PDV, KDS e painel</p>
      </div>

      {/* 3. Contas Bloqueadas */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm hover:border-slate-700/80 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Contas Bloqueadas
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400">
            <span className="material-symbols-outlined text-lg">block</span>
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          {isLoading ? (
            <div className="h-8 w-14 animate-pulse rounded bg-slate-800" />
          ) : (
            <span
              className={`text-2xl font-black tracking-tight ${
                inactive > 0 ? 'text-rose-400' : 'text-slate-400'
              }`}
            >
              {inactive}
            </span>
          )}
          <span className="text-[11px] font-semibold text-slate-400">suspensos</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400 truncate">Acesso revogado imediatamente</p>
      </div>

      {/* 4. Gestores & Atendimento */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm hover:border-slate-700/80 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Gestores & Atendimento
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500/10 text-purple-400">
            <span className="material-symbols-outlined text-lg">manage_accounts</span>
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          {isLoading ? (
            <div className="h-8 w-14 animate-pulse rounded bg-slate-800" />
          ) : (
            <span className="text-2xl font-black text-purple-300 tracking-tight">
              {managersAndSupport}
            </span>
          )}
          <span className="text-[11px] font-semibold text-slate-400">frente de loja</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400 truncate">
          {admins} gestores • {attendants} atendentes
        </p>
      </div>

      {/* 5. Cozinha & Expedição */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm hover:border-slate-700/80 transition-all">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Cozinha & Expedição
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
            <span className="material-symbols-outlined text-lg">local_fire_department</span>
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          {isLoading ? (
            <div className="h-8 w-14 animate-pulse rounded bg-slate-800" />
          ) : (
            <span className="text-2xl font-black text-amber-400 tracking-tight">
              {kitchenAndCouriers}
            </span>
          )}
          <span className="text-[11px] font-semibold text-slate-400">produção & rua</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400 truncate">
          {kitchen} cozinha • {couriers} entregadores
        </p>
      </div>
    </div>
  );
}
