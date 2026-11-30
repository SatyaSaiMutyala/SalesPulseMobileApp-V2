import type {EndpointBuilder} from '@reduxjs/toolkit/query';
import type {ApiError, ApiSuccess, ListParams, PageMeta} from './types';
import {listQuery} from './types';
import type {ApiExtraOptions} from './baseApi';

/** One page of a list, as RTK Query stores it. */
export type ListPage<Row> = {
  rows: Row[];
  meta: PageMeta;
  /** Extra figures some lists send with a page, e.g. a count per tab. */
  counts?: Record<string, number>;
  /** Totals for the rows being listed (value, stalled ...), when the list sends them. */
  stats?: Record<string, number | null>;
  /** Choices a list sends for its filters, e.g. the designations in a team. */
  options?: Record<string, string[]>;
  /** The people whose rows are in view, when the list sends them for a "saved by" filter. */
  owners?: {code: string; name: string}[];
};

/** What the screen passes: search, sort and filters. The page number is handled for it. */
export type ListArgs = Omit<ListParams, 'page'>;

type Builder = EndpointBuilder<any, any, any>;

/**
 * Defines a paged list endpoint in one line:
 *
 *     leads: pagedList<Lead>(build, '/leads', ['Leads']),
 *
 * It sends ?page ?per_page ?search ?sort ?filter[...] (see api/types.ts → listQuery) and
 * knows how to ask for the next page. Each different search / filter / sort gets its own
 * cached list, so going back to an earlier search is instant.
 */
export const pagedList = <Row>(build: Builder, url: string, tags: string[] = []) =>
  build.infiniteQuery<ListPage<Row>, ListArgs | void, number>({
    infiniteQueryOptions: {
      initialPageParam: 1,
      getNextPageParam: lastPage => (lastPage.meta.has_more ? lastPage.meta.page + 1 : undefined),
    },
    query: ({queryArg, pageParam}) => ({
      url,
      params: listQuery({...(queryArg || {}), page: pageParam}),
    }),
    transformResponse: (
      response: ApiSuccess<Row[]> & {
        counts?: Record<string, number>;
        stats?: Record<string, number | null>;
        options?: Record<string, string[]>;
        owners?: {code: string; name: string}[];
      },
    ) => ({
      rows: response.data || [],
      meta: response.meta as PageMeta,
      counts: response.counts,
      stats: response.stats,
      options: response.options,
      owners: response.owners,
    }),
    providesTags: tags as any,
  });

/** For a short list fetched whole (a picker): one call, up to 500 rows. */
export const wholeList = <Row>(build: Builder, url: string, tags: string[] = []) =>
  build.query<Row[], ListArgs | void>({
    query: arg => ({url, params: listQuery({per_page: 500, ...(arg || {})})}),
    transformResponse: (response: ApiSuccess<Row[]>) => response.data || [],
    providesTags: tags as any,
  });

export type {ApiError, ApiExtraOptions};
