import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Switch from '../src/components/Switch';
import { resetTableConfiguration } from '../src/config/tableConfig';

describe('Switch', () => {
  beforeEach(() => {
    resetTableConfiguration();
  });

  it('renders unchecked switch and calls onChange with toggled state', () => {
    let latest: boolean | null = null;
    render(
      <Switch
        checked={false}
        ariaLabel="Enable alerts"
        onChange={(next) => {
          latest = next;
        }}
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Enable alerts' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveAttribute('data-state', 'unchecked');

    fireEvent.click(toggle);
    expect(latest).toBe(true);
  });

  it('supports sizes, color aliases, checked state, and disabled', () => {
    render(
      <Switch
        checked={true}
        size="lg"
        color="danger"
        disabled
        ariaLabel="Danger switch"
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Danger switch' });
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAttribute('data-state', 'checked');
    expect(toggle.className).toContain('h-8 w-14');
    expect(toggle.className).toContain('bg-red-500');
  });
});
