import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TextFilter from '../src/components/filters/TextFilter';
import type { FilterDefinition } from '../src/hooks/useTableFilters';

describe('TextFilter', () => {
  const definition: FilterDefinition = {
    key: 'name',
    label: 'User Name',
    type: 'text',
    comparators: [
      { key: 'equals', label: 'Equals' },
      { key: 'contains', label: 'Contains' },
      { key: 'starts_with', label: 'Starts With' },
    ],
  };

  it('renders label and comparator options', () => {
    const { container } = render(
      <TextFilter
        definition={definition}
        value={{ comparator: 'contains', value: 'Alice' }}
      />,
    );

    expect(screen.getByText('User Name')).toBeInTheDocument();
    const select = container.querySelector('select[aria-label="Filter comparator"]') as HTMLSelectElement;
    expect(select).not.toBeNull();
    expect(select.options).toHaveLength(3);
    expect(select.options[1].text).toBe('Contains');

    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(input.value).toBe('Alice');
  });

  it('calls onChange when value changes', () => {
    const onChange = vi.fn();
    render(
      <TextFilter
        definition={definition}
        value={{ comparator: 'equals', value: '' }}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Bob' } });

    expect(onChange).toHaveBeenCalledWith({ comparator: 'equals', value: 'Bob' });
  });

  it('calls onChange(null) on clear button click', () => {
    const onChange = vi.fn();
    render(
      <TextFilter
        definition={definition}
        value={{ comparator: 'equals', value: 'Existing' }}
        onChange={onChange}
      />,
    );

    const clearButton = screen.getByRole('button', { name: 'Clear' });
    fireEvent.click(clearButton);

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('renders in compact mode without header label and clear button', () => {
    const { container } = render(
      <TextFilter
        definition={definition}
        compact={true}
        value={{ comparator: 'equals', value: 'Alice' }}
      />,
    );

    expect(container.querySelector('label')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
    expect(container.querySelector('select[aria-label="Filter comparator"]')).not.toBeNull();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('calls onEnter when pressing Enter in input', () => {
    const onEnter = vi.fn();
    render(
      <TextFilter
        definition={definition}
        value={{ comparator: 'equals', value: 'John' }}
        onEnter={onEnter}
      />,
    );

    const input = screen.getByRole('textbox');
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onEnter).toHaveBeenCalledTimes(1);
  });
});
