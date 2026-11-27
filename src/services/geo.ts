/**
 * PIN-code lookup: resolves a 6-digit Indian PIN code to its locality,
 * territory, area, region, state and zone.
 */
import {pins} from '../data';

/** [first 2-digit prefix, last 2-digit prefix, state, zone] */
type StateRange = [number, number, string, string];

/** States by the first two digits of the PIN code. */
const STATE_RANGES: StateRange[] = [
  [11, 11, 'Delhi', 'North'],
  [12, 13, 'Haryana', 'North'],
  [14, 15, 'Punjab', 'North'],
  [16, 16, 'Chandigarh', 'North'],
  [17, 17, 'Himachal Pradesh', 'North'],
  [18, 19, 'Jammu & Kashmir', 'North'],
  [20, 28, 'Uttar Pradesh', 'North'],
  [30, 34, 'Rajasthan', 'West'],
  [36, 39, 'Gujarat', 'West'],
  [40, 44, 'Maharashtra', 'West'],
  [45, 48, 'Madhya Pradesh', 'West'],
  [49, 49, 'Chhattisgarh', 'West'],
  [50, 50, 'Telangana', 'South'],
  [51, 53, 'Andhra Pradesh', 'South'],
  [56, 59, 'Karnataka', 'South'],
  [60, 64, 'Tamil Nadu', 'South'],
  [67, 69, 'Kerala', 'South'],
  [70, 74, 'West Bengal', 'East'],
  [75, 77, 'Odisha', 'East'],
  [78, 78, 'Assam', 'East'],
  [79, 79, 'North-East states', 'East'],
  [80, 85, 'Bihar', 'East'],
];

/** Three-digit prefixes that belong to a different state than their two-digit range: [state, zone]. */
const STATE_BY_PREFIX3: Record<string, [string, string]> = {
  403: ['Goa', 'West'],
  744: ['Andaman & Nicobar Islands', 'East'],
  737: ['Sikkim', 'East'],
  605: ['Puducherry', 'South'],
  682: ['Kerala', 'South'],
  246: ['Uttarakhand', 'North'],
  247: ['Uttarakhand', 'North'],
  248: ['Uttarakhand', 'North'],
  249: ['Uttarakhand', 'North'],
  262: ['Uttarakhand', 'North'],
  263: ['Uttarakhand', 'North'],
  814: ['Jharkhand', 'East'],
  815: ['Jharkhand', 'East'],
  816: ['Jharkhand', 'East'],
  822: ['Jharkhand', 'East'],
  825: ['Jharkhand', 'East'],
  826: ['Jharkhand', 'East'],
  827: ['Jharkhand', 'East'],
  828: ['Jharkhand', 'East'],
  829: ['Jharkhand', 'East'],
  831: ['Jharkhand', 'East'],
  832: ['Jharkhand', 'East'],
  833: ['Jharkhand', 'East'],
  834: ['Jharkhand', 'East'],
  835: ['Jharkhand', 'East'],
};

/** Result of a PIN lookup. `ok` = a valid, recognised PIN; `full` = the exact PIN is in the master (locality + territory known). */
export interface GeoResult {
  ok: boolean;
  full: boolean;
  pin: string;
  /** Locality */
  loc: string;
  /** Territory name */
  tr: string;
  /** Territory code */
  trc: string;
  /** Area code */
  ar: string;
  /** Region */
  rg: string;
  /** State */
  s: string;
  /** Zone */
  z: string;
}

/** Looks up a PIN code: exact match from the PIN master, otherwise state and zone from the PIN prefix. */
export function geoLookup(input: unknown): GeoResult {
  const pin = String(input || '').trim();
  const notFound: GeoResult = {ok: false, full: false, pin, loc: '', tr: '', trc: '', ar: '', rg: '', s: '', z: ''};
  if (!/^[1-9]\d{5}$/.test(pin)) {
    return notFound;
  }

  const exact = pins.pins[pin];
  if (exact) {
    return {ok: true, full: true, pin, ...exact};
  }

  // The three-digit exceptions win over the two-digit state ranges.
  const byPrefix3 = STATE_BY_PREFIX3[pin.slice(0, 3)];
  if (byPrefix3) {
    return {...notFound, ok: true, s: byPrefix3[0], z: byPrefix3[1]};
  }

  const prefix2 = +pin.slice(0, 2);
  const range = STATE_RANGES.find(([from, to]) => prefix2 >= from && prefix2 <= to);
  return range ? {...notFound, ok: true, s: range[2], z: range[3]} : notFound;
}

/** Three PIN codes from the master, offered as examples in the PIN field. */
export const SAMPLE_PINS: string[] = Object.keys(pins.pins).slice(0, 3);
