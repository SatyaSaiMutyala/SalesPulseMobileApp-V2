import type {QuoteCheck} from '../../features/quotes/quotesApi';
import {INR, ladRp, num} from '../../services/pricing';

/**
 * "Repeat within 6 months", as the website (pricing.2.js repOf / repAgo / repPerf / repSug / norepH):
 * the Approval check (GET /quotes/{id}/check, tests[k].rep) gives, for each test, this client's latest
 * special price on the same test approved on another request in the six months before this request was
 * raised, and how it has been used since. The approver sees it under the line with a suggestion, and
 * approving it again needs a reason.
 */

/** tests[k].rep from the server (App\Http\Controllers\PricingCheckController::test). */
export type Repeat = {
  price: number;
  /** YYYY-MM-DD the earlier price was approved */
  on: string;
  /** days and whole months before this request was raised */
  days: number;
  moAgo: number;
  /** tests / month committed then, or null */
  cmt: number | null;
  /** the earlier request, e.g. "QN-1042" */
  ref: string | null;
  still: boolean;
  /** billing months since it started, their average, and that as % of the commitment */
  sinceN: number;
  avgSince: number | null;
  ach: number | null;
};

export type Tone = 'g' | 'a' | 'r' | 'n';

/** The check's entry for a line (the server keys tests by code|name; `lines` gives each line's key in order). */
export function checkOf(data: QuoteCheck | undefined, index: number): any | null {
  if (!data) {
    return null;
  }
  const k = data.lines?.[index]?.k;
  return (k != null && (data.tests || {})[k]) || null;
}

/** This line's repeat within 6 months, or null. */
export function repOf(data: QuoteCheck | undefined, index: number): Repeat | null {
  return checkOf(data, index)?.rep || null;
}

/** "yesterday", "12 days ago", "a month ago", "3 months ago". */
export const repAgo = (r: Repeat): string =>
  r.days < 31 ? (r.days <= 1 ? 'yesterday' : r.days + ' days ago') : r.moAgo <= 1 ? 'a month ago' : r.moAgo + ' months ago';

export const n1 = (v: number): string => (v < 10 && v % 1 ? (+v).toFixed(1) : num(v));

/** How the earlier price was used since it started: the tone and one sentence. */
export function repPerf(r: Repeat): [Tone, string] {
  if (!r.sinceN) {
    return ['n', 'Too early to measure: no billing month since it started yet.'];
  }
  if (!r.cmt) {
    return ['n', `No volume was committed. Billed since: ${n1(r.avgSince || 0)} / month.`];
  }
  const ach = r.ach || 0;
  const k: [Tone, string] =
    ach >= 100 ? ['g', 'commitment exceeded'] : ach >= 90 ? ['g', 'commitment kept'] : ach >= 70 ? ['a', 'mostly kept'] : ['r', 'not kept'];
  return [k[0], `Actual since: ${n1(r.avgSince || 0)} / month (${ach}%) against ${num(r.cmt)} committed — ${k[1]}.`];
}

/** The badge in the box's head: Performed well / Partly kept / Not kept / Not measurable yet. */
export function repVerdict(r: Repeat): [Tone, string] {
  if (!(r.sinceN && r.cmt && r.ach != null)) {
    return ['n', 'Not measurable yet'];
  }
  return r.ach >= 90 ? ['g', 'Performed well'] : r.ach >= 70 ? ['a', 'Partly kept'] : ['r', 'Not kept'];
}

/** The price a line asks: on a ladder quote, the L2L price less the ladder's top step. */
export const askedPrice = (quote: any, line: any): number => (quote.basis === 'ladder' ? ladRp(+line.lp, quote) : +line.rp || 0);

/** % the asked price is below the earlier one (negative = asks more). */
export const repDrop = (r: Repeat, asked: number): number => (r.price > 0 ? Math.round(((r.price - asked) / r.price) * 100) : 0);

/**
 * The suggestion: start even (50), then weigh how the earlier price was used, the price asked against it,
 * and the TruCost margin when the person sees it (`tcMargin`, % over the TruCost target; null = not shown).
 * Rounded to 5, kept between 5% and 95%.
 */
export function repSug(r: Repeat, asked: number, tcMargin: number | null = null): {ap: number; rj: number; why: string[]} {
  let s = 50;
  const why: string[] = [];
  if (r.sinceN && r.cmt && r.ach != null) {
    if (r.ach >= 100) {
      s += 30;
      why.push('earlier commitment exceeded');
    } else if (r.ach >= 90) {
      s += 20;
      why.push('earlier commitment kept');
    } else if (r.ach >= 70) {
      s += 5;
      why.push('earlier commitment mostly kept');
    } else {
      s -= 30;
      why.push('earlier commitment not kept (' + r.ach + '%)');
    }
  } else if (r.sinceN && !r.cmt) {
    s -= 5;
    why.push('no volume was committed last time');
  } else {
    why.push('too early to judge the earlier price');
  }
  if (r.price > 0) {
    const d = repDrop(r, asked);
    if (d <= 0) {
      s += 10;
      why.push('asks the same or more than last time');
    } else if (d <= 10) {
      s -= 5;
      why.push(d + '% below the earlier price');
    } else {
      s -= 15;
      why.push(d + '% below the earlier price');
    }
  }
  if (tcMargin != null) {
    if (tcMargin < 0) {
      s -= 20;
      why.push('below the TruCost target');
    } else {
      s += 10;
      why.push('at or above the TruCost target');
    }
  }
  const ap = Math.max(5, Math.min(95, Math.round(s / 5) * 5));
  return {ap, rj: 100 - ap, why};
}

/**
 * Not a repeat: the line the website shows so the 6-month check is seen to have run. Only for a client
 * code (a lead has no billing), and only once the check has the test. Mentions an older special price
 * outside the 6 months.
 */
export function notRepeatText(data: QuoteCheck | undefined, index: number, fDs: (d?: string | null) => string): string | null {
  const code = String(data?.code || '');
  if (!data || !code || code === '—' || /^LEAD-/i.test(code)) {
    return null;
  }
  const h = checkOf(data, index);
  if (!h || h.rep) {
    return null;
  }
  const old =
    h.had && !h.self && h.price
      ? ` Last special price on this test for this client: ${INR(h.price)}${h.ref ? ' on ' + String(h.ref).replace(/\s*\(.*\)$/, '') : ''}, ${fDs(h.on)}, outside the 6 months.`
      : '';
  return 'No special price on this test for this client in the 6 months before this request.' + old;
}
