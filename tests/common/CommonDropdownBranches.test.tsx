import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CommonDropdown from '../../src/components/Common/CommonDropdown';
import { configureTable, resetTableConfiguration } from '../../src/config/tableConfig';

describe('CommonDropdown branches', () => {
  beforeEach(() => {
    resetTableConfiguration();
  });

  it('opens and closes with default trigger and closes via render prop, Escape, and outside pointerdown', () => {
    render(
      <div>
        <div data-testid="outside">Outside</div>
        <CommonDropdown ariaLabel="Actions menu">
          {({ close }) => (
            <button type="button" onClick={close}>
              Close item
            </button>
          )}
        </CommonDropdown>
      </div>,
    );

    const triggerBtn = screen.getByRole('button', { name: 'Actions menu' });
    expect(triggerBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(triggerBtn);
    expect(triggerBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close item' }));
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(triggerBtn);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(triggerBtn);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByTestId('outside'));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps menu open when clicking inside linked datepicker/floating popover or when containing filter popover', () => {
    configureTable({ darkMode: { enabled: true, class: 'my-dark', attribute: 'data-theme' } });

    render(
      <CommonDropdown ariaLabel="Filter menu">
        <div className="zonvoir-filter-popover" data-filter-key="status">
          <span data-testid="menu-inner">Inside filter</span>
        </div>
      </CommonDropdown>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filter menu' }));
    const menu = screen.getByRole('menu');
    expect(menu).toHaveAttribute('data-dark-mode', 'enabled');
    expect(menu).toHaveAttribute('data-dark-class', 'my-dark');

    const floatingPopover = document.createElement('div');
    floatingPopover.className = 'zonvoir-datepicker-popover';
    const insideChild = document.createElement('button');
    floatingPopover.appendChild(insideChild);
    document.body.appendChild(floatingPopover);

    fireEvent.pointerDown(insideChild);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    document.body.removeChild(floatingPopover);
  });
});
