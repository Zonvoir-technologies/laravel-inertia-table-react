import RowsPerPageSelect from './RowsPerPageSelect';
import type { TablePagination as TablePaginationType, PaginatorLink, TableRowKey } from '../types/table';
import CommonIcon from './Common/CommonIcon';
import { useTableConfiguration, useTableDarkMode, type TableIcon } from '../config/tableConfig';

export type TablePaginationProps = {
  pagination: TablePaginationType;
  selectable?: boolean;
  selectedRows: Set<TableRowKey>;
  onPerPageChange?: (value: number) => void;
  onPageClick?: (url: string | null) => void;
};

type PaginationButtonLink = {
  icon: TableIcon;
  label: string;
  ariaLabel: string;
  url: string | null;
  active: boolean;
};

export default function TablePagination({
  pagination,
  selectable = true,
  selectedRows,
  onPerPageChange,
  onPageClick,
}: TablePaginationProps) {
  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);

  const pageLabel = pagination.enabled
    ? tableConfig.labels.page(pagination.currentPage, pagination.lastPage)
    : '';

  const onFirstPage = pagination.currentPage <= 1;
  const onLastPage = Boolean(pagination.lastPage && pagination.currentPage >= pagination.lastPage);
  const numberedLinks: PaginatorLink[] = pagination.links.filter(
    (link: PaginatorLink): boolean => typeof link.page === 'number',
  );
  const firstPageUrl: string | null = pagination.firstPageUrl ?? numberedLinks.at(0)?.url ?? null;
  const lastPageUrl: string | null =
    pagination.lastPageUrl ?? numberedLinks.at(numberedLinks.length - 1)?.url ?? null;

  const paginationLinks: PaginationButtonLink[] = [
    { icon: 'firstPage', label: '&laquo;', ariaLabel: tableConfig.labels.firstPage, url: onFirstPage ? null : firstPageUrl, active: false },
    { icon: 'previousPage', label: '&lsaquo;', ariaLabel: tableConfig.labels.previousPage, url: pagination.previousPageUrl, active: false },
    { icon: 'nextPage', label: '&rsaquo;', ariaLabel: tableConfig.labels.nextPage, url: pagination.nextPageUrl, active: false },
    { icon: 'lastPage', label: '&raquo;', ariaLabel: tableConfig.labels.lastPage, url: onLastPage ? null : lastPageUrl, active: false },
  ];

  const selectedRowCount = selectedRows.size;
  const selectedRowLabel = tableConfig.labels.selectedRows(selectedRowCount);

  return (
    <div className={tableConfig.classes.pagination}>
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {selectable && selectedRowCount > 0 ? (
          <span
            className="whitespace-nowrap text-sm font-medium text-slate-600"
            data-test="selected-row-count"
          >
            {selectedRowLabel}
          </span>
        ) : null}
        <label className="flex min-w-0 flex-wrap items-center gap-3">
          <span>{tableConfig.labels.rowsPerPage}</span>
          <RowsPerPageSelect
            value={pagination.perPage}
            options={pagination.perPageOptions}
            onChange={(value) => onPerPageChange?.(value)}
          />
        </label>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <span className="whitespace-nowrap">{pageLabel}</span>
        <div className="flex items-center gap-1">
          {paginationLinks.map((link) => (
            <button
              key={`${link.label}-${link.url ?? 'disabled'}`}
              type="button"
              data-test="pagination-button"
              aria-label={link.ariaLabel}
              aria-current={link.active ? 'page' : undefined}
              className={[
                tableConfig.classes.paginationButton,
                link.active ? 'bg-slate-100 text-slate-950' : 'bg-white text-slate-700',
                isDark
                  ? link.active
                    ? 'dark:bg-slate-800 dark:text-slate-100'
                    : 'dark:bg-slate-900 dark:text-slate-200'
                  : '',
              ].filter(Boolean).join(' ')}
              disabled={!link.url}
              onClick={() => onPageClick?.(link.url)}
            >
              <CommonIcon icon={link.icon} className="size-2.5" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
