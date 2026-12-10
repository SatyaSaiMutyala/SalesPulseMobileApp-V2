/** The Approval check's signals and grade follow the website (pricing.2.js rCheck). */
import {checkSignals, fDs} from '../src/screens/pricing/ApprovalCheckCard';

const quote = (items: any[]) => ({id: 'QV2-0001', code: 'KA127HSCA', basis: 'test', items});
const line = (over: any = {}) => ({t: 'Vitamin D', code: 'BC004', kind: 'Test', lp: 300, rp: 200, ...over});
const data = (over: any = {}) => ({
  code: 'KA127HSCA', months: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], asOf: '2026-12-02',
  client: {fresh: false, m: [10, 10, 10, 10, 10, 10], rev: 100000, tests: 50, kt: 0, ck: 0, req: 0, rj: 0, mg: null, credit: false, pay: 'PR'},
  tests: {'bc004|vitamin d': {n: 0, had: false}},
  lines: [{k: 'bc004|vitamin d', base: 150}],
  ...over,
});

test('nothing against: Good', () => {
  const r = checkSignals(quote([line()]), data() as any);
  expect(r.grade[1]).toBe('Good');
  expect(r.rows[0].margin).toBe(25);
  expect(r.rows[0].verdict).toEqual(['n', 'First time for this customer']);
});

test('a price below the base floor is a red signal: Weak', () => {
  const r = checkSignals(quote([line({rp: 140})]), data() as any);
  expect(r.grade[1]).toBe('Weak');
  expect(r.sig).toContainEqual(['r', 'Vitamin D: requested ₹140 is below the base floor ₹150.']);
});

test('two amber signals: Watch', () => {
  const d = data({client: {...data().client, m: [20, 20, 10, 10, 5, 5], rj: 2, req: 4}});
  const r = checkSignals(quote([line()]), d as any);
  expect(r.sig).toContainEqual(['a', '2 of the last 4 price requests were rejected.']);
  expect(r.sig).toContainEqual(['a', 'Monthly business has fallen over six months.']);
  expect(r.grade[1]).toBe('Watch');
});

test('an earlier special price kept, overdue credit, a fresh code', () => {
  const kept = data({tests: {'bc004|vitamin d': {n: 3, had: true, ach: 95, price: 210, act: 1, lo: 180, ty: 200}}});
  expect(checkSignals(quote([line()]), kept as any).sig).toContainEqual(['g', 'Vitamin D: earlier commitment kept (95%).']);

  const credit = data({client: {...data().client, credit: true, ledger: true, out: 50000, od: 20000, odd: 45, limit: 100000}});
  expect(checkSignals(quote([line()]), credit as any).sig).toContainEqual(['r', '₹20,000 of the outstanding is overdue, oldest 45 days.']);

  const fresh = checkSignals(quote([line()]), data({client: {fresh: true}}) as any);
  expect(fresh.sig).toContainEqual(['a', 'No billing history on this code yet.']);
  expect(fDs('2026-12-03')).toBe('3 Dec 2026');
});
