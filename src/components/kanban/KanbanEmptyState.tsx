import type { ReactNode } from 'react';
import { useTableConfiguration } from '../../config/tableConfig';
import type { TableAction, TableDefinition } from '../../types/table';
import CommonIcon from '../Common/CommonIcon';
import TableActions from '../TableActions';

export interface KanbanEmptyStateProps {
  title?: string | null;
  message?: string | null;
  icon?: string | null;
  action?: TableAction | null;
  table?: TableDefinition;
  children?: ReactNode;
}

export default function KanbanEmptyState({
  title = null,
  message = null,
  icon = 'heroicons:inbox',
  action = null,
  table,
  children,
}: KanbanEmptyStateProps) {
  const tableConfig = useTableConfiguration();
  const resolvedTitle = title ?? tableConfig.labels.noCards ?? 'No cards in this column';

  return (
    <div
      className={tableConfig.classes.kanbanEmptyState}
      data-test="kanban-empty-state"
    >
      {children ?? (
        <>
          {icon ? (
            <CommonIcon
              icon={icon}
              className="mb-1.5 h-6 w-6 opacity-40"
              aria-hidden="true"
            />
          ) : null}
          <p className="font-medium">{resolvedTitle}</p>
          {message ? <p className="mt-0.5 text-[11px] opacity-75">{message}</p> : null}
          {action ? (
            <div className="mt-4">
              <TableActions actions={[action]} table={table} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
