import { createRef } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import CommonDateRangePicker, { type CommonDateRangePickerRef } from '../../src/components/Common/CommonDateRangePicker';

describe('CommonDateRangePicker', () => {
  it('selects start and end dates and emits normalized tuple', () => {
    const onChange = vi.fn();
    render(
      <CommonDateRangePicker
        value={['2025-04-02', '2025-04-05']}
        ariaLabel="Date range"
        teleport={false}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole('combobox', { name: 'Date range' });
    expect(trigger).toHaveTextContent('Apr 2, 2025 – Apr 5, 2025');

    fireEvent.click(trigger);
    expect(screen.getByText('Range selected')).toBeInTheDocument();

    // First click sets start date (12), second sets end date (10 -> swapped to [10, 12])
    fireEvent.click(screen.getAllByRole('button', { name: '12' })[0]);
    expect(screen.getByText('Click end date')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: '10' })[0]);
    expect(onChange).toHaveBeenCalledWith(['2025-04-10', '2025-04-12']);
  });

  it('supports presets, clearable, imperative ref, and native start/end inputs', () => {
    const ref = createRef<CommonDateRangePickerRef>();
    const onChange = vi.fn();
    const onPresetSelect = vi.fn();

    render(
      <CommonDateRangePicker
        ref={ref}
        value={['2025-04-01', '2025-04-07']}
        clearable
        presets={[{ label: 'Last Week', value: ['2025-03-20', '2025-03-27'] }]}
        name="created"
        ariaLabelStart="Start"
        ariaLabelEnd="End"
        teleport={false}
        onChange={onChange}
        onPresetSelect={onPresetSelect}
      />,
    );

    act(() => {
      ref.current?.open();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Last Week' }));
    expect(onPresetSelect).toHaveBeenCalledWith({
      label: 'Last Week',
      value: ['2025-03-20', '2025-03-27'],
    });
    expect(onChange).toHaveBeenCalledWith(['2025-03-20', '2025-03-27']);

    fireEvent.click(screen.getByRole('button', { name: 'Clear date range' }));
    expect(onChange).toHaveBeenCalledWith(['', '']);

    const startInput = document.querySelector('input[name="created_start"]') as HTMLInputElement;
    const endInput = document.querySelector('input[name="created_end"]') as HTMLInputElement;
    fireEvent.change(startInput, { target: { value: '2025-04-03' } });
    expect(onChange).toHaveBeenCalledWith(['2025-04-03', '2025-04-07']);

    fireEvent.change(endInput, { target: { value: '2025-04-09' } });
    expect(onChange).toHaveBeenCalledWith(['2025-04-01', '2025-04-09']);

    act(() => {
      ref.current?.close();
    });
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
  });
});
