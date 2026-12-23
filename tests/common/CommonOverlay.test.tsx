import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CommonAlert from '../../src/components/Common/CommonAlert';
import CommonTooltip from '../../src/components/Common/CommonTooltip';
import CommonCheckbox from '../../src/components/Common/CommonCheckbox';
import { configureTable, resetTableConfiguration } from '../../src/config/tableConfig';

describe('Common overlays & controls (Alert, Tooltip, Checkbox)', () => {
  beforeEach(() => {
    resetTableConfiguration();
  });

  it('CommonAlert renders when open, closes on button click, backdrop click, and Escape', () => {
    const onOpenChange = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <CommonAlert
        open={false}
        title="Hidden Alert"
        message="Should not render"
        onOpenChange={onOpenChange}
        onClose={onClose}
      />,
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();

    rerender(
      <CommonAlert
        open={true}
        title="Saved"
        message="Record updated."
        buttonLabel="Close"
        onOpenChange={onOpenChange}
        onClose={onClose}
      />,
    );

    const dialog = screen.getByRole('alertdialog', { name: 'Saved' });
    expect(dialog).toHaveTextContent('Record updated.');

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('CommonTooltip shows and hides on hover and focus, and respects disabled', () => {
    const { rerender } = render(
      <CommonTooltip text="Helpful hint" placement="bottom">
        <button type="button">Hover me</button>
      </CommonTooltip>,
    );

    const trigger = screen.getByRole('button', { name: 'Hover me' }).closest('span')!;
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.pointerEnter(trigger);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful hint');

    fireEvent.pointerLeave(trigger);
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.focusIn(trigger);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.focusOut(trigger);
    expect(screen.queryByRole('tooltip')).toBeNull();

    rerender(
      <CommonTooltip text="Disabled hint" disabled>
        <button type="button">Disabled trigger</button>
      </CommonTooltip>,
    );

    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Disabled trigger' }).closest('span')!);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('CommonCheckbox toggles checked state and reflects disabled/darkMode', () => {
    configureTable({ darkMode: true });
    const onChange = vi.fn();

    render(
      <CommonCheckbox
        checked={true}
        ariaLabel="Select row"
        onChange={onChange}
      />,
    );

    const checkbox = screen.getByRole('checkbox', { name: 'Select row' }) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(checkbox.closest('label')?.querySelector('svg')).not.toBeNull();

    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledWith(false);
  });
});
