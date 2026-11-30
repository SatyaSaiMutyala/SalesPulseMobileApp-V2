/** Shared constants and report maths for the Daily Call Reports screen. */
import {PillTone} from '../../components/ui';

export const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

/** Pill tone per pipeline stage; anything else shows blue. */
export const STAGE_TONES: Record<string, PillTone> = {
  'My Accounts': 'ok',
  'Not mapped': 'neutral',
  Lost: 'neutral',
};

export const stageTone = (stage: string | null): PillTone =>
  STAGE_TONES[stage || 'Not mapped'] || 'blue';

const AVATAR_COLORS = ['#2E8B7A', '#3F7BC4', '#8A5A9E', '#B5762A', '#B2579A', '#3F8F4F', '#4F6B8F'];

/** A steady colour per person, worked out from the name. */
export const avatarColor = (emp: string): string => {
  let sum = 0;
  for (let i = 0; i < emp.length; i++) {
    sum = (sum * 31 + emp.charCodeAt(i)) % 9973;
  }
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
};

export const initialsOf = (name: string): string =>
  name
    .split(' ')
    .map(word => word[0])
    .slice(0, 2)
    .join('');

export const toDate = (date: string): Date => new Date(date + 'T00:00:00');

/** YYYY-MM-DD → "21 NOV 2026" */
export const formatDate = (date: string): string => {
  const d = toDate(date);
  return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
};

/** Calls that have a location typed in. */
export const namedCalls = (report: {calls: string[]}): string[] =>
  report.calls.filter((call: string) => call.trim());

/** Places are compared trimmed and upper-cased. */
export const placeKey = (call: string): string => call.trim().toUpperCase();

/** Places that appear more than once in the same report. */
export const repeatPlaces = (report: {calls: string[]}): Set<string> => {
  const seen: Record<string, number> = {};
  const repeats = new Set<string>();
  namedCalls(report).forEach(call => {
    const key = placeKey(call);
    if (seen[key]) {
      repeats.add(key);
    }
    seen[key] = 1;
  });
  return repeats;
};

export const blankCalls = (report: {calls: string[]}): number =>
  report.calls.length - namedCalls(report).length;

/** "Needs a look": a repeat visit or a blank call slot. */
export const needsLook = (report: {calls: string[]}): boolean =>
  repeatPlaces(report).size > 0 || blankCalls(report) > 0;

/** Progress-bar colour against the target of 8 calls a day. */
export const callsColor = (count: number): string =>
  count >= 7 ? '#2E8B57' : count >= 4 ? '#E9A23B' : '#C0392B';
