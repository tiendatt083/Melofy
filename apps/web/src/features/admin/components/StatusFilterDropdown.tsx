import { ChevronDown, Eye, EyeOff, Layers, ListFilter } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dropdown, type DropdownItem } from '../../../shared/components/index.js';

export type ModerationStatusFilter = 'ALL' | 'PUBLISHED' | 'HIDDEN';

export interface StatusFilterDropdownProps {
  value: ModerationStatusFilter;
  onChange: (next: ModerationStatusFilter) => void;
  ariaLabel: string;
}

export function StatusFilterDropdown({ value, onChange, ariaLabel }: StatusFilterDropdownProps) {
  const { t } = useTranslation();

  const labelByValue: Record<ModerationStatusFilter, string> = {
    ALL: t('admin.filterAll'),
    PUBLISHED: t('admin.filterPublished'),
    HIDDEN: t('admin.filterHidden'),
  };

  const items: DropdownItem[] = [
    {
      id: 'ALL',
      label: t('admin.filterAll'),
      icon: <Layers className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />,
      onSelect: () => onChange('ALL'),
    },
    {
      id: 'PUBLISHED',
      label: t('admin.filterPublished'),
      icon: <Eye className="h-4 w-4 text-[var(--melofy-success)]" aria-hidden="true" />,
      onSelect: () => onChange('PUBLISHED'),
    },
    {
      id: 'HIDDEN',
      label: t('admin.filterHidden'),
      icon: <EyeOff className="h-4 w-4 text-[var(--melofy-warning)]" aria-hidden="true" />,
      onSelect: () => onChange('HIDDEN'),
    },
  ];

  return (
    <Dropdown
      triggerLabel={ariaLabel}
      triggerClassName="min-h-10 w-auto min-w-[144px] justify-between gap-2.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface-elevated)] px-3.5 py-2 text-sm font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-surface-hover)]"
      triggerIcon={
        <>
          <span className="inline-flex items-center gap-2">
            <ListFilter className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
            <span>{labelByValue[value]}</span>
          </span>
          <ChevronDown className="h-4 w-4 text-[var(--melofy-muted)]" aria-hidden="true" />
        </>
      }
      items={items}
    />
  );
}
