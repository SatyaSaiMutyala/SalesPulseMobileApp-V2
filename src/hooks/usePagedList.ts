import {useCallback, useMemo, useState} from 'react';
import type {ApiError} from '../api/types';
import type {ListArgs, ListPage} from '../api/paging';

/** The shape of a hook made from `pagedList` (e.g. `useLeadsInfiniteQuery`). */
type PagedHook<Row> = (
  arg: ListArgs | void,
  options?: {skip?: boolean},
) => {
  data?: {pages: ListPage<Row>[]};
  error?: unknown;
  isLoading: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
};

export type PagedList<Row> = {
  /** Every row loaded so far, across pages. */
  rows: Row[];
  /** How many rows match on the server (not how many are loaded). */
  total: number;
  counts?: Record<string, number>;
  stats?: Record<string, number | null>;
  options?: Record<string, string[]>;
  owners?: {code: string; name: string}[];
  /** First load, nothing to show yet. */
  isLoading: boolean;
  /** A new search or filter is loading while the old rows are still shown. */
  isSearching: boolean;
  isLoadingMore: boolean;
  isRefreshing: boolean;
  hasMore: boolean;
  error: ApiError | undefined;
  /** Call from the list's onEndReached. Safe to call repeatedly. */
  loadMore: () => void;
  /** Pull-to-refresh. */
  refresh: () => void;
};

/**
 * Everything a list screen needs from a paged endpoint:
 *
 *     const search = useDebounced(text);
 *     const list = usePagedList(useLeadsInfiniteQuery, {search, filter: {stage}});
 *     <PagedList list={list} renderItem={...} />
 *
 * Changing `search` or `filter` starts again from page 1 automatically.
 */
export function usePagedList<Row>(
  useQuery: PagedHook<Row>,
  args?: ListArgs,
  options?: {skip?: boolean},
): PagedList<Row> {
  return usePagedQuery<Row>(useQuery(args, options));
}

/** What an infinite query hook returns, as far as a list needs it. */
type PagedQuery<Row> = ReturnType<PagedHook<Row>>;

/**
 * The same, for a list whose endpoint takes its own arguments (not the standard search /
 * filter ones): call its hook yourself and hand the result over.
 *
 *     const list = usePagedQuery(useBroadcastsInfiniteQuery({box}, {pollingInterval}));
 */
export function usePagedQuery<Row>(query: PagedQuery<Row> | {data?: {pages: any[]}; [key: string]: any}): PagedList<Row> {
  const [isRefreshing, setRefreshing] = useState(false);
  const {data, isLoading, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, refetch} = query as PagedQuery<Row>;

  const rows = useMemo(() => (data ? data.pages.flatMap(page => page.rows) : []), [data]);
  const last = data?.pages[data.pages.length - 1];

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetching) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetching, fetchNextPage]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    Promise.resolve(refetch()).finally(() => setRefreshing(false));
  }, [refetch]);

  return {
    rows,
    total: last?.meta.total ?? 0,
    counts: data?.pages[0]?.counts,
    stats: data?.pages[0]?.stats,
    options: data?.pages[0]?.options,
    owners: data?.pages[0]?.owners,
    isLoading,
    isSearching: isFetching && !isLoading && !isFetchingNextPage && !isRefreshing,
    isLoadingMore: isFetchingNextPage,
    isRefreshing,
    hasMore: hasNextPage,
    error: (query as PagedQuery<Row>).error as ApiError | undefined,
    loadMore,
    refresh,
  };
}
