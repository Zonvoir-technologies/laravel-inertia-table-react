import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { twMerge } from 'tailwind-merge';
import CommonButton from './Common/CommonButton';
import CommonDropdown from './Common/CommonDropdown';
import CommonIcon from './Common/CommonIcon';
import { useTableConfiguration, useTableDarkMode } from '../config/tableConfig';
import { useFilterSlots, type FilterSlotsMap } from '../hooks/useTableContext';
import FilterEditor from './filters/FilterEditor';
import {
  useTableFilters,
  hasFilterContent,
  hasInvalidDraft,
  formatFilterValue,
  useClauseSymbols,
  type FilterDefinition,
  type ActiveFilterState,
  type TableFilterSource,
  type FilterDraftState,
  type FilterValue,
  type ExtensibleTable,
} from '../hooks/useTableFilters';

export type TableFilterHeaderProps = {
  open?: boolean;
  table?: TableFilterSource | null;
  filters?: FilterDefinition[];
  value?: Record<string, FilterDraftState>;
  activeCount?: number;
  autoVisit?: boolean;
  /** Optional Inertia partial reload prop keys passed to filter visits. */
  only?: string[];
  filterSlots?: FilterSlotsMap;
  onChange?: (value: Record<string, FilterDraftState>) => void;
  onApply?: () => void;
  onClear?: () => void;
  onClose?: () => void;
  onFilterChange?: (filters: ActiveFilterState[]) => void;
};

export type TableFilterHeaderRef = {
  handleClearAll: () => void;
  resetAllFilters: () => void;
  currentActiveCount: number;
};

const TableFilterHeader = forwardRef<TableFilterHeaderRef, TableFilterHeaderProps>(
  function TableFilterHeader(
    {
      open = false,
      table = null,
      filters = [],
      value,
      activeCount,
      autoVisit = true,
      only,
      filterSlots: filterSlotsProp,
      onChange,
      onApply,
      onClear,
      onFilterChange,
    },
    ref,
  ) {
    const {
      filterDefinitions,
      activeFilters,
      draftFilters,
      setDraftFilters,
      activeCount: computedActiveCount,
      initDraft,
      applyFilters: runApplyFilters,
      clearFilters: runClearFilters,
    } = useTableFilters(table, {
      autoVisit,
      only,
      onFilterChange,
    });

    const clauseSymbols = useClauseSymbols();
    const tableConfig = useTableConfiguration();
    const { isDark, darkClass } = useTableDarkMode(tableConfig);
    const themeClasses = (classes: string): string =>
      isDark ? classes : classes.replace(/(?:^|\s)dark:[^\s]+/g, ' ').replace(/\s+/g, ' ').trim();
    const contextFilterSlots = useFilterSlots();

    const [isDirty, setIsDirty] = useState(false);
    const isDirtyRef = useRef(false);
    isDirtyRef.current = isDirty;

    const [customDisplayValues, setCustomDisplayValues] = useState<Record<string, string>>({});
    const wasOpenRef = useRef(false);
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const headerClasses = useMemo(() => {
      const customFilter = tableConfig?.classes?.filter;
      const customHeader = tableConfig?.classes?.filterHeader;
      const baseClasses =
        'zonvoir-table-filter-header border-b border-slate-200 bg-white px-4 py-3';
      const darkClasses = isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : '';
      return twMerge(baseClasses, darkClasses, customFilter, customHeader);
    }, [isDark, tableConfig?.classes]);

    const filterChevronIcon = tableConfig?.icons?.filterChevron ?? 'heroicons:chevron-down';
    const filterCloseIcon = tableConfig?.icons?.filterClose ?? 'heroicons:x-mark';
    const clearFilterLabel = tableConfig?.labels?.clearFilter ?? 'Clear filter';
    const clearAllFiltersLabel = tableConfig?.labels?.clearAllFilters ?? 'Clear all filters';
    const noFiltersLabel = tableConfig?.labels?.noFiltersAvailable ?? 'No filters available';

    const getFilterByLabel = (label: string) => {
      const fn = tableConfig?.labels?.filterBy;
      if (typeof fn === 'function') {
        return fn(label);
      }
      return `Filter by ${label}`;
    };

    const setCustomDisplayValue = useCallback((key: string, val: string) => {
      setCustomDisplayValues((prev) => ({ ...prev, [key]: val }));
    }, []);

    useEffect(() => {
      if (!open) {
        wasOpenRef.current = false;
        setIsDirty(false);
        return;
      }
      if (!wasOpenRef.current) {
        wasOpenRef.current = true;
        setIsDirty(false);
        if (table) {
          initDraft();
        }
        return;
      }
      if (table && !isDirtyRef.current) {
        initDraft();
      }
    }, [activeFilters, initDraft, open, table]);

    useEffect(() => {
      return () => {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
      };
    }, []);

    const resolvedFilters = filters && filters.length > 0 ? filters : filterDefinitions;
    const resolvedModelValue = value !== undefined ? value : draftFilters;
    const resolvedModelValueRef = useRef(resolvedModelValue);
    resolvedModelValueRef.current = resolvedModelValue;

    const setResolvedModelValue = useCallback(
      (val: Record<string, FilterDraftState>) => {
        resolvedModelValueRef.current = val;
        if (value !== undefined) {
          onChange?.(val);
        } else {
          setDraftFilters(val);
        }
      },
      [onChange, setDraftFilters, value],
    );

    const currentActiveCount = typeof activeCount === 'number' ? activeCount : computedActiveCount;

    const isFilterActive = (key: string): boolean => {
      const current = resolvedModelValue[key] as FilterDraftState | undefined;
      if (current) {
        if (current.active !== undefined) {
          return Boolean(current.active);
        }
        if (current.comparator === 'is_set' || current.comparator === 'is_not_set') {
          return true;
        }
        return hasFilterContent(current.value);
      }
      return false;
    };

    const getComparatorLabel = (filter: FilterDefinition): string => {
      if (filter.withoutClause) {
        return '';
      }
      const current = resolvedModelValue[filter.key];
      const key =
        current?.comparator || filter.default?.comparator || filter.comparators[0]?.key || 'equals';
      const customSymbol = clauseSymbols[key];
      if (customSymbol !== undefined) {
        return customSymbol;
      }
      const comp = filter.comparators.find((c) => c.key === key);
      return comp ? comp.label : key;
    };

    const getFilterDisplayValue = (key: string): string => {
      if (customDisplayValues[key] !== undefined) {
        return customDisplayValues[key];
      }
      const current = resolvedModelValue[key];
      if (!current) return '';
      if (current.comparator === 'is_set' || current.comparator === 'is_not_set') {
        return '';
      }
      if (current.value === null && current.active) {
        return 'Null';
      }
      if (current.value == null || current.value === '') {
        return '';
      }
      const definition = resolvedFilters.find((f) => f.key === key);
      if (definition) {
        return formatFilterValue(definition, current.value);
      }
      if (Array.isArray(current.value)) {
        const from = current.value[0] != null ? String(current.value[0]) : '';
        const to = current.value[1] != null ? String(current.value[1]) : '';
        if (from && to) return `${from} – ${to}`;
        if (from) return `From ${from}`;
        if (to) return `To ${to}`;
        return '';
      }
      return String(current.value);
    };

    const updateFilterValue = useCallback(
      (key: string, val: FilterDraftState | null): Record<string, FilterDraftState> => {
        setIsDirty(true);
        const updated = { ...resolvedModelValueRef.current };
        if (!val) {
          delete updated[key];
        } else {
          updated[key] = val;
        }
        setResolvedModelValue(updated);
        return updated;
      },
      [setResolvedModelValue],
    );

    const applyDebounced = useCallback(() => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        if (hasInvalidDraft(resolvedFilters, resolvedModelValueRef.current, activeFilters)) {
          return;
        }
        if (table) {
          runApplyFilters(resolvedModelValueRef.current);
        }
        setIsDirty(false);
        onApply?.();
      }, 400);
    }, [activeFilters, onApply, resolvedFilters, runApplyFilters, table]);

    const onFilterUpdate = useCallback(
      (key: string, val: FilterDraftState | null) => {
        if (!val) {
          updateFilterValue(key, null);
          applyDebounced();
          return;
        }

        const hasContent = hasFilterContent(val.value) || val.active === true;
        const current = resolvedModelValueRef.current[key];
        const wasActive = Boolean(
          current &&
            (current.active !== undefined
              ? current.active
              : current.comparator === 'is_set' ||
                current.comparator === 'is_not_set' ||
                hasFilterContent(current.value)),
        );

        const draftState: FilterDraftState = {
          ...val,
          active: hasContent ? (val.active ?? true) : false,
        };

        updateFilterValue(key, draftState);

        if (hasContent || wasActive) {
          applyDebounced();
        }
      },
      [applyDebounced, updateFilterValue],
    );

    const handleEnter = useCallback(
      (closeDropdown?: () => void) => {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        if (hasInvalidDraft(resolvedFilters, resolvedModelValueRef.current, activeFilters)) {
          return;
        }
        if (table) {
          runApplyFilters(resolvedModelValueRef.current);
        }
        setIsDirty(false);
        onApply?.();
        closeDropdown?.();
      },
      [activeFilters, onApply, resolvedFilters, runApplyFilters, table],
    );

    const clearSingleFilter = (key: string) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      setCustomDisplayValues((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      const updated = updateFilterValue(key, null);
      if (table) {
        runApplyFilters(updated);
      }
      setIsDirty(false);
      onApply?.();
    };

    const handleClearAll = useCallback(() => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      setCustomDisplayValues({});
      if (table) {
        runClearFilters();
      }
      onClear?.();
    }, [onClear, runClearFilters, table]);

    const onCustomFilterUpdate = (
      filter: FilterDefinition,
      rawVal: FilterValue | FilterDraftState | null,
    ) => {
      if (rawVal === null || rawVal === undefined || rawVal === '') {
        onFilterUpdate(filter.key, null);
        return;
      }
      if (typeof rawVal === 'object' && rawVal !== null && !Array.isArray(rawVal) && 'value' in rawVal) {
        onFilterUpdate(filter.key, rawVal);
        return;
      }
      const defaultComp = filter.default?.comparator || filter.comparators[0]?.key || 'equals';
      const currentComp = resolvedModelValueRef.current[filter.key]?.comparator || defaultComp;
      onFilterUpdate(filter.key, {
        comparator: currentComp,
        value: rawVal,
        active: true,
      });
    };

    const tableWithHelpers = useMemo(() => {
      if (!table || typeof table !== 'object') {
        return {
          resetAllFilters: handleClearAll,
        };
      }
      return new Proxy(table as object, {
        get(target, prop, receiver) {
          if (prop === 'resetAllFilters') {
            return handleClearAll;
          }
          return Reflect.get(target, prop, receiver);
        },
      });
    }, [handleClearAll, table]);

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

    const setupDropdownOverflow = useCallback(
      (domNode: HTMLDivElement | null) => {
        if (domNode && domNode instanceof HTMLElement) {
          const dropdown = domNode.closest<HTMLElement>('.zt-dropdown');
          if (dropdown) {
            dropdown.style.overflow = 'visible';
            if (isDark) {
              dropdown.classList.add(darkClass);
            } else {
              dropdown.classList.remove(darkClass);
            }
          }
        }
      },
      [darkClass, isDark],
    );

    useImperativeHandle(
      ref,
      () => ({
        handleClearAll,
        resetAllFilters: handleClearAll,
        currentActiveCount,
      }),
      [currentActiveCount, handleClearAll],
    );

    if (!open) {
      return null;
    }

    return (
      <section
        aria-label="Table filters"
        className={[headerClasses, isDark ? darkClass : ''].filter(Boolean).join(' ')}
        data-dark-mode={isDark ? 'enabled' : 'disabled'}
      >
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {resolvedFilters.length > 0 ? (
            <>
              {resolvedFilters.map((filter) => {
                const active = isFilterActive(filter.key);
                const compLabel = getComparatorLabel(filter);
                const displayVal = getFilterDisplayValue(filter.key);
                const slotRenderer = getFilterSlot(filter.key);

                return (
                  <CommonDropdown
                    key={filter.key}
                    width={260}
                    offset={8}
                    align="start"
                    renderTrigger={({ toggle, open: isOpen }) => (
                      <div
                        className={[
                          'rounded-lg inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border px-3 py-1.5 text-xs transition-colors select-none',
                          active
                            ? themeClasses('border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800 ring-0')
                            : themeClasses('border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'),
                          isOpen ? themeClasses('border-[var(--zt-primary,#64748b)] ring-0 dark:border-[var(--zt-primary,#94a3b8)]') : '',
                        ].filter(Boolean).join(' ')}
                      >
                        <button
                          type="button"
                          aria-label={getFilterByLabel(filter.label)}
                          className="inline-flex items-center gap-1.5 cursor-pointer focus:outline-none"
                          onClick={toggle}
                        >
                          <span className={themeClasses('text-slate-500 dark:text-slate-400 font-semibold')}>
                            {filter.label}
                          </span>

                          {!filter.withoutClause && compLabel ? (
                            <span className={themeClasses('font-semibold text-slate-800 dark:text-slate-100')}>
                              {compLabel}
                            </span>
                          ) : null}

                          {active && displayVal ? (
                            <span className={themeClasses('max-w-[140px] truncate text-slate-600 dark:text-slate-300')}>
                              {displayVal}
                            </span>
                          ) : null}

                          {!active || !displayVal ? (
                            <CommonIcon
                              icon={filterChevronIcon}
                              className={themeClasses('h-3 w-3 text-slate-400 dark:text-slate-500')}
                            />
                          ) : null}
                        </button>

                        {active && displayVal ? (
                          <span
                            role="button"
                            tabIndex={0}
                            aria-label={clearFilterLabel}
                            className={themeClasses('-mr-1 ml-0.5 rounded-full p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200 cursor-pointer inline-flex items-center justify-center')}
                            onClick={(e) => {
                              e.stopPropagation();
                              clearSingleFilter(filter.key);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.stopPropagation();
                                e.preventDefault();
                                clearSingleFilter(filter.key);
                              }
                            }}
                          >
                            <CommonIcon icon={filterCloseIcon} className="h-3 w-3" />
                          </span>
                        ) : null}
                      </div>
                    )}
                  >
                    {({ close: closeDropdown }) => (
                      <div
                        ref={setupDropdownOverflow}
                        className={['zonvoir-filter-popover', isDark ? darkClass : ''].filter(Boolean).join(' ')}
                        data-dark-mode={isDark ? 'enabled' : 'disabled'}
                      >
                        {slotRenderer ? (
                          slotRenderer({
                            filter,
                            value: resolvedModelValue[filter.key]?.value,
                            comparator: resolvedModelValue[filter.key]?.comparator,
                            draft: resolvedModelValue[filter.key],
                            update: (val) => onCustomFilterUpdate(filter, val),
                            setDisplayValue: (val) => setCustomDisplayValue(filter.key, val),
                            table: tableWithHelpers as ExtensibleTable & { resetAllFilters: () => void },
                            close: closeDropdown,
                          })
                        ) : (
                          <FilterEditor
                            definition={filter}
                            value={resolvedModelValue[filter.key]}
                            compact
                            onChange={(val) => onFilterUpdate(filter.key, val)}
                            onEnter={() => handleEnter(closeDropdown)}
                          />
                        )}
                      </div>
                    )}
                  </CommonDropdown>
                );
              })}

              {currentActiveCount > 0 ? (
                <CommonButton variant="outline" size="sm" className="ml-2" onClick={handleClearAll}>
                  {clearAllFiltersLabel}
                </CommonButton>
              ) : null}
            </>
          ) : (
            <div className={themeClasses('py-1 text-xs text-slate-400 dark:text-slate-500')}>
              {noFiltersLabel}
            </div>
          )}
        </div>
      </section>
    );
  },
);

export default TableFilterHeader;
