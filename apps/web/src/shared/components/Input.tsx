import { AlertCircle } from 'lucide-react';
import { useId, type InputHTMLAttributes } from 'react';
import { cn } from '../utils/cn.js';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  disabled,
  containerClassName,
  className,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-[var(--melofy-text)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-11 w-full rounded-[var(--melofy-radius-sm)] border bg-[var(--melofy-surface)] px-3.5 py-2 text-sm text-[var(--melofy-text)]',
          'placeholder:text-[var(--melofy-muted)] transition-colors duration-150',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error
            ? 'border-[var(--melofy-danger)]'
            : 'border-[var(--melofy-border)] focus:border-[var(--melofy-accent)]',
          className,
        )}
        {...rest}
      />
      {error && (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-1.5 text-xs text-[var(--melofy-danger)]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="text-xs text-[var(--melofy-muted)]">
          {hint}
        </p>
      )}
    </div>
  );
}
