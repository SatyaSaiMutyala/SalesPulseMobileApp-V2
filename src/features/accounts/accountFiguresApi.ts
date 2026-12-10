import {baseApi} from '../../api/baseApi';
import {listQuery} from '../../api/types';
import type {ApiSuccess} from '../../api/types';

export type SalesMonth = {
  /** 'Apr' */
  k: string;
  y: number;
  /** '2026-04' */
  key: string;
  /** Billed in the month. */
  v: number;
  /** The month has not started yet. */
  future: boolean;
};

/** The Sales tab of an account: one financial year (April to March) of billing. */
export type AccountSales = {
  /** The year the financial year starts in. */
  fy: number;
  current_fy: number;
  total: number;
  /** Months with any billing. */
  billing_months: number;
  /** Per billing month. */
  average: number;
  /** Billed so far this month; null for a past year. */
  this_month: number | null;
  best: {k: string; y: number; v: number} | null;
  /** Always 12. */
  months: SalesMonth[];
  /** Biggest first: name, billed, samples and its share of the year in %. */
  tests: {n: string; v: number; c: number; share: number}[];
  /** False when the billing feed has never sent anything for this account. */
  has_data: boolean;
};

export type LedgerRow = {
  id: number;
  /** '20 Nov 2026' */
  d: string;
  doc: string;
  dr: number;
  cr: number;
  /** Balance after the entry; negative = in credit. */
  bal: number;
  unpaid: boolean;
};

/** The Ledger tab of an account: totals of the financial year and a page of its entries, newest first. */
export type AccountLedger = {
  fy: number;
  current_fy: number;
  /** Company codes: PP postpaid (CR = old code) · PR prepaid · CA cash */
  pay: string;
  credit_limit: number;
  invoiced: number;
  received: number;
  outstanding: number;
  overdue: number;
  advance: number;
  /** Unpaid invoices by age: 0-30, 31-60, 61-90, over 90 days. */
  ageing: number[];
  /** Date of the last payment, '' when none. */
  last: string;
  as_of: string;
  /** How many entries the year has. */
  entries: number;
  rows: LedgerRow[];
  has_data: boolean;
  /** More entries than the ones sent. */
  has_more: boolean;
};

/**
 * One month of a commitment line:
 * [0] label · [1] month target · [2] target to date · [3] actual · [4] achieved % · [5] month closed
 * [6] upcoming · [7] projected % · [8] needed per day
 */
export type CommitmentMonth = [string, number, number, number, number, boolean, boolean, number, number];

export type CommitmentLine = {
  /** Test name, or "Overall business on the client code". */
  n: string;
  /** List and special price (null for an overall commitment). */
  lp: number | null;
  rp: number | null;
  /** Committed a month, as a value (`val`) or a number of tests (`vol`). */
  cm: number;
  ck: 'val' | 'vol';
  term: number;
  end: string;
  /** Month-end discount ladder, when the quote has one. */
  lad: {mode: string; tiers: [number, number][]; single: number} | null;
  /** Actual to date and achieved %. */
  cA: number;
  pct: number;
  M: CommitmentMonth[];
};

/** An approved special-price quote and how its commitment is going. */
export type CommitmentQuote = {
  id: string;
  v: number;
  /** The day it was raised (YYYY-MM-DD); measuring starts the day after. */
  d: string;
  /** Basis label, and its key: overall | test | ladder | none. */
  bs: string;
  basis: string;
  /** Monthly business value of an overall commitment. */
  mv: number;
  start: string;
  end: string;
  /** Achieved % across its lines; null before measuring starts. */
  pc: number | null;
  /** [key, label]: kept | broken | track | risk | new | nc */
  vd: [string, string];
  ended: boolean;
  /** Lines under commitment, and how many are below 90%. */
  nA: number;
  nBad: number;
  lines: CommitmentLine[];
};

export type AccountCommitments = {
  today: string;
  current_fy: number;
  quotes: CommitmentQuote[];
  /** False when the billing feed has never sent anything for this account. */
  has_billing: boolean;
};

export type PriceEvent = {d: string; from: number; to: number};

/** One test or package of the DOS master, with what this customer pays for it. */
export type PriceRow = {
  /** Test number. */
  c: string;
  n: string;
  kind: string;
  /** Department code and name. */
  d: string;
  dn: string;
  /** Method and sample type ('' when the master has none). */
  m: string;
  s: string;
  /** L2L price today and what it opened at; null when the master has no price. */
  p: number | null;
  open: number | null;
  /** L2L price list revisions, oldest first. */
  rev: PriceEvent[];
  /** The customer's special price: current, approved on, the quote, and how it moved. */
  sp: {cur: number; d: string; q: string; ev: PriceEvent[]} | null;
};

/** A page of the price book, with figures and filter choices for the whole book. */
export type PriceBook = {
  rows: PriceRow[];
  meta: {page: number; per_page: number; total: number; last_page: number; has_more: boolean};
  stats: {
    tests: number;
    specials: number;
    /** Tests whose L2L price was revised in the last 12 months. */
    revised: number;
    average_discount: string;
    parked: {id: string; v: number} | null;
    /** First day of the 5-year window of the history. */
    from: string;
  };
  options: {departments: {code: string; name: string}[]; samples: string[]};
};

export type PriceBookArgs = {
  leadNo: string;
  page: number;
  per_page?: number;
  search?: string;
  show?: string;
  department?: string;
  sample?: string;
};

/**
 * Sales, Ledger and Commitments of an account, from the billing and accounts feeds (read only).
 * Server side: routes/mobile.php → Mobile\AccountFiguresController.
 */
export const accountFiguresApi = baseApi.injectEndpoints({
  endpoints: build => ({
    accountSales: build.query<AccountSales, {leadNo: string; fy: number}>({
      query: ({leadNo, fy}) => ({url: `/leads/${encodeURIComponent(leadNo)}/sales`, params: {fy}}),
      transformResponse: (response: ApiSuccess<AccountSales>) => response.data,
      providesTags: (_result, _error, {leadNo}) => [{type: 'AccountFigures', id: leadNo}],
    }),

    /** `show` = how many entries to load (the newest ones); "Show more" asks for more. */
    accountLedger: build.query<AccountLedger, {leadNo: string; fy: number; show: number}>({
      query: ({leadNo, fy, show}) => ({url: `/leads/${encodeURIComponent(leadNo)}/ledger`, params: {fy, per_page: show}}),
      transformResponse: (response: ApiSuccess<AccountLedger> & {meta?: {has_more: boolean}}) => ({
        ...response.data,
        has_more: !!response.meta?.has_more,
      }),
      providesTags: (_result, _error, {leadNo}) => [{type: 'AccountFigures', id: leadNo}],
    }),

    /** Every approved special-price quote of the account, measured against what was bought. */
    accountCommitments: build.query<AccountCommitments, string>({
      query: leadNo => `/leads/${encodeURIComponent(leadNo)}/commitments`,
      transformResponse: (response: ApiSuccess<AccountCommitments>) => response.data,
      providesTags: (_result, _error, leadNo) => [{type: 'AccountFigures', id: leadNo}, 'Quotes'],
    }),

    /** The price book: searched, filtered and paged on the server. */
    accountPrices: build.query<PriceBook, PriceBookArgs>({
      query: ({leadNo, page, per_page, search, show, department, sample}) => ({
        url: `/leads/${encodeURIComponent(leadNo)}/prices`,
        params: listQuery({page, per_page: per_page || 20, search, filter: {show: show === 'all' ? undefined : show, department, sample}}),
      }),
      transformResponse: (response: any) => ({rows: response.data || [], meta: response.meta, stats: response.stats, options: response.options}),
      providesTags: (_result, _error, {leadNo}) => [{type: 'AccountFigures', id: leadNo}, 'Quotes'],
    }),
  }),
});

export const {
  useAccountSalesQuery,
  useAccountLedgerQuery,
  useAccountCommitmentsQuery,
  useAccountPricesQuery,
  useLazyAccountPricesQuery,
} = accountFiguresApi;
