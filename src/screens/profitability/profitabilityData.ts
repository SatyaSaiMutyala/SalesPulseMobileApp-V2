/** Sample data and fixed lookups for the Customer Profitability screen. */

/** [code, test name, list price, cost share of list price, base volume per month] */
export type ProfitTestSeed = [string, string, number, number, number];

export type ProfitCustomer = {
  id: number;
  name: string;
  code: string;
  /** Average discount off list price. */
  discount: number;
  /** Volume multiplier. */
  volume: number;
};

export type ProfitStatus = 'g' | 'w' | 'r';

export const PROFIT_TESTS: ProfitTestSeed[] = [
  ['TST-001', 'CBC', 250, 0.42, 900],
  ['TST-002', 'HbA1c', 550, 0.52, 500],
  ['TST-003', 'Lipid profile', 700, 0.5, 420],
  ['TST-004', 'TSH', 380, 0.46, 520],
  ['TST-005', 'Vitamin D 25-OH', 1500, 0.55, 260],
  ['TST-006', 'Vitamin B12', 1200, 0.58, 200],
  ['TST-007', 'LFT', 650, 0.48, 380],
  ['TST-008', 'KFT', 600, 0.47, 360],
  ['TST-009', 'CRP', 500, 0.6, 150],
  ['TST-010', 'Ferritin', 900, 0.62, 120],
  ['TST-011', 'Blood sugar (F)', 80, 0.7, 1100],
  ['TST-012', 'Urine routine', 120, 0.65, 700],
  ['TST-013', 'Dengue NS1', 700, 0.72, 90],
  ['TST-014', 'Widal', 300, 0.68, 140],
];

export const PROFIT_CUSTOMERS: ProfitCustomer[] = [
  {id: 1, name: 'Sample Hospital A', code: 'CLT-0001', discount: 0.08, volume: 1},
  {id: 2, name: 'Sample Lab B', code: 'CLT-0002', discount: 0.2, volume: 0.7},
  {id: 3, name: 'Sample Clinic C', code: 'CLT-0003', discount: 0.3, volume: 1.3},
  {id: 4, name: 'Sample Corporate D', code: 'CLT-0004', discount: 0.11, volume: 0.5},
  {id: 5, name: 'Sample Diagnostics E', code: 'CLT-0005', discount: 0.28, volume: 0.9},
  {id: 6, name: 'Sample Nursing Home F', code: 'CLT-0006', discount: 0.05, volume: 0.4},
];

/** CPRT (cost per reportable test) multiplier of each processing lab. */
export const LAB_COST_FACTOR: Record<string, number> = {
  Hyderabad: 1,
  Bengaluru: 1.08,
  Noida: 1.04,
};

/** [label, volume factor] */
export const FINANCIAL_YEARS: [string, number][] = [
  ['FY 2026-2027 · current', 1],
  ['FY 2025-2026', 0.92],
];

export const PROFIT_STATUS_LABEL: Record<ProfitStatus, string> = {
  g: 'Profitable',
  w: 'Marginal',
  r: 'Loss-making',
};

export const PROFIT_STATUS_TONE: Record<ProfitStatus, 'ok' | 'warn' | 'bad'> = {
  g: 'ok',
  w: 'warn',
  r: 'bad',
};

/** Segment colours of the volume-concentration bar, largest test first. */
export const CONCENTRATION_COLORS = [
  '#1A7F71',
  '#2A6A4E',
  '#3E8E6A',
  '#E9A23B',
  '#F5C879',
];
