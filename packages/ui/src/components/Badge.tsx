import { type FC, type HTMLAttributes } from 'react';
import { cn } from '../utils.js';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'pending'
  | 'preparing'
  | 'in-transit'
  | 'delivered'
  | 'cancelled';

export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
}

function getBadgeVariantStyles(variant: BadgeVariant): { container: string; dot: string } {
  switch (variant) {
    case 'primary':
      return {
        container: 'bg-primary-subtle text-primary border border-primary/20',
        dot: 'bg-primary',
      };
    case 'success':
      return {
        container:
          'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
        dot: 'bg-emerald-500',
      };
    case 'warning':
      return {
        container:
          'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
        dot: 'bg-amber-500',
      };
    case 'error':
      return {
        container:
          'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800',
        dot: 'bg-rose-500',
      };
    case 'info':
      return {
        container:
          'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800',
        dot: 'bg-sky-500',
      };
    case 'pending':
      return {
        container:
          'bg-order-pending-bg dark:bg-order-pending-bg-dark text-order-pending-text dark:text-order-pending-text-dark border border-order-pending-border',
        dot: 'bg-order-pending',
      };
    case 'preparing':
      return {
        container:
          'bg-order-preparing-bg dark:bg-order-preparing-bg-dark text-order-preparing-text dark:text-order-preparing-text-dark border border-order-preparing-border',
        dot: 'bg-primary',
      };
    case 'in-transit':
      return {
        container:
          'bg-order-in-transit-bg dark:bg-order-in-transit-bg-dark text-order-in-transit-text dark:text-order-in-transit-text-dark border border-order-in-transit-border',
        dot: 'bg-purple-600',
      };
    case 'delivered':
      return {
        container:
          'bg-order-delivered-bg dark:bg-order-delivered-bg-dark text-order-delivered-text dark:text-order-delivered-text-dark border border-order-delivered-border',
        dot: 'bg-emerald-600',
      };
    case 'cancelled':
      return {
        container:
          'bg-order-cancelled-bg dark:bg-order-cancelled-bg-dark text-order-cancelled-text dark:text-order-cancelled-text-dark border border-order-cancelled-border',
        dot: 'bg-rose-600',
      };
    case 'default':
    default:
      return {
        container:
          'bg-surface-light-subtle dark:bg-surface-dark-subtle text-text-sec-light dark:text-text-sec-dark border border-border-light dark:border-border-dark',
        dot: 'bg-text-sec-light dark:bg-text-sec-dark',
      };
  }
}

function getBadgeSizeStyles(size: BadgeSize): string {
  switch (size) {
    case 'sm':
      return 'px-2 py-0.5 text-[11px] font-semibold rounded-md gap-1.5';
    case 'md':
    default:
      return 'px-2.5 py-1 text-xs font-semibold rounded-lg gap-2';
  }
}

export const Badge: FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  dot = false,
  className,
  children,
  ...props
}) => {
  const styles = getBadgeVariantStyles(variant);

  return (
    <span
      className={cn(
        'inline-flex items-center font-display leading-none select-none',
        styles.container,
        getBadgeSizeStyles(size),
        className,
      )}
      {...props}
    >
      {dot && (
        <span className="relative flex h-2 w-2">
          <span
            className={cn(
              'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
              styles.dot,
            )}
          />
          <span className={cn('relative inline-flex rounded-full h-2 w-2', styles.dot)} />
        </span>
      )}
      <span>{children}</span>
    </span>
  );
};
