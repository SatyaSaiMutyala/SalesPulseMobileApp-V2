/** Shared constants and date / plan helpers for the Tour plan screen. */

const AVATAR_PALETTE = ['#2E8B7A', '#3F7BC4', '#6B4FB8', '#B8643F', '#3F8F4F', '#A8497A', '#4F6B8F', '#8A7A2E'];

/** A steady colour per person, worked out from the name. */
export const avatarColor = (name: string): string => {
  let sum = 0;
  for (let i = 0; i < name.length; i++) {
    sum = (sum * 31 + name.charCodeAt(i)) % 9973;
  }
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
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

/** One call box of the plan form. `accountId` is set when the business was picked from the list. */
export type DraftCall = {name: string; accountId: number | null};

export type TourDraft = {
  /** 0 for a new plan. */
  id: number;
  /** Employee code or, for someone without a code, the name: the value of the Employee picker. */
  who: string;
  emp: string;
  date: string;
  calls: DraftCall[];
  ta: string;
  /** Published plans can be reopened by management from the form. */
  pub: boolean;
  canReopen: boolean;
};

/** The last day of a month, e.g. ("2026-11-28") → "2026-11-30". */
export const monthEnd = (date: string): string => {
  const [y, m] = date.split('-').map(Number);
  return date.slice(0, 8) + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0');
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

export const travelAllowance = (plan: any): string =>
  plan.ta !== null && plan.ta !== undefined && plan.ta !== ''
    ? '₹' + (+plan.ta).toLocaleString('en-IN')
    : 'N/A';
