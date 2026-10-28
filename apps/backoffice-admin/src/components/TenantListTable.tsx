'use client';

import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, Badge, Button } from '@pizzaria/ui';
import { formatCurrency, formatNumber, formatDate } from '../lib/utils/formatters';
import { getTenantAllUrls } from '../lib/utils/tenant-urls';
import type { TenantWithDetails } from '../lib/data/types';

interface TenantListTableProps {
  tenants: TenantWithDetails[];
  onOpenSecurityBlock: (tenant: TenantWithDetails) => void;
  onOpenNewTenant: () => void;
  onPreviewStore: (tenant: TenantWithDetails) => void;
}

export function TenantListTable({
  tenants,
  onOpenSecurityBlock,
  onOpenNewTenant,
  onPreviewStore,
}: TenantListTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'trial'>('all');

  const filteredTenants = tenants.filter((tenant) => {
    const matchesSearch =
      tenant.business_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.slug.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.cnpj.includes(searchTerm) ||
      tenant.owner_name.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === 'active') return tenant.active && tenant.subscription_status === 'active';
    if (statusFilter === 'suspended')
      return !tenant.active || tenant.subscription_status === 'suspended_overdue';
    if (statusFilter === 'trial') return tenant.subscription_status === 'trial';

    return true;
  });

  return (
    <Card variant="default" className="border-border-light dark:border-border-dark overflow-hidden">
      <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-border-light/70 dark:border-border-dark/70">
        <div>
          <div className="flex items-center gap-3">
            <CardTitle className="text-xl font-extrabold text-text-main-light dark:text-text-main-dark">
              Pizzarias Conectadas & Instâncias White-Label
            </CardTitle>
            <Badge variant="primary" size="md">
              {filteredTenants.length} Encontradas
            </Badge>
          </div>
          <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1">
            Gestão de planos, faturamento acumulado, adimplência e controle de instâncias ativas
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <Button variant="primary" size="sm" onClick={onOpenNewTenant} className="shadow-sm">
            + Nova Instância White-Label
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-sec-light dark:text-text-sec-dark text-xs">
              🔍
            </span>
            <input
              type="text"
              placeholder="Buscar por nome, subdomínio (slug), CNPJ ou proprietário..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark text-text-main-light dark:text-text-main-dark focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Status Tabs Filter */}
          <div className="flex items-center gap-1 bg-surface-light-subtle dark:bg-surface-dark-subtle p-1 rounded-xl border border-border-light dark:border-border-dark text-xs font-semibold overflow-x-auto">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-primary text-white shadow-sm font-bold'
                  : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
              }`}
            >
              Todas ({tenants.length})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                statusFilter === 'active'
                  ? 'bg-emerald-600 text-white shadow-sm font-bold'
                  : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
              }`}
            >
              Ativas ({tenants.filter((t) => t.active).length})
            </button>
            <button
              onClick={() => setStatusFilter('suspended')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                statusFilter === 'suspended'
                  ? 'bg-rose-600 text-white shadow-sm font-bold'
                  : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
              }`}
            >
              Inadimplentes ({tenants.filter((t) => !t.active).length})
            </button>
            <button
              onClick={() => setStatusFilter('trial')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                statusFilter === 'trial'
                  ? 'bg-indigo-600 text-white shadow-sm font-bold'
                  : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
              }`}
            >
              Trial ({tenants.filter((t) => t.subscription_status === 'trial').length})
            </button>
          </div>
        </div>

        {/* Table of Tenants */}
        {filteredTenants.length === 0 ? (
          <div className="py-12 text-center text-xs text-text-sec-light dark:text-text-sec-dark">
            Nenhuma pizzaria encontrada com os filtros selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-light dark:border-border-dark text-[11px] font-bold uppercase tracking-wider text-text-sec-light dark:text-text-sec-dark bg-surface-light-subtle/50 dark:bg-surface-dark-subtle/50">
                <tr>
                  <th className="py-3 px-4">Pizzaria & Identidade</th>
                  <th className="py-3 px-4">CNPJ & Contato</th>
                  <th className="py-3 px-4">Status Assinatura</th>
                  <th className="py-3 px-4">Plano / Cobrança</th>
                  <th className="py-3 px-4">Faturamento (GMV)</th>
                  <th className="py-3 px-4">Renovação</th>
                  <th className="py-3 px-4 text-right">Ações de Segurança</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light/70 dark:divide-border-dark/70">
                {filteredTenants.map((tenant) => {
                  const isSuspended =
                    !tenant.active || tenant.subscription_status === 'suspended_overdue';
                  const urls = getTenantAllUrls(
                    tenant.slug,
                    undefined,
                    tenant.custom_store_url,
                    tenant.custom_admin_url,
                  );

                  return (
                    <tr
                      key={tenant.id}
                      className={`hover:bg-surface-light-subtle/70 dark:hover:bg-surface-dark-subtle/70 transition-colors ${
                        isSuspended ? 'bg-rose-50/30 dark:bg-rose-950/10' : ''
                      }`}
                    >
                      {/* Identity: Logo, Name & Slug */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-xl overflow-hidden bg-cover bg-center shrink-0 border border-border-light dark:border-border-dark shadow-sm relative group cursor-pointer"
                            style={{ backgroundImage: `url(${tenant.logo_url})` }}
                            onClick={() => onPreviewStore(tenant)}
                            title="Clique para testar preview da marca"
                          >
                            {/* Color Swatch Dots */}
                            <div className="absolute bottom-0 inset-x-0 flex h-1.5">
                              <div
                                className="w-1/2"
                                style={{ backgroundColor: tenant.primary_color }}
                              />
                              <div
                                className="w-1/2"
                                style={{ backgroundColor: tenant.secondary_color }}
                              />
                            </div>
                          </div>

                          <div>
                            <span className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark block">
                              {tenant.business_name}
                            </span>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                              <span className="font-mono text-[11px] text-primary font-semibold">
                                {tenant.slug}
                              </span>
                              <a
                                href={urls.storeUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                                title={`Abrir Vitrine de Clientes (${urls.storeUrl})`}
                              >
                                {urls.isLocal ? '[Loja :3000 ↗]' : '[Loja Web ↗]'}
                              </a>
                              <a
                                href={urls.adminUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                                title={`Abrir Painel Admin & KDS (${urls.adminUrl})`}
                              >
                                {urls.isLocal ? '[Admin :3001 ↗]' : '[Admin Web ↗]'}
                              </a>
                              <button
                                onClick={() => onPreviewStore(tenant)}
                                className="text-[10px] font-bold text-brand-primary hover:underline"
                                title="Visualizar Identidade White-Label e Gerar Builds Mobile"
                              >
                                [🏷️ White-Label & App]
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* CNPJ & Contact */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[11px] text-text-main-light dark:text-text-main-dark font-medium">
                          {tenant.cnpj}
                        </div>
                        <div className="text-[11px] text-text-sec-light dark:text-text-sec-dark">
                          {tenant.owner_name} • {tenant.phone}
                        </div>
                      </td>

                      {/* Subscription Status */}
                      <td className="py-3.5 px-4">
                        {tenant.active ? (
                          tenant.subscription_status === 'trial' ? (
                            <Badge variant="info" size="sm" dot>
                              Trial (14 dias)
                            </Badge>
                          ) : (
                            <Badge variant="success" size="sm" dot>
                              Ativa & Em Dia
                            </Badge>
                          )
                        ) : (
                          <div className="space-y-1">
                            <Badge variant="error" size="sm" dot>
                              Inadimplente / Suspensa
                            </Badge>
                            {tenant.suspension_reason && (
                              <p
                                className="text-[10px] text-rose-600 dark:text-rose-400 font-medium max-w-[150px] truncate"
                                title={tenant.suspension_reason}
                              >
                                {tenant.suspension_reason}
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Plan Model */}
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-text-main-light dark:text-text-main-dark block">
                          {tenant.plan}
                        </span>
                        <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark">
                          {tenant.plan_type === 'fixed'
                            ? `R$ ${tenant.saas_monthly_fee.toFixed(2)} / mês`
                            : tenant.plan_type === 'order_fee'
                              ? `R$ ${(tenant.saas_fee_fixed > 0 ? tenant.saas_fee_fixed : 0.75).toFixed(2)} / pedido (split)`
                              : `R$ ${tenant.saas_monthly_fee.toFixed(2)} + ${(tenant.saas_fee_percent * 100).toFixed(1)}% split`}
                        </span>
                      </td>

                      {/* Accumulated GMV */}
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-sm text-text-main-light dark:text-text-main-dark">
                          {formatCurrency(tenant.accumulated_gmv)}
                        </div>
                        <div className="text-[11px] text-text-sec-light dark:text-text-sec-dark font-medium">
                          {formatNumber(tenant.orders_count)} pedidos
                        </div>
                      </td>

                      {/* Renewal Date */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-text-main-light dark:text-text-main-dark">
                          {formatDate(tenant.renewal_date)}
                        </div>
                        <div
                          className={`text-[10px] font-semibold ${
                            tenant.days_until_renewal < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : tenant.days_until_renewal < 7
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-text-sec-light dark:text-text-sec-dark'
                          }`}
                        >
                          {tenant.days_until_renewal < 0
                            ? `Vencida há ${Math.abs(tenant.days_until_renewal)} dias`
                            : `Vence em ${tenant.days_until_renewal} dias`}
                        </div>
                      </td>

                      {/* 1-Click Security Block / Reactivate Action */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onPreviewStore(tenant)}
                            className="p-1.5 rounded-lg border border-border-light dark:border-border-dark hover:bg-surface-light-subtle dark:hover:bg-surface-dark-subtle text-text-sec-light dark:text-text-sec-dark"
                            title="Ver preview da marca"
                          >
                            👁️
                          </button>

                          {tenant.active ? (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => onOpenSecurityBlock(tenant)}
                              className="text-xs font-bold shadow-sm"
                            >
                              🔒 Bloqueio Inadimplência
                            </Button>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => onOpenSecurityBlock(tenant)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                            >
                              🔓 Reativar Instância
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
