import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useFloatingPosition, type FloatingPositionContext, type FloatingPositionStyle } from '../../hooks/useFloatingPosition';
import { useScrollContainerLock } from '../../hooks/useScrollContainerLock';
import { useTableConfiguration, useTableDarkMode } from '../../config/tableConfig';

interface PopoverElement extends HTMLElement {
  __parentMenu?: HTMLElement;
  __triggerEl?: HTMLElement;
}

export interface CommonDropdownProps {
  align?: 'start' | 'end';
  width?: number;
  offset?: number;
  ariaLabel?: string;
  scrollLockSelector?: string;
  renderTrigger?: (props: { open: boolean; toggle: () => void; close: () => void }) => ReactNode;
  children?: ReactNode | ((props: { close: () => void }) => ReactNode);
}

const viewportPadding = 8;

export default function CommonDropdown({
  align = 'end',
  width = 176,
  offset = 6,
  ariaLabel = 'Open menu',
  scrollLockSelector,
  renderTrigger,
  children,
}: CommonDropdownProps) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);

  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);
  const { lock: lockScrollContainer, unlock: unlockScrollContainer } = useScrollContainerLock(
    triggerRef,
    scrollLockSelector,
  );

  const getMenuStyle = useCallback(
    ({ triggerRect, floatingRect, viewportWidth, viewportHeight }: FloatingPositionContext): FloatingPositionStyle => {
      const spaceLeft: number = triggerRect.left - viewportPadding;
      const spaceTop: number = triggerRect.top - viewportPadding;
      const spaceBottom: number = viewportHeight - triggerRect.bottom - viewportPadding;

      const menuWidth: number = width;
      const menuHeight: number = floatingRect.height;

      let left: number;

      if (align === 'end') {
        const preferredLeft: number = triggerRect.right - menuWidth;

        if (preferredLeft >= viewportPadding && preferredLeft + menuWidth <= viewportWidth - viewportPadding) {
          left = preferredLeft;
        } else if (spaceLeft >= menuWidth) {
          left = triggerRect.right - menuWidth;
        } else {
          left = triggerRect.left;
        }
      } else {
        const preferredLeft: number = triggerRect.left;

        if (preferredLeft + menuWidth <= viewportWidth - viewportPadding) {
          left = preferredLeft;
        } else if (spaceLeft >= menuWidth) {
          left = triggerRect.right - menuWidth;
        } else {
          left = triggerRect.left;
        }
      }

      left = Math.max(
        viewportPadding,
        Math.min(left, viewportWidth - menuWidth - viewportPadding),
      );

      let top: number;

      if (spaceBottom >= menuHeight + offset) {
        top = triggerRect.bottom + offset;
      } else if (spaceTop >= menuHeight + offset) {
        top = triggerRect.top - menuHeight - offset;
      } else if (spaceBottom >= spaceTop) {
        top = triggerRect.bottom + offset;
      } else {
        top = triggerRect.top - menuHeight - offset;
      }

      return {
        position: 'fixed',
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`,
        width: `${menuWidth}px`,
      };
    },
    [align, offset, width],
  );

  const { positionStyle: menuStyle } = useFloatingPosition({
    enabled: open,
    triggerRef,
    floatingRef: menuRef,
    getStyle: getMenuStyle,
    observeSize: true,
  });

  const close = useCallback((): void => {
    setOpen(false);
  }, []);

  const toggle = useCallback((): void => {
    setOpen((prev) => {
      if (!prev && typeof document !== 'undefined') {
        previousFocusRef.current = document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      }
      return !prev;
    });
  }, []);

  useEffect(() => {
    if (!open) {
      unlockScrollContainer();
      return;
    }

    lockScrollContainer();

    const handlePointerDown = (event: PointerEvent): void => {
      const target: EventTarget | null = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }

      const element: Element | null = target instanceof Element ? target : target.parentElement;
      if (element) {
        const popover = element.closest<PopoverElement>(
          '.zonvoir-datepicker-popover, .zonvoir-daterangepicker-popover, [data-floating-popover], [data-zonvoir-popover]',
        );
        if (popover) {
          const parentMenu = popover.__parentMenu;
          if (parentMenu && (parentMenu === menuRef.current || menuRef.current?.contains(parentMenu))) {
            return;
          }
          const triggerEl = popover.__triggerEl;
          if (triggerEl && menuRef.current?.contains(triggerEl)) {
            return;
          }
          if (menuRef.current?.querySelector('.zonvoir-filter-popover, .zonvoir-datepicker, .zonvoir-daterangepicker, [data-filter-key]')) {
            return;
          }
        }
      }

      close();
    };

    const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), a[href], [role^="menuitem"], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
    ) ?? []).filter(item => !item.matches(':disabled') && !item.closest('[aria-disabled="true"], [hidden], [inert]'));
    const trigger = triggerRef.current?.querySelector<HTMLElement>('button, a[href], [tabindex]');
    const firstItem = items()[0];
    if (firstItem && firstItem.tabIndex < 0 && !firstItem.hasAttribute('tabindex')) firstItem.tabIndex = -1;
    firstItem?.focus({ preventScroll: true });

    const handleKeydown = (event: KeyboardEvent): void => {
      if (event.target instanceof HTMLAnchorElement && !event.target.hasAttribute('href') &&
          menuRef.current?.contains(event.target) && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        event.target.click();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key) &&
          menuRef.current?.contains(event.target as Node) &&
          !(event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]'))) {
        const choices = items();
        if (!choices.length) return;
        event.preventDefault();
        const index = choices.indexOf(document.activeElement as HTMLElement);
        const delta = event.key === 'ArrowUp' ? -1 : 1;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
          : (index + delta + choices.length) % choices.length;
        const nextItem = choices[next];
        if (nextItem.tabIndex < 0 && !nextItem.hasAttribute('tabindex')) nextItem.tabIndex = -1;
        nextItem.focus();
        return;
      }
      if (event.key !== 'Escape') {
        return;
      }

      close();
      const focusTarget =
        previousFocusRef.current
        ?? triggerRef.current?.querySelector<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )
        ?? null;
      previousFocusRef.current = null;
      focusTarget?.focus();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeydown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeydown);
      if (document.activeElement === document.body) trigger?.focus({ preventScroll: true });
      unlockScrollContainer();
    };
  }, [close, lockScrollContainer, open, unlockScrollContainer]);

  return (
    <>
      <span ref={triggerRef} className="inline-flex">
        {renderTrigger ? (
          renderTrigger({ open, toggle, close })
        ) : (
          <button
            type="button"
            aria-label={ariaLabel}
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={(e) => {
              e.stopPropagation();
              toggle();
            }}
          >
            {ariaLabel}
          </button>
        )}
      </span>

      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              className={[
                'zt-dropdown z-[9999] overflow-hidden rounded-lg border py-1 text-left shadow-lg',
                isDark
                  ? ['dark border-slate-700 bg-slate-900 text-slate-100', tableConfig.darkMode.class].filter(Boolean).join(' ')
                  : 'border-slate-200 bg-white text-slate-700',
              ].join(' ')}
              data-dark-mode={isDark ? 'enabled' : 'disabled'}
              data-dark-class={tableConfig.darkMode.class}
              data-dark-attribute={tableConfig.darkMode.attribute}
              style={menuStyle}
              onClick={(e) => e.stopPropagation()}
            >
              {typeof children === 'function' ? children({ close }) : children}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
