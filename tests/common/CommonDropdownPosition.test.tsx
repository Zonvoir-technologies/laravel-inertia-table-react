import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CommonDropdown from '../../src/components/Common/CommonDropdown';

describe('CommonDropdown positioning', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 768, configurable: true });
  });

  it('computes fixed coordinates below trigger when spaceBottom is sufficient', async () => {
    render(
      <CommonDropdown align="start" width={200} offset={8} ariaLabel="Start menu">
        <div>Menu content</div>
      </CommonDropdown>,
    );

    const triggerBtn = screen.getByRole('button', { name: 'Start menu' });
    const triggerSpan = triggerBtn.parentElement!;
    vi.spyOn(triggerSpan, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      bottom: 130,
      left: 50,
      right: 150,
      width: 100,
      height: 30,
      x: 50,
      y: 100,
      toJSON: () => ({}),
    });

    fireEvent.click(triggerBtn);
    const menu = screen.getByRole('menu');
    await waitFor(() => {
      expect(menu.style.position).toBe('fixed');
      expect(menu.style.width).toBe('200px');
      expect(menu.style.left).toBe('50px');
      expect(menu.style.top).toBe('138px');
    });
  });

  it('flips menu above trigger when bottom space is insufficient and clamps left within viewport', async () => {
    render(
      <CommonDropdown align="end" width={220} offset={6} ariaLabel="End menu">
        <div>Tall menu</div>
      </CommonDropdown>,
    );

    const triggerBtn = screen.getByRole('button', { name: 'End menu' });
    const triggerSpan = triggerBtn.parentElement!;
    vi.spyOn(triggerSpan, 'getBoundingClientRect').mockReturnValue({
      top: 700,
      bottom: 730,
      left: 5,
      right: 60,
      width: 55,
      height: 30,
      x: 5,
      y: 700,
      toJSON: () => ({}),
    });

    const protoSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'menu') {
        return {
          top: 0,
          bottom: 150,
          left: 0,
          right: 220,
          width: 220,
          height: 150,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        } as DOMRect;
      }
      return {
        top: 700,
        bottom: 730,
        left: 5,
        right: 60,
        width: 55,
        height: 30,
        x: 5,
        y: 700,
        toJSON: () => ({}),
      } as DOMRect;
    });

    fireEvent.click(triggerBtn);
    const menu = screen.getByRole('menu');
    await waitFor(() => {
      expect(menu.style.top).toBe('544px');
      expect(menu.style.left).toBe('8px');
    });
    protoSpy.mockRestore();
  });
});
