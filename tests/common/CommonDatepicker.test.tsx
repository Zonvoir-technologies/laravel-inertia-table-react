import { createRef } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import CommonDatepicker, { type CommonDatepickerRef } from '../../src/components/Common/CommonDatepicker';

describe('CommonDatepicker', () => {
  it('opens calendar dialog, selects a date, and emits ISO string', () => {
    const onChange = vi.fn();
    render(
      <CommonDatepicker
        value="2025-03-10"
        placeholder="Pick date"
        ariaLabel="Start date"
        teleport={false}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveTextContent('Mar 10, 2025');

    fireEvent.click(trigger);
    expect(screen.getByLabelText('Select month')).toHaveValue('2');
    expect(screen.getByLabelText('Select year')).toHaveValue('2025');

    fireEvent.click(screen.getByRole('button', { name: '15' }));
    expect(onChange).toHaveBeenCalledWith('2025-03-15');
  });

  it('supports time selection, presets, week numbers, clearable, and imperative ref', () => {
    const ref = createRef<CommonDatepickerRef>();
    const onChange = vi.fn();
    const onPresetSelect = vi.fn();

    render(
      <CommonDatepicker
        ref={ref}
        value="2025-05-20 14:30"
        enableTime
        time24h={false}
        showWeekNumbers
        clearable
        presets={[{ label: 'New Year', value: '2025-01-01 00:00' }]}
        teleport={false}
        ariaLabel="Meeting time"
        onChange={onChange}
        onPresetSelect={onPresetSelect}
      />,
    );

    act(() => {
      ref.current?.open();
    });
    expect(screen.getByText('#')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Hours'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '45' } });
    expect(onChange).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'PM' }));
    expect(onChange).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'New Year' }));
    expect(onPresetSelect).toHaveBeenCalledWith({ label: 'New Year', value: '2025-01-01 00:00' });
    expect(onChange).toHaveBeenCalledWith('2025-01-01 00:00');

    fireEvent.click(screen.getByRole('button', { name: 'Clear date' }));
    expect(onChange).toHaveBeenLastCalledWith('');

    act(() => {
      ref.current?.open();
    });
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
  });

  it('respects minDate/maxDate constraints and native input sync', () => {
    const onChange = vi.fn();
    render(
      <CommonDatepicker
        value="2025-03-15"
        minDate="2025-03-10"
        maxDate="2025-03-20"
        teleport={false}
        ariaLabel="Bounded date"
        name="bounded"
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('combobox'));
    const disabledDays = screen.getAllByRole('button', { name: '25' });
    expect(disabledDays.some((day) => day.hasAttribute('disabled'))).toBe(true);

    const nativeInput = document.querySelector('input[name="bounded"]') as HTMLInputElement;
    fireEvent.change(nativeInput, { target: { value: '2025-03-18' } });
    expect(onChange).toHaveBeenCalledWith('2025-03-18');
  });
});
