import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  useScreenSize,
  setScreenSize,
  resetScreenSize,
  defaultBreakpoints,
} from '../../src/hooks/useScreenSize';

describe('useScreenSize hook', () => {
  beforeEach(() => {
    resetScreenSize();
  });

  afterEach(() => {
    resetScreenSize();
  });

  it('provides default dimensions and default breakpoints', () => {
    const { result, unmount } = renderHook(() => useScreenSize());

    expect(result.current.width).toBe(window.innerWidth);
    expect(result.current.height).toBe(window.innerHeight);
    expect(defaultBreakpoints.sm).toBe(640);
    expect(defaultBreakpoints.md).toBe(768);
    expect(defaultBreakpoints.lg).toBe(1024);
    expect(defaultBreakpoints.xl).toBe(1280);
    expect(defaultBreakpoints['2xl']).toBe(1536);

    unmount();
  });

  it('updates reactively when screen size changes via setScreenSize', () => {
    const { result, unmount } = renderHook(() => useScreenSize());

    act(() => setScreenSize(500, 800));
    expect(result.current.width).toBe(500);
    expect(result.current.height).toBe(800);
    expect(result.current.isMobile).toBe(true);
    expect(result.current.isTablet).toBe(false);
    expect(result.current.isDesktop).toBe(false);
    expect(result.current.isLargeScreen).toBe(false);
    expect(result.current.isSmallScreen).toBe(true);

    act(() => setScreenSize(800, 900));
    expect(result.current.width).toBe(800);
    expect(result.current.isMobile).toBe(false);
    expect(result.current.isTablet).toBe(true);
    expect(result.current.isDesktop).toBe(false);
    expect(result.current.isLargeScreen).toBe(false);

    act(() => setScreenSize(1200, 900));
    expect(result.current.width).toBe(1200);
    expect(result.current.isMobile).toBe(false);
    expect(result.current.isTablet).toBe(false);
    expect(result.current.isDesktop).toBe(true);
    expect(result.current.isLargeScreen).toBe(true);
    expect(result.current.isSmallScreen).toBe(false);

    unmount();
  });

  it('handles window resize events properly', () => {
    const { result, unmount } = renderHook(() => useScreenSize());

    act(() => {
      window.innerWidth = 480;
      window.innerHeight = 800;
      window.dispatchEvent(new Event('resize'));
    });

    expect(result.current.width).toBe(480);
    expect(result.current.isMobile).toBe(true);

    act(() => {
      window.innerWidth = 1440;
      window.dispatchEvent(new Event('resize'));
    });

    expect(result.current.width).toBe(1440);
    expect(result.current.isDesktop).toBe(true);
    expect(result.current.isXl).toBe(true);

    unmount();
  });

  it('supports custom largeScreenBreakpoint options as number or key', () => {
    setScreenSize(900);

    const defaultScreen = renderHook(() => useScreenSize());
    expect(defaultScreen.result.current.isLargeScreen).toBe(false);
    defaultScreen.unmount();

    const mdScreen = renderHook(() => useScreenSize({ largeScreenBreakpoint: 'md' }));
    expect(mdScreen.result.current.isLargeScreen).toBe(true);
    mdScreen.unmount();

    const numericScreen = renderHook(() => useScreenSize({ largeScreenBreakpoint: 850 }));
    expect(numericScreen.result.current.isLargeScreen).toBe(true);
    numericScreen.unmount();
  });

  it('supports breakpoint comparison helper functions', () => {
    setScreenSize(1024);
    const { result, unmount } = renderHook(() => useScreenSize());

    expect(result.current.greaterOrEqual('lg')).toBe(true);
    expect(result.current.greaterOrEqual('xl')).toBe(false);
    expect(result.current.greaterOrEqual(1024)).toBe(true);
    expect(result.current.greaterOrEqual(1025)).toBe(false);

    expect(result.current.smaller('xl')).toBe(true);
    expect(result.current.smaller('lg')).toBe(false);

    expect(result.current.between('md', 'xl')).toBe(true);
    expect(result.current.between('sm', 'md')).toBe(false);

    unmount();
  });
});
