import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { twMerge } from 'tailwind-merge';
import CommonIcon from './Common/CommonIcon';
import { useTableConfiguration, useTableDarkMode } from '../config/tableConfig';
import { usePageScrollLock } from '../hooks/usePageScrollLock';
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

export type TableFilterDrawerProps = {
  open?: boolean;
  table?: TableFilterSource | null;
  filters?: FilterDefinition[];
  value?: Record<string, FilterDraftState>;
  activeCount?: number;
  autoVisit?: boolean;
  /** Optional Inertia partial reload prop keys passed to filter visits. */
  only?: string[];
  teleport?: boolean;
  filterSlots?: FilterSlotsMap;
  onOpenChange?: (val: boolean) => void;
  onChange?: (val: Record<string, FilterDraftState>) => void;
  onApply?: () => void;
  onClear?: () => void;
  onClose?: () => void;
  onFilterChange?: (val: ActiveFilterState[]) => void;
};

export default function TableFilterDrawer({
  open = false,
  table,
  filters,
  value,
  activeCount,
  autoVisit = true,
  only,
  teleport = true,
  filterSlots: filterSlotsProp,
  onOpenChange,
  onChange,
  onApply,
  onClear,
  onClose,
  onFilterChange,
}: TableFilterDrawerProps) {
  const {
    filterDefinitions: tableFilterDefinitions,
    draftFilters,
    setDraftFilters,
    activeFilters,
    activeCount: computedActiveCount,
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
  const { lockPageScroll, unlockPageScroll } = usePageScrollLock();

  const [isDirty, setIsDirty] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevActiveFilters, setPrevActiveFilters] = useState(activeFilters);
  if (open !== prevOpen) {
    setPrevOpen(open);
    setIsDirty(false);
  } else if (activeFilters !== prevActiveFilters) {
    setPrevActiveFilters(activeFilters);
    if (open && isDirty) {
      // Keep dirty state until apply/reset/close
    }
  }

  const wasOpenRef = useRef(false);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const drawerClasses = useMemo(() => {
    const customFilter = tableConfig?.classes?.filter;
    const customDrawer = tableConfig?.classes?.filterDrawer ?? tableConfig?.classes?.filterPanel;
    const baseClasses =
      'w-screen max-w-sm sm:max-w-md bg-white shadow-2xl flex flex-col border-l border-slate-200';
    const darkClasses = isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : '';
    return twMerge(baseClasses, darkClasses, customFilter, customDrawer);
  }, [isDark, tableConfig?.classes]);

  const drawerHeaderClasses = useMemo(() => {
    const custom =
      tableConfig?.classes?.filterDrawerHeader ?? tableConfig?.classes?.filterPanelHeader;
    const baseClasses =
      'shrink-0 flex items-center justify-between border-b border-slate-200 px-5 py-4';
    const darkClasses = isDark ? 'border-slate-800 text-slate-100' : '';
    return twMerge(baseClasses, darkClasses, custom);
  }, [isDark, tableConfig?.classes]);

  const drawerBodyClasses = useMemo(() => {
    const custom =
      tableConfig?.classes?.filterDrawerBody ?? tableConfig?.classes?.filterPanelBody;
    const baseClasses =
      'flex-1 overflow-y-auto px-5 py-2 divide-y divide-slate-100';
    const darkClasses = isDark ? 'divide-slate-800' : '';
    return twMerge(baseClasses, darkClasses, custom);
  }, [isDark, tableConfig?.classes]);

  const drawerFooterClasses = useMemo(() => {
    const custom =
      tableConfig?.classes?.filterDrawerFooter ?? tableConfig?.classes?.filterPanelFooter;
    const baseClasses =
      'shrink-0 flex items-center justify-between border-t border-slate-200 px-5 py-3.5 bg-slate-50';
    const darkClasses = isDark ? 'border-slate-800 bg-slate-950/40 text-slate-400' : '';
    return twMerge(baseClasses, darkClasses, custom);
  }, [isDark, tableConfig?.classes]);

  const filterCloseIcon = tableConfig?.icons?.filterClose ?? 'heroicons:x-mark';
  const filterIcon = tableConfig?.icons?.filter ?? 'heroicons:funnel';
  const filtersLabel = tableConfig?.labels?.filters ?? 'Filters';
  const resetAllLabel = tableConfig?.labels?.resetAll ?? 'Reset All';
  const cancelLabel = tableConfig?.labels?.cancelButton ?? 'Cancel';
  const applyFiltersLabel = tableConfig?.labels?.applyFilters ?? 'Apply Filters';
  const noFiltersLabel = tableConfig?.labels?.noFiltersAvailable ?? 'No filters available for this table.';
  const hideFiltersLabel = tableConfig?.labels?.closeFiltersDrawer ?? 'Close filters drawer';

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      if (table) {
        initDraft();
      }
      return;
    }
    if (table && !isDirty) {
      initDraft();
    }
  }, [activeFilters, initDraft, isDirty, open, table]);

  useEffect(() => {
    if (open) {
      lockPageScroll();
      if (!previousActiveElementRef.current && typeof document !== 'undefined') {
        previousActiveElementRef.current = document.activeElement as HTMLElement | null;
      }
      if (dialogRef.current && typeof document !== 'undefined' && !dialogRef.current.contains(document.activeElement)) {
        dialogRef.current.focus();
      }
    } else {
      unlockPageScroll();
      if (previousActiveElementRef.current) {
        previousActiveElementRef.current.focus();
        previousActiveElementRef.current = null;
      }
    }
  }, [lockPageScroll, open, unlockPageScroll]);

  useEffect(() => {
    return () => {
      unlockPageScroll();
    };
  }, [unlockPageScroll]);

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

  const currentActiveCount = typeof activeCount === 'number' ? activeCount : computedActiveCount;
  const isApplyDisabled = hasInvalidDraft(resolvedFilters, resolvedModelValue, activeFilters);

  const close = useCallback(() => {
    setIsDirty(false);
    unlockPageScroll();
    onOpenChange?.(false);
    onClose?.();
  }, [onClose, onOpenChange, unlockPageScroll]);

  const onDialogKeydown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      close();
      return;
    }
    if (event.key === 'Tab' && dialogRef.current) {
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => !el.hasAttribute('disabled'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const updateFilterValue = (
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
  };

  const handleEditFilter = (index: number) => {
    const activeItem = activeFilters[index];
    editFilter(index);
    if (activeItem) {
      const root = dialogRef.current ?? document;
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

  const handleApply = () => {
    if (isApplyDisabled) {
      return;
    }
    setIsDirty(false);
    if (table) {
      runApplyFilters(resolvedModelValue);
    }
    onApply?.();
    close();
  };

  const handleReset = () => {
    setIsDirty(false);
    if (table) {
      runClearFilters();
    }
    onClear?.();
    close();
  };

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

  const drawerNode = (
    <div
      className={['zonvoir-table-filter-drawer relative z-[999]', isDark ? darkClass : ''].filter(Boolean).join(' ')}
      data-dark-mode={isDark ? 'enabled' : 'disabled'}
      aria-labelledby="slide-over-title"
      role="region"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={close}
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div
          ref={dialogRef}
          className={[drawerClasses, isDark ? darkClass : ''].filter(Boolean).join(' ')}
          role="dialog"
          aria-modal="true"
          aria-label="Table filters"
          tabIndex={-1}
          onKeyDown={onDialogKeydown}
        >
          <div className={drawerHeaderClasses}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--zt-primary-50,#f8fafc)] text-[var(--zt-primary,#0f172a)] dark:bg-[var(--zt-primary-950,#020617)] dark:text-[var(--zt-primary-200,#e2e8f0)]">
                <CommonIcon icon={filterIcon} className="h-4 w-4" />
              </div>
              <div>
                <h2 className={isDark ? 'text-sm font-semibold text-white' : 'text-sm font-semibold text-slate-900'}>
                  {filtersLabel}
                </h2>
                <p className={isDark ? 'text-xs text-slate-400' : 'text-xs text-slate-500'}>
                  Filter records by criteria
                </p>
              </div>
              {currentActiveCount > 0 ? (
                <span className="ml-1 inline-flex items-center rounded-full bg-[var(--zt-primary-50,#f8fafc)] px-2 py-0.5 text-xs font-semibold text-[var(--zt-primary-700,#334155)] dark:bg-[var(--zt-primary-950,#020617)] dark:text-[var(--zt-primary-200,#e2e8f0)]">
                  {currentActiveCount} active
                </span>
              ) : null}
            </div>
            <button
              type="button"
              aria-label={hideFiltersLabel}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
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

          <div className={drawerBodyClasses}>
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

          <div className={drawerFooterClasses}>
            <button
              type="button"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
              onClick={handleReset}
            >
              {resetAllLabel}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors"
                onClick={close}
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={isApplyDisabled}
                className={[
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-colors',
                  isApplyDisabled
                    ? 'bg-[var(--zt-primary-400,#94a3b8)] text-[var(--zt-primary-foreground,#ffffff)] cursor-not-allowed opacity-60'
                    : 'bg-[var(--zt-primary,#475569)] text-[var(--zt-primary-foreground,#ffffff)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--zt-primary,#475569)] focus:ring-offset-2 dark:bg-[var(--zt-primary,#334155)] dark:text-[var(--zt-primary-foreground,#ffffff)] dark:focus:ring-[var(--zt-primary,#334155)] dark:focus:ring-offset-slate-900',
                ].join(' ')}
                onClick={handleApply}
              >
                {applyFiltersLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (teleport && typeof document !== 'undefined') {
    return createPortal(drawerNode, document.body);
  }

  return drawerNode;
}
