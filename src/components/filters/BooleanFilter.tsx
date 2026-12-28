import { useTableConfiguration } from '../../config/tableConfig';
import CommonSelect, { type SelectOption, type SelectValue } from '../Common/CommonSelect';
import { useFilterField } from './useFilterField';
import type {
  FilterDefinition,
  FilterDraftState,
  FilterValue,
} from '../../hooks/useTableFilters';

export type BooleanFilterProps = {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
};

export default function BooleanFilter({
  definition,
  value: modelValue,
  compact = false,
  onChange,
  onEnter,
}: BooleanFilterProps) {
  const {
    itemClass,
    activeDotClass,
    labelClass,
    clearButtonClass,
    canClear,
    isFieldActive,
    displayLabel,
  } = useFilterField({
    definition,
    value: modelValue,
    compact,
    onChange,
    onEnter,
  });

  const { labels } = useTableConfiguration();
  const hasEquals = definition.comparators.some((item) => item.key === 'equals');
  const hasNotEquals = definition.comparators.some((item) => item.key === 'not_equals');

  const valueOptions: SelectOption[] = [];
  if (hasEquals || hasNotEquals) {
    valueOptions.push(
      { value: 'true', label: labels.yes },
      { value: 'false', label: labels.no },
    );
  }
  if (definition.nullable && hasEquals) {
    valueOptions.push({ value: 'null', label: labels.booleanNull });
  }
  if (definition.nullable && hasNotEquals) {
    valueOptions.push({ value: 'not_null', label: labels.booleanNotNull });
  }

  const rawValue = modelValue?.value;
  const rawComparator = modelValue?.comparator;
  const selectedChoice =
    rawValue === null
      ? rawComparator === 'not_equals'
        ? 'not_null'
        : 'null'
      : typeof rawValue !== 'boolean'
        ? ''
        : rawValue
          ? 'true'
          : 'false';

  const emitChoice = (comp: string, val: FilterValue) => {
    onChange?.({
      comparator: comp,
      value: val,
      ...(val === null ? { active: true } : {}),
    });
  };

  const changeValue = (selected: SelectValue) => {
    const choice = String(Array.isArray(selected) ? selected[0] : selected);

    if (choice === 'null' && hasEquals) {
      emitChoice('equals', null);
    } else if (choice === 'not_null' && hasNotEquals) {
      emitChoice('not_equals', null);
    } else if (choice === 'true') {
      if (hasEquals) {
        emitChoice('equals', true);
      } else {
        emitChoice('not_equals', false);
      }
    } else if (choice === 'false') {
      if (hasEquals) {
        emitChoice('equals', false);
      } else {
        emitChoice('not_equals', true);
      }
    }
  };

  return (
    <div
      className={itemClass}
      data-filter-key={definition.key}
    >
      {!compact ? (
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            {isFieldActive ? (
              <span
                className={activeDotClass}
                aria-hidden="true"
              />
            ) : null}
            <label className={labelClass}>
              {displayLabel}
            </label>
          </div>
          {canClear ? (
            <button
              type="button"
              className={clearButtonClass}
              onClick={() => onChange?.(null)}
            >
              {labels.clear}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <CommonSelect
          followTableTheme
          value={selectedChoice}
          options={valueOptions}
          ariaLabel={labels.filterValue}
          placeholder={labels.selectValue}
          compact={compact}
          onChange={changeValue}
        />
      </div>
    </div>
  );
}
