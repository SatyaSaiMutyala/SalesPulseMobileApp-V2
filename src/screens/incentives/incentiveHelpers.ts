import {incentives} from '../../data';
import {colors} from '../../theme';

export const EMPLOYEES: any[] = incentives.emps;
/** [threshold, rate, band label, payout label] — highest band first. */
export const TIERS: any[] = incentives.TIERS;
export const CONSISTENCY_BONUS: number = incentives.CBONUS;

/** Focus tests and the fixed amount paid per test sold. */
export const PRODUCT_RATES: [string, number][] = [
  ['HbA1c', 20],
  ['Lipid Profile', 30],
  ['Thyroid Profile (T3, T4, TSH)', 25],
  ['Vitamin D (25-OH)', 40],
  ['Liver Function Test', 20],
  ['Vitamin B12', 30],
];

export type QuarterKey = 'q3' | 'q2';
/** 'c' closed · 'l' live (in progress) · 'u' upcoming */
export type MonthStatus = 'c' | 'l' | 'u';
export type StatusKind = 'ok' | 'no' | 'play';
export type SortKey = 'total' | 'name' | 'cons';

export const QUARTER_LABELS: Record<QuarterKey, string> = {
  q3: 'Q3 · Oct–Dec 2026',
  q2: 'Q2 · Jul–Sep 2026',
};
export const QUARTER_SHORT: Record<QuarterKey, string> = {
  q3: 'Q3 FY26-27',
  q2: 'Q2 FY26-27',
};
export const QUARTER_MONTH_STATUS: Record<QuarterKey, MonthStatus[]> = {
  q3: ['c', 'l', 'u'],
  q2: ['c', 'c', 'c'],
};

export const MONTH_ABBR = [
  '',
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

export const SORT_OPTIONS: [SortKey, string][] = [
  ['total', 'Highest payout first'],
  ['name', 'Name A–Z'],
  ['cons', 'Consistency bonus first'],
];

export const STATUS_COLORS: Record<StatusKind, [string, string]> = {
  ok: ['#DDF1E6', colors.ok],
  no: ['#F2DAD7', '#8A1F12'],
  play: ['#FCEBC8', '#6B4200'],
};

export const PART_COLORS = {
  target: '#E9A23B',
  product: '#6B4FB8',
  consistency: '#2E9E6B',
};

export const pctText = (ratio: number): string => Math.round(100 * ratio) + '%';

export const initials = (name: string): string =>
  name
    .split(' ')
    .map(word => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** "Oct 2026" → "Oct" */
export const monthName = (label: string): string => label.split(' ')[0];

/** [background, text] for an achievement chip: 100%+ green, 80%+ amber, else red. */
export const achievementChipColors = (ratio: number): [string, string] =>
  ratio >= 1
    ? ['#DDF1E6', colors.ok]
    : ratio >= 0.8
    ? ['#FCEBC8', '#6B4200']
    : ['#F2DAD7', '#8A1F12'];

export const achievementBarColor = (ratio: number): string =>
  ratio >= 1 ? '#2E9E6B' : ratio >= 0.8 ? '#E9A23B' : '#E07B3A';

/** Consistency state of a quarter as [chip kind, chip label]. */
export const consistencyStatus = (cons: any): [StatusKind, string] =>
  cons.ok ? ['ok', 'Earned'] : cons.broken ? ['no', 'Not earned'] : ['play', 'In play'];
