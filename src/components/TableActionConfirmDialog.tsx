import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react';
import type { TableAction } from '../types/table';
import ConfirmDialog from './ConfirmDialog';
import { useTableConfiguration } from '../config/tableConfig';

type ConfirmHandler = (action: TableAction) => void;
type ConfirmConfig = Exclude<TableAction['confirm'], boolean | undefined>;

export type TableActionConfirmDialogRef = {
  confirm: (action: TableAction, handler: ConfirmHandler) => boolean;
  open: (action: TableAction, handler: ConfirmHandler) => void;
};

const configForAction = (action: TableAction): ConfirmConfig => {
  if (action.confirm && action.confirm !== true) {
    return action.confirm;
  }

  return {};
};

const TableActionConfirmDialog = forwardRef<TableActionConfirmDialogRef>(
  function TableActionConfirmDialog(_props, ref) {
    const tableConfig = useTableConfiguration();
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [confirmTitle, setConfirmTitle] = useState(tableConfig.labels.confirmTitle);
    const [confirmButton, setConfirmButton] = useState(tableConfig.labels.confirmButton);
    const [cancelButton, setCancelButton] = useState(tableConfig.labels.cancelButton);
    const [confirmMessage, setConfirmMessage] = useState('');
    const [pendingAction, setPendingAction] = useState<TableAction | null>(null);
    const pendingConfirmHandlerRef = useRef<ConfirmHandler | null>(null);

    const clearPending = useCallback((): void => {
      setPendingAction(null);
      pendingConfirmHandlerRef.current = null;
    }, []);

    const open = useCallback(
      (action: TableAction, handler: ConfirmHandler): void => {
        const cfg: ConfirmConfig = configForAction(action);
        setConfirmTitle(cfg.title ?? tableConfig.labels.confirmTitle);
        setConfirmMessage(cfg.message ?? tableConfig.labels.confirmMessage);
        setConfirmButton(cfg.confirmButton ?? tableConfig.labels.confirmButton);
        setCancelButton(cfg.cancelButton ?? tableConfig.labels.cancelButton);
        setPendingAction(action);
        pendingConfirmHandlerRef.current = handler;
        setConfirmOpen(true);
      },
      [tableConfig.labels],
    );

    const confirm = useCallback(
      (action: TableAction, handler: ConfirmHandler): boolean => {
        if (!action.confirm) {
          return false;
        }

        open(action, handler);
        return true;
      },
      [open],
    );

    const onConfirm = useCallback((): void => {
      if (pendingAction && pendingConfirmHandlerRef.current) {
        pendingConfirmHandlerRef.current(pendingAction);
      }

      clearPending();
    }, [clearPending, pendingAction]);

    useImperativeHandle(
      ref,
      () => ({
        confirm,
        open,
      }),
      [confirm, open],
    );

    return (
      <ConfirmDialog
        open={confirmOpen}
        title={confirmTitle}
        message={confirmMessage}
        confirmLabel={confirmButton}
        cancelLabel={cancelButton}
        variant={pendingAction?.variant ?? undefined}
        variantColor={pendingAction?.variantColor ?? undefined}
        onOpenChange={setConfirmOpen}
        onConfirm={onConfirm}
        onCancel={clearPending}
      />
    );
  },
);

export default TableActionConfirmDialog;
