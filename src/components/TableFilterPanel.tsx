import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { twMerge } from 'tailwind-merge';
import CommonButton from './Common/CommonButton';
import CommonIcon from './Common/CommonIcon';
import { useTableConfiguration, useTableDarkMode } from '../config/tableConfig';
import { useFilterSlots, type FilterSlotsMap } from '../hooks/useTableContext';
import {
  useTableFilters,
  hasInvalidDraft,
  type FilterDefinition,
  type ActiveFilterState,
  type TableFilterSource,
  type FilterDraftState,
  type FilterValue,
  type ExtensibleTable,
} from '../hooks/useTableFilters';
import FilterEditor from './filters/FilterEditor';
import ActiveFilters from './ActiveFilters';

export type TableFilterPanelProps = {
  open?: boolean;
  table?: TableFilterSource | null;
  filters?: FilterDefinition[];
  value?: Record<string, FilterDraftState>;
  activeCount?: number;
  autoVisit?: boolean;
  /** Optional Inertia partial reload prop keys passed to filter visits. */
  only?: string[];
  filterSlots?: FilterSlotsMap;
  onOpenChange?: (val: boolean) => void;
  onChange?: (val: Record<string, FilterDraftState>) => void;
  onApply?: () => void;
  onClear?: () => void;
  onClose?: () => void;
  onFilterChange?: (val: ActiveFilterState[]) => void;
};

export default function TableFilterPanel({
  open = false,
  table,
  filters,
  value,
  autoVisit = true,
  only,
  filterSlots: filterSlotsProp,
  onOpenChange,
  onChange,
  onApply,
  onClear,
  onClose,
  onFilterChange,
}: TableFilterPanelProps) {
  const {
    filterDefinitions: tableFilterDefinitions,
    draftFilters,
    setDraftFilters,
    activeFilters,
    initDraft,
    editFilter,
    applyFilters: runApplyFilters,
    clearFilters: runClearFilters,
  } = useTableFilters(table, {
    autoVisit,
    only,
    onFilterChange,
  });

  const tableConfig = useTableConfiguration();
  const { isDark, darkClass } = useTableDarkMode(tableConfig);
  const contextFilterSlots = useFilterSlots();

  const activeFiltersKey = JSON.stringify(activeFilters);
  const [isDirty, setIsDirty] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevActiveFiltersKey, setPrevActiveFiltersKey] = useState(activeFiltersKey);
  if (open !== prevOpen) {
    setPrevOpen(open);
    setPrevActiveFiltersKey(activeFiltersKey);
    setIsDirty(false);
  } else if (activeFiltersKey !== prevActiveFiltersKey) {
    setPrevActiveFiltersKey(activeFiltersKey);
    setIsDirty(false);
  }
  const wasOpenRef = useRef(false);
  const syncedFiltersKeyRef = useRef<string | null>(null);

  const panelRef = useRef<HTMLElement | null>(null);
  const [availableHeight, setAvailableHeight] = useState<string>('calc(100dvh - 1rem)');

  const panelClasses = useMemo(() => {
    const customFilter = tableConfig?.classes?.filter;
    const customPanel = tableConfig?.classes?.filterPanel || tableConfig?.classes?.filterDrawer;
    const baseClasses =
      'zonvoir-table-filter-panel relative rounded-lg flex w-72 h-full sm:w-80 shrink-0 flex-col self-stretch border border-slate-200 bg-white';
    const darkClasses = isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : '';
    return twMerge(baseClasses, darkClasses, customFilter, customPanel);
  }, [isDark, tableConfig?.classes]);

  const panelStickyClasses = useMemo(() => {
    const customFilter = tableConfig?.classes?.filter;
    const customPanel = tableConfig?.classes?.filterPanel || tableConfig?.classes?.filterDrawer;
    const baseClasses =
      'zonvoir-table-filter-panel-sticky rounded-lg sticky top-0 flex flex-col w-full bg-white';
    const darkClasses = isDark ? 'bg-slate-900 text-slate-100' : '';
    return twMerge(baseClasses, darkClasses, customFilter, customPanel);
  }, [isDark, tableConfig?.classes]);

  const panelHeaderClasses = useMemo(() => {
    const custom =
      tableConfig?.classes?.filterPanelHeader || tableConfig?.classes?.filterDrawerHeader;
    const baseClasses =
      'shrink-0 flex items-center justify-between border-b border-slate-200 px-5 py-3.5';
    const darkClasses = isDark ? 'border-slate-800 text-slate-100' : '';
    return twMerge(baseClasses, darkClasses, custom);
  }, [isDark, tableConfig?.classes]);

  const panelBodyClasses = useMemo(() => {
    const custom =
      tableConfig?.classes?.filterPanelBody || tableConfig?.classes?.filterDrawerBody;
    const baseClasses =
      'flex-1 min-h-0 overflow-y-auto px-5 py-2 divide-y divide-slate-100';
    const darkClasses = isDark ? 'divide-slate-800' : '';
    return twMerge(baseClasses, darkClasses, custom);
  }, [isDark, tableConfig?.classes]);

  const panelFooterClasses = useMemo(() => {
    const custom =
      tableConfig?.classes?.filterPanelFooter || tableConfig?.classes?.filterDrawerFooter;
    const baseClasses =
      'rounded-b-lg shrink-0 mt-auto flex items-center justify-between border-t border-slate-200 px-5 py-3 bg-slate-50';
    const darkClasses = isDark ? 'border-slate-800 bg-slate-950/40 text-slate-400' : '';
    return twMerge(baseClasses, darkClasses, custom);
  }, [isDark, tableConfig?.classes]);

  const filterCloseIcon = tableConfig?.icons?.filterClose ?? 'heroicons:x-mark';
  const filtersLabel = tableConfig?.labels?.filters ?? 'Filters';
  const resetAllLabel = tableConfig?.labels?.resetAll ?? 'Reset All';
  const applyFiltersLabel = tableConfig?.labels?.applyFilters ?? 'Apply Filters';
  const noFiltersLabel = tableConfig?.labels?.noFiltersAvailable ?? 'No filters available.';
  const hideFiltersLabel = tableConfig?.labels?.closeFiltersPanel ?? 'Close filters panel';

  const updateAvailableHeight = useCallback(() => {
    if (typeof window === 'undefined' || !panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const topOffset = Math.max(0, rect.top);
    const vh = window.innerHeight;
    const safeAvailable = Math.max(200, vh - topOffset);
    setAvailableHeight(`${safeAvailable}px`);
  }, []);

  useEffect(() => {
    if (!open) return;

    updateAvailableHeight();
    let rAF: number | null = null;
    const onScrollOrResize = () => {
      if (rAF !== null) return;
      rAF = window.requestAnimationFrame(() => {
        updateAvailableHeight();
        rAF = null;
      });
    };

    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
      if (rAF !== null) {
        window.cancelAnimationFrame(rAF);
      }
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updateAvailableHeight]);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      syncedFiltersKeyRef.current = null;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      syncedFiltersKeyRef.current = activeFiltersKey;
      if (table) {
        initDraft();
      }
      return;
    }
    if (activeFiltersKey !== syncedFiltersKeyRef.current) {
      syncedFiltersKeyRef.current = activeFiltersKey;
      if (table) {
        initDraft();
      }
      return;
    }
    if (table && !isDirty) {
      initDraft();
    }
  }, [activeFiltersKey, initDraft, isDirty, open, table]);

  const resolvedFilters = Array.isArray(filters) ? filters : tableFilterDefinitions;
  const resolvedModelValue = value !== undefined ? value : draftFilters;

  const setResolvedModelValue = useCallback(
    (val: Record<string, FilterDraftState>) => {
      if (value !== undefined) {
        onChange?.(val);
      } else {
        setDraftFilters(val);
      }
    },
    [onChange, setDraftFilters, value],
  );

  const isApplyDisabled = hasInvalidDraft(resolvedFilters, resolvedModelValue, activeFilters);

  const close = () => {
    onOpenChange?.(false);
    onClose?.();
  };

  const updateFilterValue = useCallback((
    key: string,
    val: { comparator: string; value: FilterValue } | null,
  ) => {
    setIsDirty(true);
    const updated = { ...resolvedModelValue };
    if (!val) {
      delete updated[key];
    } else {
      updated[key] = val;
    }
    setResolvedModelValue(updated);
  }, [resolvedModelValue, setResolvedModelValue]);

  const handleEditFilter = (index: number) => {
    const activeItem = activeFilters[index];
    editFilter(index);
    if (activeItem) {
      const root = panelRef.current ?? document;
      const el = root.querySelector<HTMLElement>(
        `[data-filter-key="${activeItem.key}"] select, [data-filter-key="${activeItem.key}"] input`,
      );
      el?.focus();
    }
  };

  const handleRemoveFilter = (index: number) => {
    const activeItem = activeFilters[index];
    if (!activeItem) return;
    const remaining = activeFilters.filter((_, i) => i !== index);
    const updated = { ...resolvedModelValue };
    delete updated[activeItem.key];
    setResolvedModelValue(updated);
    if (table) {
      runApplyFilters(remaining);
    }
    onApply?.();
  };

  const handleApply = useCallback(() => {
    if (isApplyDisabled) {
      return;
    }
    setIsDirty(false);
    if (table) {
      runApplyFilters(resolvedModelValue);
    }
    onApply?.();
  }, [isApplyDisabled, onApply, resolvedModelValue, runApplyFilters, table]);

  const handleReset = useCallback(() => {
    setIsDirty(false);
    if (table) {
      runClearFilters();
    }
    onClear?.();
  }, [onClear, runClearFilters, table]);

  const getFilterSlot = (key: string) => {
    return (
      filterSlotsProp?.[`filter(${key})`] ??
      filterSlotsProp?.[`filter-${key}`] ??
      filterSlotsProp?.[key] ??
      contextFilterSlots?.[`filter(${key})`] ??
      contextFilterSlots?.[`filter-${key}`] ??
      contextFilterSlots?.[key] ??
      null
    );
  };

  if (!open) {
    return null;
  }

  return (
    <aside
      ref={panelRef}
      className={[panelClasses, isDark ? darkClass : ''].filter(Boolean).join(' ')}
      data-dark-mode={isDark ? 'enabled' : 'disabled'}
    >
      <div
        className={panelStickyClasses}
        style={{ height: availableHeight, minHeight: availableHeight, maxHeight: availableHeight }}
      >
        <div className={panelHeaderClasses}>
          <div className="flex items-center gap-2">
            <h3 className={isDark ? 'text-sm font-semibold text-white' : 'text-sm font-semibold text-slate-900'}>
              {filtersLabel}
            </h3>
          </div>
          <button
            type="button"
            aria-label={hideFiltersLabel}
            className={isDark ? 'rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-200 transition-colors' : 'rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors'}
            onClick={close}
          >
            <CommonIcon icon={filterCloseIcon} className="h-4 w-4" />
          </button>
        </div>

        <ActiveFilters
          className="shrink-0"
          definitions={resolvedFilters}
          filters={activeFilters}
          onEdit={handleEditFilter}
          onRemove={handleRemoveFilter}
        />

        <div className={panelBodyClasses}>
          {resolvedFilters.length > 0 ? (
            resolvedFilters.map((filter) => {
              const slotRenderer = getFilterSlot(filter.key);
              if (slotRenderer) {
                return (
                  <div key={filter.key}>
                    {slotRenderer({
                      filter,
                      value: resolvedModelValue[filter.key]?.value,
                      comparator: resolvedModelValue[filter.key]?.comparator,
                      draft: resolvedModelValue[filter.key],
                      update: (rawVal) => {
                        if (rawVal === null || rawVal === undefined || rawVal === '') {
                          updateFilterValue(filter.key, null);
                        } else if (typeof rawVal === 'object' && !Array.isArray(rawVal) && 'value' in rawVal) {
                          updateFilterValue(filter.key, rawVal);
                        } else {
                          const defaultComp = filter.default?.comparator || filter.comparators[0]?.key || 'equals';
                          const currentComp = resolvedModelValue[filter.key]?.comparator || defaultComp;
                          updateFilterValue(filter.key, { comparator: currentComp, value: rawVal });
                        }
                      },
                      setDisplayValue: () => undefined,
                      table: (table ?? { resetAllFilters: handleReset }) as ExtensibleTable & { resetAllFilters: () => void },
                      close,
                    })}
                  </div>
                );
              }

              return (
                <FilterEditor
                  key={filter.key}
                  definition={filter}
                  value={resolvedModelValue[filter.key]}
                  onChange={(val) => updateFilterValue(filter.key, val)}
                />
              );
            })
          ) : (
            <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500">
              {noFiltersLabel}
            </div>
          )}
        </div>

        <div className={panelFooterClasses}>
          <CommonButton size="sm" variant="ghost" onClick={handleReset}>
            {resetAllLabel}
          </CommonButton>
          <CommonButton size="sm" disabled={isApplyDisabled} onClick={handleApply}>
            {applyFiltersLabel}
          </CommonButton>
        </div>
      </div>
    </aside>
  );
}
