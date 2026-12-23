import { twMerge } from 'tailwind-merge';
import CommonButton from './Common/CommonButton';
import CommonBadge from './Common/CommonBadge';
import { useTableConfiguration, useTableDarkMode } from '../config/tableConfig';
import { useTableFilters, type TableFilterSource } from '../hooks/useTableFilters';

export type TableFilterButtonProps = {
  open?: boolean;
  table?: TableFilterSource | null;
  activeCount?: number;
  onToggle?: () => void;
};

export default function TableFilterButton({
  open = false,
  table,
  activeCount,
  onToggle,
}: TableFilterButtonProps) {
  const tableConfig = useTableConfiguration();
  const { isDark, darkClass } = useTableDarkMode(tableConfig);
  const { activeCount: computedActiveCount } = useTableFilters(table);

  const buttonClasses = twMerge('zonvoir-table-filter-btn', tableConfig?.classes?.filterButton);
  const count = typeof activeCount === 'number' ? activeCount : computedActiveCount;
  const label = open
    ? (tableConfig?.labels?.hideFilters ?? 'Hide filters')
    : (tableConfig?.labels?.filters ?? 'Filters');

  return (
    <CommonButton
      type="button"
      variant="outline"
      aria-label="Toggle table filters"
      aria-expanded={open}
      className={[
        buttonClasses,
        open ? 'bg-slate-100 dark:bg-slate-700/60 border-slate-400 dark:border-slate-600' : '',
        isDark ? darkClass : '',
      ].filter(Boolean).join(' ')}
      data-dark-mode={isDark ? 'enabled' : 'disabled'}
      leadingIcon="filter"
      onClick={onToggle}
    >
      <span>{label}</span>
      {count > 0 ? (
        <CommonBadge
          variant="solid"
          color="primary"
          size="xs"
          round
          className="h-4 min-w-4 px-1 text-[10px] font-semibold leading-none"
        >
          {count}
        </CommonBadge>
      ) : null}
    </CommonButton>
  );
}
