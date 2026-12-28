import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

export type ScreenBreakpoint = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export const defaultBreakpoints: Record<ScreenBreakpoint, number> = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
};

export type UseScreenSizeOptions = {
  breakpoints?: Partial<Record<ScreenBreakpoint, number>> & Record<string, number>;
  largeScreenBreakpoint?:
    | ScreenBreakpoint
    | number
    | (() => ScreenBreakpoint | number);
  defaultWidth?: number;
  defaultHeight?: number;
};

export type UseScreenSizeReturn = {
  width: number;
  height: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLargeScreen: boolean;
  isSmallScreen: boolean;
  isSm: boolean;
  isMd: boolean;
  isLg: boolean;
  isXl: boolean;
  is2Xl: boolean;
  greaterOrEqual: (breakpoint: ScreenBreakpoint | number) => boolean;
  smaller: (breakpoint: ScreenBreakpoint | number) => boolean;
  between: (min: ScreenBreakpoint | number, max: ScreenBreakpoint | number) => boolean;
  cleanup: () => void;
};

let sharedDimensions = {
  width: typeof window !== 'undefined' ? window.innerWidth : 1024,
  height: typeof window !== 'undefined' ? window.innerHeight : 768,
};

const listeners = new Set<() => void>();
let sharedListenerCount = 0;

const notifyListeners = (): void => {
  listeners.forEach((listener) => listener());
};

const updateSharedDimensions = (): void => {
  if (typeof window !== 'undefined') {
    const nextWidth = window.innerWidth;
    const nextHeight = window.innerHeight;
    if (nextWidth !== sharedDimensions.width || nextHeight !== sharedDimensions.height) {
      sharedDimensions = { width: nextWidth, height: nextHeight };
      notifyListeners();
    }
  }
};

const setupSharedListener = (): void => {
  if (typeof window === 'undefined') return;
  if (sharedListenerCount === 0) {
    updateSharedDimensions();
    window.addEventListener('resize', updateSharedDimensions, { passive: true });
    window.addEventListener('orientationchange', updateSharedDimensions, { passive: true });
  }
  sharedListenerCount++;
};

const removeSharedListener = (): void => {
  if (typeof window === 'undefined') return;
  sharedListenerCount = Math.max(0, sharedListenerCount - 1);
  if (sharedListenerCount === 0) {
    window.removeEventListener('resize', updateSharedDimensions);
    window.removeEventListener('orientationchange', updateSharedDimensions);
  }
};

const subscribeStore = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const serverSnapshot = { width: 1024, height: 768 };
const getSnapshot = () => sharedDimensions;
const getServerSnapshot = () => serverSnapshot;

/**
 * Manually set the screen size (useful for unit tests or SSR emulation).
 */
export const setScreenSize = (width: number, height = 768): void => {
  sharedDimensions = { width, height };
  if (typeof window !== 'undefined') {
    try {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
      Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
    } catch {
      // In some environments, innerWidth might not be re-definable
    }
  }
  notifyListeners();
};

/**
 * Reset the screen size back to window values or defaults.
 */
export const resetScreenSize = (): void => {
  if (typeof window !== 'undefined') {
    sharedDimensions = { width: window.innerWidth, height: window.innerHeight };
  } else {
    sharedDimensions = { width: 1024, height: 768 };
  }
  notifyListeners();
};

/**
 * Hook that tracks window dimensions and provides responsive breakpoint utilities.
 */
export function useScreenSize(options: UseScreenSizeOptions = {}): UseScreenSizeReturn {
  const { width, height } = useSyncExternalStore(subscribeStore, getSnapshot, getServerSnapshot);

  useEffect(() => {
    setupSharedListener();
    return () => {
      removeSharedListener();
    };
  }, []);

  const mergedBreakpoints = useMemo<Record<string, number>>(
    () => ({
      ...defaultBreakpoints,
      ...(options.breakpoints ?? {}),
    }),
    [options.breakpoints],
  );

  const resolveBreakpointValue = useCallback(
    (bp: ScreenBreakpoint | number): number => {
      if (typeof bp === 'number') {
        return bp;
      }
      return mergedBreakpoints[bp] ?? defaultBreakpoints[bp as ScreenBreakpoint] ?? 0;
    },
    [mergedBreakpoints],
  );

  const rawLargeThreshold =
    typeof options.largeScreenBreakpoint === 'function'
      ? options.largeScreenBreakpoint()
      : options.largeScreenBreakpoint;

  const largeThreshold =
    rawLargeThreshold !== undefined && rawLargeThreshold !== null
      ? resolveBreakpointValue(rawLargeThreshold)
      : (mergedBreakpoints.lg ?? 1024);

  const isLargeScreen = width >= largeThreshold;
  const isSmallScreen = width < largeThreshold;

  const isSm = width >= (mergedBreakpoints.sm ?? 640);
  const isMd = width >= (mergedBreakpoints.md ?? 768);
  const isLg = width >= (mergedBreakpoints.lg ?? 1024);
  const isXl = width >= (mergedBreakpoints.xl ?? 1280);
  const is2Xl = width >= (mergedBreakpoints['2xl'] ?? 1536);

  const isMobile = width < (mergedBreakpoints.md ?? 768);
  const isTablet = width >= (mergedBreakpoints.md ?? 768) && width < (mergedBreakpoints.lg ?? 1024);
  const isDesktop = width >= (mergedBreakpoints.lg ?? 1024);

  const greaterOrEqual = useCallback(
    (bp: ScreenBreakpoint | number): boolean => width >= resolveBreakpointValue(bp),
    [width, resolveBreakpointValue],
  );

  const smaller = useCallback(
    (bp: ScreenBreakpoint | number): boolean => width < resolveBreakpointValue(bp),
    [width, resolveBreakpointValue],
  );

  const between = useCallback(
    (min: ScreenBreakpoint | number, max: ScreenBreakpoint | number): boolean =>
      width >= resolveBreakpointValue(min) && width < resolveBreakpointValue(max),
    [width, resolveBreakpointValue],
  );

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    isLargeScreen,
    isSmallScreen,
    isSm,
    isMd,
    isLg,
    isXl,
    is2Xl,
    greaterOrEqual,
    smaller,
    between,
    cleanup: removeSharedListener,
  };
}
