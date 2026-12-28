import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { runServerAction, type ActionErrorPayload } from '../hooks/useActions';
import type { CustomActionContext, CustomActionHandler } from '../hooks/useActions';
import { useActionErrorHandler, dispatchCustomAction, useCustomActionHandler, useTableContext } from '../hooks/useTableContext';
import type { ButtonVariants, TableAction, TableMetaValue, TableDefinition, TableRow, TableRowKey } from '../types/table';
import { visitUrl } from '../helpers/visitUrl';
import { openExternalUrl, safeNavigationUrl, sameOriginUrl } from '../helpers/safeUrl';
import { isModifiedClick } from '../helpers/tableHelpers';
import CommonButton from './Common/CommonButton';
import TableActionConfirmDialog, { type TableActionConfirmDialogRef } from './TableActionConfirmDialog';
import CommonDropdown from './Common/CommonDropdown';
import CommonTooltip from './Common/CommonTooltip';
import CommonIcon from './Common/CommonIcon';
import { useTableConfiguration } from '../config/tableConfig';

export type ActionExecutionPayload = { action: TableAction; response?: TableMetaValue };
type SelectionMode = 'page' | 'all';

export type TableActionsProps = {
  actions: TableAction[];
  table?: TableDefinition;
  row?: TableRow;
  selectedKeys?: TableRowKey[];
  selectionMode?: SelectionMode;
  dropdown?: boolean;
  triggerDataTest?: string;
  scrollLockSelector?: string;
  renderAfter?: (props: { close: () => void }) => ReactNode;
  onCustomAction?: CustomActionHandler;
  onError?: (payload: ActionErrorPayload) => void;
  onExecuted?: (payload: ActionExecutionPayload) => void;
};

export default function TableActions({
  actions,
  table: tableProp,
  row,
  selectedKeys = [],
  selectionMode = 'page',
  dropdown = false,
  triggerDataTest,
  scrollLockSelector,
  renderAfter,
  onCustomAction,
  onError: errorHandler,
  onExecuted,
}: TableActionsProps) {
  const inheritedError = useActionErrorHandler();
  const onError = errorHandler ?? inheritedError;
  const customActionHandler = useCustomActionHandler();
  const injectedTable = useTableContext();
  const tableConfig = useTableConfiguration();

  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const actionConfirmDialogRef = useRef<TableActionConfirmDialogRef | null>(null);

  const currentTable = tableProp ?? injectedTable ?? null;
  const visibleActions = actions.filter((action: TableAction): boolean => !action.hidden);

  const actionText = (action: TableAction): string => action.label || action.tooltip || action.key;
  const showsButtonLabel = (action: TableAction): boolean => action.showLabel !== false && Boolean(action.label);
  const canNavigate = (action: TableAction): boolean =>
    !isDisabled(action) && !action.confirm && (action.url?.method ?? 'get') === 'get';
  const actionUrl = (action: TableAction): string | null => safeNavigationUrl(action.url?.url);
  const isDisabled = (action: TableAction): boolean =>
    Boolean(action.disabled) ||
    loadingAction === action.key ||
    Boolean(action.endpoint && action.type !== 'custom' && !currentTable);

  const buttonVariant = (action: TableAction): ButtonVariants => {
    if (action.variant) {
      return action.variant as ButtonVariants;
    }

    return action.url?.url ? 'link' : 'solid';
  };

  const keyForRow = (): TableRowKey | null => {
    const key: string | null | undefined = currentTable?.rowSelectionKey;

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

    const table: TableDefinition | null = currentTable;

    if (!table) {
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
      {dropdown ? (
        <CommonDropdown
          align="end"
          width={176}
          ariaLabel={tableConfig.labels.rowActions}
          scrollLockSelector={scrollLockSelector}
          renderTrigger={({ open, toggle }) => (
            <CommonButton
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-haspopup="menu"
              aria-expanded={open}
              aria-label={tableConfig.labels.rowActions}
              leadingIcon="actions"
              data-test={triggerDataTest}
              onClick={(e) => {
                e.stopPropagation();
                toggle();
              }}
            />
          )}
        >
          {({ close }) => (
            <>
              {visibleActions.map((action) => {
                const disabled = isDisabled(action);
                const resolvedUrl = actionUrl(action);
                const classes = [
                  tableConfig.classes.actionMenuItem,
                  disabled ? 'cursor-not-allowed text-slate-300' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                if (action.url?.url) {
                  return (
                    <a
                      key={action.key}
                      role="menuitem"
                      tabIndex={disabled ? -1 : 0}
                      href={canNavigate(action) ? resolvedUrl ?? undefined : undefined}
                      target={action.url.target ?? undefined}
                      rel={action.url.target === '_blank' ? 'noopener noreferrer' : undefined}
                      download={action.url.download ? '' : undefined}
                      aria-disabled={disabled ? 'true' : undefined}
                      className={classes}
                      onClick={(event) => {
                        close();
                        execute(action, event);
                      }}
                    >
                      {action.icon ? <CommonIcon icon={action.icon} className="h-4 w-4" /> : null}
                      <span>{loadingAction === action.key ? tableConfig.labels.working : actionText(action)}</span>
                    </a>
                  );
                }

                return (
                  <button
                    key={action.key}
                    type="button"
                    role="menuitem"
                    aria-disabled={disabled ? 'true' : undefined}
                    disabled={disabled}
                    className={classes}
                    onClick={(event) => {
                      close();
                      execute(action, event);
                    }}
                  >
                    {action.icon ? <CommonIcon icon={action.icon} className="h-4 w-4" /> : null}
                    <span>{loadingAction === action.key ? tableConfig.labels.working : actionText(action)}</span>
                  </button>
                );
              })}
              {renderAfter?.({ close })}
            </>
          )}
        </CommonDropdown>
      ) : (
        <div className={tableConfig.classes.actions}>
          {visibleActions.map((action) => (
            <CommonTooltip key={action.key} text={action.tooltip || actionText(action)}>
              <CommonButton
                as={action.url?.url ? 'a' : 'button'}
                variant={buttonVariant(action)}
                color={action.variantColor ?? undefined}
                size={action.icon && !showsButtonLabel(action) ? 'icon-sm' : 'sm'}
                disabled={isDisabled(action)}
                className={action.class ?? undefined}
                href={canNavigate(action) ? actionUrl(action) ?? undefined : undefined}
                target={action.url?.target ?? undefined}
                rel={action.url?.target === '_blank' ? 'noopener noreferrer' : undefined}
                download={action.url?.download ? '' : undefined}
                aria-disabled={action.disabled ? 'true' : undefined}
                aria-label={actionText(action)}
                leadingIcon={action.icon ? action.icon : undefined}
                loading={loadingAction === action.key}
                onClick={(event) => execute(action, event)}
              >
                {showsButtonLabel(action) ? <span>{action.label}</span> : null}
              </CommonButton>
            </CommonTooltip>
          ))}
        </div>
      )}

      <TableActionConfirmDialog ref={actionConfirmDialogRef} />
    </>
  );
}

export type { CustomActionContext };
