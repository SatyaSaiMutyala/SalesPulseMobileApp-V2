/** Sample data and fixed lookups for the Customer Commitment screen. */

/** [test name, L2L price, special price, committed volume per month, pace factor] */
export type VolumeCommitmentSeed = [string, number, number, number, number];

export type CommitmentCustomer = {
  id: number;
  name: string;
  code: string;
  tests: VolumeCommitmentSeed[];
  /** [committed business value per month, pace factor], or null when there is none. */
  business: [number, number] | null;
};

export type CommitStatus = 'g' | 'w' | 'r';

export const COMMITMENT_CUSTOMERS: CommitmentCustomer[] = [
  {
    id: 1,
    name: 'Sample Hospital A',
    code: 'CLT-0001',
    tests: [
      ['HbA1c', 350, 280, 1200, 1.08],
      ['Lipid profile', 500, 420, 800, 0.84],
    ],
    business: [600000, 1.03],
  },
  {
    id: 2,
    name: 'Sample Lab B',
    code: 'CLT-0002',
    tests: [
      ['CBC', 180, 150, 3000, 0.97],
      ['Vitamin D', 900, 700, 400, 0.78],
    ],
    business: [450000, 0.91],
  },
  {
    id: 3,
    name: 'Sample Clinic C',
    code: 'CLT-0003',
    tests: [['HbA1c', 350, 300, 600, 1.12]],
    business: null,
  },
  {
    id: 4,
    name: 'Sample Corporate D',
    code: 'CLT-0004',
    tests: [],
    business: [1200000, 0.88],
  },
  {
    id: 5,
    name: 'Sample Diagnostics E',
    code: 'CLT-0005',
    tests: [['CBC', 180, 140, 2000, 1]],
    business: [300000, 1.06],
  },
];

/** Closed periods: [month label, % of commitment achieved]. */
export const COMMITMENT_HISTORY: [string, number][] = [
  ['Jun', 104],
  ['Jul', 96],
  ['Aug', 88],
  ['Sep', 101],
  ['Oct', 93],
];

/** Selectable periods: [year, zero-based month]. */
export const COMMITMENT_PERIODS: [number, number][] = [
  [2026, 10],
  [2026, 9],
  [2026, 8],
  [2026, 7],
];

export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** The prototype's fixed "today": 23 Nov 2026 (UTC). */
export const COMMITMENT_TODAY = Date.UTC(2026, 10, 23);

export const DEFAULT_FROM = '2026-11-01';
export const DEFAULT_TO = '2026-11-30';

export const STATUS_COLOR: Record<CommitStatus, string> = {
  g: '#2A6A4E',
  w: '#E9A23B',
  r: '#C0392B',
};

export const STATUS_LABEL: Record<CommitStatus, string> = {
  g: 'On track',
  w: 'Watch',
  r: 'Below pace',
};

export const STATUS_TONE: Record<CommitStatus, 'ok' | 'warn' | 'bad'> = {
  g: 'ok',
  w: 'warn',
  r: 'bad',
};
