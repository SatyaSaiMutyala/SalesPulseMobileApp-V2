import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';

/** One thing waiting for the signed-in person. */
export type ApprovalItem = {
  /** Which module it belongs to. */
  kind: 'quote' | 'camp' | 'lead' | 'proposal' | 'credit';
  /** What to open: the quote number, the camp request number, the lead number or the proposal's id. */
  id: string;
  title: string;
  /** A line of detail: number, who raised it ... */
  sub: string;
  /** What is asked of the person, e.g. "Decide the special prices". */
  need: string;
  /** decide = an approval is waiting for me; answer = my own request is waiting for my reply. */
  action: 'decide' | 'answer';
  /** YYYY-MM-DD */
  since: string;
  /** Rupees, when the item has an amount (quote value, camp cost, lead value). */
  amount: number | null;
};

export type ApprovalCounts = {all: number; decide: number; answer: number; quote: number; camp: number; lead: number; proposal: number; credit: number};

/**
 * Approvals: one inbox across price quotes, camp requests, pipeline leads and proposals.
 * Server side: routes/mobile.php → Mobile\ApprovalController. It refreshes whenever a quote,
 * a camp, a lead or a proposal changes, because it is read from them.
 */
export const approvalsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, filter: {kind, need}}`; a page also carries `counts`. */
    approvals: pagedList<ApprovalItem>(build, '/approvals', ['Quotes', 'Camps', 'Leads', 'Proposals', 'Credit']),
  }),
});

export const {useApprovalsInfiniteQuery} = approvalsApi;
