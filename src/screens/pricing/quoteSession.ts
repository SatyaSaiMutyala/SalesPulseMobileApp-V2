import {
  APOS,
  INR,
  ME,
  ladOkL,
  ladTop,
  ladTopL,
  lbelow,
  lfl,
  mkDraft,
  norm,
  pt,
} from '../../services/pricing';
import {ConfirmSpec, LEAD_STAGE_LABEL, PROSPECT_STAGES, QuoteSession} from './pricingHelpers';

/**
 * Builds the working state for the quote screen from the route params:
 * `{id}` opens an existing request; `{draft}` or `{cust, code, lead, owner}`
 * starts a new draft.
 */
export function createQuoteSession(params: any, pricing: any[], pipeline: any[]): QuoteSession {
  let row: any;
  let isNew = false;
  if (params.id) {
    row = pricing.find((request: any) => request.id === params.id);
  }
  if (!row) {
    const options = params.draft || {
      cust: params.cust || 'New customer',
      code: params.code || params.lead || '',
      lead: params.lead || '',
      owner: params.owner || '',
      sub: 'Test',
      reqFor: params.lead ? 'Lead' : 'Customer',
    };
    // Opened with just a customer name: if it is still a prospect in the
    // pipeline, raise the quote against the lead; otherwise use its client code.
    if (!options.lead && !params.draft && params.cust) {
      const match = pipeline.find(
        (lead: any) => String(lead.n).toLowerCase() === String(params.cust).toLowerCase(),
      );
      if (match) {
        if (LEAD_STAGE_LABEL[match.st] || PROSPECT_STAGES.includes(match.st)) {
          options.lead = match.id;
          options.code = match.id;
          options.owner = match.o;
          options.reqFor = 'Lead';
        } else {
          options.code = match.code || match.id;
        }
      }
    }
    row = mkDraft(options, pricing);
    isNew = true;
  }
  const quote = norm(row);
  return {
    q: quote,
    isNew,
    dirty: false,
    // Someone else's pending request opens in the approver view.
    role: quote.st === 'Pending' && quote.by !== ME ? 'appr' : 'sales',
    pos: APOS[0],
    comp: {kind: 'Test', q: '', lp: '', rp: '', ck: 'vol', cn: '', per: 'month', term: 12, note: ''},
    trail: false,
  };
}

type ActionContext = {
  session: QuoteSession;
  toast: (text: string) => void;
  /** Adds a trail event, re-settles the quote status, saves it and re-renders. */
  commit: (who: string, text: string) => void;
  confirm: (spec: ConfirmSpec) => void;
  /** Marks the quote dirty and re-renders. */
  touch: () => void;
};

export type LineActions = ReturnType<typeof makeLineActions>;

/** Approver and salesperson decisions on quote lines. Lines are mutated in place. */
export function makeLineActions({session, toast, commit, confirm, touch}: ActionContext) {
  const quote = session.q;
  const onLadder = quote.basis === 'ladder';
  /** The approver's base (floor) price for a line at the chosen position, or null. */
  const basePrice = (line: any) => lfl(line, session.pos);

  return {
    basePrice,

    approve: (line: any) => {
      if (lbelow(quote, line, session.pos)) {
        return toast(
          'Below your base price of ' + INR(basePrice(line)) + '. Counter at or above it, or reject.',
        );
      }
      line.st = 'Approved';
      commit(
        'APPROVER',
        'Approved ' +
          line.t +
          (onLadder ? ' on the month-end ladder, up to ' + ladTop(quote) + '% off L2L' : ' at ' + INR(+line.rp)),
      );
    },

    approveAll: () => {
      let approved = 0;
      let belowBase = 0;
      quote.items.forEach((line: any) => {
        if (line.st === 'Pending') {
          if (lbelow(quote, line, session.pos)) {
            belowBase++;
            return;
          }
          line.st = 'Approved';
          approved++;
        }
      });
      if (!approved && belowBase) {
        return toast(
          belowBase +
            ' line' +
            (belowBase > 1 ? 's are' : ' is') +
            ' below your base price. Counter or reject them.',
        );
      }
      if (belowBase) {
        toast(belowBase + ' line' + (belowBase > 1 ? 's' : '') + ' below your base price left pending.');
      }
      commit(
        'APPROVER',
        'Approved all pending lines (' +
          approved +
          ')' +
          (belowBase ? ', ' + belowBase + ' left pending below base price' : ''),
      );
    },

    sendCounter: (line: any) => {
      if (line.cm === 'ladder') {
        if (!(+line.ccn > 0)) {
          return toast('Enter the counter commitment quantity.');
        }
        if (!ladOkL(line.cl)) {
          return toast('Fix the ladder discounts first.');
        }
        const top = ladTopL(line.cl);
        const topStepPrice = Math.max(1, Math.round(+line.lp * (1 - top / 100)));
        const base = basePrice(line);
        if (base != null && topStepPrice < base) {
          return toast(
            'A ' +
              top +
              '% discount takes the price to ' +
              INR(topStepPrice) +
              ', below your base price of ' +
              INR(base) +
              '. The most you can offer is ' +
              Math.max(0, Math.floor(100 * (1 - base / +line.lp))) +
              '% off L2L.',
          );
        }
        line.st = 'Countered';
        line.cp = topStepPrice;
        line.ui = null;
        return commit(
          'APPROVER',
          'Rejected the requested price on ' +
            line.t +
            ' and countered with a month-end ladder, up to ' +
            top +
            '% off L2L, commitment ' +
            line.ccn +
            '/' +
            (line.cper || line.per) +
            (line.cterm ? ', ' + line.cterm + ' months' : ''),
        );
      }
      if (!(+line.cp > 0)) {
        line.cp = line.rp;
      }
      const base = basePrice(line);
      if (base != null && +line.cp < base) {
        return toast('Your base price is ' + INR(base) + '. You cannot counter below it.');
      }
      line.st = 'Countered';
      line.cp = +line.cp || +line.rp;
      line.ui = null;
      commit(
        'APPROVER',
        'Countered ' +
          line.t +
          ': ' +
          INR(line.cp) +
          (line.ccn ? ', commitment ' + line.ccn + '/' + (line.cper || line.per) : '') +
          (line.cterm ? ', ' + line.cterm + ' months' : ''),
      );
    },

    reject: (line: any) => {
      if (!String(line.rnote || '').trim()) {
        return toast('Add the reason for rejecting.');
      }
      line.st = 'Rejected';
      line.ui = null;
      commit('APPROVER', 'Rejected ' + line.t + ': ' + line.rnote);
    },

    /** Salesperson accepts the approver's counter: its price, commitment, period, term and ladder take over. */
    acceptCounter: (line: any) => {
      line.rp = +line.cp;
      if (line.ccn) {
        line.cn = +line.ccn;
      }
      if (line.cper) {
        line.per = line.cper;
      }
      line.lad = line.cm === 'ladder' ? JSON.parse(JSON.stringify(line.cl)) : null;
      if (line.cterm) {
        line.term = +line.cterm;
      }
      line.st = 'Accepted';
      commit(
        'SALES',
        'Accepted the counter on ' +
          line.t +
          (line.lad
            ? ' on the month-end ladder, up to ' + ladTopL(line.lad) + '% off L2L'
            : ' at ' + INR(line.rp)),
      );
    },

    declineCounter: (line: any) => {
      line.st = 'Rejected';
      line.rnote = 'Counter declined by salesperson';
      commit('SALES', 'Declined the counter on ' + line.t);
    },

    /** Salesperson sends a new price back: the line returns to Pending for another round. */
    counterBack: (line: any) => {
      const price = +(line.sp !== undefined && line.sp !== ''
        ? line.sp
        : line.cm === 'ladder'
        ? line.rp
        : line.cp || line.rp);
      if (!(price > 0)) {
        return toast('Enter your counter price.');
      }
      const hasCommitment = pt(quote) || line.cm === 'ladder' || !!line.lad;
      const approverOffer = line.cm === 'ladder' ? 'ladder offer' : INR(+line.cp);
      const quantity = line.scn !== undefined && line.scn !== '' ? +line.scn : null;
      line.rp = price;
      if (hasCommitment) {
        if (quantity !== null && quantity > 0) {
          line.cn = quantity;
        } else if (line.ccn) {
          line.cn = +line.ccn;
        }
        if (line.sper || line.cper) {
          line.per = line.sper || line.cper;
        }
      }
      line.term = +(line.sterm || line.cterm || line.term);
      line.rd = (line.rd || 1) + 1;
      const event =
        'Countered back on ' +
        line.t +
        ' at ' +
        INR(price) +
        (hasCommitment ? ', commitment ' + line.cn + '/' + line.per : '') +
        ', ' +
        line.term +
        " months, after the approver's " +
        approverOffer +
        ' (round ' +
        line.rd +
        ')';
      ['cp', 'ccn', 'cper', 'cterm', 'cm', 'sp', 'scn', 'sper', 'sterm'].forEach(key => (line[key] = ''));
      line.cl = null;
      line.lad = null;
      line.ui = null;
      line.st = 'Pending';
      line.rnote = '';
      commit('SALES', event);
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
