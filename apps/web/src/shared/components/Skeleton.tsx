import { cn } from '../utils/cn.js';

export interface SkeletonProps {
  className?: string;
  label?: string;
}

export function Skeleton({ className, label = 'Loading content' }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cn(
        'rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-border)]/70 motion-safe:animate-pulse',
        className,
      )}
    />
  );
}

export function AlbumCardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading album"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3"
    >
      <div className="aspect-square w-full rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-border)]/70 motion-safe:animate-pulse" />
      <div className="mt-3 h-4 w-3/4 rounded bg-[var(--melofy-border)]/70 motion-safe:animate-pulse" />
      <div className="mt-2 h-3 w-1/2 rounded bg-[var(--melofy-border)]/50 motion-safe:animate-pulse" />
    </div>
  );
}

export function TrackRowSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading track"
      className="flex items-center gap-3 rounded-[var(--melofy-radius-sm)] px-3 py-2"
    >
      <div className="h-4 w-5 rounded bg-[var(--melofy-border)]/60 motion-safe:animate-pulse" />
      <div className="h-10 w-10 shrink-0 rounded bg-[var(--melofy-border)]/70 motion-safe:animate-pulse" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="h-3.5 w-44 max-w-full rounded bg-[var(--melofy-border)]/70 motion-safe:animate-pulse" />
        <div className="h-3 w-28 max-w-full rounded bg-[var(--melofy-border)]/50 motion-safe:animate-pulse" />
      </div>
      <div className="h-3.5 w-10 rounded bg-[var(--melofy-border)]/60 motion-safe:animate-pulse" />
    </div>
  );
}

export function RouteSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading page" className="space-y-6">
      <Skeleton className="h-9 w-56" label="Loading page header" />
      <Skeleton className="h-32 w-full" label="Loading page hero" />
      <div className="space-y-3">
        <Skeleton className="h-14 w-full" label="Loading row 1" />
        <Skeleton className="h-14 w-full" label="Loading row 2" />
        <Skeleton className="h-14 w-full" label="Loading row 3" />
      </div>
    </div>
  );
}
