import { useTableConfiguration } from '../../config/tableConfig';
import CommonSelect, { type SelectValue } from '../Common/CommonSelect';
import { useFilterField } from './useFilterField';
import type {
  FilterDefinition,
  FilterDraftState,
  FilterValue,
} from '../../hooks/useTableFilters';

export type SetFilterProps = {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
};

export default function SetFilter({
  definition,
  value: modelValue,
  compact = false,
  onChange,
  onEnter,
}: SetFilterProps) {
  const tableConfig = useTableConfiguration();
  const {
    comparator,
    multiple,
    nullable,
    isNull,
    itemClass,
    activeDotClass,
    labelClass,
    clearButtonClass,
    nullableLabelClass,
    canClear,
    isFieldActive,
    displayLabel,
    update,
    changeComparator,
  } = useFilterField({
    definition,
    value: modelValue,
    compact,
    onChange,
    onEnter,
  });

  const rawVal = modelValue?.value;
  const filterSelectValue: SelectValue = multiple
    ? Array.isArray(rawVal)
      ? (rawVal as (string | number | boolean)[])
      : rawVal !== undefined && rawVal !== null && rawVal !== ''
        ? [rawVal as string | number | boolean]
        : []
    : Array.isArray(rawVal)
      ? (rawVal[0] ?? '')
      : (rawVal ?? '');

  const onSetFilterChange = (val: SelectValue) => {
    if (!multiple && val === '') {
      onChange?.({ comparator, value: '', active: true });
    } else {
      update(val as FilterValue);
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
              {tableConfig.labels.clear}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        {!definition.withoutClause ? (
          <CommonSelect
            followTableTheme
            value={comparator}
            options={definition.comparators}
            ariaLabel={tableConfig.labels.filterComparator}
            compact={compact}
            onChange={changeComparator}
          />
        ) : null}

        {nullable ? (
          <label className={nullableLabelClass}>
            <input
              type="checkbox"
              checked={isNull}
              aria-label={`${definition.label} ${tableConfig.labels.isNullAria}`}
              onChange={(e) => update(e.target.checked ? null : '')}
            />
            {tableConfig.labels.nullValue}
          </label>
        ) : null}

        {!isNull ? (
          <CommonSelect
            followTableTheme
            value={filterSelectValue}
            options={definition.options ?? []}
            multiple={multiple}
            searchable={definition.searchable}
            useIndexValue={true}
            ariaLabel={multiple ? tableConfig.labels.filterValues : tableConfig.labels.filterValue}
            placeholder={multiple ? tableConfig.labels.selectValues : tableConfig.labels.selectValue}
            compact={compact}
            onChange={onSetFilterChange}
          />
        ) : null}
      </div>
    </div>
  );
}
