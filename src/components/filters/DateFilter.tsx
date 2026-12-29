import { useTableConfiguration } from '../../config/tableConfig';
import CommonSelect from '../Common/CommonSelect';
import CommonDatepicker, { type PresetItem } from '../Common/CommonDatepicker';
import CommonDateRangePicker from '../Common/CommonDateRangePicker';
import { useFilterField } from './useFilterField';
import type { FilterDefinition, FilterDraftState } from '../../hooks/useTableFilters';

export type DateFilterProps = {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
};

export default function DateFilter({
  definition,
  value,
  compact = false,
  onChange,
  onEnter,
}: DateFilterProps) {
  const {
    comparator,
    count,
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
    valueAt,
    update,
    changeComparator,
  } = useFilterField({
    definition,
    value,
    compact,
    onChange,
    onEnter,
  });

  const tableConfig = useTableConfiguration();
  const isTimeEnabled = definition.type === 'datetime' || Boolean(definition.enableTime);

  const updateDatepickerValue = (val: string, index: number) => {
    if (count > 1) {
      const values = Array.from({ length: count }, (_, i) => String(valueAt(i) ?? ''));
      values[index] = val;
      update(values);
    } else {
      update(val);
    }
  };

  const updateDateRangeValue = (val: [string, string]) => {
    if (Array.isArray(val)) {
      update([val[0], val[1]]);
    }
  };

  const handlePresetSelect = (preset: PresetItem) => {
    if (Array.isArray(preset.value) && preset.value.length === 2) {
      const betweenComp = definition.comparators.find((c) => c.key === 'between');
      if (betweenComp) {
        onChange?.({
          comparator: 'between',
          value: [preset.value[0], preset.value[1]],
        });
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
              aria-label={`${definition.label} ${tableConfig.labels.isNull}`}
              onChange={(e) => update(e.target.checked ? null : '')}
            />
            {tableConfig.labels.nullValue}
          </label>
        ) : null}

        {!isNull ? (
          <div className="flex flex-col gap-2">
            {count === 2 ? (
              <CommonDateRangePicker
                value={[String(valueAt(0) ?? ''), String(valueAt(1) ?? '')]}
                enableTime={isTimeEnabled}
                time24h={definition.time24h}
                presets={definition.presets}
                minDate={definition.minDate}
                maxDate={definition.maxDate}
                numberOfMonths={definition.numberOfMonths ?? 2}
                showWeekNumbers={definition.showWeekNumbers}
                weekStartsOn={definition.weekStartsOn}
                clearable={definition.clearable ?? true}
                compact={compact}
                ariaLabelStart={`${tableConfig.labels.filterValue} 1`}
                ariaLabelEnd={`${tableConfig.labels.filterValue} 2`}
                placeholder={tableConfig.labels.dateRangePlaceholder}
                onChange={updateDateRangeValue}
                onPresetSelect={handlePresetSelect}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.stopPropagation();
                    onEnter?.();
                  }
                }}
              />
            ) : (
              Array.from({ length: count }).map((_, index) => (
                <CommonDatepicker
                  key={index}
                  value={String(valueAt(index) ?? '')}
                  enableTime={isTimeEnabled}
                  time24h={definition.time24h}
                  presets={definition.presets}
                  minDate={definition.minDate}
                  maxDate={definition.maxDate}
                  numberOfMonths={definition.numberOfMonths}
                  showWeekNumbers={definition.showWeekNumbers}
                  weekStartsOn={definition.weekStartsOn}
                  clearable={definition.clearable ?? true}
                  compact={compact}
                  ariaLabel={count > 1 ? `${tableConfig.labels.filterValue} ${index + 1}` : tableConfig.labels.filterValue}
                  placeholder={
                    count > 1
                      ? index === 0
                        ? tableConfig.labels.fromDate
                        : tableConfig.labels.toDate
                      : `${tableConfig.labels.filterPrompt} ${definition.label.toLowerCase()}...`
                  }
                  onChange={(val) => updateDatepickerValue(val, index)}
                  onPresetSelect={handlePresetSelect}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.stopPropagation();
                      onEnter?.();
                    }
                  }}
                />
              ))
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
