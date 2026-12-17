import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn.js';

export type IconButtonVariant = 'ghost' | 'surface' | 'primary' | 'danger';
export type IconButtonSize = 'sm' | 'md' | 'lg';

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label'
> {
  label: string;
  icon: ReactNode;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  isLoading?: boolean;
}

const VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  ghost:
    'bg-transparent text-[var(--melofy-muted)] hover:bg-[var(--melofy-surface-hover)] hover:text-[var(--melofy-text)]',
  surface:
    'bg-[var(--melofy-surface)] text-[var(--melofy-text)] border border-[var(--melofy-border)] hover:border-[var(--melofy-accent)]',
  primary: 'bg-[var(--melofy-primary)] text-white hover:bg-[var(--melofy-primary-hover)]',
  danger: 'bg-transparent text-[var(--melofy-danger)] hover:bg-[var(--melofy-danger-soft)]',
};

const SIZE_CLASSES: Record<IconButtonSize, string> = {
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-12 w-12',
};

export function IconButton({
  label,
  icon,
  variant = 'ghost',
  size = 'md',
  isLoading = false,
  disabled,
  type = 'button',
  className,
  ...rest
}: IconButtonProps) {
  const isDisabled = Boolean(disabled || isLoading);

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-all duration-200 active:scale-95',
        'disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...rest}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
      ) : (
        icon
      )}
    </button>
  );
}
