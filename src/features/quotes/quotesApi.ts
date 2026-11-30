import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess, PageMeta} from '../../api/types';
import {listQuery} from '../../api/types';

/** A test, profile or package from eDOS, as the server sends it. */
export type CatalogueItem = {
  code: string;
  name: string;
  /** Test | Profile | Package */
  kind: string;
  department: string | null;
  sample_type: string | null;
  method: string | null;
  components: string | null;
  /** When the report is ready. */
  tat: string | null;
  mrp: number | null;
  /** The lab-to-lab (L2L) price a quote line starts from; null when eDOS has none. */
  listed: number | null;
};

/** A quote on the list: the website's short keys (cust customer, st status, val monthly value ...). */
export type QuoteCard = {
  id: string;
  old: number;
  cust: string;
  code: string;
  lead: string;
  v: number;
  reqFor: string;
  sub: string;
  basis: string | null;
  lines: number;
  appr: number;
  pend: number;
  val: number;
  by: string;
  on: string;
  st: string;
  note: string;
};

/** The whole quote: its lines (`items`), history (`trail`), and what this person may do with it. */
export type Quote = QuoteCard & {
  mv: number | null;
  ladder: any;
  notes: {s: string; a: string};
  items: any[];
  trail: [string, string, string][];
  totals: {req: number; appr: number; annual: number; pend: number; ap: number; rj: number; ct: number; n: number; disc: number};
  checklist: {label: string; met: boolean}[];
  /** raiser = fills and sends it; approver = decides it; viewer = may only read it. */
  role: 'raiser' | 'approver' | 'viewer';
  /** The position an approver decides as (its price floors apply). */
  position: string | null;
  can: {edit: boolean; submit: boolean; withdraw: boolean; delete: boolean; decide: boolean; respond: boolean};
  [key: string]: any;
};

/** Who a new quote can be for. */
export type QuoteCustomer = {lead: string; name: string; code: string; is_account: boolean; place: string};

/** What a draft save sends. */
export type QuoteDraft = {
  basis?: string | null;
  mv?: number;
  ladder?: any;
  sub?: string;
  notes?: {s: string};
  items?: any[];
};

/** One step on a quote: see Mobile\QuoteController::act for the list. */
export type QuoteAction = {
  action: string;
  line?: number;
  [key: string]: any;
};

/**
 * Special pricing requests (price quotes).
 * Server side: routes/mobile.php → Mobile\QuoteController, Mobile\CatalogueController.
 */
export const quotesApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /**
     * Test search for the add-line form. The server keeps eDOS's list, so this
     * answers quickly; results stay cached for 10 minutes per search.
     */
    catalogueItems: build.query<{items: CatalogueItem[]; meta: PageMeta}, {search: string; kind?: string}>({
      query: ({search, kind}) => ({
        url: '/catalogue/items',
        params: listQuery({search, per_page: 12, filter: {kind}}),
      }),
      transformResponse: (response: ApiSuccess<CatalogueItem[]>) => ({
        items: response.data || [],
        meta: response.meta as PageMeta,
      }),
      keepUnusedDataFor: 600,
      extraOptions: {silent: true},
    }),

    /** `{search, sort, filter: {status, lead, mine, todo}}`; each page carries `counts` per status. */
    quotes: pagedList<QuoteCard>(build, '/quotes', ['Quotes']),

    /** Leads and accounts a new quote can be for. */
    quoteCustomers: pagedList<QuoteCustomer>(build, '/quotes/customers', ['Leads']),

    quote: build.query<Quote, string>({
      query: id => `/quotes/${encodeURIComponent(id)}`,
      transformResponse: (response: ApiSuccess<Quote>) => response.data,
      providesTags: (_result, _error, id) => [{type: 'Quote', id}],
    }),

    /** Starts a draft: `{lead}` or `{code}`, optional `sub` and `from` (a quote to revise). */
    createQuote: build.mutation<ApiSuccess<Quote>, {lead?: string; code?: string; sub?: string; from?: string}>({
      query: body => ({url: '/quotes', method: 'POST', body}),
      invalidatesTags: ['Quotes', 'Lead'],
      async onQueryStarted(_arg, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(quotesApi.util.upsertQueryData('quote', data.data.id, data.data));
        } catch {
          // The snackbar has already said why.
        }
      },
    }),

    saveQuoteDraft: build.mutation<ApiSuccess<Quote>, {id: string; draft: QuoteDraft}>({
      query: ({id, draft}) => ({url: `/quotes/${encodeURIComponent(id)}`, method: 'PUT', body: draft}),
      invalidatesTags: ['Quotes'],
      async onQueryStarted({id}, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(quotesApi.util.upsertQueryData('quote', id, data.data));
        } catch {
          // The snackbar has already said why.
        }
      },
    }),

    deleteQuote: build.mutation<ApiSuccess<null>, string>({
      query: id => ({url: `/quotes/${encodeURIComponent(id)}`, method: 'DELETE'}),
      invalidatesTags: ['Quotes', 'Lead'],
    }),

    /** Submit, withdraw, approve, counter, reject, accept, counter back, decline, note. */
    quoteAction: build.mutation<ApiSuccess<Quote>, {id: string; step: QuoteAction}>({
      query: ({id, step}) => ({url: `/quotes/${encodeURIComponent(id)}/actions`, method: 'POST', body: step}),
      // A decision can park a price on the lead, so the lead is refreshed too.
      invalidatesTags: ['Quotes', 'Lead', 'Leads'],
      async onQueryStarted({id}, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(quotesApi.util.upsertQueryData('quote', id, data.data));
        } catch {
          // The snackbar has already said why.
        }
      },
    }),
  }),
});

export const {
  useCatalogueItemsQuery,
  useQuotesInfiniteQuery,
  useQuoteCustomersInfiniteQuery,
  useQuoteQuery,
  useCreateQuoteMutation,
  useSaveQuoteDraftMutation,
  useDeleteQuoteMutation,
  useQuoteActionMutation,
} = quotesApi;
