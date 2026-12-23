import type { MouseEvent } from 'react';
import { useTableConfiguration, useTableDarkMode } from '../../config/tableConfig';

export interface CommonCheckboxProps {
  checked: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onChange?: (checked: boolean) => void;
  onClick?: (event: MouseEvent<HTMLLabelElement>) => void;
}

export default function CommonCheckbox({
  checked,
  disabled = false,
  ariaLabel,
  onChange,
  onClick,
}: CommonCheckboxProps) {
  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);

  const light = checked
    ? 'border-[var(--zt-primary,#0f172a)] bg-[var(--zt-primary,#0f172a)]'
    : 'border-slate-300 bg-white';
  const dark = checked
    ? 'dark:border-[var(--zt-primary,#f8fafc)] dark:bg-[var(--zt-primary,#f8fafc)]'
    : 'dark:border-slate-600 dark:bg-slate-950';
  const checkboxClasses = isDark ? `${light} ${dark}` : light;

  return (
    <label
      className={[
        'relative inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[6px]',
        disabled ? 'cursor-not-allowed opacity-50' : '',
      ].filter(Boolean).join(' ')}
      onClick={onClick}
    >
      <input
        type="checkbox"
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange?.(e.target.checked)}
      />

      <span
        className={[
          'pointer-events-none flex h-5 w-5 items-center justify-center rounded-[4px] border-2 transition-colors',
          checkboxClasses,
        ].join(' ')}
      >
        {checked ? (
          <svg
            className={[
              'absolute h-3 w-3 text-[var(--zt-primary-foreground,#ffffff)]',
              isDark ? 'dark:text-[var(--zt-primary-foreground,#020617)]' : '',
            ].filter(Boolean).join(' ')}
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2.5 6.2 4.8 8.5 9.5 3.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </span>
    </label>
  );
}
