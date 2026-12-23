import type { ReactNode } from 'react';
import CommonSelect from '../Common/CommonSelect';
import { useFilterField } from './useFilterField';
import type {
  FilterComparator,
  FilterDefinition,
  FilterDraftState,
  FilterScalarValue,
  FilterValue,
} from '../../hooks/useTableFilters';

export type FilterWrapperRenderProps = {
  isNull: boolean;
  comparator: string;
  metadata: FilterComparator | undefined;
  multiple: boolean;
  count: number;
  valueAt: (index: number) => FilterScalarValue;
  update: (value: FilterValue) => void;
  updateInput: (event: React.ChangeEvent<HTMLInputElement>, index: number) => void;
  inputClass: string;
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact: boolean;
};

export type FilterWrapperProps = {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
  children?: ReactNode | ((props: FilterWrapperRenderProps) => ReactNode);
};

export default function FilterWrapper({
  definition,
  value,
  compact = false,
  onChange,
  onEnter,
  children,
}: FilterWrapperProps) {
  const {
    comparator,
    metadata,
    multiple,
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

  const renderProps: FilterWrapperRenderProps = {
    isNull,
    comparator,
    metadata,
    multiple,
    count,
    valueAt,
    update,
    updateInput,
    inputClass,
    definition,
    value,
    compact,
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
              Clear
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <CommonSelect
          followTableTheme
          value={comparator}
          options={definition.comparators}
          ariaLabel="Filter comparator"
          compact={compact}
          onChange={changeComparator}
        />

        {nullable ? (
          <label className={nullableLabelClass}>
            <input
              type="checkbox"
              checked={isNull}
              aria-label={`${definition.label} is null`}
              onChange={(e) => update(e.target.checked ? null : '')}
            />
            Null value
          </label>
        ) : null}

        {!isNull
          ? typeof children === 'function'
            ? children(renderProps)
            : children
          : null}
      </div>
    </div>
  );
}
