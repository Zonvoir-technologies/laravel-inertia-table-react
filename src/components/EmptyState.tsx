import type { ReactNode } from 'react';
import type { TableAction } from '../types/table';
import CommonIcon from './Common/CommonIcon';
import TableActions from './TableActions';
import { useTableConfiguration, useTableDarkMode } from '../config/tableConfig';

export type EmptyStateProps = {
  title?: string | null;
  message?: string | null;
  icon?: string | null;
  action?: TableAction | null;
  colspan?: number;
  children?: ReactNode;
};

export default function EmptyState({
  title = null,
  message = null,
  icon = null,
  action = null,
  colspan = 1,
  children,
}: EmptyStateProps) {
  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);
  const resolvedTitle = title ?? tableConfig.labels.noResults;

  return (
    <tbody>
      <tr>
        <td colSpan={colspan} className={tableConfig.classes.emptyCell}>
          {children ?? (
            <div className={tableConfig.classes.emptyContent}>
              {icon ? <CommonIcon icon={icon} className={tableConfig.classes.emptyIcon} /> : null}
              <div className="space-y-1">
                {resolvedTitle ? (
                  <p
                    className={[
                      'text-sm font-medium text-slate-900',
                      isDark ? 'dark:text-slate-100' : '',
                    ].filter(Boolean).join(' ')}
                  >
                    {resolvedTitle}
                  </p>
                ) : null}
                {message ? (
                  <p
                    className={[
                      'text-sm text-slate-500',
                      isDark ? 'dark:text-slate-400' : '',
                    ].filter(Boolean).join(' ')}
                  >
                    {message}
                  </p>
                ) : null}
              </div>
              {action ? <TableActions actions={[action]} /> : null}
            </div>
          )}
        </td>
      </tr>
    </tbody>
  );
}
