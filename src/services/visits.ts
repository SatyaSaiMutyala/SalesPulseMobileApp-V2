/**
 * Field visits: option lists, GPS rules, seeded visits and the helper
 * functions the visit screens share (distance, flags, repeat detection,
 * visit-quality summary).
 */
import {Image} from 'react-native';

import {visitsData} from '../data';

/** Marker used in `visits.json` wherever the prototype had its sample photo. */
const SAMPLE_PHOTO_SENTINEL = '@sample-visit';

const SAMPLE_ADDRESS =
  'Sample address: 6-3-1090, Raj Bhavan Road, Somajiguda, Hyderabad, Telangana 500082';

function resolveSamplePhotoUri(): string {
  try {
    const resolved = Image.resolveAssetSource(
      require('../assets/images/sample-visit.png'),
    );
    return resolved && typeof resolved.uri === 'string' ? resolved.uri : '';
  } catch {
    return '';
  }
}

/** URI of the sample visit photo, usable as `<Image source={{uri: DUMMY}} />`. */
export const DUMMY: string = resolveSamplePhotoUri();

/** The prototype's fixed "today" (YYYY-MM-DD). */
export const TODAY: string = visitsData.TODAY;

/** GPS / duration thresholds: `range`, `outRange`, `weakGps` (metres) and `shortMin` (minutes). */
export const RULES: {
  range: number;
  outRange: number;
  weakGps: number;
  shortMin: number;
} = visitsData.RULES;

/** "Who did you meet" outcome options. */
export const OUTCOMES: string[] = visitsData.OUTCOMES;

/** Visit purpose options. */
export const PURPOSES: string[] = visitsData.PURPOSES;

/** "Who asked for this visit" options. */
export const BY: string[] = visitsData.BY;

/** Role-of-person-met options. */
export const ROLES: string[] = visitsData.ROLES;

/** Visit result options. */
export const RESULTS: string[] = visitsData.RESULTS;

/** The results that count as "no result" for repeat-visit and quality checks. */
export const NORES: string[] = visitsData.NORES;

/** "What did you give the client" options. */
export const GAVE: string[] = visitsData.GAVE;

/** Seeded visits (completed and planned), with the sample photo URI filled in. */
export const SEED: any[] = (visitsData.SEED as any[]).map(visit =>
  visit.in && visit.in.photo === SAMPLE_PHOTO_SENTINEL
    ? {...visit, in: {...visit.in, photo: DUMMY}}
    : visit,
);

/** Current location as `{la, lo, acc, sample, addr}`; a jittered sample Hyderabad point for now. */
export async function getLoc(): Promise<any> {
  // The real device GPS plugs in here (return {la, lo, acc} from the fix);
  // until then every check-in gets the prototype's sample location.
  const jitter = () => 4e-4 * (Math.random() - 0.5);
  return {
    la: +(17.4435 + jitter()).toFixed(5),
    lo: +(78.461 + jitter()).toFixed(5),
    acc: 18,
    sample: true,
    addr: SAMPLE_ADDRESS,
  };
}

/** Takes the check-in selfie; returns the sample photo for now. */
export async function takeSelfie(): Promise<{uri: string; sample: boolean}> {
  // The real camera plugs in here.
  return {uri: DUMMY, sample: true};
}

/** Great-circle (haversine) distance in kilometres between two `{la, lo}` points. */
export const km = (from: any, to: any): number => {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latDelta = toRadians(to.la - from.la);
  const lonDelta = toRadians(to.lo - from.lo);
  const haversine =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(from.la)) *
      Math.cos(toRadians(to.la)) *
      Math.sin(lonDelta / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(haversine));
};

/** Distance between two `{la, lo}` points, rounded to whole metres. */
export const metres = (from: any, to: any): number =>
  Math.round(1e3 * km(from, to));

/** Current device time as 24-hour "HH:MM". */
export const nowHM = (): string => {
  const now = new Date();
  return (
    String(now.getHours()).padStart(2, '0') +
    ':' +
    String(now.getMinutes()).padStart(2, '0')
  );
};

/** Converts 24-hour "HH:MM" to 12-hour "hh:mm AM/PM". */
export const t12 = (time: string): string => {
  const [hours, minutes] = time.split(':').map(Number);
  return (
    String(hours % 12 || 12).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0') +
    ' ' +
    (hours < 12 ? 'AM' : 'PM')
  );
};

/** Minutes from one "HH:MM" to a later one (never negative). */
export const mins = (start: string, end: string): number => {
  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return 60 * hours + minutes;
  };
  return Math.max(0, toMinutes(end) - toMinutes(start));
};

/** Normalises a client name for comparison (trimmed, upper-case). */
export const K = (name: string): string => name.trim().toUpperCase();

/**
 * Reference location `{la, lo}` for a client: the earliest in-range check-in
 * among `visits` (optionally ignoring visit `excludeId`), or null.
 */
export const pinOf = (
  visits: any[],
  client: string,
  excludeId?: string,
): {la: number; lo: number} | null => {
  const firstCheckIn = visits
    .filter(
      visit =>
        K(visit.client) === K(client) &&
        visit.in &&
        visit.id !== excludeId &&
        !(visit.in.range === 'out'),
    )
    .sort((a, b) => (a.date + a.in.t).localeCompare(b.date + b.in.t))[0];
  return firstCheckIn
    ? {la: firstCheckIn.in.la, lo: firstCheckIn.in.lo}
    : null;
};

/** GPS / duration warnings for one visit, from its check-in and check-out. */
export const flagsOf = (visit: any): string[] => {
  const flags: string[] = [];
  if (visit.in) {
    if (visit.in.range === 'out') {
      flags.push('Outside client location (' + visit.in.dist + ' m)');
    }
    if (visit.in.mock) {
      flags.push('Mock location');
    }
    if (visit.in.acc > RULES.weakGps) {
      flags.push('Weak GPS (±' + Math.round(visit.in.acc) + ' m)');
    }
    if (visit.in.sample || visit.in.photoSample) {
      flags.push('Preview sample');
    }
  }
  if (visit.out) {
    if (visit.out.moved > RULES.outRange) {
      flags.push('Checked out ' + visit.out.moved + ' m away');
    }
    if (visit.out.mins < RULES.shortMin) {
      flags.push('Very short visit (' + visit.out.mins + ' min)');
    }
  }
  return flags;
};

/** `date` (YYYY-MM-DD) moved back by `days`, computed exactly as the prototype does. */
const daysBefore = (date: string, days: number): string => {
  const shifted = new Date(date + 'T00:00:00');
  shifted.setDate(shifted.getDate() - days);
  return shifted.toISOString().slice(0, 10);
};

/**
 * Earlier completed visits by the same employee to the same client for the
 * same purpose (or `purpose`, if given) in the 30 days before `visit` that
 * ended without a result.
 */
export const repeats = (visits: any[], visit: any, purpose?: string): any[] => {
  const samePurpose = purpose || visit.pur;
  if (!samePurpose) {
    return [];
  }
  const windowStart = daysBefore(visit.date, 30);
  return visits.filter(
    other =>
      other.id !== visit.id &&
      other.st === 'done' &&
      other.emp === visit.emp &&
      K(other.client) === K(visit.client) &&
      other.pur === samePurpose &&
      other.date >= windowStart &&
      other.date + (other.in ? other.in.t : '') <
        visit.date + (visit.in ? visit.in.t : '99') &&
      NORES.includes(other.res || ''),
  );
};

/** Ordinal label for a number: 1st, 2nd, 3rd, 4th, 11th ... */
export const ord = (n: number): string =>
  n +
  (n % 10 === 1 && n % 100 !== 11
    ? 'st'
    : n % 10 === 2 && n % 100 !== 12
    ? 'nd'
    : n % 10 === 3 && n % 100 !== 13
    ? 'rd'
    : 'th');

/** Report-level warnings for a completed visit (repeat without result, gift, payment ask, met no one). */
export const reportFlags = (visits: any[], visit: any): string[] => {
  const flags: string[] = [];
  if (visit.st !== 'done') {
    return flags;
  }
  const repeatCount = repeats(visits, visit).length;
  if (repeatCount >= 2 && NORES.includes(visit.res || '')) {
    flags.push(
      ord(repeatCount + 1) +
        ' visit for the same purpose in 30 days, no result',
    );
  }
  if (visit.gave === 'Gift, meal or hospitality') {
    flags.push('Gift or hospitality declared');
  }
  if (visit.ask === 'Yes') {
    flags.push('Client asked for a payment outside the agreement');
  }
  if (visit.role === 'No one') {
    flags.push('Met no one');
  }
  return flags;
};

/**
 * Visit-quality summary for one employee over the 30 days up to TODAY:
 * count, average minutes, % decision-maker / with result / self-planned,
 * repeat and flagged counts, and a per-purpose breakdown.
 */
export const quality = (visits: any[], employee: string) => {
  const windowStart = daysBefore(TODAY, 30);
  const done = visits.filter(
    visit =>
      visit.emp === employee &&
      visit.st === 'done' &&
      visit.date >= windowStart &&
      visit.date <= TODAY,
  );
  const total = done.length;
  const percent = (count: number) =>
    total ? Math.round((count / total) * 100) : 0;
  const hasResult = (visit: any) => visit.res && !NORES.includes(visit.res);

  const byPurpose: Record<string, {n: number; r: number}> = {};
  done.forEach(visit => {
    const purpose = visit.pur || 'Not recorded';
    byPurpose[purpose] = byPurpose[purpose] || {n: 0, r: 0};
    byPurpose[purpose].n++;
    if (hasResult(visit)) {
      byPurpose[purpose].r++;
    }
  });

  return {
    n: total,
    avg: total
      ? Math.round(
          done.reduce(
            (sum, visit) => sum + (visit.out ? visit.out.mins : 0),
            0,
          ) / total,
        )
      : 0,
    dm: percent(done.filter(visit => visit.role === 'Owner / doctor').length),
    res: percent(done.filter(hasResult).length),
    own: percent(done.filter(visit => visit.by === 'My own plan').length),
    rep: done.filter(
      visit =>
        repeats(visits, visit).length >= 1 && NORES.includes(visit.res || ''),
    ).length,
    // "Preview sample" is only a dummy-data marker, so it does not count as a flag.
    flag: done.filter(
      visit =>
        flagsOf(visit).filter(flag => flag !== 'Preview sample').length +
          reportFlags(visits, visit).length >
        0,
    ).length,
    byP: Object.entries(byPurpose)
      .map(([purpose, counts]) => ({k: purpose, n: counts.n, r: counts.r}))
      .sort((a, b) => b.n - a.n),
    sample: done.some(visit => visit.sample),
  };
};
