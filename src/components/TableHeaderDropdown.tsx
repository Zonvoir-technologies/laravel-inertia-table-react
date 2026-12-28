import type { ReactNode } from 'react';
import type { TableColumn } from '../types/table';
import { useTableConfiguration } from '../config/tableConfig';
import CommonButton from './Common/CommonButton';
import CommonDropdown from './Common/CommonDropdown';
import CommonIcon from './Common/CommonIcon';

type SortDirection = 'asc' | 'desc';

export type TableHeaderDropdownProps = {
  column: TableColumn;
  canStick: boolean;
  isSticky: boolean;
  triggerClass?: string | string[];
  children?: ReactNode;
  onSort?: (direction: SortDirection) => void;
  onStick?: () => void;
  onHide?: () => void;
};

export default function TableHeaderDropdown({
  column,
  canStick,
  isSticky,
  triggerClass,
  children,
  onSort,
  onStick,
  onHide,
}: TableHeaderDropdownProps) {
  const tableConfig = useTableConfiguration();

  const resolvedTriggerClass = Array.isArray(triggerClass)
    ? triggerClass.filter(Boolean).join(' ')
    : triggerClass;

  return (
    <CommonDropdown
      align="start"
      width={120}
      ariaLabel={column.label}
      renderTrigger={({ open, toggle }) => (
        <button
          type="button"
          className={resolvedTriggerClass}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
        >
          {children}
          <CommonIcon icon="sort" />
        </button>
      )}
    >
      {({ close }) => (
        <>
          {column.sortable ? (
            <>
              <div>
                <CommonButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  size="sm"
                  role="menuitem"
                  leadingIcon="sortAscending"
                  className={tableConfig.classes.headerMenuItem}
                  onClick={() => {
                    close();
                    onSort?.('asc');
                  }}
                >
                  <span>{tableConfig.labels.ascending}</span>
                </CommonButton>
                <CommonButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  size="sm"
                  role="menuitem"
                  leadingIcon="sortDescending"
                  className={tableConfig.classes.headerMenuItem}
                  onClick={() => {
                    close();
                    onSort?.('desc');
                  }}
                >
                  <span>{tableConfig.labels.descending}</span>
                </CommonButton>
              </div>
              <div className="my-1 border-t border-slate-100" />
            </>
          ) : null}

          {canStick ? (
            <CommonButton
              type="button"
              variant="ghost"
              color="gray"
              size="sm"
              role="menuitem"
              className={tableConfig.classes.headerMenuItem}
              leadingIcon={isSticky ? 'unstick' : 'stick'}
              onClick={() => {
                close();
                onStick?.();
              }}
            >
              <span>{isSticky ? tableConfig.labels.unstick : tableConfig.labels.stick}</span>
            </CommonButton>
          ) : null}

          {column.toggleable ? (
            <CommonButton
              type="button"
              variant="ghost"
              color="gray"
              size="sm"
              role="menuitem"
              className={tableConfig.classes.headerMenuItem}
              leadingIcon="hide"
              onClick={() => {
                close();
                onHide?.();
              }}
            >
              <span>{tableConfig.labels.hide}</span>
            </CommonButton>
          ) : null}
        </>
      )}
    </CommonDropdown>
  );
}
