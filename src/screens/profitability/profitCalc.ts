import {
  LAB_COST_FACTOR,
  PROFIT_STATUS_LABEL,
  PROFIT_TESTS,
  ProfitCustomer,
  ProfitStatus,
} from './profitabilityData';

export type ProfitRow = {
  code: string;
  name: string;
  price: number;
  cprt: number;
  /** Margin per test. */
  mg: number;
  /** Margin %. */
  pct: number;
  vol: number;
  rev: number;
  pro: number;
  st: ProfitStatus;
};

export type SortKey = 'pro' | 'pct' | 'rev' | 'vol' | 'price' | 'name' | 'code';

/** [status, heading, body] */
export type ProfitRecommendation = [ProfitStatus, string, string];

/** ₹ with Indian grouping; negatives use a true minus sign. */
export const money = (value: number): string =>
  (value < 0 ? '−' : '') +
  '₹' +
  Math.abs(Math.round(value)).toLocaleString('en-IN');

/** Stable 0–1 pseudo-random number from a string, so sample figures do not change between renders. */
const hash01 = (text: string): number => {
  let hash = 0;
  for (const char of text) {
    hash = (31 * hash + char.charCodeAt(0)) >>> 0;
  }
  return (hash % 1000) / 1000;
};

export const buildProfitRows = (
  customer: ProfitCustomer,
  lab: string,
  yearFactor: number,
): ProfitRow[] =>
  PROFIT_TESTS.map(([code, name, list, costShare, baseVolume]) => {
    const discountSpread = 0.65 + 0.7 * hash01(customer.code + code);
    const price = Math.round(list * (1 - customer.discount * discountSpread));
    const cprt = Math.round(list * costShare * LAB_COST_FACTOR[lab]);
    const vol = Math.round(
      baseVolume *
        customer.volume *
        (0.6 + 0.8 * hash01(code + customer.code)) *
        yearFactor,
    );
    const mg = price - cprt;
    const pct = (mg / price) * 100;
    return {
      code,
      name,
      price,
      cprt,
      mg,
      pct,
      vol,
      rev: price * vol,
      pro: mg * vol,
      st: pct >= 10 ? 'g' : pct >= 0 ? 'w' : 'r',
    };
  });

export const filterAndSortRows = (
  rows: ProfitRow[],
  filter: string,
  query: string,
  sortKey: SortKey,
  sortDir: number,
): ProfitRow[] => {
  let list = rows.slice();
  if (filter === 'top') {
    list = list.sort((a, b) => b.vol - a.vol).slice(0, 10);
  } else if (filter !== 'all') {
    list = list.filter(row => row.st === filter);
  }
  if (query) {
    list = list.filter(row =>
      (row.name + ' ' + row.code).toLowerCase().includes(query.toLowerCase()),
    );
  }
  list.sort((a, b) =>
    sortKey === 'name' || sortKey === 'code'
      ? (a[sortKey] < b[sortKey] ? -1 : 1) * -sortDir
      : (a[sortKey] - b[sortKey]) * sortDir,
  );
  return list;
};

export const rowsToCsv = (rows: ProfitRow[]): string =>
  'Code,Test,Cust price,CPRT,Margin %,Margin,Vol/mo,Revenue,Profit,Status\n' +
  rows
    .map(row =>
      [
        row.code,
        row.name,
        row.price,
        row.cprt,
        row.pct.toFixed(1),
        row.mg,
        row.vol,
        row.rev,
        row.pro,
        PROFIT_STATUS_LABEL[row.st],
      ].join(','),
    )
    .join('\n');

export type ProfitSummary = {
  revenue: number;
  profit: number;
  cost: number;
  marginPct: number;
  lossCount: number;
  rating: string;
};

export const summarise = (rows: ProfitRow[]): ProfitSummary => {
  const revenue = rows.reduce((sum, row) => sum + row.rev, 0);
  const profit = rows.reduce((sum, row) => sum + row.pro, 0);
  const marginPct = (profit / revenue) * 100;
  return {
    revenue,
    profit,
    cost: revenue - profit,
    marginPct,
    lossCount: rows.filter(row => row.st === 'r').length,
    rating:
      marginPct >= 25 ? 'A' : marginPct >= 15 ? 'B' : marginPct >= 5 ? 'C' : 'D',
  };
};

export type ProfitAnalysisData = {
  topProfit: ProfitRow[];
  topProfitMax: number;
  lossLeaders: ProfitRow[];
  lossMax: number;
  topRevenue: ProfitRow[];
  /** Share of revenue from the top five tests, 0–1. */
  concentration: number;
  recommendations: ProfitRecommendation[];
};

export const analyse = (
  rows: ProfitRow[],
  summary: ProfitSummary,
): ProfitAnalysisData => {
  const {revenue, profit, marginPct, lossCount} = summary;
  const topProfit = rows
    .slice()
    .sort((a, b) => b.pro - a.pro)
    .slice(0, 5);
  const topProfitMax = Math.max(...topProfit.map(row => row.pro), 1);
  const lossLeaders = rows.filter(row => row.pro < 0).sort((a, b) => a.pro - b.pro);
  const lossMax = Math.max(...lossLeaders.map(row => -row.pro), 1);
  const topRevenue = rows
    .slice()
    .sort((a, b) => b.rev - a.rev)
    .slice(0, 5);
  const concentration =
    topRevenue.reduce((sum, row) => sum + row.rev, 0) / revenue;

  const recommendations: ProfitRecommendation[] = [];
  lossLeaders.slice(0, 3).forEach(row => {
    // Price that restores a 10% margin, rounded up to the next ₹5.
    const target = 5 * Math.ceil(row.cprt / 0.9 / 5);
    recommendations.push([
      'r',
      `Reprice ${row.name}`,
      `Sold at ${money(row.price)} against a cost of ${money(row.cprt)}: a ${money(
        -row.mg,
      )} loss per test, ${money(-row.pro)} a month. A price of ${money(
        target,
      )} gives a 10% margin. Otherwise attach a volume condition, or deselect the test for this customer.`,
    ]);
  });
  rows
    .filter(row => row.st === 'w')
    .slice(0, 2)
    .forEach(row =>
      recommendations.push([
        'w',
        `Watch ${row.name}`,
        `Margin is only ${row.pct.toFixed(
          1,
        )}%. Any cost increase tips this test into a loss, so hold the price at the next review.`,
      ]),
    );
  if (concentration > 0.6) {
    recommendations.push([
      'w',
      'Revenue is concentrated',
      `The top five tests are ${Math.round(
        100 * concentration,
      )}% of this customer's revenue. A change in just one of them moves the whole account.`,
    ]);
  }
  recommendations.push([
    marginPct >= 10 ? 'g' : 'r',
    marginPct >= 10 ? 'Account is profitable overall' : 'Account is thin overall',
    `Blended margin ${marginPct.toFixed(1)}% (${money(profit)} a month on ${money(
      revenue,
    )}).${
      lossCount
        ? ` Fixing the ${lossCount} loss-making test${
            lossCount > 1 ? 's' : ''
          } would add ${money(
            -lossLeaders.reduce((sum, row) => sum + row.pro, 0),
          )} a month.`
        : ''
    }`,
  ]);

  return {
    topProfit,
    topProfitMax,
    lossLeaders,
    lossMax,
    topRevenue,
    concentration,
    recommendations,
  };
};
