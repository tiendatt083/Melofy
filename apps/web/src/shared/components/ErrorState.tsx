import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../utils/cn.js';
import { Button } from './Button.js';

export interface ErrorStateProps {
  title?: string;
  message: string;
  code?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title,
  message,
  code,
  onRetry,
  retryLabel,
  className,
}: ErrorStateProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const resolvedTitle = title ?? (isVi ? 'Đã xảy ra sự cố' : 'Something went wrong');
  const resolvedRetryLabel = retryLabel ?? (isVi ? 'Thử lại' : 'Try again');
  return (
    <section
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-danger)]/40 bg-[var(--melofy-surface)] px-6 py-8 text-center',
        className,
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--melofy-danger-soft)] text-[var(--melofy-danger)]">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-3 text-base font-semibold text-[var(--melofy-text)]">{resolvedTitle}</h2>
      <p className="mt-1 max-w-md text-sm text-[var(--melofy-muted)]">{message}</p>
      {code && (
        <p className="mt-2 font-mono text-xs text-[var(--melofy-muted)]">
          {isVi ? 'Mã' : 'Code'}: {code}
        </p>
      )}
      {onRetry && (
        <div className="mt-4">
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {resolvedRetryLabel}
          </Button>
        </div>
      )}
    </section>
  );
}
