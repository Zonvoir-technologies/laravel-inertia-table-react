import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import CommonButton from './Common/CommonButton';
import { usePageScrollLock } from '../hooks/usePageScrollLock';
import { useTableConfiguration, useTableDarkMode } from '../config/tableConfig';

type DialogResult = 'confirm' | 'cancel';

export interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: string;
  variantColor?: string;
  onOpenChange?: (value: boolean) => void;
  onConfirm?: () => void;
  onCancel?: () => void;
  children?: ReactNode;
}

export default function ConfirmDialog({
  open,
  title = 'Are you absolutely sure?',
  message = '',
  confirmLabel = 'Continue',
  cancelLabel = 'Cancel',
  variantColor,
  onOpenChange,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const { lockPageScroll, unlockPageScroll } = usePageScrollLock();
  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  const close = useCallback(
    (result: DialogResult): void => {
      onOpenChange?.(false);

      if (result === 'confirm') {
        onConfirm?.();
      } else {
        onCancel?.();
      }
    },
    [onCancel, onConfirm, onOpenChange],
  );

  useEffect(() => {
    const onKeydown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && open) {
        close('cancel');
      }
    };

    document.addEventListener('keydown', onKeydown);
    return () => document.removeEventListener('keydown', onKeydown);
  }, [close, open]);

  useEffect(() => {
    if (open) {
      lockPageScroll();
      if (!previousActiveElementRef.current && typeof document !== 'undefined') {
        previousActiveElementRef.current = document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      }
      if (dialogRef.current && typeof document !== 'undefined' && !dialogRef.current.contains(document.activeElement)) {
        const firstFocusable = dialogRef.current.querySelector<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        (firstFocusable ?? dialogRef.current).focus();
      }
    } else {
      unlockPageScroll();
      if (previousActiveElementRef.current) {
        previousActiveElementRef.current.focus();
        previousActiveElementRef.current = null;
      }
    }
    return () => {
      unlockPageScroll();
    };
  }, [lockPageScroll, open, unlockPageScroll]);

  const handleDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Tab' || !dialogRef.current) {
      return;
    }

    const focusable = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className={[
        'zt-confirm-dialog fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4',
        isDark ? 'dark' : '',
      ].filter(Boolean).join(' ')}
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          close('cancel');
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-xl border border-transparent bg-white p-6 shadow-lg dark:border-slate-700 dark:bg-slate-900 focus:outline-none"
        onKeyDown={handleDialogKeyDown}
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </h2>
        {message ? (
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {message}
          </p>
        ) : null}
        {children}

        <div className="mt-6 flex justify-end gap-2">
          <CommonButton
            variant="outline"
            color="slate"
            onClick={() => close('cancel')}
          >
            {cancelLabel}
          </CommonButton>
          <CommonButton
            color={variantColor}
            onClick={() => close('confirm')}
          >
            {confirmLabel}
          </CommonButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
