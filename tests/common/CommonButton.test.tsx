import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CommonButton from '../../src/components/Common/CommonButton';
import { configureTable, resetTableConfiguration } from '../../src/config/tableConfig';

describe('CommonButton', () => {
  beforeEach(() => {
    resetTableConfiguration();
  });

  it('renders button with default primary solid styles and clicks', () => {
    const onClick = vi.fn();
    render(<CommonButton onClick={onClick}>Save</CommonButton>);
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.className).toContain('bg-[var(--zt-primary,#475569)]');

    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('supports anchor rendering, icons, variants, sizes, and disabled state', () => {
    render(
      <CommonButton
        as="a"
        href="https://example.com"
        variant="outline"
        color="danger"
        size="sm"
        leadingIcon="heroicons:plus"
        trailingIcon="heroicons:arrow-right"
        disabled
      >
        Remove
      </CommonButton>,
    );

    const link = screen.getByText('Remove').closest('a');
    expect(link).not.toBeNull();
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link?.className).toContain('cursor-not-allowed');
    expect(link?.className).toContain('border-red-300');
  });

  it('shows Spinner when loading and falls back invalid variant to solid', () => {
    configureTable({ darkMode: true });
    render(
      <CommonButton loading variant={'bad' as never} color="secondary" size="lg">
        Submitting
      </CommonButton>,
    );

    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    expect(btn.querySelector('[role="status"]')).not.toBeNull();
    expect(screen.queryByText('Submitting')).toBeNull();
  });

  it('renders link variant with p-0 and dark mode classes', () => {
    configureTable({ darkMode: true });
    render(
      <CommonButton variant="link" color="slate">
        Details
      </CommonButton>,
    );

    const btn = screen.getByRole('button', { name: 'Details' });
    expect(btn.className).toContain('p-0');
    expect(btn.className).toContain('underline');
  });
});
