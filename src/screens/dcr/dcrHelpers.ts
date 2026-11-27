/** Shared constants and report maths for the Daily Call Reports screen. */
import {dcrReports} from '../../data';
import {PillTone} from '../../components/ui';

/** The prototype's fixed "today". */
export const TODAY = '2026-11-23';

export const EMPLOYEES = [
  'Gururaja P Devadiga',
  'Javeed Syed',
  'Syed Arafath',
  'Ganghadhar Naggalla',
  'Mohd Yasser',
];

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
};

export const stageTone = (stage: string | null): PillTone =>
  STAGE_TONES[stage || 'Not mapped'] || 'blue';

const AVATAR_COLORS = ['#2E8B7A', '#3F7BC4', '#8A5A9E', '#B5762A', '#B2579A'];

export const avatarColor = (emp: string): string =>
  AVATAR_COLORS[EMPLOYEES.indexOf(emp) % AVATAR_COLORS.length];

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
export const namedCalls = (report: any): string[] =>
  report.calls.filter((call: string) => call.trim());

/** Places are compared trimmed and upper-cased. */
export const placeKey = (call: string): string => call.trim().toUpperCase();

/** Places that appear more than once in the same report. */
export const repeatPlaces = (report: any): Set<string> => {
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

export const blankCalls = (report: any): number =>
  report.calls.length - namedCalls(report).length;

/** "Needs a look": a repeat visit or a blank call slot. */
export const needsLook = (report: any): boolean =>
  repeatPlaces(report).size > 0 || blankCalls(report) > 0;

/** Progress-bar colour against the target of 8 calls a day. */
export const callsColor = (count: number): string =>
  count >= 7 ? '#2E8B57' : count >= 4 ? '#E9A23B' : '#C0392B';

export type ClientInfo = {
  /** Pipeline stage, or null when the place is not mapped to a client. */
  st: string | null;
  /** Date it became an account, if it did. */
  since: string | null;
  /** Every visit to this place across all reports. */
  v: {d: string; e: string}[];
  /** Visits before the account date (all visits when there is none). */
  b: number;
  /** Visits on or after the account date; null when there is none. */
  a: number | null;
};

const visitsTo = (reports: any[], call: string) => {
  const visits: {d: string; e: string}[] = [];
  reports.forEach(report =>
    namedCalls(report).forEach(other => {
      if (placeKey(other) === placeKey(call)) {
        visits.push({d: report.date, e: report.emp});
      }
    }),
  );
  return visits;
};

export const clientInfo = (reports: any[], call: string): ClientInfo => {
  const mapped = dcrReports.CL[placeKey(call)];
  const v = visitsTo(reports, call);
  const st = mapped ? mapped[0] : null;
  const since = (mapped && mapped[1]) || null;
  return {
    st,
    since,
    v,
    b: since ? v.filter(visit => visit.d < since).length : v.length,
    a: since ? v.filter(visit => visit.d >= since).length : null,
  };
};
