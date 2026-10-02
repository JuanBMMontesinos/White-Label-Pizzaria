import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../utils.js';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, rightIcon, id, className, disabled, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    return (
      <div className="w-full flex flex-col gap-1.5 font-display text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-semibold text-text-main-light dark:text-text-main-dark"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3.5 flex items-center pointer-events-none text-text-muted-light dark:text-text-muted-dark">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : helperText ? helperId : undefined}
            className={cn(
              'w-full rounded-xl border bg-surface-light dark:bg-surface-dark px-4 py-2.5 text-sm',
              'text-text-main-light dark:text-text-main-dark placeholder:text-text-muted-light dark:placeholder:text-text-muted-dark',
              'transition-all duration-150 ease-in-out',
              'focus:outline-none focus:ring-2 focus:ring-offset-1',
              leftIcon && 'pl-10',
              rightIcon && 'pr-10',
              error
                ? 'border-feedback-error focus:border-feedback-error focus:ring-feedback-error/20'
                : 'border-border-light dark:border-border-dark focus:border-primary focus:ring-primary/20',
              disabled &&
                'opacity-60 cursor-not-allowed bg-surface-light-subtle dark:bg-surface-dark-subtle',
              className,
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3.5 flex items-center text-text-muted-light dark:text-text-muted-dark">
              {rightIcon}
            </div>
          )}
        </div>
        {error && (
          <p
            id={errorId}
            className="text-xs font-medium text-feedback-error flex items-center gap-1"
          >
            <span>{error}</span>
          </p>
        )}
        {!error && helperText && (
          <p id={helperId} className="text-xs text-text-muted-light dark:text-text-muted-dark">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
