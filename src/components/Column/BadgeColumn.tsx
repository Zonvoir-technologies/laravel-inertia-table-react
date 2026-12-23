import { useDisplayValue, resolveMeta } from '../../hooks/useCellValue';
import type { TableColumn, TableRow } from '../../types/table';
import CommonBadge from '../Common/CommonBadge';

export interface BadgeColumnProps {
  column: TableColumn;
  row: TableRow;
}

export default function BadgeColumn({ column, row }: BadgeColumnProps) {
  const displayValue = useDisplayValue(column, row);

  const badgeColor = resolveMeta(column.meta.colors, displayValue) ?? 'primary';
  const badgeVariant = typeof column.meta.variant === 'string' ? column.meta.variant : 'outline';
  const mappedIcon = resolveMeta(column.meta.icons, displayValue);
  const badgeIcon = mappedIcon ?? (typeof column.meta.icon === 'string' ? column.meta.icon : '');

  return (
    <CommonBadge variant={badgeVariant} color={badgeColor} icon={badgeIcon}>
      {displayValue}
    </CommonBadge>
  );
}
