import { createContext, useCallback, useEffect, useMemo, useRef } from 'react';
import { visitUrl } from '../helpers/visitUrl';

export const QueryVisitContext = createContext<((updates: Record<string, QueryValue>) => void) | null>(null);

export type QueryValue = string | number | string[] | null;

const currentUrl = (): string =>
  typeof window === 'undefined' ? '/' : `${window.location.pathname}${window.location.search}`;

/**
 * Coordinates Inertia query visits for a table so rapid consecutive updates compose
 * onto the latest pending URL instead of overwriting each other from stale `window.location`.
 */
export function useTableQueryVisit<K extends string>({
  only,
  queryKey,
  queryKeyAliases,
}: {
  only?: string[];
  queryKey: (key: K) => string;
  queryKeyAliases: (key: K) => string[];
}) {
  const pendingUrlRef = useRef<string | null>(null);
  const visitIdRef = useRef(0);
  const onlyKey = only?.join('\u001f') ?? '';
  const stableOnly = useMemo(
    () => (onlyKey ? onlyKey.split('\u001f') : undefined),
    [onlyKey],
  );

  useEffect(() => {
    return () => {
      pendingUrlRef.current = null;
    };
  }, []);

  const visitWithQuery = useCallback(
    (updates: Record<string, QueryValue>, onFinishCallback?: () => void): void => {
      const base = pendingUrlRef.current ?? currentUrl();
      const url: URL = new URL(
        base,
        typeof window === 'undefined' ? 'http://localhost' : window.location.origin,
      );

      Object.entries(updates).forEach(([key, value]: [string, QueryValue]): void => {
        const stateKey: K = key as K;
        const normalizedKey: string = queryKey(stateKey);

        queryKeyAliases(stateKey).forEach((alias: string): void => {
          url.searchParams.delete(alias);

          [...url.searchParams.keys()]
            .filter((currentKey: string): boolean => currentKey.startsWith(`${alias}[`))
            .forEach((currentKey: string): void => url.searchParams.delete(currentKey));
        });

        if (value === null || value === '') {
          return;
        }

        if (Array.isArray(value) && value.length === 0) {
          if (stateKey === 'sticky') {
            url.searchParams.set(normalizedKey, '');
          }

          return;
        }

        if (Array.isArray(value)) {
          value.forEach((item: string, index: number): void =>
            url.searchParams.append(`${normalizedKey}[${index}]`, item),
          );
          return;
        }

        url.searchParams.set(normalizedKey, String(value));
      });

      const nextUrl = `${url.pathname}${url.search}`;
      const visitId = ++visitIdRef.current;
      pendingUrlRef.current = nextUrl;

      visitUrl(nextUrl, {
        ...(stableOnly?.length ? { only: stableOnly } : {}),
        onFinish: (): void => {
          if (visitId === visitIdRef.current) {
            pendingUrlRef.current = null;
          }
          onFinishCallback?.();
        },
      });
    },
    [queryKey, queryKeyAliases, stableOnly],
  );

  const visitDirect = useCallback(
    (url: string): void => {
      if (!pendingUrlRef.current || typeof window === 'undefined') {
        visitUrl(url, stableOnly?.length ? { only: stableOnly } : undefined);
        return;
      }
      const target = new URL(url, window.location.href);
      if (target.origin !== window.location.origin || target.pathname !== window.location.pathname) {
        visitUrl(url, stableOnly?.length ? { only: stableOnly } : undefined);
        return;
      }
      const pending = new URL(pendingUrlRef.current, window.location.origin);
      const pagingKeys = ['page', 'cursor'].flatMap(key => queryKeyAliases(key as K));
      for (const key of new Set([...pending.searchParams.keys(), ...new URLSearchParams(window.location.search).keys()])) {
        if (pagingKeys.includes(key)) continue;
        target.searchParams.delete(key);
        for (const value of pending.searchParams.getAll(key)) target.searchParams.append(key, value);
      }
      const nextUrl = target.pathname + target.search + target.hash;
      const visitId = ++visitIdRef.current;
      pendingUrlRef.current = nextUrl;
      visitUrl(nextUrl, {
        ...(stableOnly?.length ? { only: stableOnly } : {}),
        onFinish: () => {
          if (visitId === visitIdRef.current) pendingUrlRef.current = null;
        },
      });
    },
    [queryKeyAliases, stableOnly],
  );

  return { visitWithQuery, visitDirect };
}
