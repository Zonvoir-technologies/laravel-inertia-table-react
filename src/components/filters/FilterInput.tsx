import FilterEditor from './FilterEditor';
import type { FilterDefinition, FilterDraftState } from '../../hooks/useTableFilters';

export type FilterInputProps = {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
};

export default function FilterInput({
  definition,
  value,
  compact = false,
  onChange,
  onEnter,
}: FilterInputProps) {
  return (
    <FilterEditor
      definition={definition}
      value={value}
      compact={compact}
      onChange={onChange}
      onEnter={onEnter}
    />
  );
}
