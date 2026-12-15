import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../utils/cn.js';
import { SearchInput, type SearchInputProps } from './SearchInput.js';
import { TooltipIconButton, type TooltipAlign } from './TooltipIconButton.js';

export interface CollapsibleSearchInputProps extends SearchInputProps {
  label: string;
  containerClassName?: string;
  expandedClassName?: string;
  tooltipAlign?: TooltipAlign;
}

/**
 * Icon-first filter search bar that expands into a rounded SearchInput on click
 * and collapses back when empty on Escape or outside pointer click.
 */
export function CollapsibleSearchInput({
  label,
  value,
  onChange,
  onKeyDown,
  containerClassName,
  expandedClassName,
  tooltipAlign = 'left',
  inputClassName,
  ...rest
}: CollapsibleSearchInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isExpanded = isOpen || value.length > 0;

  useEffect(() => {
    if (!isOpen) return;
    const input = containerRef.current?.querySelector('input');
    input?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        value.trim().length === 0
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen, value]);

  return (
    <div
      ref={containerRef}
      className={cn(
        isExpanded ? (expandedClassName ?? 'w-full max-w-sm sm:flex-1') : 'shrink-0',
        containerClassName,
      )}
    >
      {isExpanded ? (
        <div className="melofy-page-enter">
          <SearchInput
            label={label}
            value={value}
            onChange={onChange}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !value) {
                setIsOpen(false);
              }
              onKeyDown?.(event);
            }}
            inputClassName={cn('rounded-full', inputClassName)}
            {...rest}
          />
        </div>
      ) : (
        <TooltipIconButton
          label={label}
          tooltipAlign={tooltipAlign}
          variant="secondary"
          size="md"
          onClick={() => setIsOpen(true)}
          icon={<Search className="h-4 w-4" aria-hidden="true" />}
        />
      )}
    </div>
  );
}
