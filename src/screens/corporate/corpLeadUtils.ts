import type {PillTone} from '../../components/ui';
import type {CorpLeadOptions} from '../../features/corporate/corpLeadsApi';

/*
 * The form's choices. They are the server's (GET /corp-leads/options: Dropdown Master, Geo Master
 * and Employee Master) and are filled in place by `applyCorpLeadOptions`, so every part of the
 * screen keeps importing the same lists. They start empty: nothing is hard-coded here.
 */
export const LEAD_SOURCES: string[] = [];
/** The status decides whether a lead can be converted, so it is a rule of the server, not a master list. */
export const LEAD_STATUSES: string[] = ['New', 'Contacted', 'Qualified', 'Lost'];
export const INDUSTRIES: string[] = [];
export const STATES: string[] = [];
export const SALES_MANAGERS: string[] = [];
export const INCUMBENTS: string[] = [];
export const PACKAGES: string[] = [];
export const CAMP_MODES: string[] = [];
export const TIMELINES: string[] = [];
export const CONTACT_DEPARTMENTS: string[] = [];
export const DECISION_ROLES: string[] = [];
export const SITE_STATUSES: string[] = [];

export function applyCorpLeadOptions(options: CorpLeadOptions): void {
  const fill = (list: string[], values?: string[]) => {
    if (values && values.length) {
      list.splice(0, list.length, ...values);
    }
  };
  fill(LEAD_SOURCES, options.sources);
  fill(LEAD_STATUSES, options.statuses);
  fill(INDUSTRIES, options.industries);
  fill(STATES, options.states);
  fill(SALES_MANAGERS, options.managers);
  fill(INCUMBENTS, options.incumbents);
  fill(PACKAGES, options.packages);
  fill(CAMP_MODES, options.camp_modes);
  fill(TIMELINES, options.timelines);
  fill(CONTACT_DEPARTMENTS, options.departments);
  fill(DECISION_ROLES, options.roles);
  fill(SITE_STATUSES, options.site_statuses);
}

export const STATUS_TONE: Record<string, PillTone> = {
  New: 'blue',
  Contacted: 'warn',
  Qualified: 'ok',
  Lost: 'bad',
};
/** The five steps of the add / edit wizard. */
export const STEPS = ['Company', 'Opportunity', 'Sites', 'Contacts', 'Qualify'];

/** 5000 → "5K", 1250 → "1.3K", 300 → "300". */
export const compact = (n: number): string =>
  n >= 1e3
    ? (n / 1e3).toFixed(n % 1e3 ? 1 : 0).replace('.0', '') + 'K'
    : String(n || 0);

/** The primary contact, else the first one, else a dash placeholder. */
export const primaryContact = (lead: any): any =>
  (lead.contacts || []).find((c: any) => c.primary) ||
  (lead.contacts || [])[0] || {name: '—', desig: ''};

export const eligibleSites = (lead: any): number =>
  (lead.sites || []).filter((site: any) => site.status === 'Eligible').length;

/** Score ring colour: green from 80, amber from 60, grey below. */
export const scoreColor = (score: number): string =>
  score >= 80 ? '#1F7A4D' : score >= 60 ? '#C27A12' : '#8A948E';

/** Digits of a text input as a number (0 when empty). */
export const toNumber = (text: string): number => +text.replace(/\D/g, '') || 0;

/** An empty lead: the first choice of each list, as the website starts one. */
export const blankLead = (): any => ({
  name: '',
  ind: INDUSTRIES[0] || '',
  src: LEAD_SOURCES[0] || '',
  web: '',
  gst: '',
  addr: '',
  state: '',
  city: '',
  mgr: SALES_MANAGERS[0] || '',
  hc: 0,
  ehc: 0,
  loc: 1,
  arpe: 850,
  pkg: PACKAGES[0] || '',
  camp: CAMP_MODES[0] || '',
  tl: TIMELINES[0] || '',
  renew: '',
  inc: INCUMBENTS[0] || '',
  st: 'New',
  score: 50,
  ahc: false,
  bud: false,
  dm: false,
  next: '',
  fup: '',
  notes: '',
  sites: [],
  contacts: [],
});
