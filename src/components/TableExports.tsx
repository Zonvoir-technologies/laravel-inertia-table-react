import { useState } from 'react';
import { router } from '@inertiajs/react';
import type { TableDefinition, TableExport, TableMeta, TableMetaValue, TableRowKey, TableState } from '../types/table';
import { useTableContext } from '../hooks/useTableContext';
import { xsrfHeaders } from '../helpers/requestHeaders';
import { sameOriginUrl } from '../helpers/safeUrl';
import CommonButton from './Common/CommonButton';
import CommonDropdown from './Common/CommonDropdown';
import CommonAlert from './Common/CommonAlert';
import { useTableConfiguration } from '../config/tableConfig';

type ExportAlertPayload = { title?: string | null; message?: string | null };
type ExportPageProps = {
  flash?: {
    table_export_dialog?: ExportAlertPayload;
    table_export?: ExportAlertPayload;
  };
  table_export_dialog?: ExportAlertPayload;
  table_export?: ExportAlertPayload;
  [key: string]: unknown;
};
type ExportPage = {
  props: ExportPageProps;
};

export type ExportExecutionPayload = { export: TableExport; response?: Response | ExportPage | null };
type ExportRequestPayload = {
  table: TableMetaValue;
  export: string;
  keys: TableRowKey[];
  state: TableState;
  data: NonNullable<TableExport['data']>;
};
type FormFieldSerializable = TableMetaValue | TableState | TableRowKey[] | TableMeta | NonNullable<TableExport['data']>;

export interface TableExportsProps {
  exports: TableExport[];
  selectedKeys?: TableRowKey[];
  state?: TableState;
  onExecuted?: (payload: ExportExecutionPayload) => void;
  /** Called when a download or visit export fails. */
  onError?: (message: string, exportAction: TableExport) => void;
}

const appendFormData = (formData: FormData, name: string, value: FormFieldSerializable): void => {
  if (value === null || typeof value === 'undefined') {
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item: FormFieldSerializable, index: number): void => appendFormData(formData, `${name}[${index}]`, item));
    return;
  }

  if (typeof value === 'object') {
    Object.entries(value as Record<string, FormFieldSerializable>).forEach(([key, item]: [string, FormFieldSerializable]): void =>
      appendFormData(formData, `${name}[${key}]`, item),
    );
    return;
  }

  formData.append(name, String(value));
};

const exportFormData = (payload: ExportRequestPayload): FormData => {
  const formData: FormData = new FormData();

  Object.entries(payload).forEach(([key, value]: [string, FormFieldSerializable]): void => appendFormData(formData, key, value));

  return formData;
};

const filenameFromResponse = (response: Response, fallback: string): string => {
  const disposition: string | null = response.headers.get('content-disposition');
  const match: RegExpMatchArray | null = disposition?.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i) ?? null;

  if (!match?.[1]) {
    return fallback;
  }

  try {
    return decodeURIComponent(match[1]);
  } catch {
    return fallback;
  }
};

const downloadBlob = (blob: Blob, filename: string): void => {
  const url: string = URL.createObjectURL(blob);
  const link: HTMLAnchorElement = document.createElement('a');

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const exportAlertPayloadFromPage = (page: ExportPage): ExportAlertPayload | null =>
  page.props.flash?.table_export_dialog
  ?? page.props.flash?.table_export
  ?? page.props.table_export_dialog
  ?? page.props.table_export
  ?? null;

export default function TableExports({
  exports: exportsProp,
  selectedKeys = [],
  state = {},
  onExecuted,
  onError,
}: TableExportsProps) {
  const tableConfig = useTableConfiguration();
  const [loadingExport, setLoadingExport] = useState<string | null>(null);
  const [exportAlertOpen, setExportAlertOpen] = useState(false);
  const [exportAlertTitle, setExportAlertTitle] = useState(tableConfig.labels.exportStarted);
  const [exportAlertMessage, setExportAlertMessage] = useState(tableConfig.labels.exportProcessing);
  const currentTable = useTableContext();

  const visibleExports = exportsProp.filter((exportAction: TableExport): boolean => !exportAction.hidden);

  const exportEndpoint = (exportAction: TableExport): string | null => {
    if (exportAction.endpoint) {
      return exportAction.endpoint;
    }

    return typeof currentTable?.meta.exportEndpoint === 'string' ? currentTable.meta.exportEndpoint : null;
  };

  const exportPayload = (table: TableDefinition, exportAction: TableExport): ExportRequestPayload => ({
    table: table.meta.table,
    export: exportAction.key,
    keys: selectedKeys,
    state,
    data: exportAction.data ?? {},
  });

  const showExportAlert = (payload: ExportAlertPayload | null = null): void => {
    setExportAlertTitle(
      typeof payload?.title === 'string' && payload.title.trim() !== ''
        ? payload.title
        : tableConfig.labels.exportStarted,
    );
    setExportAlertMessage(
      typeof payload?.message === 'string' && payload.message.trim() !== ''
        ? payload.message
        : tableConfig.labels.exportProcessing,
    );
    setExportAlertOpen(true);
  };

  const shouldShowProcessingAlert = (exportAction: TableExport): boolean =>
    Boolean(exportAction.queued) || exportAction.asDownload === false;

  const isDisabled = (exportAction: TableExport): boolean =>
    Boolean(exportAction.disabled)
    || loadingExport === exportAction.key
    || (Boolean(exportAction.limitToSelectedRows) && selectedKeys.length === 0);

  const submitDownload = async (exportAction: TableExport): Promise<void> => {
    if (typeof document === 'undefined' || !currentTable) {
      return;
    }

    const rawEndpoint: string | null = exportEndpoint(exportAction);

    if (!rawEndpoint) {
      return;
    }

    const endpoint = sameOriginUrl(rawEndpoint);
    if (!endpoint) {
      const message = 'Export endpoint must use the current origin.';
      showExportAlert({ title: tableConfig.labels.exportFailed ?? 'Export failed', message });
      onError?.(message, exportAction);
      return;
    }

    setLoadingExport(exportAction.key);

    try {
      const response: Response = await fetch(endpoint, {
        method: 'POST',
        body: exportFormData(exportPayload(currentTable, exportAction)),
        credentials: 'same-origin',
        headers: { ...xsrfHeaders(), 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, */*' },
      });

      const mediaType = response.headers?.get('content-type')?.split(';')[0].trim().toLowerCase();
      const attachment = response.headers?.get('content-disposition')?.toLowerCase().includes('attachment');
      if (mediaType === 'text/html' || mediaType === 'application/xhtml+xml' ||
          (!attachment && (mediaType === 'application/json' || mediaType?.endsWith('+json')))) {
        throw new Error('The export could not be downloaded.');
      }
      if (!response.ok) {
        throw new Error(`Export failed with status ${response.status}.`);
      }

      downloadBlob(await response.blob(), filenameFromResponse(response, `${exportAction.key}.xlsx`));
      onExecuted?.({ export: exportAction });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to complete export.';
      showExportAlert({ title: tableConfig.labels.exportFailed ?? 'Export failed', message });
      onError?.(message, exportAction);
    } finally {
      setLoadingExport(null);
    }
  };

  const execute = (exportAction: TableExport): void => {
    const table: TableDefinition | null = currentTable;

    if (isDisabled(exportAction) || !table) {
      return;
    }

    if (exportAction.asDownload) {
      void submitDownload(exportAction);
      return;
    }

    const rawEndpoint: string | null = exportEndpoint(exportAction);

    if (!rawEndpoint) {
      onExecuted?.({ export: exportAction });
      return;
    }

    const endpoint = sameOriginUrl(rawEndpoint);
    if (!endpoint) {
      const message = 'Export endpoint must use the current origin.';
      showExportAlert({ title: tableConfig.labels.exportFailed ?? 'Export failed', message });
      onError?.(message, exportAction);
      return;
    }

    setLoadingExport(exportAction.key);
    router.visit(endpoint, {
      method: 'post',
      data: exportPayload(table, exportAction) as NonNullable<Parameters<typeof router.visit>[1]>['data'],
      preserveScroll: true,
      preserveState: shouldShowProcessingAlert(exportAction),
      onSuccess: (page): void => {
        onExecuted?.({ export: exportAction });
        if (shouldShowProcessingAlert(exportAction)) {
          showExportAlert(exportAlertPayloadFromPage(page));
        }
      },
      onError: (errors) => {
        onError?.(Object.values(errors).flat().join(' ') || 'Export failed', exportAction);
      },
      onFinish: (): void => {
        setLoadingExport(null);
      },
    });
  };

  return (
    <>
      {visibleExports.length > 0 ? (
        <CommonDropdown
          align="end"
          width={176}
          ariaLabel={tableConfig.labels.exports}
          renderTrigger={({ toggle }) => (
            <CommonButton
              type="button"
              variant="outline"
              leadingIcon={tableConfig.icons.export ? 'export' : undefined}
              onClick={(e) => {
                e.stopPropagation();
                toggle();
              }}
            >
              {tableConfig.labels.export}
            </CommonButton>
          )}
        >
          {({ close }) =>
            visibleExports.map((exportAction) => (
              <CommonButton
                key={exportAction.key}
                type="button"
                role="menuitem"
                size="sm"
                color="slate"
                disabled={isDisabled(exportAction)}
                className={tableConfig.classes.exportMenuItem}
                variant="ghost"
                loading={loadingExport === exportAction.key}
                leadingIcon="export"
                onClick={() => {
                  close();
                  execute(exportAction);
                }}
              >
                <span>{exportAction.label}</span>
              </CommonButton>
            ))
          }
        </CommonDropdown>
      ) : null}

      <CommonAlert
        open={exportAlertOpen}
        title={exportAlertTitle}
        message={exportAlertMessage}
        buttonLabel={tableConfig.labels.ok}
        onOpenChange={setExportAlertOpen}
      />
    </>
  );
}
