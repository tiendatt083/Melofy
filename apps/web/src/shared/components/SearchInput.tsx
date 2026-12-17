import { Loader2, Search, X } from 'lucide-react';
import { useRef, type InputHTMLAttributes, type KeyboardEvent } from 'react';
import { cn } from '../utils/cn.js';

export interface SearchInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange'
> {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  isLoading?: boolean;
  label?: string;
  inputClassName?: string;
}

export function SearchInput({
  value,
  onChange,
  onClear,
  isLoading = false,
  label = 'Search catalog',
  placeholder = 'Search tracks, albums, artists',
  disabled,
  className,
  inputClassName,
  ...rest
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClear = () => {
    onChange('');
    onClear?.();
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && value) {
      event.preventDefault();
      handleClear();
    }
    rest.onKeyDown?.(event);
  };

  return (
    <div className={cn('relative flex items-center', className)}>
      <Search
        className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--melofy-muted)]"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        disabled={disabled}
        aria-label={label}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        className={cn(
          'min-h-11 w-full rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] py-2 pl-10 pr-10 text-sm text-[var(--melofy-text)]',
          'placeholder:text-[var(--melofy-muted)] transition-colors duration-150 focus:border-[var(--melofy-accent)]',
          'disabled:cursor-not-allowed disabled:opacity-50',
          '[&::-webkit-search-cancel-button]:appearance-none',
          inputClassName,
        )}
        {...rest}
      />
      {isLoading ? (
        <Loader2
          aria-label="Searching"
          className="absolute right-3.5 h-4 w-4 text-[var(--melofy-accent)] motion-safe:animate-spin"
        />
      ) : value && !disabled ? (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--melofy-muted)] transition-colors hover:bg-[var(--melofy-surface-hover)] hover:text-[var(--melofy-text)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
