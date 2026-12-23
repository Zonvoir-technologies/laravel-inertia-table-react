import { useCallback, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import CommonButton from './CommonButton';
import CommonIcon from './CommonIcon';
import { useTableConfiguration, useTableDarkMode } from '../../config/tableConfig';

export interface CommonAlertProps {
  open: boolean;
  title?: string;
  message?: string;
  buttonLabel?: string;
  icon?: string;
  onOpenChange?: (value: boolean) => void;
  onClose?: () => void;
  children?: ReactNode;
}

export default function CommonAlert({
  open,
  title = 'Done',
  message = '',
  buttonLabel = 'OK',
  icon = 'heroicons:check-circle',
  onOpenChange,
  onClose,
  children,
}: CommonAlertProps) {
  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);

  const close = useCallback((): void => {
    onOpenChange?.(false);
    onClose?.();
  }, [onClose, onOpenChange]);

  useEffect(() => {
    const onKeydown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && open) {
        close();
      }
    };

    document.addEventListener('keydown', onKeydown);
    return () => document.removeEventListener('keydown', onKeydown);
  }, [close, open]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className={[
        'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4',
        isDark ? 'dark' : '',
      ].filter(Boolean).join(' ')}
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          close();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-transparent bg-white p-6 shadow-lg dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <CommonIcon
            icon={icon}
            className="mt-0.5 size-6 shrink-0 text-green-600 dark:text-green-400"
          />

          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            {message ? (
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                {message}
              </p>
            ) : null}
            {children}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <CommonButton
            type="button"
            color="slate"
            onClick={close}
          >
            {buttonLabel}
          </CommonButton>
        </div>
      </div>
    </div>,
    document.body
  );
}
