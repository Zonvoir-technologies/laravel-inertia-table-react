import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useScrollContainerLock } from './useScrollContainerLock';

export interface UseFloatingPopoverOptions {
  triggerRef: RefObject<HTMLElement | null>;
  popoverRef: RefObject<HTMLElement | null>;
  containerRef?: RefObject<HTMLElement | null>;
  isOpen: boolean;
  defaultWidth?: number;
  defaultHeight?: number;
  scrollLockSelector?: string;
  onClose?: () => void;
}

interface ExtendedPopoverElement extends HTMLElement {
  __triggerEl?: HTMLElement;
  __parentMenu?: Element;
}

export function useFloatingPopover({
  triggerRef,
  popoverRef,
  containerRef,
  isOpen,
  defaultWidth = 280,
  defaultHeight = 330,
  scrollLockSelector,
  onClose,
}: UseFloatingPopoverOptions) {
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1024,
  );
  const [isDark, setIsDark] = useState(false);
  const [floatingStyle, setFloatingStyle] = useState<CSSProperties>({
    position: 'fixed',
    top: '0px',
    left: '0px',
    zIndex: 99999,
  });

  const isOpenRef = useRef(isOpen);
  const onCloseRef = useRef(onClose);
  const originalOverflowMapRef = useRef<Map<HTMLElement, string>>(new Map());
  const positionListenersAttachedRef = useRef(false);
  const { lock: lockScrollContainer, unlock: unlockScrollContainer } = useScrollContainerLock(
    triggerRef,
    scrollLockSelector,
  );

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const computeIsDark = useCallback((): boolean => {
    if (typeof document === 'undefined') return false;
    return Boolean(
      containerRef?.current?.closest('.dark') ||
      triggerRef.current?.closest('.dark') ||
      containerRef?.current?.closest('[data-dark-mode="enabled"]') ||
      triggerRef.current?.closest('[data-dark-mode="enabled"]') ||
      document.documentElement.classList.contains('dark') ||
      document.body.classList.contains('dark') ||
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      document.documentElement.getAttribute('data-mode') === 'dark' ||
      document.body.getAttribute('data-theme') === 'dark' ||
      document.body.getAttribute('data-mode') === 'dark',
    );
  }, [containerRef, triggerRef]);

  const ensureParentOverflow = useCallback(() => {
    const startEl = containerRef?.current || triggerRef.current;
    if (!startEl) return;
    let el: HTMLElement | null = startEl.parentElement;
    while (el && el !== document.body) {
      if (el.classList.contains('zt-dropdown') || el.classList.contains('zonvoir-filter-popover')) {
        if (!originalOverflowMapRef.current.has(el)) {
          originalOverflowMapRef.current.set(el, el.style.overflow);
        }
        el.style.setProperty('overflow', 'visible');
      }
      el = el.parentElement;
    }
  }, [containerRef, triggerRef]);

  const restoreParentOverflow = useCallback(() => {
    originalOverflowMapRef.current.forEach((originalOverflow, el) => {
      el.style.setProperty('overflow', originalOverflow);
    });
    originalOverflowMapRef.current.clear();
  }, []);

  const updatePlacement = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const popoverEl = popoverRef.current;

    const width = popoverEl?.offsetWidth || defaultWidth;
    const height = popoverEl?.offsetHeight || defaultHeight;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = triggerRect.left;

    if (left + width > viewportWidth - 16) {
      left = triggerRect.right - width;
    }

    if (left < 16) {
      left = Math.max(16, Math.min(triggerRect.left, viewportWidth - width - 16));
    }

    const spaceBelow = viewportHeight - triggerRect.bottom;
    const spaceAbove = triggerRect.top;
    let top = triggerRect.bottom + 6;

    if (spaceBelow < height && spaceAbove > spaceBelow) {
      top = Math.max(16, triggerRect.top - height - 6);
    }

    setFloatingStyle({
      position: 'fixed',
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      zIndex: 99999,
      maxWidth: 'calc(100vw - 32px)',
    });
  }, [defaultHeight, defaultWidth, popoverRef, triggerRef]);

  const handlePositionUpdate = useCallback(() => {
    if (typeof window !== 'undefined') {
      setWindowWidth(window.innerWidth);
    }
    if (isOpenRef.current) {
      updatePlacement();
    }
  }, [updatePlacement]);

  const addPositionListeners = useCallback(() => {
    if (positionListenersAttachedRef.current || typeof window === 'undefined') return;
    positionListenersAttachedRef.current = true;
    window.addEventListener('resize', handlePositionUpdate);
    window.addEventListener('scroll', handlePositionUpdate, true);
  }, [handlePositionUpdate]);

  const removePositionListeners = useCallback(() => {
    if (!positionListenersAttachedRef.current || typeof window === 'undefined') return;
    positionListenersAttachedRef.current = false;
    window.removeEventListener('resize', handlePositionUpdate);
    window.removeEventListener('scroll', handlePositionUpdate, true);
  }, [handlePositionUpdate]);

  const updateParentLinks = useCallback(() => {
    if (popoverRef.current && triggerRef.current) {
      const el = popoverRef.current as ExtendedPopoverElement;
      el.__triggerEl = triggerRef.current;
      const parentMenu = triggerRef.current.closest('.zt-dropdown');
      if (parentMenu) {
        el.__parentMenu = parentMenu;
      }
    }
  }, [popoverRef, triggerRef]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent | PointerEvent) => {
      if (!isOpenRef.current) return;
      const target = event.target as Node | null;
      if (!target) return;
      if (
        containerRef?.current?.contains(target) ||
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      onCloseRef.current?.();
    };

    document.addEventListener('pointerdown', handleDocumentClick, true);
    return () => {
      document.removeEventListener('pointerdown', handleDocumentClick, true);
    };
  }, [containerRef, popoverRef, triggerRef]);

  useEffect(() => {
    if (isOpen) {
      lockScrollContainer();
      const initTimer = setTimeout(() => {
        if (typeof window !== 'undefined') {
          setWindowWidth(window.innerWidth);
        }
        setIsDark(computeIsDark());
        ensureParentOverflow();
        updatePlacement();
        updateParentLinks();
      }, 0);
      addPositionListeners();
      return () => {
        clearTimeout(initTimer);
      };
    } else {
      unlockScrollContainer();
      restoreParentOverflow();
      removePositionListeners();
    }
  }, [
    isOpen,
    lockScrollContainer,
    unlockScrollContainer,
    computeIsDark,
    ensureParentOverflow,
    updatePlacement,
    updateParentLinks,
    addPositionListeners,
    restoreParentOverflow,
    removePositionListeners,
  ]);

  useEffect(() => {
    return () => {
      restoreParentOverflow();
      unlockScrollContainer();
      removePositionListeners();
    };
  }, [restoreParentOverflow, unlockScrollContainer, removePositionListeners]);

  return {
    windowWidth,
    floatingStyle,
    isDark,
    updatePlacement,
    addPositionListeners,
    removePositionListeners,
    ensureParentOverflow,
    restoreParentOverflow,
  };
}
