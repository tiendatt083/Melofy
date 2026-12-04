import type { ReactNode } from 'react';
import { cn } from '../utils/cn.js';

export interface SectionHeaderProps {
  title: string;
  headingId?: string;
  eyebrow?: string;
  subtitle?: string;
  action?: ReactNode;
  as?: 'h1' | 'h2';
  className?: string;
}

export function SectionHeader({
  title,
  headingId,
  eyebrow,
  subtitle,
  action,
  as = 'h2',
  className,
}: SectionHeaderProps) {
  const HeadingTag = as;
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div>
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            {eyebrow}
          </p>
        )}
        <HeadingTag
          id={headingId}
          className="text-xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-2xl"
        >
          {title}
        </HeadingTag>
        {subtitle && <p className="mt-0.5 text-sm text-[var(--melofy-muted)]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
