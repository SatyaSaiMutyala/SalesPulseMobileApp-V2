/** "Repeat within 6 months" follows the website (pricing.2.js repAgo / repPerf / repSug / norepH). */
import {fDs} from '../src/screens/pricing/ApprovalCheckCard';
import {notRepeatText, repAgo, repOf, repPerf, repSug, repVerdict} from '../src/screens/pricing/repeatCheck';

const rep = (over: any = {}) => ({
  price: 200, on: '2026-09-02', days: 92, moAgo: 3, cmt: 100, ref: 'QN-1042', still: true, sinceN: 3, avgSince: 120, ach: 120, ...over,
});
const data = (test: any, code = 'KA127HSCA') =>
  ({code, months: [], asOf: null, client: {}, tests: {'bc004|vitamin d': test}, lines: [{k: 'bc004|vitamin d', base: null}]}) as any;

test('how long ago, in the website words', () => {
  expect(repAgo(rep({days: 1}) as any)).toBe('yesterday');
  expect(repAgo(rep({days: 12}) as any)).toBe('12 days ago');
  expect(repAgo(rep({days: 40, moAgo: 1}) as any)).toBe('a month ago');
  expect(repAgo(rep() as any)).toBe('3 months ago');
});

test('commitment exceeded, same price asked: approve 90%', () => {
  const r = rep() as any;
  expect(repVerdict(r)).toEqual(['g', 'Performed well']);
  expect(repPerf(r)[1]).toBe('Actual since: 120 / month (120%) against 100 committed — commitment exceeded.');
  expect(repSug(r, 200)).toEqual({ap: 90, rj: 10, why: ['earlier commitment exceeded', 'asks the same or more than last time']});
});

test('commitment not kept and 25% lower asked: approve 5%', () => {
  const r = rep({ach: 40, avgSince: 40}) as any;
  expect(repVerdict(r)).toEqual(['r', 'Not kept']);
  expect(repSug(r, 150)).toEqual({ap: 5, rj: 95, why: ['earlier commitment not kept (40%)', '25% below the earlier price']});
});

test('too early to judge, and TruCost weighed when shown', () => {
  const r = rep({sinceN: 0, avgSince: null, ach: null}) as any;
  expect(repVerdict(r)).toEqual(['n', 'Not measurable yet']);
  expect(repSug(r, 190).ap).toBe(45);
  expect(repSug(r, 190, -5).ap).toBe(25);
});

test('the repeat is read from the check; not a repeat says so', () => {
  expect(repOf(data({n: 1, had: true, rep: rep()}), 0)?.ref).toBe('QN-1042');
  expect(repOf(data({n: 0, had: false, rep: null}), 0)).toBeNull();
  expect(notRepeatText(data({n: 0, had: false, rep: null}), 0, fDs)).toBe(
    'No special price on this test for this client in the 6 months before this request.',
  );
  expect(notRepeatText(data({had: true, price: 180, ref: 'QN-0900 (old)', on: '2026-01-10', rep: null}), 0, fDs)).toContain(
    'Last special price on this test for this client: ₹180 on QN-0900, 10 Jan 2026, outside the 6 months.',
  );
  // a lead has no billing, so nothing is said
  expect(notRepeatText(data({n: 0, had: false, rep: null}, 'LEAD-12'), 0, fDs)).toBeNull();
});
