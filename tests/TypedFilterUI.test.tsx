import { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, renderHook } from '@testing-library/react';
import { router } from '@inertiajs/react';
import FilterInput from '../src/components/filters/FilterInput';
import TableFilterPanel from '../src/components/TableFilterPanel';
import TableFilterDrawer from '../src/components/TableFilterDrawer';
import TableFilterHeader from '../src/components/TableFilterHeader';
import {
  isValidFilter,
  useTableFilters,
  type ActiveFilterState,
  type FilterDefinition,
  type FilterDraftState,
} from '../src/hooks/useTableFilters';
import { installTableTestHooks } from './tableTestUtils';

const scalar = { key: 'equals', label: 'Equals', minValues: 1, maxValues: 1 };
const between = { key: 'between', label: 'Between', minValues: 2, maxValues: 2 };

const definitions: FilterDefinition[] = [
  {
    key: 'name',
    label: 'Name',
    type: 'text',
    nullable: true,
    comparators: [scalar, { ...scalar, key: 'contains', label: 'Contains' }],
  },
  { key: 'enabled', label: 'Enabled', type: 'boolean', nullable: true, comparators: [scalar] },
  {
    key: 'joined_at',
    label: 'Joined',
    type: 'date',
    nullable: true,
    comparators: [scalar, between],
  },
  { key: 'score', label: 'Score', type: 'numeric', nullable: true, comparators: [scalar, between] },
  {
    key: 'status',
    label: 'Status',
    type: 'set',
    nullable: true,
    comparators: [scalar, { key: 'in', label: 'In', minValues: 1, maxValues: null }],
    options: [
      { value: 'active', label: 'Active' },
      { value: 'on_leave', label: 'On Leave' },
      { value: 0, label: 'Zero' },
    ],
  },
];

function ControlledFilterInput({
  definition,
  initialValue = { comparator: 'equals', value: '' },
}: {
  definition: FilterDefinition;
  initialValue?: FilterDraftState;
}) {
  const [val, setVal] = useState<FilterDraftState | undefined>(initialValue);
  return (
    <div>
      <FilterInput
        definition={definition}
        value={val}
        onChange={(next) => setVal(next ?? undefined)}
      />
      <pre data-testid="draft-json">{JSON.stringify(val ?? null)}</pre>
    </div>
  );
}

describe('metadata driven filter editor & layouts', () => {
  installTableTestHooks();

  beforeEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it.each([
    [0, 'text', 'Alice'],
    [2, 'date', '2026-09-01'],
    [3, 'number', '12.5'],
  ] as const)('edits %s with native %s controls', (index, type, value) => {
    const { container } = render(<ControlledFilterInput definition={definitions[index]} />);
    const input = container.querySelector(`input[type="${type}"]`) as HTMLInputElement;
    fireEvent.change(input, { target: { value } });
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!).value).toBe(value);
  });

  it('uses only supplied comparators and resets incompatible value shapes', () => {
    const { container } = render(
      <ControlledFilterInput
        definition={definitions[3]}
        initialValue={{ comparator: 'equals', value: '12' }}
      />,
    );

    const comparatorSelect = container.querySelector('select[aria-label="Filter comparator"]') as HTMLSelectElement;
    expect(Array.from(comparatorSelect.options).map((o) => o.text)).toEqual(['Equals', 'Between']);

    fireEvent.change(comparatorSelect, { target: { value: 'between' } });
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!)).toEqual({
      comparator: 'between',
      value: ['', ''],
    });
    expect(container.querySelectorAll('input[type="number"]')).toHaveLength(2);

    fireEvent.change(screen.getByLabelText('Filter value 1'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Filter value 2'), { target: { value: '20' } });
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!).value).toEqual(['10', '20']);

    fireEvent.change(comparatorSelect, { target: { value: 'equals' } });
    expect(container.querySelectorAll('input[type="number"]')).toHaveLength(1);
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!).value).toBe('');
  });

  it('renders two date controls for between', () => {
    const { container } = render(
      <ControlledFilterInput
        definition={definitions[2]}
        initialValue={{ comparator: 'between', value: ['2026-09-01', '2026-09-02'] }}
      />,
    );

    expect(container.querySelectorAll('input[type="date"]')).toHaveLength(2);
    expect((screen.getByLabelText('Filter value 2') as HTMLInputElement).value).toBe('2026-09-02');
  });

  it('preserves false as a boolean value', () => {
    const { container } = render(<ControlledFilterInput definition={definitions[1]} />);
    const select = container.querySelector('select[aria-label="Filter value"]') as HTMLSelectElement;

    fireEvent.change(select, { target: { value: 'false' } });
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!).value).toBe(false);

    fireEvent.change(select, { target: { value: 'true' } });
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!).value).toBe(true);
  });

  it('uses one boolean value select without a comparator select', () => {
    const definition: FilterDefinition = {
      ...definitions[1],
      comparators: [scalar, { ...scalar, key: 'not_equals', label: 'Not Equals' }],
    };

    const { container } = render(<ControlledFilterInput definition={definition} />);
    expect(container.querySelector('select[aria-label="Filter comparator"]')).toBeNull();

    const select = container.querySelector('select[aria-label="Filter value"]') as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.text)).toEqual([
      'Yes',
      'No',
      'Is null',
      'Is not null',
    ]);

    fireEvent.change(select, { target: { value: 'null' } });
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!)).toEqual({
      comparator: 'equals',
      value: null,
      active: true,
    });

    fireEvent.change(select, { target: { value: 'not_null' } });
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!)).toEqual({
      comparator: 'not_equals',
      value: null,
      active: true,
    });
  });

  it('selects single and multiple set options with typed keys', () => {
    const { container } = render(<ControlledFilterInput definition={definitions[4]} />);
    const valueSelect = container.querySelector('select[aria-label="Filter value"]') as HTMLSelectElement;
    fireEvent.change(valueSelect, { target: { value: '2' } });
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!).value).toBe(0);

    const comparatorSelect = container.querySelector('select[aria-label="Filter comparator"]') as HTMLSelectElement;
    fireEvent.change(comparatorSelect, { target: { value: 'in' } });

    const valuesSelect = container.querySelector('select[aria-label="Filter values"]') as HTMLSelectElement;
    Array.from(valuesSelect.options).forEach((opt) => {
      opt.selected = opt.value === '0' || opt.value === '1';
    });
    fireEvent.change(valuesSelect);
    expect(JSON.parse(screen.getByTestId('draft-json').textContent!).value).toEqual(['active', 'on_leave']);
  });

  it.each(definitions.filter((d) => d.type !== 'boolean'))(
    'supports explicit null for $type',
    (definition) => {
      const { container } = render(<ControlledFilterInput definition={definition} />);
      const nullCheckbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      fireEvent.click(nullCheckbox);
      expect(JSON.parse(screen.getByTestId('draft-json').textContent!)).toEqual({
        comparator: 'equals',
        value: null,
        active: true,
      });
      expect(container.querySelector('[aria-label="Filter value"]')).toBeNull();

      fireEvent.click(nullCheckbox);
      expect(JSON.parse(screen.getByTestId('draft-json').textContent!).value).toBe('');
    },
  );

  it.each([
    [3, 'between', ['1', '']],
    [3, 'between', ['2', '1']],
    [3, 'equals', 'NaN'],
    [3, 'equals', '0x10'],
    [2, 'equals', '2026-02-30'],
    [2, 'between', ['2026-09-01']],
    [4, 'in', []],
    [4, 'in', ['unknown']],
    [1, 'equals', 'false'],
    [0, 'unknown', 'Alice'],
    [3, 'between', [null, 2]],
  ] as const)('blocks invalid draft %j %s %j', (index, comparator, value) => {
    expect(
      isValidFilter(definitions[index], {
        comparator,
        value: Array.isArray(value) ? [...value] : value,
      } as FilterDraftState),
    ).toBe(false);
  });

  it.each([
    ['panel', TableFilterPanel],
    ['drawer', TableFilterDrawer],
  ] as const)(
    '%s layout applies edits, removes, clears and reconciles authoritative state',
    (_label, Component) => {
      const onClear = vi.fn();
      const table = {
        name: 'people',
        filters: definitions,
        state: { filters: [{ key: 'enabled', comparator: 'equals', value: false }] },
      };

      const { container, rerender } = render(
        <Component
          open={true}
          teleport={false}
          table={table}
          onClear={onClear}
        />,
      );

      expect(screen.getByLabelText('Active filters')).toHaveTextContent('Enabled Equals No');

      const scoreField = container.querySelector('[data-filter-key="score"]') as HTMLElement;
      const scoreComparator = scoreField.querySelector('select[aria-label="Filter comparator"]') as HTMLSelectElement;
      fireEvent.change(scoreComparator, { target: { value: 'between' } });
      fireEvent.change(scoreField.querySelector('input[aria-label="Filter value 1"]')!, {
        target: { value: '1' },
      });

      let applyBtn = screen.getByRole('button', { name: 'Apply Filters' });
      expect(applyBtn).toBeDisabled();
      fireEvent.click(applyBtn);
      expect(router.visit).not.toHaveBeenCalled();

      fireEvent.change(scoreField.querySelector('input[aria-label="Filter value 2"]')!, {
        target: { value: '20' },
      });
      applyBtn = screen.getByRole('button', { name: 'Apply Filters' });
      expect(applyBtn).not.toBeDisabled();
      fireEvent.click(applyBtn);

      let url = new URL(String(vi.mocked(router.visit).mock.calls[0][0]), window.location.origin);
      expect(JSON.parse(url.searchParams.get('people[filters]')!)).toEqual([
        { key: 'enabled', comparator: 'equals', value: false },
        { key: 'score', comparator: 'between', value: ['1', '20'] },
      ]);

      rerender(<Component open={false} teleport={false} table={table} onClear={onClear} />);
      rerender(
        <Component
          open={true}
          teleport={false}
          table={{
            ...table,
            state: { filters: [{ key: 'enabled', comparator: 'equals', value: true }] },
          }}
          onClear={onClear}
        />,
      );

      expect(screen.getByLabelText('Active filters')).toHaveTextContent('Yes');

      fireEvent.click(screen.getByRole('button', { name: /^Edit Enabled/ }));
      const enabledField = container.querySelector('[data-filter-key="enabled"]') as HTMLElement;
      expect(enabledField.contains(document.activeElement)).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: /^Remove Enabled/ }));
      url = new URL(String(vi.mocked(router.visit).mock.calls.at(-1)![0]), window.location.origin);
      expect(url.searchParams.has('people[filters]')).toBe(false);

      fireEvent.click(screen.getByRole('button', { name: 'Reset All' }));
      expect(onClear).toHaveBeenCalled();
    },
  );

  it('opens header dropdowns, displays set labels, applies, edits and clears', () => {
    vi.useFakeTimers();
    const onClear = vi.fn();

    render(
      <TableFilterHeader
        open={true}
        onClear={onClear}
        table={{
          name: 'people',
          filters: definitions,
          state: { filters: [{ key: 'status', comparator: 'in', value: ['active', 'on_leave'] }] },
        }}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Filter by Status' });
    expect(trigger).toHaveTextContent('Active, On Leave');

    fireEvent.click(trigger);

    const select = document.body.querySelector('select[aria-label="Filter values"]') as HTMLSelectElement;
    expect(select).not.toBeNull();
    expect(select.multiple).toBe(true);
    for (const option of Array.from(select.options)) {
      option.selected = option.value === '2';
    }
    fireEvent.change(select);

    act(() => {
      vi.advanceTimersByTime(450);
    });

    expect(router.visit).toHaveBeenCalledTimes(1);
    expect(vi.mocked(router.visit).mock.calls[0][1]).toMatchObject({
      replace: false,
      preserveState: true,
    });
    const url = new URL(String(vi.mocked(router.visit).mock.calls[0][0]), window.location.origin);
    expect(JSON.parse(url.searchParams.get('people[filters]')!)).toEqual([
      { key: 'status', comparator: 'in', value: [0] },
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('does not auto-submit an incomplete range from a header dropdown', () => {
    vi.useFakeTimers();
    render(
      <TableFilterHeader
        open={true}
        table={{ filters: definitions, state: { filters: [] } }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filter by Score' }));
    const comparator = document.body.querySelector('select[aria-label="Filter comparator"]') as HTMLSelectElement;
    fireEvent.change(comparator, { target: { value: 'between' } });

    const input = document.body.querySelector('input[aria-label="Filter value 1"]') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '10' } });

    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('preserves sorting search and other tables, resets pagination, and restores server state after navigation', () => {
    window.history.replaceState(
      {},
      '',
      '/?people[page]=4&people[cursor]=old&people[sort]=name&people[search]=Alice&other[page]=7&other[filters]=%5B%5D',
    );

    const { result, rerender } = renderHook(
      ({ stateFilters }: { stateFilters: { key: string; comparator: string; value: boolean }[] }) =>
        useTableFilters({
          name: 'people',
          filters: definitions,
          state: { filters: stateFilters },
        }),
      {
        initialProps: {
          stateFilters: [{ key: 'enabled', comparator: 'equals', value: false }],
        },
      },
    );

    act(() => {
      result.current.initDraft();
      result.current.applyFilters();
    });

    const url = new URL(String(vi.mocked(router.visit).mock.calls[0][0]), window.location.origin);
    expect(url.searchParams.has('people[page]')).toBe(false);
    expect(url.searchParams.has('people[cursor]')).toBe(false);
    expect(url.searchParams.get('people[sort]')).toBe('name');
    expect(url.searchParams.get('people[search]')).toBe('Alice');
    expect(url.searchParams.get('other[page]')).toBe('7');
    expect(url.searchParams.get('other[filters]')).toBe('[]');

    rerender({ stateFilters: [{ key: 'enabled', comparator: 'equals', value: true }] });
    act(() => {
      result.current.initDraft();
    });
    expect(result.current.draftFilters.enabled.value).toBe(true);
  });

  it('does not resurrect repeated conditions when their filter is removed', () => {
    const { result } = renderHook(() =>
      useTableFilters(
        {
          filters: definitions,
          state: {
            filters: [
              { key: 'score', comparator: 'equals', value: 10 },
              { key: 'score', comparator: 'equals', value: 20 },
            ],
          },
        },
        { autoVisit: false },
      ),
    );

    act(() => {
      result.current.initDraft();
      result.current.editFilter(1);
    });
    expect(result.current.draftFilters.score.value).toBe(20);
    expect(result.current.extraConditions[0].value).toBe(10);

    act(() => {
      result.current.editFilter(0);
    });
    expect(result.current.draftFilters.score.value).toBe(10);
    expect(result.current.extraConditions[0].value).toBe(20);

    let applied: ActiveFilterState[] = [];
    act(() => {
      applied = result.current.applyFilters({});
    });
    expect(applied).toEqual([]);
  });

  it('reconciles open editors with server state after browser navigation even with unsaved changes', () => {
    const table = {
      filters: definitions,
      state: { filters: [{ key: 'score', comparator: 'equals', value: 10 }] },
    };

    const { rerender } = render(<TableFilterPanel open={true} table={table} />);
    const input = screen.getByRole('spinbutton') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '15' } });
    expect(input.value).toBe('15');

    rerender(
      <TableFilterPanel
        open={true}
        table={{ ...table, state: { filters: [{ key: 'score', comparator: 'equals', value: 20 }] } }}
      />,
    );
    expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('20');
  });

  it('keeps keyboard focus in the drawer and restores it on close', () => {
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();

    const onOpenChange = vi.fn();
    const { rerender } = render(
      <TableFilterDrawer
        open={true}
        teleport={false}
        filters={definitions}
        onOpenChange={onOpenChange}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(document.activeElement).toBe(dialog);

    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(document.activeElement?.textContent?.trim()).toBe('Apply Filters');

    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close filters drawer');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(
      <TableFilterDrawer
        open={false}
        teleport={false}
        filters={definitions}
        onOpenChange={onOpenChange}
      />,
    );
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});
