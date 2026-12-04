import { useRef, type KeyboardEvent } from 'react';
import { cn } from '../utils/cn.js';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface TabsProps<T extends string> {
  items: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className,
}: TabsProps<T>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const enabledIndices = items
    .map((item, index) => (item.disabled ? -1 : index))
    .filter((index) => index >= 0);

  const moveFocus = (targetIndex: number) => {
    const targetItem = items[targetIndex];
    if (!targetItem || targetItem.disabled) {
      return;
    }
    buttonRefs.current[targetIndex]?.focus();
    onChange(targetItem.value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (enabledIndices.length === 0) {
      return;
    }
    const pos = enabledIndices.indexOf(currentIndex);
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = enabledIndices[(pos + 1) % enabledIndices.length];
      if (next !== undefined) moveFocus(next);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
      if (prev !== undefined) moveFocus(prev);
    } else if (event.key === 'Home') {
      event.preventDefault();
      const first = enabledIndices[0];
      if (first !== undefined) moveFocus(first);
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = enabledIndices[enabledIndices.length - 1];
      if (last !== undefined) moveFocus(last);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('inline-flex flex-wrap items-center gap-2', className)}
    >
      {items.map((item, index) => {
        const isSelected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'min-h-10 rounded-full border px-4 py-1.5 text-sm transition-colors duration-150',
              'disabled:cursor-not-allowed disabled:opacity-50',
              isSelected
                ? 'border-[var(--melofy-accent)] bg-[var(--melofy-accent-soft)] font-semibold text-[var(--melofy-text)]'
                : 'border-[var(--melofy-border)] bg-[var(--melofy-surface)] font-medium text-[var(--melofy-muted)] hover:border-[var(--melofy-accent)] hover:text-[var(--melofy-text)]',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
