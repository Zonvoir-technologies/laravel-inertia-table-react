import { act, render } from '@testing-library/react';
import { useRef, useState } from 'react';
import { useFloatingPosition } from '../../src/hooks/useFloatingPosition';

describe('useFloatingPosition', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback): number => {
      return window.setTimeout(() => callback(performance.now()), 0);
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number): void => clearTimeout(id));
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserver {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('does not calculate positions while disabled', async () => {
    const getStyle = vi.fn(() => ({ top: '10px', left: '20px' }));
    let api: ReturnType<typeof useFloatingPosition> | null = null;

    function Harness() {
      const triggerRef = useRef<HTMLButtonElement | null>(null);
      const floatingRef = useRef<HTMLDivElement | null>(null);
      api = useFloatingPosition({
        enabled: false,
        triggerRef,
        floatingRef,
        getStyle,
        observeSize: true,
      });
      return (
        <div>
          <button ref={triggerRef}>Trigger</button>
          <div ref={floatingRef}>Menu</div>
        </div>
      );
    }

    render(<Harness />);

    await act(async () => {
      await api!.updatePosition();
      vi.runAllTimers();
    });

    expect(getStyle).not.toHaveBeenCalled();
    expect(api!.positionStyle).toEqual({});
  });

  it('calculates position style from trigger floating and viewport rectangles', async () => {
    const getStyle = vi.fn(() => ({ top: '10px', left: '20px' }));
    let api: ReturnType<typeof useFloatingPosition> | null = null;
    let triggerEl: HTMLButtonElement | null = null;
    let floatingEl: HTMLDivElement | null = null;
    let setEnabledFn: ((val: boolean) => void) | null = null;

    function Harness() {
      const [enabled, setEnabled] = useState(false);
      setEnabledFn = setEnabled;
      const triggerRef = useRef<HTMLButtonElement | null>(null);
      const floatingRef = useRef<HTMLDivElement | null>(null);
      api = useFloatingPosition({
        enabled,
        triggerRef,
        floatingRef,
        getStyle,
        observeSize: true,
      });
      return (
        <div>
          <button ref={(el) => { triggerRef.current = el; triggerEl = el; }}>Trigger</button>
          <div ref={(el) => { floatingRef.current = el; floatingEl = el; }}>Menu</div>
        </div>
      );
    }

    render(<Harness />);

    triggerEl!.getBoundingClientRect = vi.fn(() => ({
      top: 1, right: 2, bottom: 3, left: 4, width: 5, height: 6, x: 4, y: 1, toJSON: () => ({}),
    }));
    floatingEl!.getBoundingClientRect = vi.fn(() => ({
      top: 7, right: 8, bottom: 9, left: 10, width: 11, height: 12, x: 10, y: 7, toJSON: () => ({}),
    }));

    await act(async () => {
      setEnabledFn!(true);
    });
    await act(async () => {
      await api!.updatePosition();
      vi.runAllTimers();
    });

    expect(getStyle).toHaveBeenCalledWith(expect.objectContaining({
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    }));
    expect(api!.positionStyle).toEqual({ top: '10px', left: '20px' });
  });

  it('adds and removes viewport listeners around positioning', () => {
    const addListener = vi.spyOn(window, 'addEventListener');
    const removeListener = vi.spyOn(window, 'removeEventListener');
    let api: ReturnType<typeof useFloatingPosition> | null = null;

    function Harness() {
      const triggerRef = useRef<HTMLButtonElement | null>(null);
      const floatingRef = useRef<HTMLDivElement | null>(null);
      api = useFloatingPosition({
        enabled: false,
        triggerRef,
        floatingRef,
        getStyle: () => ({}),
        observeSize: true,
      });
      return (
        <div>
          <button ref={triggerRef}>Trigger</button>
          <div ref={floatingRef}>Menu</div>
        </div>
      );
    }

    render(<Harness />);

    api!.addPositionListeners();
    api!.addPositionListeners();
    api!.removePositionListeners();

    expect(addListener).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(addListener).toHaveBeenCalledWith('scroll', expect.any(Function), true);
    expect(removeListener).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(removeListener).toHaveBeenCalledWith('scroll', expect.any(Function), true);
  });
});
