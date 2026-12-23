import type { ChangeEvent } from 'react';
import { twMerge } from 'tailwind-merge';
import { useTableDarkMode } from '../../config/tableConfig';
import type {
  FilterDefinition,
  FilterDraftState,
  FilterScalarValue,
  FilterValue,
} from '../../hooks/useTableFilters';
import type { SelectValue } from '../Common/CommonSelect';

export function humanizeLabel(label: string): string {
  if (!label) return '';
  if (
    label.includes(' ') &&
    !label.includes('.') &&
    !label.includes('_') &&
    label !== label.toUpperCase()
  ) {
    return label;
  }
  return label
    .split('.')
    .map((segment) => segment.replace(/[_-]/g, ' ').trim())
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' · ');
}

export function useFilterField(options: {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
}) {
  const { definition, value: modelValue, compact = false, onChange } = options;
  const { isDark } = useTableDarkMode();

  const comparator =
    modelValue?.comparator ??
    definition.default?.comparator ??
    definition.comparators[0]?.key ??
    '';

  const metadata = definition.comparators.find((c) => c.key === comparator);

  const multiple = Boolean(definition.multiple) || metadata?.maxValues === null;
  const count = metadata?.maxValues ?? 1;
  const nullable = Boolean(definition.nullable && ['equals', 'not_equals'].includes(comparator));
  const isNull = modelValue?.value === null;

  const inputClass = twMerge(
    'w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-xs transition-colors focus:border-[var(--zt-primary,#64748b)] focus:outline-none focus:ring-2 focus:ring-[var(--zt-primary,#64748b)]/20',
    isDark
      ? 'dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-[var(--zt-primary,#94a3b8)] dark:focus:ring-2 dark:focus:ring-[var(--zt-primary,#94a3b8)]/20'
      : '',
  );

  const itemClass = compact
    ? 'zonvoir-filter-item p-3 flex flex-col gap-2.5'
    : isDark
      ? 'zonvoir-filter-item py-3.5 border-b border-slate-800/80 last:border-b-0 transition-colors'
      : 'zonvoir-filter-item py-3.5 border-b border-slate-100 last:border-b-0 transition-colors';

  const activeDotClass = isDark
    ? 'h-1.5 w-1.5 rounded-full bg-[var(--zt-primary,#f8fafc)] ring-2 ring-[var(--zt-primary,#f8fafc)]/20'
    : 'h-1.5 w-1.5 rounded-full bg-[var(--zt-primary,#0f172a)] ring-2 ring-[var(--zt-primary,#0f172a)]/20';

  const labelClass = isDark
    ? 'text-xs font-semibold text-slate-200 tracking-tight'
    : 'text-xs font-semibold text-slate-700 tracking-tight';

  const clearButtonClass = isDark
    ? 'text-[11px] font-medium text-slate-500 hover:text-[var(--zt-primary,#f8fafc)] transition-colors'
    : 'text-[11px] font-medium text-slate-400 hover:text-[var(--zt-primary,#0f172a)] transition-colors';

  const nullableLabelClass = isDark
    ? 'flex items-center gap-2 text-xs text-slate-300'
    : 'flex items-center gap-2 text-xs text-slate-600';

  const canClear = Boolean(modelValue && (modelValue.active || modelValue.value !== ''));

  const isFieldActive = Boolean(
    modelValue &&
      (modelValue.active ||
        (modelValue.value !== '' && modelValue.value !== null)),
  );

  const displayLabel = humanizeLabel(definition.label);

  const valueAt = (index: number): FilterScalarValue => {
    const val = modelValue?.value;
    return Array.isArray(val) ? (val[index] ?? '') : (val ?? '');
  };

  const update = (nextValue: FilterValue) =>
    onChange?.({
      comparator,
      value: nextValue,
      ...(nextValue === null ? { active: true } : {}),
    });

  const changeComparator = (eventOrKey: ChangeEvent<HTMLSelectElement> | SelectValue) => {
    const key =
      typeof eventOrKey === 'string'
        ? eventOrKey
        : typeof eventOrKey === 'number' || typeof eventOrKey === 'boolean'
          ? String(eventOrKey)
          : Array.isArray(eventOrKey)
            ? String(eventOrKey[0])
            : eventOrKey.target.value;
    const next = definition.comparators.find((c) => c.key === key);
    const previous = metadata;
    const sameShape =
      (previous?.maxValues ?? 1) === (next?.maxValues ?? 1) &&
      (previous?.maxValues === null) === (next?.maxValues === null);
    let nextValue: FilterValue = sameShape
      ? (modelValue?.value ?? '')
      : next?.maxValues === null
        ? []
        : (next?.maxValues ?? 1) > 1
          ? Array(next?.maxValues).fill('')
          : '';
    if (
      modelValue?.value === null &&
      nullable &&
      ['equals', 'not_equals'].includes(key)
    ) {
      nextValue = null;
    }
    onChange?.({
      comparator: key,
      value: nextValue,
      ...(nextValue === null ? { active: true } : {}),
    });
  };

  const updateInput = (event: ChangeEvent<HTMLInputElement>, index: number) => {
    const val = event.target.value;
    if (count > 1) {
      const values = Array.from({ length: count }, (_, i) => valueAt(i));
      values[index] = val;
      update(values);
    } else {
      update(val);
    }
  };

  return {
    isDark,
    comparator,
    metadata,
    multiple,
    count,
    nullable,
    isNull,
    inputClass,
    itemClass,
    activeDotClass,
    labelClass,
    clearButtonClass,
    nullableLabelClass,
    canClear,
    isFieldActive,
    displayLabel,
    valueAt,
    update,
    changeComparator,
    updateInput,
  };
}
