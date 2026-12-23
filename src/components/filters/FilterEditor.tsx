import type { ComponentType } from 'react';
import type { FilterComponentProps, FilterDefinition, FilterDraftState } from '../../hooks/useTableFilters';
import { useCustomFilterComponents } from '../../hooks/useTableContext';
import TextFilter from './TextFilter';
import BooleanFilter from './BooleanFilter';
import DateFilter from './DateFilter';
import NumericFilter from './NumericFilter';
import SetFilter from './SetFilter';

export type FilterEditorProps = {
  definition: FilterDefinition;
  value?: FilterDraftState;
  compact?: boolean;
  components?: Record<string, ComponentType<FilterComponentProps>>;
  onChange?: (value: FilterDraftState | null) => void;
  onEnter?: () => void;
};

type FilterComponent = ComponentType<FilterComponentProps>;

const builtInComponents: Record<string, FilterComponent> = {
  text: TextFilter,
  boolean: BooleanFilter,
  date: DateFilter,
  datetime: DateFilter,
  numeric: NumericFilter,
  set: SetFilter,
};

export default function FilterEditor({
  definition,
  value,
  compact = false,
  components: customComponentsProp,
  onChange,
  onEnter,
}: FilterEditorProps) {
  const contextComponents = useCustomFilterComponents();

  let EditorComponent: FilterComponent = builtInComponents[definition.type] ?? TextFilter;

  if (definition.component) {
    if (typeof definition.component === 'string') {
      const resolved =
        customComponentsProp?.[definition.component] ??
        contextComponents?.[definition.component];
      if (resolved) {
        EditorComponent = resolved;
      }
    } else {
      EditorComponent = definition.component;
    }
  }

  return (
    <EditorComponent
      definition={definition}
      value={value}
      compact={compact}
      onChange={onChange}
      onEnter={onEnter}
    />
  );
}
