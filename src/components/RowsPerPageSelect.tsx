import { useTableConfiguration, useTableDarkMode } from '../config/tableConfig';

export type RowsPerPageSelectProps = {
  value: number;
  options: number[];
  onChange?: (value: number) => void;
};

export default function RowsPerPageSelect({
  value,
  options,
  onChange,
}: RowsPerPageSelectProps) {
  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);

  return (
    <select
      value={value}
      className={[
        'h-9 min-w-16 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none hover:bg-slate-50 focus:border-slate-400',
        isDark
          ? 'dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:border-slate-500'
          : '',
      ].filter(Boolean).join(' ')}
      aria-label={tableConfig.labels.rowsPerPage}
      data-test="rows-per-page-trigger"
      onChange={(e) => onChange?.(Number(e.target.value))}
    >
      {options.map((option) => (
        <option key={option} value={option} data-test="rows-per-page-option">
          {option}
        </option>
      ))}
    </select>
  );
}
