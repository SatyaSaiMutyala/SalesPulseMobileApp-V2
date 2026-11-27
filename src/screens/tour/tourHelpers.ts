/** Shared constants and date / plan helpers for the Tour plan screen. */

export const EMPLOYEES = ['Trapti Chauhan', 'Javeed Syed'];

/** The prototype's fixed "today". */
export const TODAY = '2026-11-23';

export const AVATAR_COLORS: Record<string, string> = {
  'Trapti Chauhan': '#2E8B7A',
  'Javeed Syed': '#3F7BC4',
};

export const MONTHS_SHORT = [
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

export const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export type TourDraft = {
  id: number;
  emp: string;
  date: string;
  calls: string[];
  ta: string;
};

/** Splits YYYY-MM-DD into year, month index, day and weekday (UTC, so no timezone drift). */
export const dateParts = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return {y, m: m - 1, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay()};
};

/** YYYY-MM-DD → DD-MM-YYYY */
export const formatDate = (date: string): string => {
  const p = dateParts(date);
  return (
    String(p.d).padStart(2, '0') +
    '-' +
    String(p.m + 1).padStart(2, '0') +
    '-' +
    p.y
  );
};

export const initialsOf = (name: string): string =>
  name
    .split(' ')
    .map(word => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** A plan needs attention when it counts more calls than it names, or has none. */
export const needsAttention = (plan: any): boolean =>
  plan.total > plan.calls.length || plan.total === 0;

/** Empty is allowed (no filter); otherwise it must be a real YYYY-MM-DD date. */
export const isValidDate = (value: string): boolean =>
  !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)));

export const travelAllowance = (plan: any): string =>
  plan.ta ? '₹' + (+plan.ta).toLocaleString('en-IN') : 'N/A';
