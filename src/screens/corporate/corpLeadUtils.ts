import type {PillTone} from '../../components/ui';

export const LEAD_SOURCES = [
  'Referral',
  'Inbound',
  'Broker',
  'Event',
  'Tender',
  'Outbound',
];
export const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Lost'];
export const INDUSTRIES = [
  'Manufacturing',
  'IT / ITES',
  'Pharma',
  'BFSI',
  'Retail',
  'Healthcare',
  'Education',
  'Other',
];
export const STATE_CITIES: Record<string, string[]> = {
  Telangana: ['Hyderabad', 'Warangal'],
  Karnataka: ['Bengaluru', 'Mysuru'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada'],
  'Tamil Nadu': ['Chennai', 'Coimbatore'],
  Maharashtra: ['Mumbai', 'Pune'],
  Delhi: ['Delhi'],
};
export const SALES_MANAGERS = [
  'Unassigned',
  'Javeed Syed',
  'Syed Arafath',
  'Gururaja P Devadiga',
];
export const INCUMBENTS = [
  'None / first-time',
  'Existing vendor',
  'In-house',
  'Other',
];
export const PACKAGES = ['Essential', 'Advanced', 'Premium'];
export const CAMP_MODES = ['On-site Camp', 'Walk-in at lab', 'Home collection'];
export const TIMELINES = ['This quarter', 'Next quarter', '6+ months'];
export const CONTACT_DEPARTMENTS = [
  'HR',
  'Admin',
  'Finance',
  'Operations',
  'Management',
];
export const DECISION_ROLES = [
  'Decision maker',
  'Influencer',
  'Budget holder',
  'User',
  'Gatekeeper',
];
export const SITE_STATUSES = [
  'Eligible',
  'Committed elsewhere',
  'In-house',
  'Out of scope',
];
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
  lead.contacts.find((c: any) => c.primary) ||
  lead.contacts[0] || {name: '—', desig: ''};

export const eligibleSites = (lead: any): number =>
  (lead.sites || []).filter((site: any) => site.status === 'Eligible').length;

/** Score ring colour: green from 80, amber from 60, grey below. */
export const scoreColor = (score: number): string =>
  score >= 80 ? '#1F7A4D' : score >= 60 ? '#C27A12' : '#8A948E';

/** Digits of a text input as a number (0 when empty). */
export const toNumber = (text: string): number => +text.replace(/\D/g, '') || 0;

export const blankLead = (): any => ({
  name: '',
  ind: 'Manufacturing',
  src: 'Referral',
  web: '',
  gst: '',
  addr: '',
  state: '',
  city: '',
  mgr: 'Unassigned',
  hc: 0,
  ehc: 0,
  loc: 1,
  arpe: 850,
  pkg: 'Essential',
  camp: 'On-site Camp',
  tl: 'This quarter',
  renew: '',
  inc: 'None / first-time',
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
