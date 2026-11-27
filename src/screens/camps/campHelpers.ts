import type {PillTone} from '../../components/ui';
import {elig, fmt} from '../../services/camps';

/**
 * View state shared by the three camp screens. It is deliberately kept outside
 * React (as in the prototype) so it survives navigation between the list, the
 * detail screen and the wizard; screens re-render themselves after changing it.
 */
export const campView: {
  /** Who is looking: "sales" (salesperson) or "appr" (approver). */
  role: string;
  /** Filter tab on the list. */
  tab: string;
  /** Approver position the user is deciding as. */
  pos: string | null;
  /** Fulfilment role the user is acting as (step owner or CMD). */
  act: string | null;
  /** Role the user is writing chat messages as. */
  nas: string;
  /** Activity tab on the detail screen: trail / chat / upd. */
  atab: string;
} = {
  role: 'sales',
  tab: 'all',
  pos: null,
  act: null,
  nas: 'Salesperson',
  atab: 'trail',
};

/** Pill tone for each request status. */
export const STATUS_TONE: Record<string, PillTone> = {
  Pending: 'warn',
  Approved: 'ok',
  'Changes requested': 'blue',
  Rejected: 'bad',
  'Info requested': 'blue',
  'Conditionally approved': 'warn',
};

/** Text for an input: empty for null / undefined. */
export const str = (value: any): string => (value == null ? '' : String(value));

export const clone = <V,>(value: V): V => JSON.parse(JSON.stringify(value));

export const digitsOnly = (text: string): string => text.replace(/\D/g, '');

/** The position the approver is deciding as; falls back to the first eligible one for this camp. */
export const decidingPosition = (camp: any): string => {
  const eligible = elig(camp);
  if (!(campView.pos && eligible.includes(campView.pos))) {
    campView.pos = eligible[0];
  }
  return campView.pos as string;
};

/** "12 Nov", or "12 Nov to 14 Nov" when the camp runs over several days. */
export const dateRange = (camp: any): string => fmt(camp.d1) + (camp.d2 !== camp.d1 ? ' to ' + fmt(camp.d2) : '');
