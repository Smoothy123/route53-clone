"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Page } from "./types";

export interface ServerTableQuery {
  search: string;
  page: number;
  page_size: number;
  sort_by?: string;
  sort_dir: "asc" | "desc";
}

/**
 * State + fetching for a Cloudscape table backed by a paginated API
 * (server-side search, sorting and pagination). Search input is debounced.
 */
export function useServerTable<T>(
  fetcher: (q: ServerTableQuery) => Promise<Page<T>>,
  { pageSize, defaultSort, deps = [] }: { pageSize: number; defaultSort?: string; deps?: unknown[] },
) {
  const [filteringText, setFilteringText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<string | undefined>(defaultSort);
  const [sortDesc, setSortDesc] = useState(false);
  const [data, setData] = useState<Page<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(filteringText);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [filteringText]);

  useEffect(() => {
    setPage(1);
  }, [pageSize]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetcherRef
      .current({ search, page, page_size: pageSize, sort_by: sortBy, sort_dir: sortDesc ? "desc" : "asc" })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
        // If deletions emptied the current page, step back.
        if (res.items.length === 0 && res.page > 1) setPage(res.page - 1);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page, pageSize, sortBy, sortDesc, tick, ...deps]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const pagesCount = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    loading,
    error,
    refresh,
    filteringText,
    setFilteringText,
    page,
    setPage,
    pagesCount,
    sortBy,
    sortDesc,
    setSorting: (field: string | undefined, desc: boolean) => {
      setSortBy(field);
      setSortDesc(desc);
    },
  };
}
