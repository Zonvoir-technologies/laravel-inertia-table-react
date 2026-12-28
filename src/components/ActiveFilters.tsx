import { twMerge } from 'tailwind-merge';
import CommonIcon from './Common/CommonIcon';
import { useTableConfiguration } from '../config/tableConfig';
import {
  formatFilterValue,
  type ActiveFilterState,
  type FilterDefinition,
} from '../hooks/useTableFilters';

export type ActiveFiltersProps = {
  definitions?: FilterDefinition[];
  filters?: ActiveFilterState[];
  className?: string;
  onEdit?: (index: number) => void;
  onRemove?: (index: number) => void;
};

export default function ActiveFilters({
  definitions = [],
  filters = [],
  className,
  onEdit,
  onRemove,
}: ActiveFiltersProps) {
  const tableConfig = useTableConfiguration();

  if (!filters.length) {
    return null;
  }

  const filterRemoveIcon =
    tableConfig?.icons?.filterRemove ??
    tableConfig?.icons?.filterClose ??
    'heroicons:x-mark';

  const activeFiltersClass = twMerge(
    'flex flex-wrap gap-2 px-5 py-3',
    tableConfig?.classes?.activeFilters,
    className,
  );

  const activeFilterTagClass = twMerge(
    'inline-flex max-w-full items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-700 dark:border-slate-600 dark:text-slate-200',
    tableConfig?.classes?.activeFilterTag,
  );

  const getDefinition = (filter: ActiveFilterState) =>
    definitions.find((item) => item.key === filter.key);

  const getLabel = (filter: ActiveFilterState) =>
    getDefinition(filter)?.label ?? filter.key;

  const getComparator = (filter: ActiveFilterState) => {
    const definition = getDefinition(filter);
    return (
      definition?.comparators.find((item) => item.key === filter.comparator)?.label ??
      filter.comparator
    );
  };

  const getValue = (filter: ActiveFilterState) => {
    const definition = getDefinition(filter);
    if (!definition) {
      return String(filter.value ?? '');
    }
    return formatFilterValue(definition, filter.value);
  };

  const description = (filter: ActiveFilterState) =>
    `${getLabel(filter)} ${getComparator(filter)} ${getValue(filter)}`;

  return (
    <div aria-label={tableConfig.labels.activeFiltersAria} className={activeFiltersClass}>
      {filters.map((filter, index) => (
        <div
          key={`${filter.key}-${filter.comparator}-${index}`}
          className={activeFilterTagClass}
        >
          <button
            type="button"
            aria-label={`Edit ${description(filter)}`}
            className="flex min-w-0 items-center gap-1 truncate focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--zt-primary,#64748b)] dark:focus-visible:outline-[var(--zt-primary,#94a3b8)]"
            onClick={() => onEdit?.(index)}
          >
            <span className="truncate font-semibold text-slate-500 dark:text-slate-400">
              {getLabel(filter)}
            </span>
            <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
              {' ' + getComparator(filter)}
            </span>
            <span className="truncate text-slate-600 dark:text-slate-300">
              {' ' + getValue(filter)}
            </span>
          </button>

          <button
            type="button"
            aria-label={`Remove ${description(filter)}`}
            className="cursor-pointer shrink-0 rounded-full p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--zt-primary,#64748b)] dark:focus-visible:outline-[var(--zt-primary,#94a3b8)]"
            onClick={() => onRemove?.(index)}
          >
            <CommonIcon icon={filterRemoveIcon} className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
