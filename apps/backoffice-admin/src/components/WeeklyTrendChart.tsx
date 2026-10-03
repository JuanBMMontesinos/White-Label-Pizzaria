'use client';

import { useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Card, CardHeader, CardTitle, CardContent, Badge } from '@pizzaria/ui';
import { formatCurrency, formatNumber } from '../lib/utils/formatters';
import type { WeeklyTrendData } from '../lib/data/types';

interface WeeklyTrendChartProps {
  data: WeeklyTrendData[];
}

export function WeeklyTrendChart({ data }: WeeklyTrendChartProps) {
  const [activeTab, setActiveTab] = useState<'revenue' | 'orders' | 'composition'>('revenue');

  // Custom Tooltip component for Recharts
  const CustomTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: Array<{ name: string; value: number; color: string }>;
    label?: string;
  }) => {
    if (active && payload && payload.length) {
      const currentItem = data.find((d) => d.week === label);
      return (
        <div className="bg-surface-dark/95 border border-border-dark p-4 rounded-xl shadow-2xl backdrop-blur-md text-xs text-white max-w-xs">
          <p className="font-extrabold text-sm text-text-main-dark mb-1 flex items-center justify-between gap-4">
            <span>{label}</span>
            {currentItem && (
              <span className="text-[11px] text-neutral-400 font-normal">
                {currentItem.date_label}
              </span>
            )}
          </p>

          <div className="space-y-1.5 mt-2 pt-2 border-t border-white/10">
            {payload.map((entry, index) => {
              const isCurrency =
                entry.name.toLowerCase().includes('gmv') ||
                entry.name.toLowerCase().includes('receita') ||
                entry.name.toLowerCase().includes('split') ||
                entry.name.toLowerCase().includes('mensalidade');
              return (
                <div key={`item-${index}`} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-neutral-300">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: entry.color }}
                    />
                    {entry.name}:
                  </span>
                  <span className="font-bold text-white">
                    {isCurrency ? formatCurrency(entry.value) : formatNumber(entry.value)}
                  </span>
                </div>
              );
            })}
          </div>

          {currentItem && activeTab === 'revenue' && (
            <div className="mt-2 pt-2 border-t border-white/10 flex justify-between text-[11px] text-emerald-400 font-medium">
              <span>Take-rate do SaaS:</span>
              <span className="font-bold">
                {((currentItem.saas_revenue / currentItem.gmv) * 100).toFixed(1)}%
              </span>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <Card variant="default" className="border-border-light dark:border-border-dark overflow-hidden">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-xl font-extrabold text-text-main-light dark:text-text-main-dark">
              Tendência Semanal de Vendas & Faturamento
            </CardTitle>
            <Badge variant="success" size="sm">
              Tempo Real
            </Badge>
          </div>
          <p className="text-xs text-text-sec-light dark:text-text-sec-dark mt-1">
            Evolução do GMV das pizzarias e receita gerada pelo SaaS semana a semana
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center bg-surface-light-subtle dark:bg-surface-dark-subtle p-1 rounded-xl border border-border-light dark:border-border-dark self-start sm:self-auto text-xs font-semibold">
          <button
            onClick={() => setActiveTab('revenue')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'revenue'
                ? 'bg-primary text-white shadow-sm font-bold'
                : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
            }`}
          >
            GMV vs Receita SaaS
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'orders'
                ? 'bg-primary text-white shadow-sm font-bold'
                : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
            }`}
          >
            Volume de Pedidos
          </button>
          <button
            onClick={() => setActiveTab('composition')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'composition'
                ? 'bg-primary text-white shadow-sm font-bold'
                : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark'
            }`}
          >
            Composição SaaS
          </button>
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {activeTab === 'revenue' ? (
              <AreaChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorGmv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorSaas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                <XAxis
                  dataKey="week"
                  tickLine={false}
                  axisLine={{ stroke: 'currentColor', opacity: 0.2 }}
                  tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }}
                />
                <YAxis
                  yAxisId="left"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `R$ ${(val / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `R$ ${(val / 1000).toFixed(1)}k`}
                  tick={{ fontSize: 12, fill: '#10B981', opacity: 0.9 }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  wrapperStyle={{ paddingTop: '10px' }}
                  iconType="circle"
                  formatter={(value) => (
                    <span className="text-xs font-semibold text-text-sec-light dark:text-text-sec-dark">
                      {value}
                    </span>
                  )}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="gmv"
                  name="GMV Pizzarias (R$)"
                  stroke="#F59E0B"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorGmv)"
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="saas_revenue"
                  name="Receita do SaaS (R$)"
                  stroke="#10B981"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorSaas)"
                />
              </AreaChart>
            ) : activeTab === 'orders' ? (
              <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                <XAxis
                  dataKey="week"
                  tickLine={false}
                  axisLine={{ stroke: 'currentColor', opacity: 0.2 }}
                  tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `${val} ped.`}
                  tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  wrapperStyle={{ paddingTop: '10px' }}
                  iconType="circle"
                  formatter={(value) => (
                    <span className="text-xs font-semibold text-text-sec-light dark:text-text-sec-dark">
                      {value}
                    </span>
                  )}
                />
                <Bar
                  dataKey="orders_count"
                  name="Pedidos Semanais Concluídos"
                  fill="#C1121F"
                  radius={[8, 8, 0, 0]}
                  barSize={40}
                />
              </BarChart>
            ) : (
              <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                <XAxis
                  dataKey="week"
                  tickLine={false}
                  axisLine={{ stroke: 'currentColor', opacity: 0.2 }}
                  tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `R$ ${(val / 1000).toFixed(1)}k`}
                  tick={{ fontSize: 12, fill: 'currentColor', opacity: 0.7 }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  wrapperStyle={{ paddingTop: '10px' }}
                  iconType="circle"
                  formatter={(value) => (
                    <span className="text-xs font-semibold text-text-sec-light dark:text-text-sec-dark">
                      {value}
                    </span>
                  )}
                />
                <Bar
                  dataKey="fixed_revenue"
                  name="Mensalidades Fixas (R$)"
                  stackId="saas"
                  fill="#10B981"
                  radius={[0, 0, 4, 4]}
                  barSize={38}
                />
                <Bar
                  dataKey="split_revenue"
                  name="Comissão Split / Pedido (R$)"
                  stackId="saas"
                  fill="#0284C7"
                  radius={[8, 8, 0, 0]}
                  barSize={38}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
