import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../utils.js';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

function getVariantStyles(variant: ButtonVariant): string {
  switch (variant) {
    case 'primary':
      return 'bg-primary text-white hover:bg-primary-dark active:bg-primary-dark shadow-brand-sm focus-visible:ring-primary';
    case 'secondary':
      return 'bg-surface-light-subtle dark:bg-surface-dark-card text-text-main-light dark:text-text-main-dark border border-border-light dark:border-border-dark hover:bg-surface-light dark:hover:bg-surface-dark-elevated focus-visible:ring-border-dark';
    case 'outline':
      return 'border border-primary text-primary hover:bg-primary-subtle dark:hover:bg-surface-dark-subtle focus-visible:ring-primary';
    case 'ghost':
      return 'text-text-sec-light dark:text-text-sec-dark hover:bg-surface-light-subtle dark:hover:bg-surface-dark-subtle hover:text-text-main-light dark:hover:text-text-main-dark focus-visible:ring-primary';
    case 'danger':
      return 'bg-feedback-error text-white hover:bg-red-600 active:bg-red-700 shadow-sm focus-visible:ring-feedback-error';
    default:
      return '';
  }
}

function getSizeStyles(size: ButtonSize): string {
  switch (size) {
    case 'sm':
      return 'px-3 py-1.5 text-xs font-semibold rounded-lg gap-1.5';
    case 'md':
      return 'px-4 py-2.5 text-sm font-semibold rounded-xl gap-2';
    case 'lg':
      return 'px-6 py-3.5 text-base font-bold rounded-2xl gap-2.5';
    default:
      return '';
  }
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      className,
      disabled,
      children,
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={cn(
          'inline-flex items-center justify-center font-display transition-all duration-200 ease-in-out',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
          'disabled:cursor-not-allowed disabled:opacity-50 select-none active:scale-[0.98]',
          getVariantStyles(variant),
          getSizeStyles(size),
          className,
        )}
        {...props}
      >
        {isLoading && (
          <svg
            className="animate-spin -ml-0.5 h-4 w-4 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        {!isLoading && leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
      </button>
    );
  },
);

Button.displayName = 'Button';
