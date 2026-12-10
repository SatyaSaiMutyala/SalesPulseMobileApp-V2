import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess, PageMeta} from '../../api/types';
import {listQuery} from '../../api/types';

/** A test, profile or package from eDOS, as the server sends it. */
export type CatalogueItem = {
  code: string;
  name: string;
  /** Test | Profile | Package | CYO (CYO packages come from the price master) */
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
  /**
   * Grouped search only (`group`): the test's codes, one per sample type, when eDOS lists it under more than one
   * (same name, L2L and method). Picking it asks which sample type the price is for, or any of them.
   */
  variants?: {code: string; sample_type: string}[];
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
  /** The position whose price floors apply to this approver (their own; admin: the top of the chain). */
  position: string | null;
  /** The website's "Deciding as" line: "Admin · no limit" or "AGM · up to 30% off L2L"; null = no approving position. */
  deciding: string | null;
  /** The approval tiers the monthly value goes through, as the website's chain card. */
  tiers: string[];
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
  /** true = the Save draft button: the trail notes "Draft saved" (as on the website). */
  save?: boolean;
};

/** Which quote to load. */
export type QuoteKey = {id: string};

/** GET /quotes/{id}/check: the website's Approval check (PricingCheckController), plus each line's key and base price. */
export type QuoteCheck = {
  code: string;
  months: string[];
  asOf: string | null;
  client: any;
  tests: Record<string, any>;
  /** true for management and the CMD: TruCost is sent (lines[].route / lines[].tc). */
  cost?: boolean;
  lines: {k: string; base: number | null; route?: CostRoute | null; tc?: TruCostRow | null}[];
};

/** Where a line's test is done: IH in-house, OH outhouse (another TrustLab lab), OS outsource (a partner lab). */
export type CostRoute = {r: 'IH' | 'OH' | 'OS'; at: string; where: string};

/** TruCost's cost for the lab that runs the test (own = that lab's own cost, else Begumpet's / the first). */
export type TruCostRow = {lab: string; labName: string; target: number; cprt: number; tcprt: number; at: string | null; own: boolean};

/** One line of a customer's price history (GET /quotes/history). */
export type PriceHistoryLine = {
  quote: string;
  old: number;
  by: string;
  on: string;
  /** YYYY-MM the request was raised */
  month: string;
  t: string;
  kind: string;
  code: string;
  lp: number;
  price: number;
  disc: number | null;
  commit: {qty: number; per: string} | null;
  ex: string | null;
  term: number | null;
  st: string;
  /** How an approved price has done since (App\\Support\\PricePerformance), or null. */
  perf: {v: string; ach: number | null; avg: number | null; cmt: number | null; months: number} | null;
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
    catalogueItems: build.query<
      {items: CatalogueItem[]; meta: PageMeta; source?: string},
      {search: string; kind?: string; group?: boolean}
    >({
      query: ({search, kind, group}) => ({
        url: '/catalogue/items',
        params: {...listQuery({search, per_page: 12, filter: {kind}}), ...(group ? {group: 1} : {})},
      }),
      transformResponse: (response: ApiSuccess<CatalogueItem[]> & {source?: string}) => ({
        items: response.data || [],
        meta: response.meta as PageMeta,
        // "edos" while eDOS answers: a test or package must then be picked from the list.
        source: response.source,
      }),
      keepUnusedDataFor: 600,
      extraOptions: {silent: true},
    }),

    /** `{search, sort, filter: {status, lead, mine, todo}}`; each page carries `counts` per status. */
    quotes: pagedList<QuoteCard>(build, '/quotes', ['Quotes']),

    /** Leads and accounts a new quote can be for (Test Requests uses this list too). */
    quoteCustomers: pagedList<QuoteCustomer>(build, '/quotes/customers', ['Leads']),

    /** The website's "New request" list: every customer with a client code (accounts and earlier quotes). */
    pricingCustomers: pagedList<QuoteCustomer>(build, '/quotes/customers?for=pricing', ['Leads']),

    quote: build.query<Quote, QuoteKey>({
      query: ({id}) => `/quotes/${encodeURIComponent(id)}`,
      transformResponse: (response: ApiSuccess<Quote>) => response.data,
      providesTags: (_result, _error, {id}) => [{type: 'Quote', id}],
    }),

    /** Starts a draft: `{lead}` or `{code}`, optional `sub` and `from` (a quote to revise). */
    createQuote: build.mutation<ApiSuccess<Quote>, {lead?: string; code?: string; sub?: string; from?: string}>({
      query: body => ({url: '/quotes', method: 'POST', body}),
      invalidatesTags: ['Quotes', 'Lead'],
      async onQueryStarted(_arg, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(quotesApi.util.upsertQueryData('quote', {id: data.data.id}, data.data));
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
          dispatch(quotesApi.util.upsertQueryData('quote', {id}, data.data));
        } catch {
          // The snackbar has already said why.
        }
      },
    }),

    deleteQuote: build.mutation<ApiSuccess<null>, string>({
      query: id => ({url: `/quotes/${encodeURIComponent(id)}`, method: 'DELETE'}),
      invalidatesTags: ['Quotes', 'Lead'],
    }),

    /** The Approval check of a request (billing, credit, commitments, each test's special-price history). */
    quoteCheck: build.query<QuoteCheck, string>({
      query: id => `/quotes/${encodeURIComponent(id)}/check`,
      transformResponse: (response: ApiSuccess<QuoteCheck>) => response.data,
      providesTags: (_result, _error, id) => [{type: 'Quote', id}],
      extraOptions: {silent: true},
    }),

    /** A customer's special prices, month by month: by client code, else by name. */
    priceHistory: build.query<{code: string; lines: PriceHistoryLine[]}, {code?: string; name?: string}>({
      query: ({code, name}) => ({url: '/quotes/history', params: {code: code || undefined, name: name || undefined}}),
      transformResponse: (response: ApiSuccess<{code: string; lines: PriceHistoryLine[]}>) => response.data,
      providesTags: ['Quotes'],
    }),

    /** Submit, withdraw, approve, counter, reject, accept, counter back, decline, note. */
    quoteAction: build.mutation<ApiSuccess<Quote>, {id: string; step: QuoteAction}>({
      query: ({id, step}) => ({url: `/quotes/${encodeURIComponent(id)}/actions`, method: 'POST', body: step}),
      // A decision can park a price on the lead, so the lead is refreshed too.
      invalidatesTags: ['Quotes', 'Lead', 'Leads'],
      async onQueryStarted({id}, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(quotesApi.util.upsertQueryData('quote', {id}, data.data));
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
  usePricingCustomersInfiniteQuery,
  useQuoteQuery,
  useCreateQuoteMutation,
  useSaveQuoteDraftMutation,
  useDeleteQuoteMutation,
  useQuoteActionMutation,
  useQuoteCheckQuery,
  usePriceHistoryQuery,
} = quotesApi;
