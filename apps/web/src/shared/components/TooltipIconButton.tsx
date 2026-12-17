import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn.js';

export type TooltipIconButtonVariant = 'primary' | 'secondary' | 'danger';
export type TooltipIconButtonSize = 'sm' | 'md' | 'lg';
export type TooltipAlign = 'center' | 'left' | 'right';
export type TooltipSide = 'top' | 'bottom';

export interface TooltipIconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label'
> {
  label: string;
  tooltip?: string;
  icon: ReactNode;
  variant?: TooltipIconButtonVariant;
  size?: TooltipIconButtonSize;
  tooltipAlign?: TooltipAlign;
  tooltipSide?: TooltipSide;
  isLoading?: boolean;
}

const VARIANT_CLASSES: Record<TooltipIconButtonVariant, string> = {
  primary:
    'bg-[var(--melofy-primary)] text-white shadow-sm hover:bg-[var(--melofy-primary-hover)] focus-visible:ring-[var(--melofy-accent)]',
  secondary:
    'border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)] hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)] focus-visible:ring-[var(--melofy-accent)]',
  danger:
    'border border-[var(--melofy-danger)]/40 bg-[var(--melofy-danger)]/10 text-[var(--melofy-danger)] hover:border-[var(--melofy-danger)] hover:bg-[var(--melofy-danger)] hover:text-white focus-visible:ring-[var(--melofy-danger)]',
};

const SIZE_CLASSES: Record<TooltipIconButtonSize, string> = {
  sm: 'h-9 w-9',
  md: 'h-10 w-10',
  lg: 'h-11 w-11',
};

const TOOLTIP_ALIGN_CLASSES: Record<TooltipAlign, string> = {
  center: 'left-1/2 -translate-x-1/2',
  left: 'left-0',
  right: 'right-0',
};

const TOOLTIP_SIDE_CLASSES: Record<TooltipSide, string> = {
  top: 'bottom-full mb-2',
  bottom: 'top-full mt-2',
};

/**
 * Circular icon action button with a crisp hover/focus floating tooltip pill.
 */
export function TooltipIconButton({
  label,
  tooltip,
  icon,
  variant = 'secondary',
  size = 'md',
  tooltipAlign = 'center',
  tooltipSide = 'top',
  isLoading = false,
  disabled,
  type = 'button',
  className,
  ...rest
}: TooltipIconButtonProps) {
  const isDisabled = Boolean(disabled || isLoading);
  const tooltipText = tooltip ?? label;

  return (
    <button
      type={type}
      aria-label={label}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={cn(
        'group relative inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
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
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute z-30 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100',
          TOOLTIP_SIDE_CLASSES[tooltipSide],
          TOOLTIP_ALIGN_CLASSES[tooltipAlign],
        )}
      >
        {tooltipText}
      </span>
    </button>
  );
}
