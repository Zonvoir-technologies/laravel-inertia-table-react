import type { MouseEvent, ReactNode } from 'react';
import type { TableRow as TableRowType } from '../types/table';
import { useTableConfiguration } from '../config/tableConfig';

export type RowClickPayload<T extends TableRowType> = {
  row: T;
  event: MouseEvent<HTMLTableRowElement>;
};

export type TableRowProps<T extends TableRowType> = {
  row: T;
  clickable?: boolean;
  children?: ReactNode;
  onClick?: (payload: RowClickPayload<T>) => void;
};

export default function TableRow<T extends TableRowType>({
  row,
  clickable = true,
  children,
  onClick,
}: TableRowProps<T>) {
  const tableConfig = useTableConfiguration();

  return (
    <tr
      className={[
        tableConfig.classes.row,
        clickable ? 'cursor-pointer' : '',
      ].filter(Boolean).join(' ')}
      onClick={(event) => onClick?.({ row, event })}
    >
      {children}
    </tr>
  );
}
