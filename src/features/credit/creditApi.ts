import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';

/** A credit limit request, with the website's short keys (CreditLimitRequestResource). */
export type CreditRequest = {
  id: string;
  lead: string;
  cust: string;
  code: string;
  /** raised on (YYYY-MM-DD) */
  d: string;
  from: number;
  to: number;
  /** reason */
  rs: string;
  /** note for the approver */
  nt: string | null;
  /** "reason — note", as the website shows it */
  why: string;
  by: string;
  /** "Area Manager" / "Regional Manager" while pending; who decided (e.g. CMD) after */
  ap: string;
  /** Pending approval | Approved | Declined */
  st: string;
  dd: string | null;
  dby: string | null;
  an: string | null;
  can?: {decide: boolean};
};

/** A postpaid customer's Credit limit card (the website's crBlock). */
export type CreditCard = {
  lead: string;
  cust: string;
  code: string;
  postpaid: boolean;
  limit: number;
  /** ₹25,000: every postpaid client code starts with it */
  start: number;
  out: number;
  od: number;
  /** % of the limit used by the outstanding */
  used: number;
  /** average monthly billing */
  avg: number;
  /** average days to pay, or null */
  dtp: number | null;
  pending: CreditRequest | null;
  /** newest first; the last row is the policy line (by "System") */
  history: CreditRequest[];
  can_request: boolean;
  reasons: string[];
};

/** A client a new request can be for (GET /credit-limits/accounts). */
export type CreditAccount = {
  lead: string;
  cust: string;
  code: string;
  city: string;
  limit: number;
  /** the new limit already asked for, while a request is pending */
  pending: number | null;
};

/**
 * Credit limit requests: a postpaid customer's limit and its increases, by the website's rules.
 * Server side: routes/mobile.php → Mobile\CreditLimitController.
 */
export const creditApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** GET /leads/{lead}/credit */
    creditCard: build.query<CreditCard, string>({
      query: lead => `/leads/${encodeURIComponent(lead)}/credit`,
      transformResponse: (response: ApiSuccess<CreditCard>) => response.data,
      providesTags: (_result, _error, lead) => [{type: 'Credit', id: lead}],
      extraOptions: {silent: true},
    }),

    /** POST /leads/{lead}/credit {to, rs, nt}: raise an increase. */
    raiseCredit: build.mutation<ApiSuccess<{request: CreditRequest; card: CreditCard}>, {lead: string; to: number; rs: string; nt?: string}>({
      query: ({lead, ...body}) => ({url: `/leads/${encodeURIComponent(lead)}/credit`, method: 'POST', body}),
      invalidatesTags: (_result, _error, {lead}) => [{type: 'Credit', id: lead}, 'Credit', 'Leads'],
    }),

    /** GET /credit-limits: the requests this person raised (or raised on their accounts); a page carries `counts`. */
    creditRequests: pagedList<CreditRequest>(build, '/credit-limits', ['Credit']),

    /** GET /credit-limits/accounts: their postpaid clients, for a new request. */
    creditAccounts: pagedList<CreditAccount>(build, '/credit-limits/accounts', ['Credit', 'Leads']),

    /** GET /credit-limits/{id}: one request, with the customer's card. */
    creditRequest: build.query<{request: CreditRequest; card: CreditCard | null}, string>({
      query: id => `/credit-limits/${encodeURIComponent(id)}`,
      transformResponse: (response: ApiSuccess<{request: CreditRequest; card: CreditCard | null}>) => response.data,
      providesTags: (_result, _error, id) => [{type: 'Credit', id}],
    }),

    /** POST /credit-limits/{id}/decision {st: Approved | Declined, an} */
    decideCredit: build.mutation<ApiSuccess<{request: CreditRequest; card: CreditCard | null}>, {id: string; st: 'Approved' | 'Declined'; an?: string}>({
      query: ({id, ...body}) => ({url: `/credit-limits/${encodeURIComponent(id)}/decision`, method: 'POST', body}),
      invalidatesTags: (result, _error, {id}) => [{type: 'Credit', id}, {type: 'Credit', id: result?.data.request.lead || ''}, 'Credit', 'Leads'],
    }),
  }),
});

export const {
  useCreditCardQuery,
  useRaiseCreditMutation,
  useCreditRequestQuery,
  useDecideCreditMutation,
  useCreditRequestsInfiniteQuery,
  useCreditAccountsInfiniteQuery,
} = creditApi;
