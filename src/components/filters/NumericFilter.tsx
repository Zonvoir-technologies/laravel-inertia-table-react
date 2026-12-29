import { useTableConfiguration } from '../../config/tableConfig';
import CommonSelect from '../Common/CommonSelect';
import { useFilterField } from './useFilterField';
import type { FilterDefinition, FilterDraftState } from '../../hooks/useTableFilters';

export type NumericFilterProps = {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
};

export default function NumericFilter({
  definition,
  value,
  compact = false,
  onChange,
  onEnter,
}: NumericFilterProps) {
  const tableConfig = useTableConfiguration();
  const {
    comparator,
    count,
    nullable,
    isNull,
    inputClass,
    itemClass,
    activeDotClass,
    labelClass,
    clearButtonClass,
    nullableLabelClass,
    canClear,
    isFieldActive,
    displayLabel,
    valueAt,
    update,
    changeComparator,
    updateInput,
  } = useFilterField({
    definition,
    value,
    compact,
    onChange,
    onEnter,
  });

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
        <CommonSelect
          followTableTheme
          value={comparator}
          options={definition.comparators}
          ariaLabel={tableConfig.labels.filterComparator}
          compact={compact}
          onChange={changeComparator}
        />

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
          <div className="flex flex-col gap-2">
            {Array.from({ length: count }).map((_, index) => (
              <input
                key={index}
                value={String(valueAt(index) ?? '')}
                type="number"
                step="any"
                aria-label={count > 1 ? `${tableConfig.labels.filterValue} ${index + 1}` : tableConfig.labels.filterValue}
                placeholder={`${tableConfig.labels.filterPrompt} ${definition.label.toLowerCase()}...`}
                className={inputClass}
                onChange={(e) => updateInput(e, index)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.stopPropagation();
                    onEnter?.();
                  }
                }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
