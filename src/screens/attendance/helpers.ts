/** Date, time and route maths shared by the DCR Attendance screen and its parts. */

/** The prototype's fixed "today". */
export const TODAY = '2026-11-23';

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

/** Avatar colour per employee; anyone else gets the brand green. */
export const AVATAR_COLORS: Record<string, string> = {
  'Gururaja P Devadiga': '#1F4D3A',
  'Syed Arafath': '#8A5A9E',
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
export const duplicateIndexes = (dcr: any): Set<number> => {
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

/** Empty, or a full YYYY-MM-DD. */
export const isDateOrEmpty = (text: string): boolean =>
  !text || /^\d{4}-\d{2}-\d{2}$/.test(text);

/** Live visit status → label. */
export const liveStatus = (visit: any): string =>
  visit.st === 'done'
    ? 'Completed'
    : visit.st === 'out'
    ? 'Notes pending'
    : 'In meeting';

/**
 * Turns today's checked-in field visits from the store into DCR rows (one per
 * employee per day), in the same shape as the seeded attendance records.
 */
export const liveDcrs = (visits: any[]): any[] => {
  const rows: any[] = [];
  visits
    .filter(visit => visit.in)
    .forEach(visit => {
      let row = rows.find(r => r.emp === visit.emp && r.date === visit.date);
      if (!row) {
        row = {
          id: 'L' + visit.date + visit.emp,
          emp: visit.emp,
          code: '',
          role: '',
          date: visit.date,
          hq: 'Field',
          ci: [],
          live: true,
        };
        rows.push(row);
      }
      row.ci.push({
        n: row.ci.length + 1,
        t: visit.in.t,
        a: visit.client + (visit.in.addr ? ' · ' + visit.in.addr : ''),
        la: visit.in.la,
        lo: visit.in.lo,
        note: visit.note || '',
        live: visit,
      });
    });
  return rows;
};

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
