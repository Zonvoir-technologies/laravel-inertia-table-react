import { act, render } from '@testing-library/react';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { useScrollContainerLock, type ScrollContainerLock } from '../../src/hooks/useScrollContainerLock';

const Harness = forwardRef<ScrollContainerLock>(function Harness(_props, ref) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const scrollLock = useScrollContainerLock(triggerRef, '.scroll-lane');

  useImperativeHandle(ref, () => scrollLock, [scrollLock]);

  return (
    <div className="scroll-lane" style={{ overflowY: 'auto', overscrollBehaviorY: 'auto' }}>
      <button ref={triggerRef} type="button">Open</button>
    </div>
  );
});

describe('useScrollContainerLock', () => {
  it('locks only the nearest configured container and restores its styles', () => {
    const ref = { current: null as ScrollContainerLock | null };
    const { container } = render(<Harness ref={ref} />);
    const lane = container.querySelector('.scroll-lane') as HTMLElement;

    act(() => {
      ref.current!.lock();
    });

    expect(lane.style.overflowY).toBe('hidden');
    expect(lane.style.overscrollBehaviorY).toBe('contain');
    expect(lane.style.scrollbarGutter).toBe('stable');

    const wheel = new WheelEvent('wheel', { cancelable: true });
    lane.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);

    act(() => {
      ref.current!.unlock();
    });

    expect(lane.style.overflowY).toBe('auto');
    expect(lane.style.overscrollBehaviorY).toBe('auto');
    expect(lane.style.scrollbarGutter).toBe('');
  });
});
