'use client';

import { Modal, Badge, Button } from '@pizzaria/ui';
import { formatCurrency } from '../lib/utils/formatters';
import type { TenantWithDetails } from '../lib/data/types';

interface StorePreviewModalProps {
  tenant: TenantWithDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleSecurityBlock: (tenant: TenantWithDetails) => void;
}

export function StorePreviewModal({
  tenant,
  isOpen,
  onClose,
  onToggleSecurityBlock,
}: StorePreviewModalProps) {
  if (!tenant) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl bg-cover bg-center border border-border-light dark:border-border-dark shrink-0"
            style={{ backgroundImage: `url(${tenant.logo_url})` }}
          />
          <div>
            <h3 className="text-lg font-extrabold text-text-main-light dark:text-text-main-dark">
              Identidade White-Label: {tenant.business_name}
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono mt-0.5">
              <a
                href={`http://${tenant.slug}.localhost:3000`}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold"
              >
                http://{tenant.slug}.localhost:3000 ↗
              </a>
              <a
                href={`http://${tenant.slug}.localhost:3001`}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
              >
                http://{tenant.slug}.localhost:3001 ↗
              </a>
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Brand Specs Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark">
            <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block">
              Status Atual
            </span>
            <div className="mt-1">
              <Badge variant={tenant.active ? 'success' : 'error'} size="sm" dot>
                {tenant.active ? 'Cardápio Ativo' : 'Cardápio Desativado'}
              </Badge>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark">
            <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block">
              Cor Primária
            </span>
            <div className="flex items-center gap-2 mt-1 font-mono font-bold">
              <span
                className="w-4 h-4 rounded-full border border-black/20"
                style={{ backgroundColor: tenant.primary_color }}
              />
              {tenant.primary_color}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark">
            <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block">
              Cor Secundária
            </span>
            <div className="flex items-center gap-2 mt-1 font-mono font-bold">
              <span
                className="w-4 h-4 rounded-full border border-black/20"
                style={{ backgroundColor: tenant.secondary_color }}
              />
              {tenant.secondary_color}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-surface-light-subtle dark:bg-surface-dark-subtle border border-border-light dark:border-border-dark">
            <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark block">
              Faturamento Acumulado
            </span>
            <span className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark block mt-0.5">
              {formatCurrency(tenant.accumulated_gmv)}
            </span>
          </div>
        </div>

        {/* Live Cardápio Mockup Frame */}
        <div className="rounded-2xl border border-neutral-700 overflow-hidden shadow-xl bg-neutral-950 text-white">
          {/* Header */}
          <div
            className="p-4 text-white flex items-center justify-between"
            style={{ backgroundColor: tenant.primary_color }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-full bg-cover bg-center border-2 border-white/60 shadow-md"
                style={{ backgroundImage: `url(${tenant.logo_url})` }}
              />
              <div>
                <h4 className="font-extrabold text-base tracking-tight">{tenant.business_name}</h4>
                <p className="text-[11px] opacity-90 font-medium">
                  Autêntica Pizza Artesanal & Forno a Lenha
                </p>
              </div>
            </div>
            <span className="text-xs bg-black/30 px-3 py-1 rounded-full font-extrabold">
              {tenant.active ? '🟢 Aberto para Pedidos' : '🔴 Loja Suspensa'}
            </span>
          </div>

          {/* Subheader Banner */}
          <div
            className="py-1.5 px-4 text-xs font-semibold text-center text-white"
            style={{ backgroundColor: tenant.secondary_color }}
          >
            Taxa de entrega base: R$ 7,50 • Entrega expressa em até 40 min
          </div>

          {/* Cardápio Preview Content */}
          <div className="p-4 space-y-3 bg-neutral-900">
            {!tenant.active && (
              <div className="p-4 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-center text-xs">
                <span className="text-base font-bold block mb-1">
                  🚫 Cardápio Temporariamente Indisponível
                </span>
                Esta instância foi suspensa por inadimplência pelo administrador da plataforma.
              </div>
            )}

            <div className="p-3 rounded-xl bg-neutral-800 border border-neutral-700/60 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-white">Pizza Margherita Verace D.O.C.</div>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Molho de tomate San Marzano, mozzarella di bufala campana, manjericão fresco e
                  azeite extravirgem.
                </p>
                <div className="text-amber-400 font-extrabold text-sm mt-1">R$ 68,00</div>
              </div>
              <button
                type="button"
                className="px-4 py-2 rounded-xl text-xs font-extrabold text-white shrink-0 shadow-md"
                style={{ backgroundColor: tenant.primary_color }}
                disabled={!tenant.active}
              >
                + Adicionar
              </button>
            </div>

            <div className="p-3 rounded-xl bg-neutral-800 border border-neutral-700/60 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-white">Pizza Diavola Piccante</div>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Salame piccante artesanal, queijo mozzarella, peperoncino calabrese e orégano
                  fresco.
                </p>
                <div className="text-amber-400 font-extrabold text-sm mt-1">R$ 74,00</div>
              </div>
              <button
                type="button"
                className="px-4 py-2 rounded-xl text-xs font-extrabold text-white shrink-0 shadow-md"
                style={{ backgroundColor: tenant.primary_color }}
                disabled={!tenant.active}
              >
                + Adicionar
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="pt-3 border-t border-border-light dark:border-border-dark flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Fechar Preview
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant={tenant.active ? 'danger' : 'primary'}
              size="sm"
              onClick={() => {
                onClose();
                onToggleSecurityBlock(tenant);
              }}
              className="font-bold"
            >
              {tenant.active ? '🔒 Bloqueio Inadimplência' : '🔓 Reativar Instância'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
