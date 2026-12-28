# Changelog

All notable changes to `@zonvoir/inertia-table-react` will be documented in this file.

## 1.3.0

### Review follow-up

- R-01 to R-03, R-10, R-12, R-14, R-17 (adapter changes complete). Preserve Inertia validation state, retain refreshed cards by ID, continue loading short columns, clear obsolete requests and retries, and enforce the 500-card order limit.
- R-04 (partial). Visibility overrides survive unrelated server changes. Reopening a shared link with an explicitly shown default-hidden column still requires the backend and other adapters to agree on a query format.
- R-05 to R-09, R-15, R-22 (complete). Forward custom action promises, guard modified clicks, combine pending queries and filters, report save failures, reject invalid downloads and report successful server actions only on success.
- R-11, R-13, R-18 to R-20, R-24, R-25 (adapter changes complete). Improve menu navigation, stabilize row and card rendering, preserve decimal strings, honor search resets and row link targets, and share selection, sticky offsets, row cells, column ordering and server action code. Preserve the public selection type for compatibility.
- R-21 (partial). Add configurable labels for inline editing, calendar navigation, filters, boolean values and Kanban movement. Some secondary messages still use English defaults.
- R-16, R-23 (CI and packaging). Test React 18/19 with Inertia 2/3, enforce coverage thresholds, run Chromium against the real router with simulated responses, check the packed ESM and CommonJS entries, and generate separate NodeNext declaration graphs. Externalize the class merging dependency.

### Earlier review fixes


### Fixed
- **Numeric columns (F-01):** Default `decimalSeparator` to `'.'` instead of `''` so numeric values no longer drop their decimal point when metadata omits a separator.
- **Kanban infinite scroll (F-02):** Queue column load-more visits sequentially, prevent infinite retry loops after a failed load, and render a manual retry button.
- **Kanban column merging (F-03):** Preserve already-loaded cards when another column requests a later page, and recompute the dataset key when URL search/filter parameters change.
- **Kanban rollback (F-04):** Revert only the failed card move or column reorder instead of restoring a full-board snapshot; guard against overlapping column reorders.
- **Table query synchronization (F-05):** Compose consecutive query updates onto the pending URL and combine `putState` updates into a single Inertia visit.
- **Keyboard accessibility (F-06, F-07, F-27):** Use native `<button>` triggers with `aria-sort` in headers; fix focus management/trapping in `ConfirmDialog` and Escape focus restoration in `CommonDropdown`; add keyboard toggling and labels in `ToggleColumnsDropdown`; label pagination buttons and identify the current page in the page summary.
- **Draft & search protection (F-08, F-09):** Preserve local search text while earlier search requests are in flight; share dirty-state protection with `TableFilterPanel`.
- **Error feedback & completion semantics (F-10, F-11, F-12, F-13):** Render inline/popover edit validation errors with `role="alert"` and `aria-describedby`; catch export download errors with feedback and safe `decodeURIComponent`; settle promise-returning custom actions properly without calling `onExecuted` on rejection; flush pending column persistence saves on unmount, settle superseded calls, and avoid double-reordering.
- **Performance & partial reloads (F-14, F-15):** Memoize `useTable` API return object, lazily initialize `useKanban`, memoize default table row cells, and add optional `only` prop for Inertia partial reloads.
- **Links & Kanban drags (F-16, F-21, F-23):** Respect modifier keys on link clicks; enforce `card.allowed` draggability rules; clear post-drag click suppression after `dragend`.
- **Security & consistency (F-17, F-18, F-19, F-25, F-28, F-30):** Enforce `sameOriginUrl` and shared `requestHeaders` on exports and column persistence; apply dark defaults before user config overrides; replace undefined `primary-500` classes with `--zt-primary` fallbacks; clamp day-of-month and respect min/max bounds when setting time in `CommonDatepicker`; fix SSR snapshots and share `prefers-color-scheme` listener; remove `@inertiajs/core` type import from public declarations.

### Documentation & Tooling
- **Docs (F-20, F-26, F-31, F-34):** Document Iconify runtime requests/CSP, partial reloads (`only`), `onError`/`onFinish` contracts, `EditableValue.onUpdated` behavior under `autoVisit`, and add JSDoc comments to public APIs.
- **CI (F-32):** Add ESM/CJS bundle smoke checks to verify built artifacts load cleanly.

## 1.2.1

- Initial published release with React 18/19 support, dark-mode parity, Kanban, inline editing, and typed filters.
