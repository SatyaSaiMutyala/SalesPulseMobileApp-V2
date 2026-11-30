/** Date, time and route maths shared by the DCR Attendance screen and its parts. */

import type {DcrReport, Visit} from '../../features/dcr/dcrApi';

export const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const MONTHS = [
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

const AVATAR_PALETTE = ['#1F4D3A', '#8A5A9E', '#3F7BC4', '#B5762A', '#B2579A', '#3F8F4F', '#4F6B8F'];

/** A steady avatar colour per person, worked out from the name. */
export const avatarColor = (name: string): string => {
  let sum = 0;
  for (let i = 0; i < name.length; i++) {
    sum = (sum * 31 + name.charCodeAt(i)) % 9973;
  }
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
};

/** Date → "YYYY-MM-DD" in local time. */
export const isoDate = (date: Date): string =>
  date.getFullYear() +
  '-' +
  String(date.getMonth() + 1).padStart(2, '0') +
  '-' +
  String(date.getDate()).padStart(2, '0');

/** "2026-11-21" → "21 Nov 2026". */
export const prettyDate = (iso: string): string => {
  const date = new Date(iso + 'T00:00:00');
  return (
    date.getDate() +
    ' ' +
    MONTHS[date.getMonth()].slice(0, 3) +
    ' ' +
    date.getFullYear()
  );
};

/** "13:05" → "01:05 PM". */
export const time12 = (time: string): string => {
  const [hours, minutes] = time.split(':').map(Number);
  return (
    String(hours % 12 || 12).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0') +
    ' ' +
    (hours < 12 ? 'AM' : 'PM')
  );
};

const minutesOfDay = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return 60 * hours + minutes;
};

/** Great-circle distance in km between two check-ins (`la` / `lo`). */
const distanceKm = (from: any, to: any): number => {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(to.la - from.la);
  const dLon = rad(to.lo - from.lo);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.la)) * Math.cos(rad(to.la)) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};

/**
 * Indexes of check-ins that repeat an earlier one in the same DCR (same time
 * and same coordinates). Partial check-ins are never counted.
 */
export const duplicateIndexes = (dcr: {ci: any[]}): Set<number> => {
  const seen: Record<string, number> = {};
  const duplicates = new Set<number>();
  dcr.ci.forEach((checkIn: any, index: number) => {
    if (checkIn.partial) {
      return;
    }
    const key = checkIn.t + checkIn.la + checkIn.lo;
    if (seen[key]) {
      duplicates.add(index);
    }
    seen[key] = 1;
  });
  return duplicates;
};

/** Minutes between the first and last check-in, and the km travelled between them in order. */
export const dayStats = (dcr: any): {span: number; dist: number} => {
  const times: number[] = dcr.ci.map((checkIn: any) => minutesOfDay(checkIn.t));
  const span = Math.max(...times) - Math.min(...times);
  let dist = 0;
  const located = dcr.ci.filter((checkIn: any) => !checkIn.partial);
  for (let i = 1; i < located.length; i++) {
    dist += distanceKm(located[i - 1], located[i]);
  }
  return {span, dist};
};

export const initials = (name: string): string =>
  name
    .split(' ')
    .map(word => word[0])
    .slice(0, 2)
    .join('');

/** Visit status → label. */
export const liveStatus = (visit: Visit): string =>
  visit.st === 'done'
    ? 'Completed'
    : visit.st === 'out'
    ? 'Notes pending'
    : 'In meeting';

/** One check-in tile of a day. */
export type CheckInTile = {
  n: number;
  t: string;
  /** Client and address. */
  a: string;
  la: number | null;
  lo: number | null;
  note: string;
  /** A link to the selfie, when there is one. */
  photo: string | null;
  /** No position was recorded: shown as a short line, never counted as a duplicate. */
  partial: boolean;
  visit: Visit;
  /** The visit, when it was made with this app (it then has a check-out and a report). */
  live?: Visit;
};

export type AttendanceRow = {
  id: number;
  emp: string;
  code: string;
  role: string;
  date: string;
  hq: string;
  ci: CheckInTile[];
};

/** A report from the server as an attendance row: one tile per check-in of the day. */
export const toRow = (report: DcrReport): AttendanceRow => ({
  id: report.id,
  emp: report.emp,
  code: report.code || '',
  role: report.role,
  date: report.date,
  hq: report.hq,
  ci: (report.visits || [])
    .filter(visit => visit.in)
    .map((visit, index) => {
      const checkIn = visit.in!;
      return {
        n: index + 1,
        t: checkIn.t,
        a: visit.client + (checkIn.addr ? ' · ' + checkIn.addr : ''),
        la: checkIn.la,
        lo: checkIn.lo,
        note: visit.note || '',
        photo: checkIn.photo,
        partial: checkIn.la === null || checkIn.lo === null,
        visit,
        live: visit.legacy ? undefined : visit,
      };
    }),
});

const csvCell = (value: any): string =>
  '"' + String(value).replace(/"/g, '""') + '"';

/** One CSV line per check-in of the given DCRs, with a header row. */
export const buildCsv = (dcrs: any[]): string => {
  const rows: any[][] = [
    [
      'Employee',
      'Code',
      'Date',
      'Check-in #',
      'Time',
      'Address',
      'Latitude',
      'Longitude',
      'Note',
    ],
  ];
  dcrs.forEach(dcr =>
    dcr.ci.forEach((checkIn: any) =>
      rows.push([
        dcr.emp,
        dcr.code,
        dcr.date,
        checkIn.n,
        checkIn.t,
        checkIn.a || '',
        checkIn.la || '',
        checkIn.lo || '',
        checkIn.note || '',
      ]),
    ),
  );
  return rows.map(row => row.map(csvCell).join(',')).join('\n');
};
