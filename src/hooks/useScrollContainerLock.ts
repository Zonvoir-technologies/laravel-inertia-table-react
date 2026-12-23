import { useCallback, useEffect, useRef, type RefObject } from 'react';

export type ScrollContainerLock = {
  lock: () => void;
  unlock: () => void;
};

export function useScrollContainerLock(
  triggerRef: RefObject<HTMLElement | null>,
  selector?: string,
): ScrollContainerLock {
  const lockedElementRef = useRef<HTMLElement | null>(null);
  const originalStylesRef = useRef({
    overflowY: '',
    overscrollBehaviorY: '',
    scrollbarGutter: '',
  });
  const selectorRef = useRef(selector);

  useEffect(() => {
    selectorRef.current = selector;
  }, [selector]);

  const preventScroll = useCallback((event: Event): void => {
    event.preventDefault();
  }, []);

  const unlock = useCallback((): void => {
    const lockedElement = lockedElementRef.current;
    if (!lockedElement) return;

    lockedElement.style.overflowY = originalStylesRef.current.overflowY;
    lockedElement.style.overscrollBehaviorY = originalStylesRef.current.overscrollBehaviorY;
    lockedElement.style.scrollbarGutter = originalStylesRef.current.scrollbarGutter;
    lockedElement.removeEventListener('wheel', preventScroll);
    lockedElement.removeEventListener('touchmove', preventScroll);
    lockedElementRef.current = null;
  }, [preventScroll]);

  const lock = useCallback((): void => {
    unlock();

    const targetSelector = selectorRef.current;
    const target = targetSelector ? triggerRef.current?.closest<HTMLElement>(targetSelector) : null;
    if (!target) return;

    lockedElementRef.current = target;
    originalStylesRef.current = {
      overflowY: target.style.overflowY,
      overscrollBehaviorY: target.style.overscrollBehaviorY,
      scrollbarGutter: target.style.scrollbarGutter,
    };

    target.style.scrollbarGutter = 'stable';
    target.style.overscrollBehaviorY = 'contain';
    target.style.overflowY = 'hidden';
    target.addEventListener('wheel', preventScroll, { passive: false });
    target.addEventListener('touchmove', preventScroll, { passive: false });
  }, [preventScroll, triggerRef, unlock]);

  useEffect(() => unlock, [unlock]);

  return { lock, unlock };
}
