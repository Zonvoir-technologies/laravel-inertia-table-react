import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';

export type FloatingPositionStyle = CSSProperties;

export type FloatingPositionContext = {
  triggerRect: DOMRect;
  floatingRect: DOMRect;
  viewportWidth: number;
  viewportHeight: number;
};

export type UseFloatingPositionOptions = {
  enabled: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  floatingRef: RefObject<HTMLElement | null>;
  getStyle: (context: FloatingPositionContext) => FloatingPositionStyle;
  observeSize?: boolean;
};

export type UseFloatingPositionReturn = {
  positionStyle: FloatingPositionStyle;
  updatePosition: () => Promise<void>;
  addPositionListeners: () => void;
  removePositionListeners: () => void;
};

export function useFloatingPosition(options: UseFloatingPositionOptions): UseFloatingPositionReturn {
  const [positionStyle, setPositionStyle] = useState<FloatingPositionStyle>({});

  const frameRef = useRef<number | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const listeningRef = useRef(false);
  const optionsRef = useRef(options);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const cancelPendingFrame = useCallback((): void => {
    if (frameRef.current === null) {
      return;
    }

    cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  }, []);

  const updatePosition = useCallback(async (): Promise<void> => {
    if (!optionsRef.current.enabled) {
      return;
    }

    await Promise.resolve();
    cancelPendingFrame();

    frameRef.current = requestAnimationFrame((): void => {
      frameRef.current = null;

      const { enabled, triggerRef, floatingRef, getStyle } = optionsRef.current;
      const trigger: HTMLElement | null = triggerRef.current;
      const floating: HTMLElement | null = floatingRef.current;

      if (!enabled || !trigger || !floating) {
        return;
      }

      setPositionStyle(
        getStyle({
          triggerRect: trigger.getBoundingClientRect(),
          floatingRect: floating.getBoundingClientRect(),
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        })
      );
    });
  }, [cancelPendingFrame]);

  const handleViewportChange = useCallback((): void => {
    void updatePosition();
  }, [updatePosition]);

  const addPositionListeners = useCallback((): void => {
    if (listeningRef.current || typeof window === 'undefined') {
      return;
    }

    listeningRef.current = true;
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    if (optionsRef.current.observeSize && optionsRef.current.floatingRef.current && typeof ResizeObserver !== 'undefined') {
      resizeObserverRef.current = new ResizeObserver(handleViewportChange);
      resizeObserverRef.current.observe(optionsRef.current.floatingRef.current);
    }
  }, [handleViewportChange]);

  const removePositionListeners = useCallback((): void => {
    if (!listeningRef.current || typeof window === 'undefined') {
      return;
    }

    listeningRef.current = false;
    window.removeEventListener('resize', handleViewportChange);
    window.removeEventListener('scroll', handleViewportChange, true);
    resizeObserverRef.current?.disconnect();
    resizeObserverRef.current = null;
    cancelPendingFrame();
  }, [cancelPendingFrame, handleViewportChange]);

  useEffect(() => {
    if (options.enabled) {
      void updatePosition();
      addPositionListeners();
    } else {
      removePositionListeners();
    }

    return () => {
      removePositionListeners();
    };
  }, [options.enabled, updatePosition, addPositionListeners, removePositionListeners]);

  return {
    positionStyle,
    updatePosition,
    addPositionListeners,
    removePositionListeners,
  };
}
