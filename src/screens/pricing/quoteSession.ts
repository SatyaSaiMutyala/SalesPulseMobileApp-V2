import {ladOkL, norm} from '../../services/pricing';
import type {Quote, QuoteAction, QuoteDraft} from '../../features/quotes/quotesApi';
import {ConfirmSpec, QuoteSession} from './pricingHelpers';

/**
 * The working copy of a quote on the quote screen, made from what the server sent.
 *
 * A draft is edited on this copy and sent with "Save draft" or "Submit". Every other step
 * (approve, counter, reject, accept ...) is sent to the server straight away; the server
 * decides, and its answer replaces this copy.
 */
export function createQuoteSession(serverQuote: Quote): QuoteSession {
  const quote = norm(serverQuote);
  // norm() keeps the fields the screen edits; these come from the server and are shown as they are.
  quote.items.forEach((line: any, index: number) => {
    const source = serverQuote.items[index] || {};
    line.code = source.code || '';
    line.fl = source.fl ?? null;
    line.below = !!source.below;
    line.ex = source.ex || '';
    // The line's negotiation history (requested, countered, approved ...), shown under the line.
    line.hx = Array.isArray(source.hx) ? source.hx : [];
    // Who may decide it (the server's rule): this person or not, and who it needs.
    line.can_decide = !!source.can_decide;
    line.needs_text = source.needs_text || '';
    line.disc_pct = source.disc_pct;
    // The reason given when a repeat within 6 months was approved again.
    line.rreason = source.rreason || '';
    // A create-your-own package's tests ({c, n, lp}); an old request's CYO keeps its member list.
    if (Array.isArray(source.tests)) {
      line.tests = source.tests;
    }
    if (Array.isArray(source.mem)) {
      line.mem = source.mem;
    }
    // A test's sample type (as the website): one (`smp`), or any of its codes (`anyS`, `alt`); `mt` its method.
    line.smp = source.smp || '';
    line.anyS = !!source.anyS;
    line.alt = Array.isArray(source.alt) ? source.alt : null;
    line.mt = source.mt || '';
  });
  quote.can = serverQuote.can;
  quote.serverRole = serverQuote.role;
  quote.position = serverQuote.position;
  quote.tiers = serverQuote.tiers || [];
  return {
    q: quote,
    isNew: false,
    dirty: false,
    // The server says who this person is on this quote; a viewer sees the sales view, read only.
    role: serverQuote.role === 'approver' ? 'appr' : 'sales',
    pos: serverQuote.position || '',
    comp: {kind: 'Test', q: '', code: '', smp: '', anyS: false, alt: null, mt: '', lp: '', rp: '', ck: 'vol', cn: '', per: 'month', term: 12, note: ''},
    trail: false,
  };
}

/** What "Save draft" sends: the content of the draft, never its status or totals. */
export function draftOf(quote: any): QuoteDraft {
  return {
    basis: quote.basis || null,
    mv: +quote.mv || 0,
    ladder: quote.basis === 'ladder' ? quote.ladder : null,
    sub: quote.sub,
    notes: {s: String(quote.notes?.s || '')},
    items: quote.items.map((line: any) => ({
      code: line.code || undefined,
      kind: line.kind,
      t: line.t,
      lp: +line.lp,
      rp: +line.rp,
      ck: line.ck,
      cn: line.cn === '' ? undefined : +line.cn,
      per: line.per,
      term: +line.term,
      note: line.note || '',
      // A CYO package is its tests; the server prices it as the sum of their L2L prices.
      ...(line.kind === 'CYO' && Array.isArray(line.tests) ? {tests: line.tests} : {}),
      ...(Array.isArray(line.mem) ? {mem: line.mem} : {}),
      ...(line.kind === 'Test' && line.anyS ? {anyS: true, alt: line.alt || []} : {}),
      ...(line.kind === 'Test' && !line.anyS && line.smp ? {smp: line.smp} : {}),
      ...(line.kind === 'Test' && line.mt ? {mt: line.mt} : {}),
    })),
  };
}

type ActionContext = {
  session: QuoteSession;
  toast: (text: string) => void;
  /** Sends one step to the server; the screen is redrawn from its answer. */
  act: (step: QuoteAction) => void;
  confirm: (spec: ConfirmSpec) => void;
  /** Marks the quote dirty and re-renders. */
  touch: () => void;
  /** Re-renders only (a panel opened or closed). */
  refresh?: () => void;
  /** Whether a line repeats a special price this client got in the 6 months before the request (the Approval check). */
  isRepeat?: (line: any) => boolean;
};

export type LineActions = ReturnType<typeof makeLineActions>;

/** Approver and salesperson decisions on quote lines. Each one is a step sent to the server. */
export function makeLineActions({session, toast, act, confirm, touch, refresh = touch, isRepeat = () => false}: ActionContext) {
  const quote = session.q;
  /** A line is named to the server by its position in the quote (1 = first). */
  const at = (line: any) => quote.items.indexOf(line) + 1;
  /** The lowest price this approver may agree to on a line (from the Price Master), or null. */
  const basePrice = (line: any): number | null => (line.fl == null ? null : +line.fl);
  const numberOrNothing = (value: any) => (value === '' || value == null ? undefined : +value);

  return {
    basePrice,

    /**
     * Approve a line. A repeat within 6 months needs a reason, as on the website: the first tap opens the
     * reason box on the line (line.ui 'rpt'); "Approve with reason" sends it.
     */
    approve: (line: any) => {
      if (isRepeat(line)) {
        line.ui = 'rpt';
        return refresh();
      }
      act({action: 'approve', line: at(line)});
    },

    approveWithReason: (line: any) => {
      const reason = String(line.rreason || '').trim();
      if (!reason) {
        return toast('Add the reason for approving a repeat within 6 months.');
      }
      act({action: 'approve', line: at(line), reason});
    },

    approveAll: () => act({action: 'approve_all'}),

    sendCounter: (line: any) => {
      if (line.cm === 'ladder') {
        if (!(+line.ccn > 0)) {
          return toast('Enter the counter commitment quantity.');
        }
        if (!ladOkL(line.cl)) {
          return toast('Fix the ladder discounts first.');
        }
        return act({
          action: 'counter_ladder',
          line: at(line),
          cl: line.cl,
          ccn: +line.ccn,
          cper: line.cper || undefined,
          cterm: numberOrNothing(line.cterm),
        });
      }
      act({
        action: 'counter',
        line: at(line),
        // No price typed means "counter at the price asked", as on the website.
        cp: +line.cp > 0 ? +line.cp : +line.rp,
        ccn: numberOrNothing(line.ccn),
        cper: line.cper || undefined,
        cterm: numberOrNothing(line.cterm),
      });
    },

    reject: (line: any) => {
      if (!String(line.rnote || '').trim()) {
        return toast('Add the reason for rejecting.');
      }
      act({action: 'reject', line: at(line), rnote: String(line.rnote).trim()});
    },

    /** Salesperson accepts the approver's counter: its price, commitment, period, term and ladder take over. */
    acceptCounter: (line: any) => act({action: 'accept', line: at(line)}),

    declineCounter: (line: any) => act({action: 'decline', line: at(line)}),

    /**
     * Salesperson sends a new price back: the line returns to Pending for another round. Sending
     * back exactly the counter's price and terms accepts the counter (the server decides, as the website).
     */
    counterBack: (line: any) => {
      const price = +(line.sp !== undefined && line.sp !== ''
        ? line.sp
        : line.cm === 'ladder'
        ? line.rp
        : line.cp || line.rp);
      if (!(price > 0)) {
        return toast('Enter your counter price.');
      }
      act({
        action: 'counter_back',
        line: at(line),
        sp: price,
        scn: numberOrNothing(line.scn),
        sper: line.sper || undefined,
        sterm: numberOrNothing(line.sterm),
      });
    },

    remove: (line: any, index: number) =>
      confirm({
        t: 'Remove this line?',
        m: line.t + ' will be removed from the quote.',
        b: [
          ['Cancel', 'o', () => {}],
          [
            'Remove',
            'd',
            () => {
              quote.items.splice(index, 1);
              touch();
            },
          ],
        ],
      }),
  };
}
