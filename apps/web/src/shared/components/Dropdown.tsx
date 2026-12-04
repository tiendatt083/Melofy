import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../utils/cn.js';

export interface DropdownItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  disabledReason?: string;
  tone?: 'default' | 'danger';
}

export interface DropdownProps {
  triggerLabel: string;
  triggerIcon: ReactNode;
  items: readonly DropdownItem[];
  align?: 'left' | 'right';
  triggerClassName?: string;
}

export function Dropdown({
  triggerLabel,
  triggerIcon,
  items,
  align = 'right',
  triggerClassName,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const enabledIndices = items
    .map((item, idx) => (item.disabled ? -1 : idx))
    .filter((idx) => idx >= 0);

  const focusItem = (index: number) => {
    itemRefs.current[index]?.focus();
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    const firstEnabled = itemsRef.current.findIndex((item) => !item.disabled);
    if (firstEnabled >= 0) {
      itemRefs.current[firstEnabled]?.focus();
    }
  }, [open]);

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (enabledIndices.length === 0) {
      return;
    }
    const activeIndex = itemRefs.current.findIndex((el) => el === document.activeElement);
    const currentPos = enabledIndices.indexOf(activeIndex);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = enabledIndices[(currentPos + 1) % enabledIndices.length];
      if (next !== undefined) focusItem(next);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = enabledIndices[(currentPos - 1 + enabledIndices.length) % enabledIndices.length];
      if (prev !== undefined) focusItem(prev);
    } else if (event.key === 'Home') {
      event.preventDefault();
      const first = enabledIndices[0];
      if (first !== undefined) focusItem(first);
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = enabledIndices[enabledIndices.length - 1];
      if (last !== undefined) focusItem(last);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        aria-label={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--melofy-muted)] transition-colors hover:bg-[var(--melofy-surface-hover)] hover:text-[var(--melofy-text)]',
          triggerClassName,
        )}
      >
        {triggerIcon}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={triggerLabel}
          onKeyDown={handleMenuKeyDown}
          className={cn(
            'absolute top-full z-40 mt-1.5 min-w-48 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface-elevated)] p-1.5 shadow-xl',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item, idx) => (
            <button
              key={item.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              aria-disabled={item.disabled || undefined}
              title={item.disabled ? item.disabledReason : undefined}
              onClick={() => {
                if (item.disabled) return;
                setOpen(false);
                item.onSelect();
              }}
              className={cn(
                'flex min-h-10 w-full items-center gap-2.5 rounded-[var(--melofy-radius-sm)] px-3 py-2 text-left text-sm transition-colors',
                'disabled:cursor-not-allowed disabled:opacity-50',
                item.tone === 'danger'
                  ? 'text-[var(--melofy-danger)] hover:bg-[var(--melofy-danger-soft)]'
                  : 'text-[var(--melofy-text)] hover:bg-[var(--melofy-surface-hover)]',
              )}
            >
              {item.icon && <span className="shrink-0">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
