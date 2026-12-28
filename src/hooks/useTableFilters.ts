import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType } from 'react';
import { useContext } from 'react';
import { QueryVisitContext } from './useTableQueryVisit';
import { router } from '@inertiajs/react';
import type { TableResource, TableDefinition, TableRow, TableFilter, TableState, TableFilterLayout, TableMeta } from '../types/table';

export type FilterScalarValue = string | number | boolean | null;
export type FilterValue = FilterScalarValue | FilterScalarValue[];

export interface FilterComparator {
  key: string;
  label: string;
  minValues?: number;
  maxValues?: number | null;
}

export interface FilterComponentProps {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
}

export interface FilterDefinition {
  key: string;
  label: string;
  type: string;
  nullable?: boolean;
  options?: { value: string | number; label: string }[];
  comparators: FilterComparator[];
  default?: { comparator: string; value?: FilterValue } | null;
  enableTime?: boolean;
  time24h?: boolean;
  presets?: { label: string; value: string | [string, string] }[];
  timezone?: string;
  browserTimezone?: boolean;
  minDate?: string;
  maxDate?: string;
  numberOfMonths?: number;
  showWeekNumbers?: boolean;
  weekStartsOn?: number;
  clearable?: boolean;
  withoutClause?: boolean;
  multiple?: boolean;
  searchable?: boolean;
  lazy?: boolean;
  optionsLoaded?: boolean;
  component?: string | ComponentType<FilterComponentProps>;
  meta?: TableMeta;
}

let customClauseSymbols: Record<string, string> = {};
const clauseListeners = new Set<() => void>();

export function setClauseSymbols(symbols: Record<string, string>): void {
  customClauseSymbols = { ...customClauseSymbols, ...symbols };
  clauseListeners.forEach((l) => l());
}

export function getClauseSymbol(key: string): string | undefined {
  return customClauseSymbols[key];
}

export function resetClauseSymbols(): void {
  customClauseSymbols = {};
  clauseListeners.forEach((l) => l());
}

export function useClauseSymbols(): Record<string, string> {
  return useSyncExternalStore(
    (listener) => {
      clauseListeners.add(listener);
      return () => {
        clauseListeners.delete(listener);
      };
    },
    () => customClauseSymbols,
    () => customClauseSymbols,
  );
}

export interface ActiveFilterState {
  key: string;
  comparator: string;
  value: FilterValue;
}

export interface FilterDraftState {
  comparator: string;
  value: FilterValue;
  active?: boolean;
}

export interface TableMetaQueryString {
  filters?: string;
  page?: string;
  cursor?: string;
  search?: string;
  sort?: string;
  [key: string]: string | undefined;
}

export interface TableFilterMeta {
  queryString?: TableMetaQueryString;
}

export interface TableFilterState {
  page?: number;
  perPage?: number;
  cursor?: string | null;
  search?: string | null;
  sort?: string | null;
  direction?: 'asc' | 'desc' | string | null;
  columns?: Record<string, boolean> | string[];
  sticky?: string[];
  filters?: ActiveFilterState[];
}

export type TableFilterSource<T extends TableRow = TableRow> =
  | TableResource<T>
  | TableDefinition<T>
  | (Omit<TableResource<T>, 'state' | 'filters'> & {
      filters?: FilterDefinition[] | TableFilter[];
      state?: TableFilterState | TableState;
      filterLayout?: TableFilterLayout;
      hasFilters?: boolean;
    });

export type ExtensibleTable<T extends TableRow = TableRow> = TableFilterSource<T> & {
  resetAllFilters?: () => ActiveFilterState[];
};

export interface UseTableFiltersOptions {
  autoVisit?: boolean;
  /** Optional Inertia partial reload prop keys passed to filter visits. */
  only?: string[];
  onFilterChange?: (filters: ActiveFilterState[]) => void;
}

export function hasFilterContent(val: FilterValue | undefined): boolean {
  if (val === '' || val === null || val === undefined) {
    return false;
  }
  if (Array.isArray(val)) {
    return val.length > 0 && val.some((item) => item !== '' && item !== null && item !== undefined);
  }
  return true;
}

export function useTableFilters(
  tableProp: TableFilterSource | null | undefined,
  options?: UseTableFiltersOptions
) {
  const optionsRef = useRef(options);
  const coordinatedVisit = useContext(QueryVisitContext);
  const tableRef = useRef(tableProp);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => {
    tableRef.current = tableProp;
  }, [tableProp]);

  const filterDefinitions = useMemo<FilterDefinition[]>(() => {
    if (!tableProp || !Array.isArray(tableProp.filters)) {
      return [];
    }
    return tableProp.filters as FilterDefinition[];
  }, [tableProp]);

  const activeFilters = useMemo<ActiveFilterState[]>(() => {
    const filters = tableProp?.state?.filters;
    if (!filters || !Array.isArray(filters)) {
      return [];
    }
    return filters as ActiveFilterState[];
  }, [tableProp]);

  const [draftFilters, setDraftFiltersState] = useState<Record<string, FilterDraftState>>({});
  const [extraConditions, setExtraConditionsState] = useState<ActiveFilterState[]>([]);
  const activeKeysRef = useRef<Set<string>>(new Set());
  const draftFiltersRef = useRef<Record<string, FilterDraftState>>(draftFilters);
  const extraConditionsRef = useRef<ActiveFilterState[]>(extraConditions);

  const setDraftFilters = useCallback(
    (
      updater:
        | Record<string, FilterDraftState>
        | ((prev: Record<string, FilterDraftState>) => Record<string, FilterDraftState>)
    ) => {
      setDraftFiltersState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        draftFiltersRef.current = next;
        return next;
      });
    },
    []
  );

  const setExtraConditions = useCallback((next: ActiveFilterState[]) => {
    extraConditionsRef.current = next;
    setExtraConditionsState(next);
  }, []);

  const initDraft = useCallback(() => {
    const draft: Record<string, FilterDraftState> = {};
    const seenKeys = new Set<string>();
    const extras: ActiveFilterState[] = [];
    const nextActiveKeys = new Set<string>();

    for (const def of filterDefinitions) {
      const defaultComp = def.default?.comparator || def.comparators?.[0]?.key || 'equals';
      draft[def.key] = {
        comparator: defaultComp,
        value: '',
      };
    }

    for (const active of activeFilters) {
      if (active && active.key) {
        if (!seenKeys.has(active.key)) {
          seenKeys.add(active.key);
          nextActiveKeys.add(active.key);
          draft[active.key] = {
            comparator: active.comparator,
            value: Array.isArray(active.value) ? [...active.value] : active.value,
          };
        } else {
          extras.push({
            key: active.key,
            comparator: active.comparator,
            value: Array.isArray(active.value) ? [...active.value] : active.value,
          });
        }
      }
    }

    activeKeysRef.current = nextActiveKeys;
    draftFiltersRef.current = draft;
    extraConditionsRef.current = extras;
    setDraftFiltersState(draft);
    setExtraConditionsState(extras);
  }, [activeFilters, filterDefinitions, coordinatedVisit]);

  const editFilter = useCallback((index: number): ActiveFilterState | undefined => {
    const selected = activeFilters[index];
    if (!selected) return;
    const sameCondition = (filter: FilterDraftState | undefined) =>
      filter?.comparator === selected.comparator && JSON.stringify(filter.value) === JSON.stringify(selected.value);
    const primary = draftFiltersRef.current[selected.key];
    if (!sameCondition(primary)) {
      const nextExtras = [...extraConditionsRef.current];
      const extraIndex = nextExtras.findIndex((filter) => filter.key === selected.key && sameCondition(filter));
      if (extraIndex >= 0 && primary) {
        nextExtras[extraIndex] = { key: selected.key, comparator: primary.comparator, value: primary.value };
        setExtraConditions(nextExtras);
      }
      const nextDraft = {
        ...draftFiltersRef.current,
        [selected.key]: {
          comparator: selected.comparator,
          value: Array.isArray(selected.value) ? [...selected.value] : selected.value,
        },
      };
      draftFiltersRef.current = nextDraft;
      setDraftFiltersState(nextDraft);
    }
    return selected;
  }, [activeFilters, setExtraConditions]);

  const activeCount = activeFilters.length;

  const isFilterActive = useCallback((key: string): boolean => {
    const filter = draftFiltersRef.current[key];
    if (filter) {
      if (filter.active !== undefined) {
        return Boolean(filter.active);
      }
      if (activeKeysRef.current.has(key)) {
        return true;
      }
      return hasFilterContent(filter.value);
    }
    return false;
  }, []);

  const clearFiltersRef = useRef<() => ActiveFilterState[]>(() => []);

  const applyFilters = useCallback((
    overrideDraft?: Record<string, FilterDraftState> | ActiveFilterState[]
  ): ActiveFilterState[] => {
    const activeList: ActiveFilterState[] = [];
    const sourceDraft = (overrideDraft && !Array.isArray(overrideDraft)) ? overrideDraft : draftFiltersRef.current;

    if (Array.isArray(overrideDraft)) {
      activeList.push(...overrideDraft);
    } else {
      for (const [key, filter] of Object.entries(sourceDraft)) {
        if (!filter) {
          continue;
        }

        let shouldInclude = false;
        if (filter.active !== undefined) {
          shouldInclude = Boolean(filter.active);
        } else {
          shouldInclude = hasFilterContent(filter.value) || activeKeysRef.current.has(key);
        }

        if (shouldInclude) {
          activeList.push({
            key,
            comparator: filter.comparator,
            value: filter.value,
          });
        }
      }

      for (const extra of extraConditionsRef.current) {
        const primary = sourceDraft[extra.key];
        let isPrimaryActive = false;
        if (primary) {
          if (primary.active !== undefined) {
            isPrimaryActive = Boolean(primary.active);
          } else {
            isPrimaryActive = hasFilterContent(primary.value) || activeKeysRef.current.has(extra.key);
          }
        }

        if (isPrimaryActive) {
          activeList.push(extra);
        }
      }
    }

    const table = tableRef.current;
    if (activeList.some(filter => {
      const definition = filterDefinitions.find(item => item.key === filter.key);
      return definition && !isValidFilter(definition, filter);
    })) return activeFilters;

    const metaQuery = (table?.meta as TableFilterMeta | undefined)?.queryString;
    const queryKey = (typeof metaQuery === 'object' && metaQuery?.filters)
      ? metaQuery.filters
      : (table?.name ? `${table.name}[filters]` : 'filters');

    const currentUrl = new URL(
      typeof window !== 'undefined' ? window.location.href : 'http://localhost'
    );

    Array.from(currentUrl.searchParams.keys())
      .filter((k) => k.startsWith(`${queryKey}[`))
      .forEach((k) => currentUrl.searchParams.delete(k));

    if (activeList.length > 0) {
      currentUrl.searchParams.set(
        queryKey,
        JSON.stringify(activeList)
      );
    } else {
      currentUrl.searchParams.delete(queryKey);
    }

    const pageKey = (typeof metaQuery === 'object' && metaQuery?.page)
      ? metaQuery.page
      : (table?.name ? `${table.name}[page]` : 'page');
    currentUrl.searchParams.delete(pageKey);
    const cursorKey = (typeof metaQuery === 'object' && metaQuery?.cursor)
      ? metaQuery.cursor
      : (table?.name ? `${table.name}[cursor]` : 'cursor');
    currentUrl.searchParams.delete(cursorKey);

    const shouldAutoVisit = optionsRef.current?.autoVisit !== undefined ? optionsRef.current.autoVisit : true;

    if (shouldAutoVisit && coordinatedVisit) {
      coordinatedVisit({ filters: currentUrl.searchParams.get(queryKey), page: null, cursor: null });
    } else if (shouldAutoVisit) {
      const target = `${currentUrl.pathname}${currentUrl.search}`;
      if (typeof router !== 'undefined' && typeof router.visit === 'function') {
        const only = optionsRef.current?.only;
        router.visit(target, {
          preserveState: true,
          preserveScroll: true,
          replace: false,
          ...(only?.length ? { only } : {}),
        });
      }
    }

    optionsRef.current?.onFilterChange?.(activeList);

    return activeList;
  }, [activeFilters, filterDefinitions, coordinatedVisit]);

  const clearFilters = useCallback((): ActiveFilterState[] => {
    draftFiltersRef.current = {};
    extraConditionsRef.current = [];
    activeKeysRef.current.clear();
    setDraftFiltersState({});
    setExtraConditionsState([]);
    return applyFilters({});
  }, [applyFilters]);

  useEffect(() => {
    clearFiltersRef.current = clearFilters;
  }, [clearFilters]);

  return {
    filterDefinitions,
    activeFilters,
    draftFilters,
    setDraftFilters,
    extraConditions,
    activeCount,
    isFilterActive,
    initDraft,
    editFilter,
    applyFilters,
    clearFilters,
    resetAllFilters: clearFilters,
  };
}

/** Check draft completeness; the server remains authoritative. */
export function isValidFilter(definition: FilterDefinition, filter: FilterDraftState): boolean {
  const comparator = definition.comparators.find(c => c.key === filter.comparator);
  if (!comparator) return false;
  if (comparator.key === 'is_set' || comparator.key === 'is_not_set' || comparator.maxValues === 0) {
    return true;
  }
  const max = comparator.maxValues === undefined ? 1 : comparator.maxValues;
  const min = comparator.minValues ?? 1;
  const value = filter.value;
  if (value === null) return !!definition.nullable && ['equals', 'not_equals'].includes(comparator.key);
  const values = max === 1 ? [value] : value;
  if (!Array.isArray(values) || values.length < min || (max !== null && values.length > max)) return false;
  if (!values.every(item => {
    if (Array.isArray(item) || item === null || item === undefined) return false;
    if (definition.type === 'numeric') return typeof item !== 'boolean' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(item).trim()) && Number.isFinite(Number(item));
    if (definition.type === 'date') {
      if (typeof item !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item) || item.startsWith('0000')) return false;
      const date = new Date(`${item}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === item;
    }
    if (definition.type === 'boolean') return typeof item === 'boolean';
    if (definition.type === 'set') return (typeof item === 'string' || typeof item === 'number') && !!definition.options?.some(option => String(option.value) === String(item));
    return max === 1 || item !== '';
  })) return false;
  if (max === 2 && values.length === 2) {
    return definition.type === 'numeric' ? Number(values[0]) <= Number(values[1]) : String(values[0]) <= String(values[1]);
  }
  return true;
}

export function hasInvalidDraft(definitions: FilterDefinition[], draft: Record<string, FilterDraftState>, active: ActiveFilterState[] = []): boolean {
  return definitions.some(definition => {
    const filter = draft[definition.key];
    return filter && filter.active !== false && (filter.active || filter.value === null || Array.isArray(filter.value) || hasFilterContent(filter.value) || active.some(item => item.key === definition.key)) && !isValidFilter(definition, filter);
  });
}

export function formatFilterValue(definition: FilterDefinition, value: FilterValue): string {
  const display = (item: FilterScalarValue): string => {
    if (item === null) return 'Null';
    if (definition.type === 'boolean') return item === true ? 'Yes' : 'No';
    if (definition.type === 'set') return definition.options?.find(option => String(option.value) === String(item))?.label ?? String(item);
    return String(item);
  };
  return Array.isArray(value) ? value.map(display).join(definition.type === 'set' ? ', ' : ' \u2013 ') : display(value);
}
