/**
 * Special-pricing requests: catalogue, customers, commitment bases, discount
 * ladders and the draft / totals / settlement helpers the pricing screens use.
 *
 * Dummy logic for the UI build — the fixed dates (NOW, the validity start) are
 * the prototype's and stay as they are until the APIs are wired in.
 */
import {pricingCatalog, pricingData} from '../data';

/** Test catalogue as `[name, listedPrice]` rows (the same array as `pricingCatalog.CAT`). */
export const CAT: any[] = pricingCatalog.CAT;

/** Customers as `[name, clientCode]` rows (the same array as `pricingCatalog.CUSTS`). */
export const CUSTS: any[] = pricingCatalog.CUSTS;

/** The signed-in user who raises pricing requests. */
export const ME: string = pricingData.ME;

/** The prototype's fixed "today", as shown on requests. */
export const NOW: string = pricingData.NOW;

/** Pickable catalogue by line kind (Test / Package / CYO): `{n: name, lp: listed price, c: code}`. */
export const CATX: Record<string, any[]> = pricingData.CATX;

/** Commitment bases as `[key, title, description, example]`. */
export const BASIS: any[] = pricingData.BASIS;

/** Short display name of each commitment basis, by key. */
export const BN: Record<string, string> = pricingData.BN;

/** Multiplier that converts a per-period commitment into a monthly one. */
export const MUL: Record<string, number> = pricingData.MUL;

/** Commitment periods a line can be committed per. */
export const PERS: string[] = pricingData.PERS;

/**
 * Base-price master: `pos` is the position chain (top first) with each
 * position's margin %, `items` the base price of every test / package.
 * Screens edit this object in place, so every helper reads it live.
 */
export const BPM: any = pricingData.BPM;

/** Keys of the positions that are allowed to approve. */
export const APOS: string[] = pricingData.APOS;

/** Example lines for the bulk-upload sheet: `[name, kind, listed, requested, commitment]`. */
export const SAMPLE: any[] = pricingData.SAMPLE;

/** Header row of the bulk-upload CSV template. */
export const TPL: string = pricingData.TPL;

/** Day a newly approved price starts from (validity is counted from here). */
const VALID_FROM = new Date(2026, 10, 24);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Last day of validity for a price valid `termMonths` months (12 when blank). */
export const endOf = (termMonths?: any): Date => {
  const end = new Date(VALID_FROM);
  end.setMonth(end.getMonth() + (+termMonths || 12));
  end.setDate(end.getDate() - 1);
  return end;
};

/** Formats a Date as "DD Mon YYYY". */
export const fD = (date: Date): string =>
  String(date.getDate()).padStart(2, '0') + ' ' + MONTHS[date.getMonth()] + ' ' + date.getFullYear();

/** Discount % of a price against the listed price (0 when there is no listed price). */
export const dp = (listedPrice: number, price: number): number =>
  listedPrice > 0 ? Math.round(100 * (1 - price / listedPrice)) : 0;

/** Rounded number with Indian digit grouping. */
export const num = (value: number): string => Math.round(value).toLocaleString('en-IN');

/** ₹ amount with Indian digit grouping, rounded to the rupee. */
export const INR = (value?: any): string => '₹' + Math.round(+value || 0).toLocaleString('en-IN');

/** Approval chain needed for a monthly committed value. */
export const tiersFor = (monthlyValue: number): string[] =>
  monthlyValue > 5e5
    ? ['Area Manager', 'Regional Manager', 'State Manager']
    : monthlyValue > 1e5
    ? ['Area Manager', 'Regional Manager']
    : ['Area Manager'];

/** Customers with no billing history yet. */
const NEW_CUSTOMER_STANDING: Record<string, any> = {
  HR183DCPP: {rev: 0, out: null, def: null, rate: null, arpp: null, arpt: null, ptr: null},
  HR014DCPP: {rev: 0, out: null, def: null, rate: null, arpp: null, arpt: null, ptr: null},
};

/** Account standing of a client code: revenue, outstanding, defaults, rating and averages. */
export const standOf = (clientCode: string): any =>
  NEW_CUSTOMER_STANDING[clientCode] || {
    rev: 185e3,
    out: 62e3,
    def: 'None in 12 months',
    rate: 'B',
    arpp: 640,
    arpt: 285,
    ptr: 2.2,
  };

/** Cumulative margin multiplier from the top of the chain down to (and including) a position. */
const marginDownTo = (master: any, positionKey: string): number => {
  let multiplier = 1;
  for (const position of master.pos) {
    multiplier *= 1 + (+position.pc || 0) / 100;
    if (position.k === positionKey) {
      break;
    }
  }
  return multiplier;
};

/** Floor price of a line (`line.t` is the test name) for a position (CMD when blank); null when the test has no base price. */
export const lfl = (line: any, positionKey?: string): number | null => {
  const item = BPM.items.find((entry: any) => entry.n.toLowerCase() === String(line.t).toLowerCase());
  return item ? Math.ceil(+item.b * marginDownTo(BPM, positionKey || 'CMD') - 1e-9) : null;
};

/** True when the request's basis carries a commitment on every line (per-test or ladder). */
export const pt = (request: any): boolean => request.basis === 'test' || request.basis === 'ladder';

/** A fresh default month-end discount ladder: `tiers` are `[% of commitment met, % discount]`. */
export const LADD = (): any => ({
  mode: 'slab',
  tiers: [
    [60, 5],
    [70, 10],
    [80, 15],
    [90, 20],
    [100, 30],
  ],
  single: 30,
});

/** Highest discount % a ladder can pay out. */
export const ladTopL = (ladder: any): number =>
  ladder.mode === 'single' ? +ladder.single || 0 : Math.max(0, ...ladder.tiers.map((tier: any) => +tier[1] || 0));

/** True when a ladder is valid: every discount within 1–60% and never falling from one step to the next. */
export const ladOkL = (ladder: any): boolean => {
  if (!ladder) {
    return false;
  }
  if (ladder.mode === 'single') {
    return +ladder.single > 0 && +ladder.single <= 60;
  }
  let previous = 0;
  return ladder.tiers.every((tier: any) => {
    const discount = +tier[1];
    const valid = discount > 0 && discount <= 60 && discount >= previous;
    previous = discount;
    return valid;
  });
};

/** Highest discount % of a request's ladder (the default ladder when it has none). */
export const ladTop = (request: any): number => ladTopL(request.ladder || LADD());

/** True when the request's own ladder is valid. */
export const ladOk = (request: any): boolean => ladOkL(request.ladder);

/** Price of a listed price after the request's top ladder discount (never below ₹1). */
export const ladRp = (listedPrice: number, request: any): number =>
  Math.max(1, Math.round(listedPrice * (1 - ladTop(request) / 100)));

/** On a ladder request, resets every non-countered line's requested price to the ladder price. */
export const ladSync = (request: any): void => {
  if (request.basis === 'ladder') {
    request.items.forEach((line: any) => {
      if (line.st !== 'Countered') {
        line.rp = ladRp(+line.lp, request);
      }
    });
  }
};

/** Effective requested price of a line: the ladder price on ladder requests, else the line's own. */
export const leff = (request: any, line: any): number =>
  request.basis === 'ladder' ? ladRp(+line.lp, request) : +line.rp;

/** True when a line's effective price is below the floor price for a position. */
export const lbelow = (request: any, line: any, positionKey?: string): boolean => {
  const floor = lfl(line, positionKey);
  return floor != null && leff(request, line) < floor;
};

/** True when the approver countered the line with a ladder. */
export const lcnt = (line: any): boolean => line.st === 'Countered' && line.cm === 'ladder';

/** Commitment period in force on a line (the countered one while a counter is open). */
export const lper = (line: any): string => (line.st === 'Countered' && line.cper ? line.cper : line.per);

/** True when the line carries its own commitment (per-test / ladder basis, ladder counter or an agreed ladder). */
export const lptl = (request: any, line: any): boolean => pt(request) || lcnt(line) || !!line.lad;

/** Monthly committed value of a line at a given price (0 when the line has no commitment of its own). */
export const lm = (request: any, line: any, price: number): number => {
  if (!lptl(request, line)) {
    return 0;
  }
  const commitment = +(line.st === 'Countered' && line.ccn ? line.ccn : line.cn) || 0;
  const perMonth = MUL[lper(line)] || 1;
  return (line.ck === 'val' ? commitment : price * commitment) * perMonth;
};

/**
 * Totals of a request: monthly value requested / approved, line counts by
 * status (pending, approved, rejected, countered), line count and the
 * value-weighted average discount %.
 */
export function tot(request: any): any {
  const lines = request.items;
  let requested = 0;
  let approved = 0;
  let pendingCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;
  let counteredCount = 0;
  let weightTotal = 0;
  let weightedDiscount = 0;
  lines.forEach((line: any) => {
    if (line.st === 'Pending' || line.st === 'Draft') {
      pendingCount++;
    } else if (line.st === 'Approved' || line.st === 'Accepted') {
      approvedCount++;
    } else if (line.st === 'Countered') {
      counteredCount++;
    } else {
      rejectedCount++;
    }
    if (line.st !== 'Rejected') {
      const monthly = lm(request, line, +line.rp);
      if (pt(request)) {
        requested += monthly;
        if (line.st === 'Approved' || line.st === 'Accepted') {
          approved += monthly;
        }
      }
      const weight = (pt(request) && monthly) || 1;
      weightTotal += weight;
      weightedDiscount += weight * (line.lp > 0 ? 1 - line.rp / line.lp : 0);
    }
  });
  if (request.basis === 'overall') {
    requested = +request.mv || 0;
    approved = lines.length && approvedCount === lines.length ? requested : 0;
  }
  return {
    req: requested,
    appr: approved,
    pend: pendingCount,
    ap: approvedCount,
    rj: rejectedCount,
    ct: counteredCount,
    n: lines.length,
    disc: weightTotal ? (weightedDiscount / weightTotal) * 100 : 0,
  };
}

/** Commitment of a line as display text, e.g. "75 tests / month" or "₹50,000 value / month". */
export const cmtT = (request: any, line: any): string => {
  if (!lptl(request, line)) {
    return 'Part of the overall business value';
  }
  const commitment = line.st === 'Countered' && line.ccn ? line.ccn : line.cn;
  return (
    (line.ck === 'val' ? '₹' + num(+commitment) + ' value' : num(+commitment) + ' tests') + ' / ' + lper(line)
  );
};

/**
 * Builds a new draft list row. `options`: cust, code, reqFor, sub, owner, lead
 * (lead id) and from (id of a request to copy basis, ladder and lines from).
 */
export function mkDraft(options: any, requests: any[]): any {
  const nextNumber =
    Math.max(...requests.filter(request => request.id.startsWith('QV2')).map(request => +request.id.slice(4)), 0) + 1;
  const source = options.from ? requests.find(request => request.id === options.from) : null;
  const draft: any = {
    id: 'QV2-' + String(nextNumber).padStart(4, '0'),
    old: 0,
    cust: String(options.cust).toUpperCase(),
    code: options.code || '—',
    reqFor: options.reqFor || (options.lead ? 'Lead' : 'Customer'),
    sub: options.sub || 'Test',
    lines: 0,
    appr: 0,
    pend: 0,
    val: 0,
    by: options.owner || ME,
    on: NOW,
    st: 'Draft',
    note: '',
  };
  draft.lead = options.lead || '';
  // Version number among the quotes raised for the same lead.
  draft.v = options.lead ? requests.filter(request => request.lead === options.lead).length + 1 : 0;
  draft.basis = (source && source.basis) || null;
  draft.mv = (source && source.mv) || '';
  draft.ladder = source && source.ladder ? JSON.parse(JSON.stringify(source.ladder)) : null;
  draft.items =
    source && source.items
      ? source.items.map((line: any) => Object.assign({}, line, {st: 'Draft', cp: '', ccn: ''}))
      : [];
  return draft;
}

/** Deep-copies a list row into the editable working request, filling every default the detail screen expects. */
export function norm(row: any): any {
  const request = JSON.parse(JSON.stringify(row));
  request.mv = request.mv || '';
  request.basis = request.basis || null;
  if (request.basis === 'ladder' && !request.ladder) {
    request.ladder = LADD();
  }
  request.items = (request.items || []).map((line: any, index: number) => ({
    id: index + 1,
    kind: line.kind || 'Test',
    t: line.t,
    lp: +line.lp,
    rp: +line.rp,
    ck: line.ck || 'vol',
    cn: line.cn != null ? line.cn : line.vol || '',
    per: line.per || 'month',
    term: line.term || 12,
    note: line.note || '',
    st: line.st || (request.st === 'Draft' ? 'Draft' : request.st === 'Partial' ? 'Approved' : request.st),
    cp: line.cp || '',
    ccn: line.ccn || '',
    rd: line.rd || 1,
    cper: line.cper || '',
    cm: line.cm || '',
    cl: line.cl || null,
    lad: line.lad || null,
    cterm: line.cterm || '',
    rnote: line.rnote || '',
    ui: null,
  }));
  request.notes = request.notes || {s: '', a: ''};
  request.trail = request.trail || [[request.on.slice(0, 6), 'SALES', 'Quote started for ' + request.cust]];
  request.submitted = request.st !== 'Draft';
  return request;
}

/** Submission checklist for a request as `[label, passed]` rows. */
export function ready(request: any): any[] {
  const totals = tot(request);
  const checklist: any[] = [];
  checklist.push(['Commitment basis chosen', !!request.basis]);
  if (request.basis === 'overall') {
    checklist.push(['Monthly business value entered', +request.mv > 0]);
  }
  if (request.basis === 'ladder') {
    checklist.push(['Discount ladder is valid', ladOk(request)]);
  }
  checklist.push(['At least one test or package added', totals.n > 0]);
  checklist.push([
    'Every price is below the listed price',
    totals.n > 0 && request.items.every((line: any) => +line.rp > 0 && +line.rp < +line.lp),
  ]);
  if (pt(request)) {
    checklist.push(['Every line has a commitment', totals.n > 0 && request.items.every((line: any) => +line.cn > 0)]);
  }
  return checklist;
}

/** Recomputes the request's overall status and its short note from the line statuses (mutates the request). */
export function settle(request: any): void {
  const totals = tot(request);
  request.st = totals.pend
    ? 'Pending'
    : totals.ct
    ? 'Countered'
    : totals.ap
    ? totals.rj
      ? 'Partial'
      : request.items.some((line: any) => line.st === 'Accepted')
      ? 'Accepted'
      : 'Approved'
    : 'Rejected';
  request.note =
    request.st === 'Pending'
      ? 'with ' + tiersFor(tot(request).req)[0]
      : request.st === 'Countered'
      ? 'awaiting sales'
      : request.st === 'Approved' || request.st === 'Partial'
      ? 'by ' + tiersFor(totals.req).slice(-1)[0]
      : request.st === 'Accepted'
      ? 'counter accepted'
      : 'by approver';
}

/** Converts the working request back into a list row (counts, monthly value, per-line volume and expiry). */
export function toRow(request: any): any {
  const copy = JSON.parse(JSON.stringify(request));
  const totals = tot(copy);
  copy.items.forEach((line: any) => delete line.ui);
  return {
    id: copy.id,
    old: 0,
    cust: copy.cust,
    code: copy.code,
    reqFor: copy.reqFor || 'Customer',
    sub: copy.sub,
    lines: totals.n,
    appr: totals.ap,
    pend: totals.pend + totals.ct,
    val: Math.round(totals.req),
    by: copy.by,
    on: copy.on,
    st: copy.st,
    note: copy.note || '',
    basis: copy.basis,
    ladder: copy.basis === 'ladder' ? copy.ladder : null,
    mv: copy.basis === 'overall' ? +copy.mv : 0,
    items: copy.items.map((line: any) =>
      Object.assign({}, line, {
        vol: line.ck === 'vol' ? +line.cn : 0,
        ex: endOf(line.term).toISOString().slice(0, 10),
      }),
    ),
    lead: copy.lead,
    v: copy.v,
    notes: copy.notes,
    trail: copy.trail,
  };
}
