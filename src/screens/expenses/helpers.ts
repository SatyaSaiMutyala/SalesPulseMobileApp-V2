export const DOW_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
export const DOW_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** ₹ with exactly two decimals, Indian digit grouping. */
export const rupees = (amount: number) =>
  '₹' +
  amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const initials = (name: string) =>
  name
    .split(' ')
    .map(part => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

/**
 * Allowance slab for a day's calls (policy TDPL/HR/POL-026):
 * 8+ → 100%, 6–7 → 75%, 4–5 → 50%, under 4 → not eligible.
 */
export const slabOf = (calls: number) =>
  calls >= 8
    ? {color: '#2E9E6B', rate: '100%'}
    : calls >= 6
    ? {color: '#2E8B7A', rate: '75%'}
    : calls >= 4
    ? {color: '#E9A23B', rate: '50%'}
    : {color: '#E07B3A', rate: 'Not eligible'};

export const callsColor = (calls: number) =>
  calls >= 8
    ? '#2E9E6B'
    : calls >= 6
    ? '#2E8B7A'
    : calls >= 4
    ? '#E9A23B'
    : '#E07B3A';

/** Minutes since midnight → "09:15 AM"; "—" when there is no time. */
export const clock = (minutes: number | null | undefined) => {
  if (minutes === null || minutes === undefined) {
    return '—';
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return (
    String(hours % 12 || 12).padStart(2, '0') +
    ':' +
    String(mins).padStart(2, '0') +
    ' ' +
    (hours < 12 ? 'AM' : 'PM')
  );
};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-11-21" → "21 Nov 2026" */
export const prettyDay = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[m - 1]} ${y}`;
};

/** Colours of the policy slabs, lowest first (the rules themselves come from the server). */
export const SLAB_COLOURS: [string, string][] = [
  ['#ECEBE4', '#4F5B54'],
  ['#FCEBC8', '#6B4200'],
  ['#DDF1EA', '#0E5A41'],
  ['#DDF1E6', '#17603B'],
];

/** [range, rule, background, text colour] */
export const POLICY_SLABS: [string, string, string, string][] = [
  ['0–3 calls', 'Not eligible', '#ECEBE4', '#4F5B54'],
  ['4–5 calls', '50% of daily rate', '#FCEBC8', '#6B4200'],
  ['6–7 calls', '75% of daily rate', '#DDF1EA', '#0E5A41'],
  ['8+ calls', '100% of daily rate', '#DDF1E6', '#17603B'],
];
