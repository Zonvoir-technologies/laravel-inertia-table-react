import { ColumnOrderContext, useColumnOrderController } from './useColumnReorder';
import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import {
  performCustomAction,
  type ActionErrorPayload,
  type ActionExecutionPayload,
  type CustomActionContext,
  type CustomActionHandler,
  type LoadingActionSetter,
} from './useActions';
import type { TableAction, TableDefinition, TableRow, TableRowKey } from '../types/table';
import type { FilterComponentProps, FilterDefinition, FilterDraftState, FilterValue, TableFilterSource } from './useTableFilters';

type TableContextValue = TableDefinition;

const TableContext = createContext<TableContextValue | null>(null);

export function TableContextProvider<T extends TableRow>({
  table,
  children,
}: {
  table: TableDefinition<T>;
  children: ReactNode;
}) {
  const controller = useColumnOrderController(table as TableDefinition);
  return (
    <TableContext.Provider value={table as TableDefinition}>
      <ColumnOrderContext.Provider value={controller}>{children}</ColumnOrderContext.Provider>
    </TableContext.Provider>
  );
}

export const useTableContext = (): TableContextValue | null => useContext(TableContext);

export type NestedCustomActionHandler = (
  action: TableAction,
  keys: TableRowKey[],
  onFinish: () => void,
  context?: CustomActionContext,
  hasChildListener?: boolean,
) => void | PromiseLike<void>;

const CustomActionContextInstance = createContext<NestedCustomActionHandler | null>(null);

const ActionErrorContext = createContext<((payload: ActionErrorPayload) => void) | undefined>(undefined);
export const useActionErrorHandler = () => useContext(ActionErrorContext);

export function CustomActionProvider({
  onError,
  handler,
  children,
}: {
  handler: NestedCustomActionHandler;
  onError?: (payload: ActionErrorPayload) => void;
  children: ReactNode;
}) {
  return (
    <CustomActionContextInstance.Provider value={handler}>
      <ActionErrorContext.Provider value={onError}>{children}</ActionErrorContext.Provider>
    </CustomActionContextInstance.Provider>
  );
}

export const useCustomActionHandler = (): NestedCustomActionHandler | null =>
  useContext(CustomActionContextInstance);

export type CustomFilterSlotProps = {
  filter: FilterDefinition;
  value: FilterValue | undefined;
  comparator?: string;
  draft?: FilterDraftState;
  update: (val: FilterValue | FilterDraftState | null) => void;
  setDisplayValue: (val: string) => void;
  table: TableFilterSource & { resetAllFilters: () => void };
  close?: () => void;
};

export type CustomFilterRenderer = (props: CustomFilterSlotProps) => ReactNode;

export type FilterSlotsMap = Record<string, CustomFilterRenderer | undefined>;

const FilterSlotsContext = createContext<FilterSlotsMap | null>(null);

export function FilterSlotsProvider({
  slots,
  children,
}: {
  slots: FilterSlotsMap;
  children: ReactNode;
}) {
  return (
    <FilterSlotsContext.Provider value={slots}>
      {children}
    </FilterSlotsContext.Provider>
  );
}

export const useFilterSlots = (): FilterSlotsMap | null => useContext(FilterSlotsContext);

export type CustomFilterComponentMap = Record<string, ComponentType<FilterComponentProps>>;

const CustomFilterComponentsContext = createContext<CustomFilterComponentMap | null>(null);

export function CustomFilterComponentsProvider({
  components,
  children,
}: {
  components: CustomFilterComponentMap;
  children: ReactNode;
}) {
  return (
    <CustomFilterComponentsContext.Provider value={components}>
      {children}
    </CustomFilterComponentsContext.Provider>
  );
}

export const useCustomFilterComponents = (): CustomFilterComponentMap | null =>
  useContext(CustomFilterComponentsContext);

export const hasCustomActionListener = (props?: {
  onCustomAction?: CustomActionHandler;
}): boolean => {
  return Boolean(props?.onCustomAction);
};

type DispatchCustomActionOptions = {
  action: TableAction;
  keys: TableRowKey[];
  setLoadingAction: LoadingActionSetter;
  hasChildListener: boolean;
  onCustomAction?: CustomActionHandler;
  parentHandler: NestedCustomActionHandler | null;
  context?: CustomActionContext;
  onError?: (payload: ActionErrorPayload) => void;
  onExecuted?: (payload: ActionExecutionPayload) => void;
};

export const dispatchCustomAction = (options: DispatchCustomActionOptions): void => {
  performCustomAction(
    options.action,
    options.keys,
    options.setLoadingAction,
    (action, keys, onFinish, context) => {
      const childResult = options.onCustomAction?.(action, keys, onFinish, context);

      if (options.parentHandler) {
        const parentResult = options.parentHandler(action, keys, onFinish, context, options.hasChildListener);
        if (childResult && parentResult) return Promise.all([childResult, parentResult]).then(() => undefined);
        return childResult || parentResult;
      }

      if (childResult) return childResult;
      if (!options.hasChildListener) {
        onFinish();
      }
    },
    options.onExecuted,
    options.context,
    options.onError,
  );
};
