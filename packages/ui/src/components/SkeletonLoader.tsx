import { type FC, type HTMLAttributes, type CSSProperties } from 'react';
import { cn } from '../utils.js';

export type SkeletonVariant = 'text' | 'circular' | 'rectangular' | 'card';

export interface SkeletonLoaderProps extends HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant;
  width?: string | number;
  height?: string | number;
  count?: number;
}

export const SkeletonLoader: FC<SkeletonLoaderProps> = ({
  variant = 'rectangular',
  width,
  height,
  count = 1,
  className,
  style,
  ...props
}) => {
  const getVariantStyles = () => {
    switch (variant) {
      case 'circular':
        return 'rounded-full';
      case 'text':
        return 'rounded-md h-4 w-3/4 my-1';
      case 'card':
        return 'rounded-2xl h-48 w-full';
      case 'rectangular':
      default:
        return 'rounded-xl h-12 w-full';
    }
  };

  const customStyle: CSSProperties = {
    ...style,
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
  };

  const items = Array.from({ length: Math.max(1, count) });

  return (
    <>
      {items.map((_, index) => (
        <div
          key={index}
          className={cn(
            'animate-pulse bg-surface-light-subtle dark:bg-surface-dark-subtle/80',
            'relative overflow-hidden border border-border-light/40 dark:border-border-dark/40',
            getVariantStyles(),
            className,
          )}
          style={customStyle}
          aria-hidden="true"
          {...props}
        />
      ))}
    </>
  );
};
