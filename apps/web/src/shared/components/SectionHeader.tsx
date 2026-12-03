import type { ReactNode } from 'react';
import { cn } from '../utils/cn.js';

export interface SectionHeaderProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}

export function SectionHeader({ title, eyebrow, subtitle, action, className }: SectionHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div>
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            {eyebrow}
          </p>
        )}
        <h2 className="text-xl font-bold tracking-tight text-[var(--melofy-text)]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-[var(--melofy-muted)]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
