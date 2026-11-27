import {
  COMMITMENT_HISTORY,
  COMMITMENT_PERIODS,
  COMMITMENT_TODAY,
  CommitmentCustomer,
  CommitStatus,
  DEFAULT_FROM,
  DEFAULT_TO,
  MONTH_NAMES,
} from './commitmentData';

const DAY_MS = 864e5;

export type PeriodMode = 'm' | 'q' | 'h' | 'y' | 'c';

export type VolumeCommitment = {
  customer: CommitmentCustomer;
  name: string;
  l2l: number;
  special: number;
  monthly: number;
  target: number;
  actual: number;
  runRate: number;
  needed: number;
  projected: number;
  pct: number;
  billed: number;
  discount: number;
  status: CommitStatus;
};

export type ValueCommitment = {
  customer: CommitmentCustomer;
  committed: number;
  billed: number;
  /** Billing that came from tests with their own volume commitment. */
  testBilled: number;
  runRate: number;
  needed: number;
  projected: number;
  pct: number;
  status: CommitStatus;
};

/** [status, heading, body] */
export type Recommendation = [CommitStatus, string, string];

export const money = (value: number): string =>
  '₹' + Math.round(value).toLocaleString('en-IN');

/** Working days (Mon–Sat) between two UTC timestamps, both inclusive. */
export const workingDays = (from: number, to: number): number => {
  let count = 0;
  for (let day = from; day <= to; day += DAY_MS) {
    if (new Date(day).getUTCDay() !== 0) {
      count++;
    }
  }
  return count;
};

const toIso = (time: number): string => new Date(time).toISOString().slice(0, 10);

export const parseIso = (text: string): number => {
  const [year, month, day] = text.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

export const isIsoDate = (text: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) && !isNaN(parseIso(text));

/** From/to dates of the month, quarter, half or financial year that contains the given month. */
export const periodRange = (
  mode: string,
  year: number,
  month: number,
): [string, string] | null => {
  let from: number;
  let to: number;
  if (mode === 'm') {
    from = Date.UTC(year, month, 1);
    to = Date.UTC(year, month + 1, 0);
  } else if (mode === 'q') {
    const start = 3 * Math.floor(month / 3);
    from = Date.UTC(year, start, 1);
    to = Date.UTC(year, start + 3, 0);
  } else if (mode === 'h') {
    const start = month < 6 ? 0 : 6;
    from = Date.UTC(year, start, 1);
    to = Date.UTC(year, start + 6, 0);
  } else if (mode === 'y') {
    // Financial year runs April to March.
    const start = month >= 3 ? year : year - 1;
    from = Date.UTC(start, 3, 1);
    to = Date.UTC(start + 1, 3, 0);
  } else {
    return null;
  }
  return [toIso(from), toIso(to)];
};

export const periodLabel = (period: [number, number]): string =>
  MONTH_NAMES[period[1]] + ' ' + period[0];

export const PERIOD_LABELS = COMMITMENT_PERIODS.map(periodLabel);

export type PeriodDays = {total: number; elapsed: number; left: number};

export const periodDays = (from: string, to: string): PeriodDays => {
  const start = isIsoDate(from) ? parseIso(from) : parseIso(DEFAULT_FROM);
  const end = isIsoDate(to) ? parseIso(to) : parseIso(DEFAULT_TO);
  const total = Math.max(workingDays(start, end), 1);
  const elapsed =
    start > COMMITMENT_TODAY
      ? 0
      : workingDays(start, Math.min(end, COMMITMENT_TODAY));
  return {total, elapsed, left: Math.max(total - elapsed, 0)};
};

const statusOf = (pct: number, tolerance: number): CommitStatus =>
  pct >= 1 ? 'g' : pct >= tolerance ? 'w' : 'r';

/**
 * Builds the tracked commitments for the period.
 * Monthly commitments are scaled to the period on a 25-working-day month.
 */
export const buildCommitments = (
  customers: CommitmentCustomer[],
  days: PeriodDays,
  tolerance: number,
): {volume: VolumeCommitment[]; value: ValueCommitment[]} => {
  const {total, elapsed, left} = days;
  const scale = total / 25;
  const volume: VolumeCommitment[] = [];
  const value: ValueCommitment[] = [];

  customers.forEach(customer => {
    customer.tests.forEach(([name, l2l, special, monthly, pace]) => {
      const target = Math.round(monthly * scale);
      const actual = Math.round((target / total) * pace * elapsed);
      const runRate = elapsed ? actual / elapsed : 0;
      const needed = left ? Math.max(target - actual, 0) / left : 0;
      const projected = runRate * total;
      const pct = projected / target;
      volume.push({
        customer,
        name,
        l2l,
        special,
        monthly,
        target,
        actual,
        runRate,
        needed,
        projected,
        pct,
        billed: actual * special,
        discount: (l2l - special) * actual,
        status: statusOf(pct, tolerance),
      });
    });

    if (customer.business) {
      const committed = customer.business[0] * scale;
      const testBilled = customer.tests.reduce(
        (sum, [, , special, monthly, pace]) =>
          sum +
          Math.round(((monthly * scale) / total) * pace * elapsed) * special,
        0,
      );
      // Billed value is never less than 1.25× what the volume-committed tests billed.
      const billed = Math.max(
        (committed / total) * customer.business[1] * elapsed,
        1.25 * testBilled,
      );
      const runRate = elapsed ? billed / elapsed : 0;
      const projected = runRate * total;
      const pct = projected / committed;
      value.push({
        customer,
        committed,
        billed,
        testBilled,
        runRate,
        needed: left ? Math.max(committed - billed, 0) / left : 0,
        projected,
        pct,
        status: statusOf(pct, tolerance),
      });
    }
  });

  return {volume, value};
};

export type ValueTotals = {
  committed: number;
  billed: number;
  testBilled: number;
  projected: number;
  runRate: number;
  needed: number;
  pct: number;
  status: CommitStatus;
};

export const valueTotals = (
  value: ValueCommitment[],
  tolerance: number,
): ValueTotals => {
  const sum = (
    key: 'committed' | 'billed' | 'testBilled' | 'projected' | 'runRate' | 'needed',
  ) => value.reduce((total, row) => total + row[key], 0);
  const committed = sum('committed');
  const projected = sum('projected');
  const pct = committed ? projected / committed : 0;
  return {
    committed,
    billed: sum('billed'),
    testBilled: sum('testBilled'),
    projected,
    runRate: sum('runRate'),
    needed: sum('needed'),
    pct,
    status: statusOf(pct, tolerance),
  };
};

/** Closed-period history; a single customer's figures are offset from the all-customer ones. */
export const historyFor = (
  customerFilter: string,
  hasValueCommitments: boolean,
): [string, number][] =>
  (hasValueCommitments ? COMMITMENT_HISTORY : []).map(([label, pct]) => [
    label,
    pct * (customerFilter === 'all' ? 1 : 0.9 + (+customerFilter % 3) * 0.07),
  ]);

const STATUS_ORDER: Record<CommitStatus, number> = {r: 0, w: 1, g: 2};

export const buildRecommendations = (
  kind: string,
  volume: VolumeCommitment[],
  value: ValueCommitment[],
  daysLeft: number,
): Recommendation[] => {
  const list: Recommendation[] = [];
  if (kind !== 'val') {
    volume.forEach(row =>
      list.push([
        row.status,
        row.customer.name + ' · ' + row.name,
        row.status === 'r'
          ? `Projected ${Math.round(100 * row.pct)}% of target. Needs ${row.needed.toFixed(
              1,
            )}/day for ${daysLeft} more days to recover; if missed at close, renegotiate or revert to L2L (${money(
              row.l2l,
            )}) from the next period.`
          : row.status === 'w'
          ? `Projected ${Math.round(100 * row.pct)}%, inside tolerance but short. Needs ${row.needed.toFixed(
              1,
            )}/day to reach target.`
          : `On pace for ${Math.round(
              100 * row.pct,
            )}%. Eligible for automatic renewal at expiry if the commitment is at least 90% met.`,
      ]),
    );
  }
  if (kind !== 'vol') {
    value.forEach(row =>
      list.push([
        row.status,
        row.customer.name + ' · business value',
        row.status === 'r'
          ? `Projected ${Math.round(100 * row.pct)}% of ${money(
              row.committed,
            )}. Needs ${money(row.needed)}/day from now.`
          : row.status === 'w'
          ? `Projected ${Math.round(100 * row.pct)}%. Needs ${money(
              row.needed,
            )}/day to close the gap.`
          : `On pace at ${Math.round(100 * row.pct)}%.`,
      ]),
    );
  }
  list.sort((a, b) => STATUS_ORDER[a[0]] - STATUS_ORDER[b[0]]);
  return list;
};
