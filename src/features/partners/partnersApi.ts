import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';

/** What the signed-in person may do with a request (decided by the server). */
export type PartnerCan = {
  raiser: boolean;
  edit: boolean;
  submit: boolean;
  decide: boolean;
  /** The desk the decision is made for, when it is not the CMD's own: CGO or CFO. */
  for: string | null;
  conditions: boolean;
};

/**
 * A partnering request in full. Its own fields have the website's short keys (seq, id, f, st,
 * ct, dm, rv, vc, cx, ox, just, fit, risk, ev ...), so it is kept loose; the server's extras are typed.
 */
export type PartnerRequest = Record<string, any> & {
  seq: number;
  /** The request number, e.g. SP365/CAPEX/SIS/2026/0050. */
  id: string;
  f: string;
  /** Draft | With CGO | With CFO | With CMD | Sanctioned | Returned | Declined */
  st: string;
  /** The financial case, worked out on the server (the app shows the same sums while typing). */
  calc: {inv: number; pay: number | null; be: number | null; npv: number; irr: number; y3m: number; ppd: number; steadyE: number};
  score: {tot: number; verdict: string; msg: string; jd: number; fails: number; failed: string[]; hard: boolean; ok: boolean};
  /** CGO | CFO | CMD while it waits for a decision. */
  owner: string | null;
  /** Waiting for me: an approval to give, or my own request returned for rework. */
  queue: boolean;
  /** Raised by me and still moving. */
  in_progress: boolean;
  can: PartnerCan;
};

/** The policy book the maths runs on, plus who the signed-in person is here. */
export type PartnerOptions = {
  FM: any[][];
  POL: Record<string, number>;
  BOOK: Record<string, any>;
  JB: [string, string][];
  FITQ: [string, string[]][];
  RISKQ: [string, string[]][];
  statuses: string[];
  /** Management decides; everyone else raises and follows their own requests. */
  approver: boolean;
  me: string;
};

export type PartnerCounts = Record<string, number>;

/**
 * Partnering requests (new-centre investment).
 * Server side: routes/mobile.php → Mobile\PartnerRequestController (rules in App\Support\Mobile\Partners).
 */
export const partnersApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, filter: {status, format, queue, mine}}`; a page also carries `counts`. */
    partnerRequests: pagedList<PartnerRequest>(build, '/partner-requests', ['PartnerRequests']),

    partnerOptions: build.query<PartnerOptions, void>({
      query: () => '/partner-requests/options',
      transformResponse: (response: ApiSuccess<PartnerOptions>) => response.data,
      keepUnusedDataFor: 3600,
    }),

    /** Saves the raiser's draft: a new one when `seq` is left out (then `form.f` says the format). */
    savePartnerDraft: build.mutation<ApiSuccess<PartnerRequest>, {seq?: number; form: Record<string, any>}>({
      query: ({seq, form}) =>
        seq ? {url: `/partner-requests/${seq}`, method: 'PUT', body: form} : {url: '/partner-requests', method: 'POST', body: form},
      invalidatesTags: ['PartnerRequests'],
    }),

    /** `submit` (raiser) · `ok` · `conditions` · `return` · `decline` (approver), with a `note` where one is needed. */
    partnerAction: build.mutation<ApiSuccess<PartnerRequest>, {seq: number; action: string; note?: string}>({
      query: ({seq, ...body}) => ({url: `/partner-requests/${seq}/actions`, method: 'POST', body}),
      invalidatesTags: ['PartnerRequests'],
    }),
  }),
});

export const {
  usePartnerRequestsInfiniteQuery,
  usePartnerOptionsQuery,
  useSavePartnerDraftMutation,
  usePartnerActionMutation,
} = partnersApi;
