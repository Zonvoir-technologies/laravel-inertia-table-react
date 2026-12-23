import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { twMerge } from 'tailwind-merge';
import { useTableDarkMode } from '../../config/tableConfig';

export interface SelectOption {
  value: string | number | boolean;
  label: string;
  group?: string;
  disabled?: boolean;
}

export interface SelectKeyOption {
  key: string;
  label: string;
  group?: string;
  disabled?: boolean;
  minValues?: number | null;
  maxValues?: number | null;
}

export type SelectItem =
  | SelectOption
  | SelectKeyOption
  | string
  | number;

export type SelectValue = string | number | boolean | (string | number | boolean)[];

export type CommonSelectProps = {
  value?: SelectValue | null;
  options?: SelectItem[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  compact?: boolean;
  multiple?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  useIndexValue?: boolean;
  followTableTheme?: boolean;
  name?: string;
  id?: string;
  onChange?: (value: SelectValue) => void;
};

export type CommonSelectRef = {
  open: () => void;
  close: () => void;
  focus: () => void;
};

interface NormalizedOption {
  value: string | number | boolean;
  label: string;
  group?: string;
  disabled?: boolean;
}

const CommonSelect = forwardRef<CommonSelectRef, CommonSelectProps>(function CommonSelect(
  {
    value = '',
    options = [],
    placeholder = 'Select...',
    ariaLabel = 'Select',
    disabled = false,
    compact = false,
    multiple = false,
    searchable = false,
    searchPlaceholder = 'Search options...',
    useIndexValue = false,
    followTableTheme = false,
    name,
    id,
    onChange,
  },
  ref,
) {
  const { isDark } = useTableDarkMode();
  const themedClass = (baseClass: string, darkClasses: string): string =>
    twMerge(baseClass, !followTableTheme || isDark ? darkClasses : '');

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [searchQuery, setSearchQuery] = useState('');
  const [placement, setPlacement] = useState<'bottom' | 'top'>('bottom');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const listboxRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const nativeSelectRef = useRef<HTMLSelectElement | null>(null);
  const modifiedOverflowMapRef = useRef<Map<HTMLElement, string>>(new Map());

  const ensureParentOverflow = useCallback(() => {
    if (!containerRef.current) return;
    let el: HTMLElement | null = containerRef.current.parentElement;
    while (el && el !== document.body) {
      if (el.classList.contains('zt-dropdown') || el.classList.contains('zonvoir-filter-popover')) {
        if (!modifiedOverflowMapRef.current.has(el)) {
          modifiedOverflowMapRef.current.set(el, el.style.overflow);
        }
        el.style.overflow = 'visible';
      }
      el = el.parentElement;
    }
  }, []);

  const restoreParentOverflow = useCallback(() => {
    modifiedOverflowMapRef.current.forEach((originalOverflow, el) => {
      el.style.overflow = originalOverflow;
    });
    modifiedOverflowMapRef.current.clear();
  }, []);

  const updatePlacement = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const dropdownHeight = dropdownRef.current?.offsetHeight || 180;
    if (spaceBelow < dropdownHeight && spaceAbove > spaceBelow) {
      setPlacement('top');
    } else {
      setPlacement('bottom');
    }
  }, []);

  const normalizedOptions = useMemo<NormalizedOption[]>(() => {
    if (!Array.isArray(options)) return [];
    return options.map((item: SelectItem) => {
      if (typeof item === 'object' && item !== null) {
        const val =
          'value' in item
            ? item.value
            : 'key' in item
              ? item.key
              : '';
        const label = item.label !== undefined ? String(item.label) : String(val);
        return {
          value: val,
          label,
          group: item.group,
          disabled: Boolean(item.disabled),
        };
      }
      return {
        value: item,
        label: String(item),
      };
    });
  }, [options]);

  const filteredOptions = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!searchable || query === '') return normalizedOptions;

    return normalizedOptions.filter((option) =>
      option.label.toLocaleLowerCase().includes(query),
    );
  }, [normalizedOptions, searchQuery, searchable]);

  const groupedOptions = useMemo(() => {
    const groups: { name?: string; options: NormalizedOption[] }[] = [];
    const groupMap = new Map<string, NormalizedOption[]>();
    const noGroup: NormalizedOption[] = [];

    for (const opt of filteredOptions) {
      if (opt.group) {
        if (!groupMap.has(opt.group)) {
          groupMap.set(opt.group, []);
        }
        groupMap.get(opt.group)!.push(opt);
      } else {
        noGroup.push(opt);
      }
    }

    if (noGroup.length > 0) {
      groups.push({ options: noGroup });
    }

    for (const [groupName, opts] of groupMap.entries()) {
      groups.push({ name: groupName, options: opts });
    }

    return groups;
  }, [filteredOptions]);

  const flatOptions = filteredOptions;

  const selectedValues = useMemo<string[]>(() => {
    if (Array.isArray(value)) {
      return value.map(String);
    }
    return value !== null && value !== undefined && value !== ''
      ? [String(value)]
      : [];
  }, [value]);

  const isSelected = useCallback(
    (opt: NormalizedOption) => selectedValues.includes(String(opt.value)),
    [selectedValues],
  );

  const selectedOption = useMemo(
    () => normalizedOptions.find((opt) => isSelected(opt)),
    [isSelected, normalizedOptions],
  );

  const displayLabel = useMemo(() => {
    if (multiple) {
      const selected = normalizedOptions.filter((opt) => isSelected(opt));
      if (selected.length === 0) {
        return placeholder || 'Select...';
      }
      if (selected.length <= 2) {
        return selected.map((o) => o.label).join(', ');
      }
      return `${selected.length} selected`;
    }

    return selectedOption ? selectedOption.label : (placeholder || 'Select...');
  }, [isSelected, multiple, normalizedOptions, placeholder, selectedOption]);

  const scrollToHighlighted = useCallback((idx: number) => {
    if (!listboxRef.current) return;
    const activeEl = listboxRef.current.querySelector<HTMLElement>(
      `[data-option-index="${idx}"]`,
    );
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    setHighlightedIndex(-1);
    setSearchQuery('');
    restoreParentOverflow();
  }, [restoreParentOverflow]);

  const open = useCallback(() => {
    if (disabled) return;
    setIsOpen(true);
    const currentIndex = flatOptions.findIndex((opt) => isSelected(opt));
    setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
    ensureParentOverflow();
    updatePlacement();
  }, [disabled, ensureParentOverflow, flatOptions, isSelected, updatePlacement]);

  const toggleOpen = useCallback(() => {
    if (disabled) return;
    if (isOpen) {
      close();
    } else {
      open();
    }
  }, [close, disabled, isOpen, open]);

  useEffect(() => {
    if (!isOpen) return;

    updatePlacement();
    if (searchable) {
      searchInputRef.current?.focus();
    } else if (highlightedIndex >= 0) {
      scrollToHighlighted(highlightedIndex);
    }

    const handlePositionUpdate = () => updatePlacement();
    window.addEventListener('resize', handlePositionUpdate);
    window.addEventListener('scroll', handlePositionUpdate, true);

    return () => {
      window.removeEventListener('resize', handlePositionUpdate);
      window.removeEventListener('scroll', handlePositionUpdate, true);
    };
  }, [highlightedIndex, isOpen, scrollToHighlighted, searchable, updatePlacement]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent | PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        containerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      close();
    };

    document.addEventListener('pointerdown', handleDocumentClick, true);
    return () => {
      document.removeEventListener('pointerdown', handleDocumentClick, true);
      restoreParentOverflow();
    };
  }, [close, restoreParentOverflow]);

  const selectOption = useCallback(
    (opt: NormalizedOption) => {
      if (opt.disabled) return;

      if (multiple) {
        const current = Array.isArray(value) ? [...value] : [];
        const index = current.findIndex((v) => String(v) === String(opt.value));

        if (index >= 0) {
          current.splice(index, 1);
        } else {
          current.push(opt.value);
        }

        onChange?.(current);
      } else {
        close();
        onChange?.(opt.value);
        triggerRef.current?.focus();
      }
    },
    [close, multiple, onChange, value],
  );

  const onTriggerKeydown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        open();
      } else {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        let nextIdx = highlightedIndex + step;
        if (nextIdx < 0) nextIdx = flatOptions.length - 1;
        if (nextIdx >= flatOptions.length) nextIdx = 0;
        setHighlightedIndex(nextIdx);
        scrollToHighlighted(nextIdx);
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!isOpen) {
        open();
      } else if (highlightedIndex >= 0 && highlightedIndex < flatOptions.length) {
        const opt = flatOptions[highlightedIndex];
        if (opt && !opt.disabled) {
          selectOption(opt);
        }
      }
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab' && isOpen) {
      close();
    }
  };

  const onSearchKeydown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (flatOptions.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      let nextIdx = highlightedIndex + step;
      if (nextIdx < 0) nextIdx = flatOptions.length - 1;
      if (nextIdx >= flatOptions.length) nextIdx = 0;
      setHighlightedIndex(nextIdx);
      scrollToHighlighted(nextIdx);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = flatOptions[highlightedIndex];
      if (option && !option.disabled) selectOption(option);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
      triggerRef.current?.focus();
    } else if (event.key === 'Tab') {
      close();
    }
  };

  const onNativeSelectChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const target = event.target;
    if (multiple) {
      const selected = Array.from(target.selectedOptions).map((o) => {
        if (useIndexValue) {
          const idx = Number(o.value);
          if (!isNaN(idx) && normalizedOptions[idx]) {
            return normalizedOptions[idx].value;
          }
        }
        const match = normalizedOptions.find((opt) => String(opt.value) === o.value);
        return match ? match.value : o.value;
      });
      onChange?.(selected);
    } else {
      const val = target.value;
      if (useIndexValue) {
        const idx = Number(val);
        if (!isNaN(idx) && normalizedOptions[idx]) {
          onChange?.(normalizedOptions[idx].value);
          return;
        }
      }
      const match = normalizedOptions.find((opt) => String(opt.value) === val);
      const resolvedVal = match ? match.value : val;
      onChange?.(resolvedVal);
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      open,
      close,
      focus: () => triggerRef.current?.focus(),
    }),
    [close, open],
  );

  const nativeSelectValue = multiple
    ? selectedValues.map((sv) => {
        if (useIndexValue) {
          const idx = normalizedOptions.findIndex((o) => String(o.value) === sv);
          return idx >= 0 ? String(idx) : '';
        }
        return sv;
      })
    : useIndexValue
      ? selectedValues[0] !== undefined
        ? String(normalizedOptions.findIndex((o) => isSelected(o)))
        : ''
      : value !== null && value !== undefined
        ? String(value)
        : '';

  return (
    <div
      ref={containerRef}
      className={[
        'zonvoir-common-select relative w-full',
        isOpen ? 'z-50' : '',
      ].filter(Boolean).join(' ')}
    >
      <div
        id={id}
        ref={triggerRef}
        role="combobox"
        tabIndex={0}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-disabled={disabled}
        aria-label={ariaLabel}
        className={[
          'w-full min-w-0 flex items-center justify-between rounded-lg border text-xs shadow-xs transition-colors cursor-pointer select-none text-left focus:outline-none',
          compact ? 'px-2.5 py-1.5' : 'px-3 py-2',
          isOpen
            ? themedClass('border-[var(--zt-primary,#64748b)] ring-2 ring-[var(--zt-primary,#64748b)]/20', 'dark:border-[var(--zt-primary,#94a3b8)] dark:ring-[var(--zt-primary,#94a3b8)]/20')
            : themedClass('border-slate-200 bg-white hover:border-slate-300 focus:border-[var(--zt-primary,#64748b)] focus:ring-2 focus:ring-[var(--zt-primary,#64748b)]/20', 'dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 dark:focus:border-[var(--zt-primary,#94a3b8)] dark:focus:ring-2 dark:focus:ring-[var(--zt-primary,#94a3b8)]/20'),
          disabled ? 'cursor-not-allowed opacity-50 pointer-events-none' : '',
        ].filter(Boolean).join(' ')}
        onClick={toggleOpen}
        onKeyDown={onTriggerKeydown}
      >
        <span
          className={[
            'truncate font-medium',
            selectedValues.length > 0
              ? themedClass('text-slate-900', 'dark:text-slate-100')
              : themedClass('text-slate-400', 'dark:text-slate-500'),
          ].join(' ')}
        >
          {displayLabel}
        </span>

        <span
          className={[
            'pointer-events-none ml-2 shrink-0 text-slate-400 transition-transform duration-200',
            isOpen ? 'rotate-180' : '',
          ].filter(Boolean).join(' ')}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clipRule="evenodd"
            />
          </svg>
        </span>
      </div>

      {isOpen ? (
        <div
          ref={dropdownRef}
          className={[
            themedClass('absolute left-0 z-50 w-full min-w-[140px] overflow-hidden rounded-xl border border-slate-200 bg-white text-xs shadow-xl ring-1 ring-slate-900/5 focus:outline-none', 'dark:border-slate-800 dark:bg-slate-900 dark:ring-white/10'),
            placement === 'top' ? 'bottom-full mb-1' : 'top-full mt-1',
          ].join(' ')}
        >
          {searchable ? (
            <div className={themedClass('border-b border-slate-100 p-1.5', 'dark:border-slate-800')}>
              <input
                ref={searchInputRef}
                value={searchQuery}
                type="search"
                placeholder={searchPlaceholder}
                aria-label={`Search ${ariaLabel.toLowerCase()}`}
                className={themedClass('w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-[var(--zt-primary,#64748b)] focus:ring-2 focus:ring-[var(--zt-primary,#64748b)]/20', 'dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500')}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  const nextFiltered = val.trim() === ''
                    ? normalizedOptions
                    : normalizedOptions.filter((option) =>
                        option.label.toLocaleLowerCase().includes(val.trim().toLocaleLowerCase()),
                      );
                  setHighlightedIndex(nextFiltered.length > 0 ? 0 : -1);
                }}
                onKeyDown={onSearchKeydown}
              />
            </div>
          ) : null}

          <div
            ref={listboxRef}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-60 overflow-auto p-1 [scrollbar-width:thin]"
          >
            {groupedOptions.map((group, gIdx) => (
              <div key={group.name ?? `group-${gIdx}`}>
                {group.name ? (
                  <div className={themedClass('px-2.5 py-1.5 text-[11px] font-semibold text-slate-400', 'dark:text-slate-500')}>
                    {group.name}
                  </div>
                ) : null}
                {group.options.map((opt) => {
                  const optIdx = flatOptions.findIndex((o) => String(o.value) === String(opt.value));
                  const selected = isSelected(opt);
                  return (
                    <div
                      key={String(opt.value)}
                      data-option-index={optIdx}
                      role="option"
                      aria-selected={selected}
                      className={[
                        'relative flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors select-none',
                        selected
                          ? themedClass('bg-slate-50 text-slate-900 font-semibold', 'dark:bg-slate-800/80 dark:text-white')
                          : themedClass('text-slate-700 hover:bg-slate-100', 'dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'),
                        optIdx === highlightedIndex ? themedClass('bg-slate-100', 'dark:bg-slate-800') : '',
                        opt.disabled ? 'cursor-not-allowed opacity-40' : '',
                      ].filter(Boolean).join(' ')}
                      onClick={() => selectOption(opt)}
                      onMouseEnter={() => setHighlightedIndex(optIdx)}
                    >
                      <span className="truncate">{opt.label}</span>
                      {selected ? (
                        <span className={themedClass('ml-2 flex shrink-0 items-center text-slate-900', 'dark:text-white')}>
                          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                            <path
                              fillRule="evenodd"
                              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}

            {flatOptions.length === 0 ? (
              <div
                role="status"
                className={themedClass('px-2.5 py-3 text-center text-xs text-slate-400', 'dark:text-slate-500')}
              >
                No options found
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <select
        ref={nativeSelectRef}
        aria-label={ariaLabel}
        name={name}
        disabled={disabled}
        multiple={multiple}
        value={nativeSelectValue}
        className="sr-only"
        onChange={onNativeSelectChange}
      >
        {normalizedOptions.map((opt, idx) => (
          <option
            key={String(opt.value)}
            value={useIndexValue ? String(idx) : String(opt.value)}
            disabled={opt.disabled}
          >
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
});

export default CommonSelect;
