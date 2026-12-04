import { Disc3 } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../utils/cn.js';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <section
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--melofy-radius-lg)] border border-dashed border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-6 py-10 text-center',
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]">
        {icon ?? <Disc3 className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h2 className="mt-4 text-base font-semibold text-[var(--melofy-text)]">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-[var(--melofy-muted)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}
