import type { TableAction, TableErrorRetryAction } from '../types/table';
import CommonButton from './Common/CommonButton';
import CommonIcon from './Common/CommonIcon';
import TableActions from './TableActions';
import { useTableConfiguration } from '../config/tableConfig';

export type TableErrorStateProps = {
  title?: string | null;
  message?: string | null;
  icon?: string | null;
  retry?: boolean | TableErrorRetryAction;
  action?: TableAction | null;
  colspan?: number;
  onRetry?: () => void;
};

export default function TableErrorState({
  title = null,
  message = null,
  icon = null,
  retry = true,
  action = null,
  colspan = 1,
  onRetry,
}: TableErrorStateProps) {
  const tableConfig = useTableConfiguration();

  const retryConfig: TableErrorRetryAction | null = !retry
    ? null
    : typeof retry === 'object'
      ? retry
      : {};

  const resolvedTitle = title ?? tableConfig.labels.errorTitle;
  const resolvedMessage = message ?? tableConfig.labels.errorMessage;
  const resolvedIcon = icon ?? 'error';

  return (
    <tbody>
      <tr>
        <td colSpan={colspan} className={tableConfig.classes.errorCell}>
          <div className={tableConfig.classes.errorContent}>
            {resolvedIcon ? <CommonIcon icon={resolvedIcon} className="h-8 w-8 text-red-500" /> : null}
            <div className="space-y-1">
              {resolvedTitle ? (
                <p className="text-sm font-medium text-slate-900">{resolvedTitle}</p>
              ) : null}
              {resolvedMessage ? (
                <p className="text-sm text-slate-500">{resolvedMessage}</p>
              ) : null}
            </div>
            {retryConfig || action ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {retryConfig ? (
                  <CommonButton
                    type="button"
                    variant="outline"
                    color="neutral"
                    size="sm"
                    leadingIcon={retryConfig.icon ?? 'retry'}
                    onClick={onRetry}
                  >
                    {retryConfig.label ?? tableConfig.labels.tryAgain}
                  </CommonButton>
                ) : null}
                {action ? <TableActions actions={[action]} /> : null}
              </div>
            ) : null}
          </div>
        </td>
      </tr>
    </tbody>
  );
}
