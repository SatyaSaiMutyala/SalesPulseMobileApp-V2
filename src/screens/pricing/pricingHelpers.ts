import type {PillTone} from '../../components/ui';

/** Status tabs on the requests list, in display order. */
export const STATUS_FILTERS = [
  'All',
  'Pending',
  'Approved',
  'Accepted',
  'Partial',
  'Countered',
  'Rejected',
  'Draft',
];

/** Pill tone for a quote (or quote line) status. */
export const STATUS_TONE: Record<string, PillTone> = {
  Draft: 'neutral',
  Pending: 'warn',
  Approved: 'ok',
  Partial: 'blue',
  Countered: 'blue',
  Accepted: 'ok',
  Rejected: 'bad',
};

/** Short commitment-basis names shown on the list cards. */
export const BASIS_LABEL: Record<string, string> = {
  overall: 'Overall',
  test: 'Per-test',
  ladder: 'Month-end ladder',
  none: 'None',
};

/** Pipeline stages a special price can still be requested for (up to In Negotiation). */
export const LEAD_STAGE_LABEL: Record<string, string> = {
  leads: 'My Leads',
  opp: 'My Opportunities',
  neg: 'In Negotiation',
};

/** Later pipeline stages that still count as a prospect (no client code yet). */
export const PROSPECT_STAGES = ['con', 'ver', 'cli', 'pen', 'set', 'smp'];

/** Text for an input: empty for null / undefined. */
export const str = (value: any): string => (value == null ? '' : String(value));

export const timeOf = (date: any): number => new Date(date).getTime();

/** Digits only, as typed into the numeric fields. */
export const digits = (text: string): string => text.replace(/\D/g, '');

/** Digits as a number, or '' when the field is cleared. */
export const digitsOrBlank = (text: string): number | '' => {
  const clean = digits(text);
  return clean === '' ? '' : +clean;
};

/** Working state of the quote detail screen (mutated in place, as the pricing service does). */
export type QuoteSession = {
  /** The working request. */
  q: any;
  isNew: boolean;
  dirty: boolean;
  /** Who the screen is viewed as. */
  role: 'sales' | 'appr';
  /** Approver position used for base-price checks. */
  pos: string;
  /** The "add line" form. */
  comp: any;
  /** Show the whole negotiation trail instead of the latest four events. */
  trail: boolean;
};

/** Confirmation dialog content: buttons are `[label, kind, handler]` with kind p / d / o. */
export type ConfirmSpec = {
  t: string;
  m: string;
  b: [string, string, () => void][];
};
