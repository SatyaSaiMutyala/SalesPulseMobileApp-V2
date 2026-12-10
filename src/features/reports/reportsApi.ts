import {baseApi} from '../../api/baseApi';
import type {ApiSuccess} from '../../api/types';

/** One figure of the report, ready to show: trends come as text ("▲ 2.2%", "▼ 6.4 pts", "–"). */
export type ReportVital = {
  key: string;
  label: string;
  value: string;
  tag: string;
  rows: {label: string; value: string}[];
  note: string;
};

/** GET /reports: the website's My Trust Reports figures, for the whole company or the person's own accounts. */
export type TrustReport = {
  period: {
    key: string;
    label: string | null;
    from: string;
    to: string;
    heading: string;
  };
  camps: 'in' | 'ex';
  scope: 'company' | 'own' | 'lens';
  /** The lens the figures are narrowed to (management), e.g. {tab: 'lab', values: {lab: ['Begumpet']}}. */
  lens: {tab: string; values: Record<string, string[]>} | null;
  owner: string | null;
  empty: boolean;
  vitals: ReportVital[];
  basket: ReportVital[];
  coverage: {
    from: string | null;
    to: string | null;
    lines: number;
    months: number;
    line: string;
  };
  cached: boolean;
};

export type ReportParams = {
  period: 'day' | 'week' | 'month' | 'quarter' | 'year' | 'custom';
  camps: 'in' | 'ex';
  /** Custom range, Y-m-d. */
  from?: string;
  to?: string;
  /** Management only: narrow by a lens. value = customer code, sales manager or lab; locality uses state / region. */
  tab?: 'all' | 'customer' | 'manager' | 'lab' | 'locality';
  value?: string;
  state?: string;
  region?: string;
  refresh?: boolean;
};

/** One choice in a lens picker; regions also carry their state. */
export type LensOption = {
  value: string;
  label: string;
  note?: string;
  state?: string;
};

/** GET /reports/filters (management): what each lens can be narrowed to, busiest first. */
export type ReportFilters = {
  customers: LensOption[];
  managers: LensOption[];
  labs: LensOption[];
  states: LensOption[];
  regions: LensOption[];
};

/** GET /reports/hub/{key}: the website's Reports dashboards, as the website gets them. */
export type HubKey = 'accounts' | 'dcr' | 'outsource';
export type HubParams = {key: HubKey; period: 'week' | 'month' | 'quarter'};

/** POST /reports/links: a CSV download and a printable page, for the phone's browser (15 minutes). */
export type ReportLinks = {
  records_url: string;
  print_url: string;
  expires_at: string;
};

/** The query string the server reads (empty values left out). */
export const reportQuery = ({refresh, ...p}: ReportParams) => {
  const out: Record<string, string | number> = {};
  Object.entries(p).forEach(([k, v]) => {
    if (v !== undefined && v !== '') {
      out[k] = v as string;
    }
  });
  if (refresh) {
    out.refresh = 1;
  }
  return out;
};

export const reportsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** The report for a period: GET /reports?period&camps (refresh=1 works it out again). */
    trustReport: build.query<TrustReport, ReportParams>({
      query: params => ({url: '/reports', params: reportQuery(params)}),
      transformResponse: (response: ApiSuccess<TrustReport>) => response.data,
    }),

    /** The lens pickers' lists (management only). */
    reportFilters: build.query<ReportFilters, void>({
      query: () => '/reports/filters',
      transformResponse: (response: ApiSuccess<ReportFilters>) => response.data,
    }),

    /** Accounts Analysis, DCR Analysis or the Outsource Dashboard (management only). */
    reportHub: build.query<any, HubParams>({
      query: ({key, period}) => ({
        url: `/reports/hub/${key}`,
        params: {period},
      }),
      transformResponse: (response: ApiSuccess<any>) => response.data,
    }),

    /** Links for Export records and Print, for the same figures as on screen. */
    reportLinks: build.mutation<ReportLinks, ReportParams>({
      query: params => ({
        url: '/reports/links',
        method: 'POST',
        params: reportQuery(params),
      }),
      transformResponse: (response: ApiSuccess<ReportLinks>) => response.data,
    }),
  }),
});

export const {
  useTrustReportQuery,
  useLazyTrustReportQuery,
  useReportFiltersQuery,
  useReportHubQuery,
  useReportLinksMutation,
} = reportsApi;
