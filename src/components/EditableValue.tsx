import { useTableConfiguration } from '../config/tableConfig';
import { router } from '@inertiajs/react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import type {
  ColumnEditor,
  ColumnEditorOption,
  ImageConfig,
  TableCellValue,
  TableColumn,
  TableRow,
} from '../types/table';
import { jsonRequestHeaders } from '../helpers/requestHeaders';
import { safeImageUrl, sameOriginUrl } from '../helpers/safeUrl';
import { columnKey } from '../helpers/tableHelpers';
import CommonDatepicker from './Common/CommonDatepicker';
import CommonDropdown from './Common/CommonDropdown';

export type EditableValueUpdatedPayload = {
  value: TableCellValue;
  previousValue: TableCellValue;
  image?: ImageConfig | null;
};

export type EditableValueProps = {
  column: TableColumn;
  row: TableRow;
  tableClass?: string | null;
  tableName?: string | null;
  source?: 'table' | 'kanban';
  inlineInputClass?: string;
  autoVisit?: boolean;
  onInteraction?: (event: MouseEvent | KeyboardEvent) => void;
  /**
   * Called after a successful save when `autoVisit` is `false` (fetch mode).
   * In the default `autoVisit: true` mode, Inertia reloads the page props directly
   * and this callback is not invoked.
   */
  onUpdated?: (payload: EditableValueUpdatedPayload) => void;
  onError?: (message: string) => void;
  children?: ReactNode | ((props: { row: TableRow; value: TableCellValue }) => ReactNode);
};

const valuesMatch = (left: TableCellValue, right: TableCellValue): boolean =>
  left === right || (left !== null && left !== undefined && right !== null && right !== undefined && String(left) === String(right));

const messageFromInertiaErrors = (errors: Record<string, string | string[]>, fallback: string): string => {
  const validation = errors.value ?? Object.values(errors)[0];

  return Array.isArray(validation)
    ? String(validation[0] ?? fallback)
    : typeof validation === 'string'
      ? validation
      : fallback;
};

export default function EditableValue({
  column,
  row,
  tableClass = null,
  tableName = null,
  source = 'table',
  inlineInputClass,
  autoVisit = true,
  onInteraction,
  onUpdated,
  onError,
  children,
}: EditableValueProps) {
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<string | number>('');
  const [search, setSearch] = useState('');
  const [editingInline, setEditingInline] = useState(false);
  const tableConfig = useTableConfiguration();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const savingRef = useRef(false);
  const shouldFocusPopoverRef = useRef(false);
  const errorId = useId();

  const columnAttr = columnKey(column);
  const editor: ColumnEditor | null = row._column_editing?.[columnAttr] ?? column.editor ?? null;
  const value = row[columnAttr] as TableCellValue;
  const displayRow: TableRow = useMemo(() => ({ ...row, [columnAttr]: value }), [columnAttr, row, value]);
  const interactive = Boolean(editor?.emit || (editor?.enabled && editor?.authorized !== false));
  const persists = Boolean(editor?.persisted && editor?.endpoint);
  const usesInlineInput = ['text', 'number', 'image-url'].includes(editor?.type ?? '');
  const inlineInputSize = Math.max(String(draft).length, 1);

  const options = useMemo<ColumnEditorOption[]>(() => {
    const configured = editor?.options ?? [];
    if (Array.isArray(configured)) {
      return configured.map((option) => {
        if (typeof option === 'object' && option !== null && 'value' in option) {
          return option as ColumnEditorOption;
        }
        return { value: option, label: String(option) } as ColumnEditorOption;
      });
    }
    return Object.entries(configured).map(([optionValue, label]) => ({
      value: optionValue,
      label: String(label),
    }));
  }, [editor?.options]);

  const filteredOptions = useMemo<ColumnEditorOption[]>(() => {
    const query = search.trim().toLocaleLowerCase();
    return query === ''
      ? options
      : options.filter((option) => option.label.toLocaleLowerCase().includes(query));
  }, [options, search]);

  const dropdownWidth = useMemo((): number => {
    if (typeof editor?.width === 'number' && editor.width > 0) {
      return editor.width;
    }

    if (editor?.type === 'select') {
      const hasSearch = options.length > 5;
      const maxOptionLength = options.reduce(
        (max, opt) => Math.max(max, String(opt.label ?? opt.value ?? '').length),
        0,
      );

      if (!hasSearch) {
        if (maxOptionLength <= 8) return 130;
        if (maxOptionLength <= 14) return 150;
        if (maxOptionLength <= 22) return 180;
        return 220;
      }

      if (maxOptionLength <= 16) return 180;
      if (maxOptionLength <= 26) return 210;
      return 250;
    }

    if (editor?.type === 'number') {
      return 150;
    }

    if (editor?.type === 'textarea') {
      return 260;
    }

    return 200;
  }, [editor, options]);

  const draftValueFor = (currentValue: TableCellValue): string | number => {
    if (currentValue === null || currentValue === undefined) return '';
    if (typeof currentValue === 'string') {
      if (editor?.type === 'date') return /^(\d{4}-\d{2}-\d{2})/.exec(currentValue)?.[1] ?? currentValue;
      if (editor?.type === 'datetime-local') {
        const dateTime = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(currentValue);
        return dateTime ? `${dateTime[1]}T${dateTime[2]}` : currentValue;
      }
    }
    return typeof currentValue === 'string' || typeof currentValue === 'number'
      ? currentValue
      : String(currentValue);
  };

  const prepareDraft = (): void => {
    setErrorMessage(null);
    setDraft(draftValueFor(value));
    setSearch('');
  };

  useEffect(() => {
    if (!editingInline) return;
    const inlineInput = inputRef.current;
    if (!inlineInput) return;
    inlineInput.focus();
    if (inlineInput.type !== 'number') {
      const caretPosition = inlineInput.value.length;
      inlineInput.setSelectionRange(caretPosition, caretPosition);
    }
  }, [editingInline]);

  const saveWithInertia = (
    endpoint: string,
    data: Record<string, TableCellValue>,
  ): Promise<boolean> =>
    new Promise((resolve) => {
      let settled = false;

      const finish = (result: boolean): void => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      router.visit(endpoint, {
        method: 'post',
        data,
        preserveScroll: true,
        preserveState: 'errors',
        onSuccess: (): void => finish(true),
        onError: (errors: Record<string, string | string[]>): void => {
          const message = messageFromInertiaErrors(errors, tableConfig.labels.editFailed);
          setErrorMessage(message);
          onError?.(message);
          finish(false);
        },
        onCancel: (): void => finish(false),
        onFinish: (): void => {
          if (settled) return;
          const message = tableConfig.labels.editFailed;
          setErrorMessage(message);
          onError?.(message);
          finish(false);
        },
      });
    });

  const saveWithFetch = async (
    endpoint: string,
    data: Record<string, TableCellValue>,
  ): Promise<boolean> => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: jsonRequestHeaders(),
      credentials: 'same-origin',
      body: JSON.stringify(data),
    });

    if (response.ok) return true;

    const responseData = await response.json().catch(() => null);
    const message = responseData?.errors
      ? messageFromInertiaErrors(responseData.errors, tableConfig.labels.editFailed)
      : (responseData?.message ?? `${tableConfig.labels.invalidEdit} (status ${response.status}).`);
    setErrorMessage(message);
    onError?.(message ?? tableConfig.labels.editFailed);
    return false;
  };

  const save = async (nextValue: TableCellValue = draft): Promise<boolean> => {
    const current = editor;
    const recordId = row._edit_key ?? row._primary_key ?? row.id;
    if (!current?.endpoint || !tableClass || recordId === null || recordId === undefined) {
      setErrorMessage(tableConfig.labels.editMissing);
      onError?.(tableConfig.labels.editMissing);
      return false;
    }

    const endpoint = sameOriginUrl(current.endpoint);
    if (!endpoint) {
      setErrorMessage(tableConfig.labels.editOrigin);
      onError?.(tableConfig.labels.editOrigin);
      return false;
    }

    if (current.type === 'image-url' && nextValue && !safeImageUrl(String(nextValue))) {
      setErrorMessage(tableConfig.labels.editImage);
      onError?.(tableConfig.labels.editImage);
      return false;
    }

    setErrorMessage(null);
    savingRef.current = true;
    setSaving(true);
    const previousValue = value;
    try {
      const data: Record<string, TableCellValue> = {
        table: tableClass,
        name: tableName || null,
        id: recordId,
        column: columnAttr,
        source: source ?? 'table',
        value: nextValue,
      };

      const saved = !autoVisit
        ? await saveWithFetch(endpoint, data)
        : await saveWithInertia(endpoint, data);

      if (saved && !autoVisit) {
        onUpdated?.({ value: nextValue, previousValue });
      }
      return saved;
    } catch (error) {
      const message = error instanceof Error ? error.message : tableConfig.labels.editFailed;
      setErrorMessage(message);
      onError?.(message);
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleDirect = async (event: MouseEvent | KeyboardEvent): Promise<void> => {
    event.stopPropagation();
    if (!interactive || savingRef.current) return;
    if (editor?.emit || !persists) {
      onInteraction?.(event);
      return;
    }
    if (editor?.type === 'boolean') {
      await save(!value);
    }
  };

  const openDropdown = (toggle: () => void, event: MouseEvent): void => {
    event.stopPropagation();
    if (savingRef.current) return;
    prepareDraft();
    shouldFocusPopoverRef.current = true;
    toggle();
    setTimeout(() => {
      if (shouldFocusPopoverRef.current) {
        shouldFocusPopoverRef.current = false;
        textareaRef.current?.focus();
        inputRef.current?.focus();
      }
    }, 0);
  };

  const startInlineEdit = (event: MouseEvent): void => {
    event.stopPropagation();
    if (savingRef.current) return;
    prepareDraft();
    setEditingInline(true);
  };

  const cancelInlineEdit = (): void => {
    setErrorMessage(null);
    setDraft(draftValueFor(value));
    setEditingInline(false);
  };

  const commitInlineEdit = async (): Promise<void> => {
    if (savingRef.current) return;
    if (valuesMatch(draft, value)) {
      setEditingInline(false);
      return;
    }

    if (await save(draft)) {
      setEditingInline(false);
    }
  };

  const handleInlineKeydown = (event: KeyboardEvent<HTMLInputElement>): void => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelInlineEdit();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      void commitInlineEdit();
    }
  };

  const saveAndClose = async (close: () => void, nextValue: TableCellValue = draft): Promise<void> => {
    if (await save(nextValue)) close();
  };

  const selectOption = async (close: () => void, nextValue: TableCellValue): Promise<void> => {
    if (valuesMatch(nextValue, value)) {
      close();
      return;
    }

    await saveAndClose(close, nextValue);
  };

  const saveDate = async (nextValue: string): Promise<void> => {
    setDraft(nextValue);
    await save(nextValue);
  };

  const handleInputKeydown = (
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    close: () => void,
  ): void => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      setErrorMessage(null);
      close();
      return;
    }
    if (event.key === 'Enter' && (editor?.type !== 'textarea' || event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void saveAndClose(close);
    }
  };

  const editableError = errorMessage ? (
    <span id={errorId} role="alert" data-test="editable-error" className="text-xs text-red-600 dark:text-red-400">
      {errorMessage}
    </span>
  ) : null;

  const renderSlotContent = () =>
    typeof children === 'function' ? children({ row: displayRow, value }) : children;

  return (
    <span
      className="inline-flex min-w-0 items-center"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {interactive && (editor?.emit || !persists || editor?.type === 'boolean') ? (
        <button
          type="button"
          className="inline-flex min-w-0 items-center text-left cursor-pointer disabled:cursor-wait disabled:opacity-60"
          disabled={saving}
          aria-label={`${tableConfig.labels.editValue} ${column.label}`}
          aria-describedby={errorMessage ? errorId : undefined}
          data-test={`editable-${columnAttr}`}
          onClick={(e) => {
            void handleDirect(e);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              void handleDirect(e);
            }
          }}
        >
          {renderSlotContent()}
        </button>
      ) : interactive && (editor?.type === 'date' || editor?.type === 'datetime-local') ? (
        <CommonDatepicker
          value={String(draft || draftValueFor(value))}
          enableTime={editor.type === 'datetime-local'}
          disabled={saving}
          clearable={false}
          scrollLockSelector={source === 'kanban' ? '.zt-kanban-card-list' : undefined}
          onChange={(val) => {
            void saveDate(val);
          }}
          renderTrigger={({ toggle }) => (
            <button
              type="button"
              className="inline-flex min-w-0 items-center text-left cursor-pointer disabled:cursor-wait disabled:opacity-60"
              disabled={saving}
              aria-label={`${tableConfig.labels.editValue} ${column.label}`}
              aria-describedby={errorMessage ? errorId : undefined}
              data-test={`editable-${columnAttr}`}
              onClick={(e) => {
                e.stopPropagation();
                prepareDraft();
                toggle();
              }}
            >
              {renderSlotContent()}
            </button>
          )}
        />
      ) : interactive && usesInlineInput ? (
        !editingInline ? (
          <button
            type="button"
            className="inline-flex min-w-0 items-center text-left cursor-text disabled:cursor-wait disabled:opacity-60"
            disabled={saving}
            aria-label={`${tableConfig.labels.editValue} ${column.label}`}
            aria-describedby={errorMessage ? errorId : undefined}
            data-test={`editable-${columnAttr}`}
            onClick={startInlineEdit}
          >
            {renderSlotContent()}
          </button>
        ) : (
          <span className={['flex min-w-0 flex-1 flex-col', inlineInputClass].filter(Boolean).join(' ')}>
            <input
              ref={inputRef}
              value={draft}
              type={editor?.type === 'number' ? 'number' : editor?.type === 'image-url' ? 'url' : 'text'}
              className={[
                'w-auto max-w-full min-w-[1ch] appearance-none border-0 bg-transparent p-0 text-current [field-sizing:content] [font:inherit] [letter-spacing:inherit] [line-height:inherit] [text-align:inherit] outline-none disabled:cursor-wait disabled:opacity-60',
                errorMessage ? 'ring-1 ring-red-500 rounded-xs' : '',
              ].filter(Boolean).join(' ')}
              size={inlineInputSize}
              disabled={saving}
              aria-label={`${tableConfig.labels.editValue} ${column.label}`}
              aria-invalid={errorMessage ? 'true' : undefined}
              aria-describedby={errorMessage ? errorId : undefined}
              data-test="editable-input"
              onChange={(e) => {
                setErrorMessage(null);
                setDraft(editor?.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value);
              }}
              onBlur={() => {
                void commitInlineEdit();
              }}
              onKeyDown={handleInlineKeydown}
            />
            {editableError}
          </span>
        )
      ) : interactive ? (
        <CommonDropdown
          align="start"
          width={dropdownWidth}
          ariaLabel={`${tableConfig.labels.editValue} ${column.label}`}
          scrollLockSelector={source === 'kanban' ? '.zt-kanban-card-list' : undefined}
          renderTrigger={({ toggle }) => (
            <button
              type="button"
              className="inline-flex min-w-0 items-center text-left cursor-pointer disabled:cursor-wait disabled:opacity-60"
              disabled={saving}
              aria-label={`${tableConfig.labels.editValue} ${column.label}`}
              aria-describedby={errorMessage ? errorId : undefined}
              data-test={`editable-${columnAttr}`}
              onClick={(e) => openDropdown(toggle, e)}
            >
              {renderSlotContent()}
            </button>
          )}
        >
          {({ close }) =>
            editor?.type === 'select' ? (
              <div className="p-1.5" data-test="editable-select-popover">
                {options.length > 5 ? (
                  <input
                    value={search}
                    type="search"
                    className="mb-1.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-[var(--zt-primary,#64748b)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    placeholder={tableConfig.labels.search}
                    aria-label={`${tableConfig.labels.search.replace(/\.\.\.$/, '')} ${column.label}`}
                    data-test="editable-option-search"
                    onChange={(e) => setSearch(e.target.value)}
                  />
                ) : null}
                <div className="max-h-64 space-y-0.5 overflow-y-auto">
                  {filteredOptions.map((option) => {
                    const isSelected = valuesMatch(option.value, value);
                    return (
                      <button
                        key={String(option.value)}
                        type="button"
                        role="menuitemradio"
                        className={[
                          'flex min-h-8 w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zt-primary,#64748b)] focus-visible:ring-inset disabled:cursor-wait disabled:opacity-60',
                          isSelected
                            ? 'bg-slate-100 font-semibold text-slate-900 dark:bg-slate-800 dark:text-white'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white',
                        ].join(' ')}
                        aria-checked={isSelected}
                        disabled={saving}
                        data-test={`editable-option-${option.value}`}
                        onClick={() => {
                          void selectOption(close, option.value);
                        }}
                      >
                        <span className="truncate">{option.label}</span>
                        {isSelected ? (
                          <>
                            <span
                              className="ml-2 flex shrink-0 items-center text-slate-900 dark:text-white"
                              aria-hidden="true"
                            >
                              <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                <path
                                  fillRule="evenodd"
                                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            </span>
                            <span className="sr-only">(selected)</span>
                          </>
                        ) : null}
                      </button>
                    );
                  })}
                  {filteredOptions.length === 0 ? (
                    <div className="px-2.5 py-3 text-xs text-slate-400">{tableConfig.labels.emptyOptions}</div>
                  ) : null}
                </div>
                {editableError}
              </div>
            ) : (
              <div className="space-y-2 p-3" data-test="editable-input-popover">
                {editor?.type === 'textarea' ? (
                  <textarea
                    ref={textareaRef}
                    value={String(draft)}
                    className={[
                      'min-h-24 w-full resize-y rounded-md border bg-white px-2.5 py-2 text-xs text-slate-800 outline-none dark:bg-slate-800 dark:text-slate-100',
                      errorMessage
                        ? 'border-red-500 focus:border-red-500 dark:border-red-500'
                        : 'border-slate-200 focus:border-[var(--zt-primary,#64748b)] dark:border-slate-700',
                    ].join(' ')}
                    disabled={saving}
                    aria-invalid={errorMessage ? 'true' : undefined}
                    aria-describedby={errorMessage ? errorId : undefined}
                    data-test="editable-textarea"
                    onChange={(e) => {
                      setErrorMessage(null);
                      setDraft(e.target.value);
                    }}
                    onKeyDown={(e) => handleInputKeydown(e, close)}
                  />
                ) : (
                  <input
                    ref={inputRef}
                    value={draft}
                    type={editor?.type === 'number' ? 'number' : editor?.type === 'image-url' ? 'url' : 'text'}
                    className={[
                      'w-full rounded-md border bg-white px-2.5 py-2 text-xs text-slate-800 outline-none dark:bg-slate-800 dark:text-slate-100',
                      errorMessage
                        ? 'border-red-500 focus:border-red-500 dark:border-red-500'
                        : 'border-slate-200 focus:border-[var(--zt-primary,#64748b)] dark:border-slate-700',
                    ].join(' ')}
                    disabled={saving}
                    aria-invalid={errorMessage ? 'true' : undefined}
                    aria-describedby={errorMessage ? errorId : undefined}
                    data-test="editable-input"
                    onChange={(e) => {
                      setErrorMessage(null);
                      setDraft(
                        editor?.type === 'number' && e.target.value !== ''
                          ? Number(e.target.value)
                          : e.target.value,
                      );
                    }}
                    onKeyDown={(e) => handleInputKeydown(e, close)}
                  />
                )}
                {editableError}
                <div className="flex justify-end">
                  <button
                    type="button"
                    className="rounded-md bg-[var(--zt-primary,#0f172a)] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
                    disabled={saving}
                    data-test="editable-save"
                    onClick={() => {
                      void saveAndClose(close);
                    }}
                  >
                    {saving ? tableConfig.labels.saving : tableConfig.labels.save}
                  </button>
                </div>
              </div>
            )
          }
        </CommonDropdown>
      ) : (
        renderSlotContent()
      )}
      {(!interactive || editor?.emit || !persists || ['boolean', 'date', 'datetime-local'].includes(editor?.type ?? '')) && editableError}
    </span>
  );
}
