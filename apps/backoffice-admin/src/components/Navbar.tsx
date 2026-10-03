'use client';

import { usePathname } from 'next/navigation';
import { Badge, Button } from '@pizzaria/ui';

interface NavbarProps {
  onOpenAuditLogs?: () => void;
  onOpenNewTenant?: () => void;
}

export function Navbar({ onOpenAuditLogs, onOpenNewTenant }: NavbarProps) {
  const pathname = usePathname();

  const handleSignOut = () => {
    document.cookie = 'superadmin_dev_mode=; path=/; max-age=0';
    window.location.href = '/login';
  };

  const navItems = [
    {
      href: '/dashboard',
      label: 'Métricas Executivas',
      icon: '📊',
      active: pathname === '/dashboard' || pathname === '/',
    },
    {
      href: '/tenants',
      label: 'Gestão de Pizzarias & Onboarding',
      icon: '🍕',
      active: pathname.startsWith('/tenants'),
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border-light/80 dark:border-border-dark/80 bg-surface-light/90 dark:bg-surface-dark/90 backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo & Brand Identity */}
          <div className="flex items-center gap-6">
            <a href="/dashboard" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-orange-500 flex items-center justify-center text-white shadow-md shadow-primary/20 group-hover:scale-105 transition-transform">
                <span className="text-xl">🍕</span>
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-lg tracking-tight text-text-main-light dark:text-text-main-dark">
                    Pizzaria<span className="text-primary">SaaS</span>
                  </span>
                  <Badge
                    variant="error"
                    size="sm"
                    className="font-bold text-[10px] tracking-wide uppercase px-1.5 py-0.5"
                  >
                    Master Admin
                  </Badge>
                </div>
                <span className="text-[11px] text-text-sec-light dark:text-text-sec-dark font-medium -mt-0.5">
                  Painel Central do Proprietário
                </span>
              </div>
            </a>

            {/* Navigation Tabs */}
            <nav className="hidden md:flex items-center gap-1.5 ml-4">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all ${
                    item.active
                      ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light shadow-sm'
                      : 'text-text-sec-light dark:text-text-sec-dark hover:text-text-main-light dark:hover:text-text-main-dark hover:bg-surface-light-subtle dark:hover:bg-surface-dark-subtle'
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  {item.label}
                </a>
              ))}
            </nav>
          </div>

          {/* Right Area: System Status & User Actions */}
          <div className="flex items-center gap-3">
            {/* Health Indicator Badge */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Multi-Tenant Operacional (99.98%)</span>
            </div>

            {/* Quick Action: New Tenant Wizard */}
            {onOpenNewTenant && (
              <Button
                variant="primary"
                size="sm"
                onClick={onOpenNewTenant}
                className="hidden sm:inline-flex shadow-sm hover:shadow"
              >
                + Nova Pizzaria
              </Button>
            )}

            {/* Audit Logs Trigger */}
            {onOpenAuditLogs && (
              <Button variant="secondary" size="sm" onClick={onOpenAuditLogs} className="text-xs">
                🛡️ Logs Auditoria
              </Button>
            )}

            {/* Profile Avatar & Logout */}
            <div className="flex items-center gap-2 pl-2 border-l border-border-light dark:border-border-dark">
              <div className="w-8 h-8 rounded-full bg-neutral-800 text-white flex items-center justify-center font-bold text-xs ring-2 ring-primary/30">
                SA
              </div>
              <button
                onClick={handleSignOut}
                title="Desconectar do painel master"
                className="p-1.5 text-text-sec-light dark:text-text-sec-dark hover:text-rose-600 dark:hover:text-rose-400 transition-colors rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium"
              >
                Sair
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Row */}
        <div className="md:hidden flex items-center gap-2 py-2 border-t border-border-light/60 dark:border-border-dark/60 overflow-x-auto">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                item.active
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-surface-light-subtle dark:bg-surface-dark-subtle text-text-sec-light dark:text-text-sec-dark'
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </a>
          ))}
          {onOpenNewTenant && (
            <button
              onClick={onOpenNewTenant}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white ml-auto whitespace-nowrap"
            >
              + Nova Pizzaria
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
