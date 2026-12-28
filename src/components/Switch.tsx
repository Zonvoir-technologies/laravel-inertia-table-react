import { useMemo } from 'react';

export type SwitchSize = 'sm' | 'md' | 'lg';

export interface SwitchProps {
  checked: boolean;
  disabled?: boolean;
  size?: SwitchSize;
  color?: string;
  ariaLabel?: string;
  tabIndex?: number;
  onChange?: (checked: boolean) => void;
}

interface SwitchClasses {
  switch: string;
  thumb: string;
  on: string;
  off: string;
}

const normalizeColor = (color: string = 'primary'): string => {
  const normalized = color.toLowerCase();
  const aliases: Record<string, string> = {
    default: 'primary',
    destructive: 'red',
    danger: 'red',
    success: 'green',
    warning: 'amber',
    muted: 'gray',
  };

  return aliases[normalized] ?? normalized;
};

export default function Switch({
  checked,
  disabled = false,
  size = 'md',
  color = 'primary',
  ariaLabel,
  tabIndex,
  onChange,
}: SwitchProps) {
  const switchTrackClasses = useMemo((): string => {
    const normalized = normalizeColor(color);

    if (normalized === 'primary') {
      const light = checked ? 'bg-[var(--zt-primary,#0f172a)]' : 'bg-slate-300';
      const dark = checked ? 'dark:bg-[var(--zt-primary,#0f172a)]' : 'dark:bg-slate-700';

      return `${light} ${dark}`;
    }

    const light = checked ? `bg-${normalized}-500` : 'bg-slate-300';
    const dark = checked ? `dark:bg-${normalized}-500` : 'dark:bg-slate-700';

    return `${light} ${dark}`;
  }, [checked, color]);

  const sizes = useMemo((): SwitchClasses => {
    switch (size) {
      case 'sm':
        return {
          switch: 'h-4 w-7',
          thumb: 'h-3 w-3',
          on: 'translate-x-3.5',
          off: 'translate-x-0.5',
        };

      case 'lg':
        return {
          switch: 'h-8 w-14',
          thumb: 'h-6 w-6',
          on: 'translate-x-7',
          off: 'translate-x-1',
        };

      default:
        return {
          switch: 'h-6 w-11',
          thumb: 'h-5 w-5',
          on: 'translate-x-5',
          off: 'translate-x-0.5',
        };
    }
  }, [size]);

  return (
    <button
      type="button"
      role="switch"
      disabled={disabled}
      aria-checked={checked}
      aria-label={ariaLabel}
      tabIndex={tabIndex}
      data-state={checked ? 'checked' : 'unchecked'}
      className={[
        'cursor-pointer inline-flex shrink-0 items-center rounded-full transition-all duration-200 ease-out disabled:cursor-not-allowed disabled:opacity-50',
        sizes.switch,
        switchTrackClasses,
      ].join(' ')}
      onClick={() => onChange?.(!checked)}
    >
      <span
        className={[
          'rounded-full bg-white shadow-md transition-transform duration-200 ease-out',
          sizes.thumb,
          checked ? sizes.on : sizes.off,
        ].join(' ')}
      />
    </button>
  );
}
