import { useTableConfiguration } from '../config/tableConfig';

export type LoadingStateProps = {
  colspan?: number;
  message?: string;
};

export default function LoadingState({
  colspan = 1,
  message,
}: LoadingStateProps) {
  const tableConfig = useTableConfiguration();
  const resolvedMessage = message ?? tableConfig.labels.loading;

  return (
    <tbody>
      <tr>
        <td colSpan={colspan} className={tableConfig.classes.loadingCell}>
          <div className={tableConfig.classes.loadingContent}>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
            <span>{resolvedMessage}</span>
          </div>
        </td>
      </tr>
    </tbody>
  );
}
