import { act, render } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useRef, useState } from 'react';
import { useFloatingPopover } from '../src/hooks/useFloatingPopover';

describe('useFloatingPopover hook', () => {
  let triggerEl: HTMLElement;
  let popoverEl: HTMLElement;
  let containerEl: HTMLElement;

  beforeEach(() => {
    triggerEl = document.createElement('button');
    popoverEl = document.createElement('div');
    containerEl = document.createElement('div');
    containerEl.appendChild(triggerEl);
    document.body.appendChild(containerEl);
    document.body.appendChild(popoverEl);

    vi.stubGlobal('innerWidth', 1024);
    vi.stubGlobal('innerHeight', 768);
  });

  afterEach(() => {
    containerEl.remove();
    popoverEl.remove();
    document.documentElement.classList.remove('dark');
    document.body.classList.remove('dark');
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const setupHook = (options: {
    isOpenInitially?: boolean;
    defaultWidth?: number;
    defaultHeight?: number;
    onClose?: () => void;
  } = {}) => {
    let currentResult: ReturnType<typeof useFloatingPopover> | null = null;
    let setOpenFn: (val: boolean) => void = () => {};

    function TestComponent() {
      const [isOpen, setIsOpen] = useState(options.isOpenInitially ?? false);
      setOpenFn = setIsOpen;
      const triggerRef = useRef<HTMLElement | null>(triggerEl);
      const popoverRef = useRef<HTMLElement | null>(popoverEl);
      const containerRef = useRef<HTMLElement | null>(containerEl);

      currentResult = useFloatingPopover({
        triggerRef,
        popoverRef,
        containerRef,
        isOpen,
        defaultWidth: options.defaultWidth,
        defaultHeight: options.defaultHeight,
        onClose: options.onClose,
      });

      return <div />;
    }

    const view = render(<TestComponent />);

    return {
      view,
      getResult: () => currentResult!,
      setOpen: (val: boolean) => act(() => setOpenFn(val)),
    };
  };

  it('initializes with default fixed style and detects window width', () => {
    const { getResult } = setupHook();

    expect(getResult().floatingStyle.position).toBe('fixed');
    expect(getResult().floatingStyle.zIndex).toBe(99999);
    expect(getResult().windowWidth).toBe(1024);
    expect(getResult().isDark).toBe(false);
  });

  it('anchors to the left when there is sufficient space on the right', () => {
    const { getResult } = setupHook({ defaultWidth: 300, defaultHeight: 200 });

    vi.spyOn(triggerEl, 'getBoundingClientRect').mockReturnValue({
      left: 100, right: 250, top: 100, bottom: 140, width: 150, height: 40, x: 100, y: 100, toJSON: () => {},
    });

    act(() => getResult().updatePlacement());

    expect(getResult().floatingStyle.left).toBe('100px');
    expect(getResult().floatingStyle.top).toBe('146px');
  });

  it('flips to anchor to the right of the trigger when space on the right is constrained', () => {
    const { getResult } = setupHook({ defaultWidth: 300, defaultHeight: 200 });

    vi.spyOn(triggerEl, 'getBoundingClientRect').mockReturnValue({
      left: 800, right: 950, top: 100, bottom: 140, width: 150, height: 40, x: 800, y: 100, toJSON: () => {},
    });

    act(() => getResult().updatePlacement());

    expect(getResult().floatingStyle.left).toBe('650px');
  });

  it('flips upwards when vertical space below is insufficient', () => {
    const { getResult } = setupHook({ defaultWidth: 300, defaultHeight: 200 });

    vi.spyOn(triggerEl, 'getBoundingClientRect').mockReturnValue({
      left: 100, right: 250, top: 650, bottom: 690, width: 150, height: 40, x: 100, y: 650, toJSON: () => {},
    });

    act(() => getResult().updatePlacement());

    expect(getResult().floatingStyle.top).toBe('444px');
  });

  it('clamps left position so it never bleeds past the left edge', () => {
    const { getResult } = setupHook({ defaultWidth: 300, defaultHeight: 200 });

    vi.spyOn(triggerEl, 'getBoundingClientRect').mockReturnValue({
      left: 5, right: 155, top: 100, bottom: 140, width: 150, height: 40, x: 5, y: 100, toJSON: () => {},
    });

    act(() => getResult().updatePlacement());

    expect(getResult().floatingStyle.left).toBe('16px');
  });

  it('detects dark mode from document or container', async () => {
    vi.useFakeTimers();
    const { getResult, setOpen } = setupHook();
    expect(getResult().isDark).toBe(false);

    document.documentElement.classList.add('dark');
    setOpen(true);
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    expect(getResult().isDark).toBe(true);

    document.documentElement.classList.remove('dark');
    containerEl.classList.add('dark');
    setOpen(false);
    setOpen(true);
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    expect(getResult().isDark).toBe(true);
  });

  it('handles click outside and triggers onClose callback', () => {
    const onClose = vi.fn();
    setupHook({ isOpenInitially: true, onClose });

    containerEl.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();

    triggerEl.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();

    popoverEl.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();

    const outsideEl = document.createElement('div');
    document.body.appendChild(outsideEl);
    outsideEl.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));

    expect(onClose).toHaveBeenCalledTimes(1);
    outsideEl.remove();
  });

  it('attaches and removes window listeners when isOpen changes', () => {
    const addEventSpy = vi.spyOn(window, 'addEventListener');
    const removeEventSpy = vi.spyOn(window, 'removeEventListener');

    const { setOpen } = setupHook();

    setOpen(true);

    expect(addEventSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(addEventSpy).toHaveBeenCalledWith('scroll', expect.any(Function), true);

    setOpen(false);

    expect(removeEventSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(removeEventSpy).toHaveBeenCalledWith('scroll', expect.any(Function), true);
  });

  it('sets parent overflow to visible in ensureParentOverflow for known dropdown classes', () => {
    const parent = document.createElement('div');
    parent.classList.add('zonvoir-filter-popover');
    parent.style.overflow = 'hidden';

    parent.appendChild(containerEl);
    document.body.appendChild(parent);

    const { getResult } = setupHook();
    act(() => getResult().ensureParentOverflow());

    expect(parent.style.overflow).toBe('visible');
    parent.remove();
  });
});
