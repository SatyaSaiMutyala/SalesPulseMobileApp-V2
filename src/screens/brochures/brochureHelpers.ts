export type Brochure = {
  id: string;
  title: string;
  desc: string;
  cat: string;
  /** Bytes. */
  size: number;
  /** yyyy-mm-dd */
  date: string;
  /** Uploader name; empty for the seeded library. */
  by: string;
};

export type BrochureUser = {id: string; n: string; lv: string; admin?: number};

export type UploadDraft = {t: string; d: string; c: string; f: string};

export type EmailDraft = {
  b: Brochure;
  to: string;
  cc: string;
  s: string;
  m: string;
  me: boolean;
};

const KB = 1024;

export const LEVEL_LABELS: Record<string, string> = {
  territory: 'Territory Manager',
  area: 'Area Manager',
  region: 'Regional Manager',
  state: 'State Manager',
  zone: 'Zonal Manager',
  country: 'Country Head',
  cmd: 'CMD',
  staff: 'Head office',
};

export const BROCHURE_USERS: BrochureUser[] = [
  {id: 'u14', n: 'Venkata Suman', lv: 'cmd', admin: 1},
  {id: 'u13', n: 'Country Head', lv: 'country'},
  {id: 'u15', n: 'Marketing Executive', lv: 'staff'},
  {id: 'u12', n: 'Zonal Manager, South', lv: 'zone'},
  {id: 'u10', n: 'State Manager, Telangana', lv: 'state'},
  {id: 'u11', n: 'State Manager, Andhra Pradesh', lv: 'state'},
  {id: 'u8', n: 'Regional Manager, Hyderabad', lv: 'region'},
  {id: 'u9', n: 'Regional Manager, Warangal', lv: 'region'},
  {id: 'u6', n: 'Area Manager, Hyderabad Central', lv: 'area'},
  {id: 'u7', n: 'Area Manager, Hyderabad West', lv: 'area'},
  {id: 'u1', n: 'Gururaja P Devadiga', lv: 'territory'},
  {id: 'u2', n: 'Javeed Syed', lv: 'territory'},
  {id: 'u3', n: 'Territory Manager, Kukatpally', lv: 'territory'},
  {id: 'u4', n: 'Territory Manager, Warangal', lv: 'territory'},
  {id: 'u5', n: 'Territory Manager, Vizag', lv: 'territory'},
];

/** Users who may upload by default (the admin is always allowed on top of these). */
export const DEFAULT_UPLOADERS = ['u14', 'u13', 'u15'];

/** Category → cover colours. Only the first colour is used for the cover. */
export const CATEGORY_COLORS: Record<string, [string, string]> = {
  Franchise: ['#1A7F71', '#2A8A63'],
  Corporate: ['#16695E', '#2F6F8F'],
  Partnership: ['#5B3FA0', '#8A6AD6'],
  'Shop in Shop': ['#A4571A', '#E9A23B'],
  Other: ['#3B4A43', '#6B7F74'],
};

const SEED: [string, string, number, string][] = [
  ['Lab Franchise Brochure', 'Franchise', 869, '2026-08-13'],
  ['Care Centre Franchise Brochure', 'Franchise', 716, '2026-08-10'],
  ['Corporate Employee Health Checkup Programme', 'Corporate', 1434, '2026-07-27'],
  ['Corporate Overview Brochure', 'Corporate', 549, '2026-06-01'],
  ['Managed Lab Partnership Brochure', 'Partnership', 244, '2026-06-01'],
  ['Shop In Shop – Medical Shops Brochure', 'Shop in Shop', 1638, '2026-06-01'],
  ['Shop In Shop – Clinics Brochure', 'Shop in Shop', 1638, '2026-06-01'],
  ['Hospital Lab Management Brochure', 'Partnership', 428, '2026-06-01'],
  ['Founding Partner Care Centre Brochure', 'Franchise', 1024, '2026-06-01'],
];

export const INITIAL_BROCHURES: Brochure[] = SEED.map((row, index) => ({
  id: 'b' + (index + 1),
  title: row[0],
  desc: '',
  cat: row[1],
  size: row[2] * KB,
  date: row[3],
  by: '',
}));

export const SORT_OPTIONS: [string, string][] = [
  ['new', 'Newest first'],
  ['az', 'A to Z'],
  ['big', 'Largest first'],
];

export const formatSize = (bytes: number) =>
  bytes >= 1048576
    ? (bytes / KB / KB).toFixed(1) + ' MB'
    : Math.round(bytes / KB) + ' KB';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatDate = (iso: string) => {
  const date = new Date(iso + 'T00:00:00');
  return date.getDate() + ' ' + MONTHS[date.getMonth()] + ' ' + date.getFullYear();
};

export const pdfFileName = (brochure: Brochure) =>
  brochure.title.replace(/[^A-Za-z0-9]+/g, '-') + '.pdf';

export const isEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text);
