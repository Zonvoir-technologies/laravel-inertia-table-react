import { useRef, useState, type MouseEvent } from 'react';
import { runServerAction, type ActionErrorPayload } from '../hooks/useActions';
import type { CustomActionHandler } from '../hooks/useActions';
import { useActionErrorHandler, dispatchCustomAction, useCustomActionHandler } from '../hooks/useTableContext';
import type { TableAction, TableMetaValue, TableDefinition, TableRow, TableRowKey } from '../types/table';
import { visitUrl } from '../helpers/visitUrl';
import { openExternalUrl, safeNavigationUrl, sameOriginUrl } from '../helpers/safeUrl';
import { isModifiedClick } from '../helpers/tableHelpers';
import CommonButton from './Common/CommonButton';
import TableActionConfirmDialog, { type TableActionConfirmDialogRef } from './TableActionConfirmDialog';
import CommonDropdown from './Common/CommonDropdown';
import { useTableConfiguration } from '../config/tableConfig';

export type BulkActionExecutionPayload = { action: TableAction; response?: TableMetaValue };
type SelectionMode = 'page' | 'all';

export type TableBulkActionsProps = {
  actions: TableAction[];
  table: TableDefinition;
  row?: TableRow;
  selectedKeys?: TableRowKey[];
  selectionMode?: SelectionMode;
  dropdown?: boolean;
  onCustomAction?: CustomActionHandler;
  onError?: (payload: ActionErrorPayload) => void;
  onExecuted?: (payload: BulkActionExecutionPayload) => void;
};

export default function TableBulkActions({
  actions,
  table,
  row,
  selectedKeys = [],
  selectionMode = 'page',
  onCustomAction,
  onError: errorHandler,
  onExecuted,
}: TableBulkActionsProps) {
  const inheritedError = useActionErrorHandler();
  const onError = errorHandler ?? inheritedError;
  const customActionHandler = useCustomActionHandler();
  const tableConfig = useTableConfiguration();

  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const actionConfirmDialogRef = useRef<TableActionConfirmDialogRef | null>(null);

  const visibleActions = actions.filter((action: TableAction): boolean => !action.hidden);

  const actionText = (action: TableAction): string => action.label || action.tooltip || action.key;
  const canNavigate = (action: TableAction): boolean =>
    !isDisabled(action) && !action.confirm && (action.url?.method ?? 'get') === 'get';
  const actionUrl = (action: TableAction): string | null => safeNavigationUrl(action.url?.url);
  const isDisabled = (action: TableAction): boolean =>
    Boolean(action.disabled) || selectedKeys.length === 0 || loadingAction === action.key;

  const keyForRow = (): TableRowKey | null => {
    const key: string | null = table.rowSelectionKey;

    if (!key || !row) {
      return null;
    }

    const value = row[key];

    return typeof value === 'string' || typeof value === 'number' ? value : null;
  };

  const performAction = (action: TableAction): void => {
    if (action.url?.url) {
      const url = actionUrl(action);
      if (!url) return;
      if (action.url.target && (action.url.method ?? 'get') === 'get') {
        openExternalUrl(url, action.url.target);
        onExecuted?.({ action });
        return;
      }

      visitUrl(url, {
        method: action.url.method ?? 'get',
        preserveScroll: action.url.preserveScroll ?? false,
        preserveState: action.url.preserveState ?? false,
      });
      return;
    }

    if (!action.endpoint || action.type === 'custom') {
      const keys = row
        ? [keyForRow()].filter((key): key is TableRowKey => key !== null)
        : selectedKeys;

      dispatchCustomAction({
        action,
        keys,
        setLoadingAction,
        hasChildListener: Boolean(onCustomAction),
        onCustomAction,
        parentHandler: customActionHandler,
        context: { selectionMode },
        onError,
        onExecuted,
      });

      return;
    }

    const keys: TableRowKey[] = row
      ? [keyForRow()].filter((key): key is TableRowKey => key !== null)
      : selectedKeys;

    const endpoint = sameOriginUrl(action.endpoint);
    if (!endpoint) return;

    runServerAction(endpoint, action, {
      table: table.meta.table,
      action: action.key,
      keys,
      selectionMode,
      data: action.data ?? {},
    }, setLoadingAction, onExecuted, onError);
  };

  const execute = (action: TableAction, event: MouseEvent): void => {
    event.stopPropagation();

    if (isDisabled(action)) {
      event.preventDefault();
      return;
    }

    if (canNavigate(action) && action.url?.url && isModifiedClick(event)) return;

    event.preventDefault();

    if (actionConfirmDialogRef.current?.confirm(action, performAction)) {
      return;
    }

    performAction(action);
  };

  return (
    <>
      {visibleActions.length > 0 ? (
        <CommonDropdown
          align="end"
          ariaLabel={tableConfig.labels.actions}
          renderTrigger={({ toggle }) => (
            <CommonButton
              type="button"
              variant="outline"
              trailingIcon="actions"
              onClick={(e) => {
                e.stopPropagation();
                toggle();
              }}
            >
              {tableConfig.labels.actions}
            </CommonButton>
          )}
        >
          {({ close }) =>
            visibleActions.map((action) => (
              <CommonButton
                key={action.key}
                as={action.url?.url ? 'a' : 'button'}
                type={action.url?.url ? undefined : 'button'}
                size="sm"
                role="menuitem"
                href={canNavigate(action) ? actionUrl(action) ?? undefined : undefined}
                target={action.url?.target ?? undefined}
                rel={action.url?.target === '_blank' ? 'noopener noreferrer' : undefined}
                download={action.url?.download ? '' : undefined}
                aria-disabled={isDisabled(action) ? 'true' : undefined}
                disabled={isDisabled(action)}
                className={[
                  tableConfig.classes.actionMenuItem,
                  'w-full flex items-center justify-start gap-2 px-2 text-left',
                ].join(' ')}
                variant="ghost"
                leadingIcon={action.icon ? action.icon : undefined}
                loading={loadingAction === action.key}
                onClick={(event) => {
                  close();
                  execute(action, event);
                }}
              >
                <span>{loadingAction === action.key ? tableConfig.labels.working : actionText(action)}</span>
              </CommonButton>
            ))
          }
        </CommonDropdown>
      ) : null}

      <TableActionConfirmDialog ref={actionConfirmDialogRef} />
    </>
  );
}
