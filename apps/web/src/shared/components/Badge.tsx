import type { ReactNode } from 'react';
import { cn } from '../utils/cn.js';

export type BadgeTone = 'demo' | 'spotify' | 'simulation' | 'neutral';

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  demo: 'border-[var(--melofy-accent)]/40 bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]',
  spotify: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  simulation:
    'border-[var(--melofy-border)] bg-[var(--melofy-accent-soft)] text-[var(--melofy-text)]',
  neutral: 'border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)]',
};

export function Badge({ tone = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
