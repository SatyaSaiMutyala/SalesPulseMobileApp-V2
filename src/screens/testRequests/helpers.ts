import type { PillTone } from '../../components/ui';
import { colors } from '../../theme';

/** The prototype's fixed "today". */
export const TODAY = '2026-11-23';
const TODAY_MS = new Date('2026-11-23T00:00:00').getTime();

/** The review chain. Index = stage number; 6 is the terminal "Approved" stage. */
export const STAGES = [
  { n: 'Draft', who: 'Requestor', pn: '' },
  { n: 'Commercial', who: 'CGO / Business Head', pn: 'R. Krishnan' },
  { n: 'Operations', who: 'COO & Quality Manager', pn: 'V. Subramanian' },
  { n: 'Economics', who: 'CFO', pn: 'N. Sharma' },
  { n: 'Clinical', who: 'Lab Head', pn: 'Dr. P. Reddy' },
  { n: 'CMD', who: 'Chairman', pn: 'Venkata Suman' },
  { n: 'Approved', who: 'eDOS build', pn: '' },
];

export const STAGE_TASKS = [
  'Finish it and submit',
  'Commercial review',
  'Feasibility and resources',
  'Costing and economics',
  'Clinical link to local DOS',
  'Final decision',
  'eDOS build',
];

/** Stages whose desk adds a score: [score key, label, max points, hint]. */
export const STAGE_SCORES: Record<string, [string, string, number, string]> = {
  2: [
    'fea',
    'Feasibility & scope',
    15,
    'Can we actually run it: equipment, reagent, skills, sample logistics.',
  ],
  3: [
    'eco',
    'Economics',
    20,
    'Whether the price, volume and cost make it worth running.',
  ],
  4: [
    'syn',
    'Local DOS synergy',
    15,
    'How well it fits the tests and workflows already in local DOS.',
  ],
};

/** The desks you can sign in as. `st` is the stage that desk owns. */
export const DESKS = [
  { st: 0, who: 'Ganghadhar Naggalla', lb: 'Stage 00 · Requestor' },
  { st: 1, who: 'R. Krishnan', lb: 'Stage 01 · Commercial (CGO)' },
  { st: 2, who: 'V. Subramanian', lb: 'Stage 02 · Operations (COO)' },
  { st: 3, who: 'N. Sharma', lb: 'Stage 03 · Economics (CFO)' },
  { st: 4, who: 'Dr. P. Reddy', lb: 'Stage 04 · Clinical (Lab Head)' },
  { st: 5, who: 'Venkata Suman', lb: 'Stage 05 · CMD, Final Approval' },
];

export const DISCIPLINES = [
  'Biochemistry',
  'Haematology',
  'Serology',
  'Immunology',
  'Microbiology',
  'Histopathology',
  'Cytogenetics',
  'Molecular',
];

export const METHODS = [
  'Not specified — lab decides',
  'ELISA',
  'CLIA',
  'PCR',
  'FISH',
  'Karyotype',
  'Other',
];

export const DONE_TODAY = [
  'Outhoused to an external referral lab',
  'Not offered anywhere in our network today',
  'Already run in-house for other tests',
  'Offered only by a competitor',
];

export const ORDER_BASIS = [
  'Past orders to us',
  'Current referrals to another lab',
  'Doctor told us',
  'My own estimate',
];

export const COMPETITOR_SOURCES = [
  'Doctor told us',
  'Saw their report',
  'Saw their price list or quote',
  'My own estimate',
];

export const WIN_ON = [
  'Turnaround time',
  'Price',
  'Accuracy and quality',
  'Test not available elsewhere',
  'Home collection and convenience',
  'Relationship',
];

export const BRANCHES = [
  'ADILABAD',
  'HYDERABAD – BEGUMPET',
  'WARANGAL',
  'KARIMNAGAR',
  'NIZAMABAD',
  'VIJAYAWADA',
  'VISAKHAPATNAM',
  'BENGALURU',
  'NOIDA',
];

export type BandTone = 'bad' | 'warn' | 'ok';
export type Band = [string, BandTone & PillTone];

/** Score bands: n = under 50%, b = under 75%, s = the rest. */
export const BANDS: Record<string, Band> = {
  n: ['Not supported', 'bad'],
  b: ['Borderline', 'warn'],
  s: ['Supported', 'ok'],
};

export const BAND_COLORS: Record<BandTone, string> = {
  bad: '#8A1F12',
  warn: '#6B4200',
  ok: colors.ok,
};

export const FORM_STEPS = [
  'What is it',
  'Parameters',
  'Who will order it',
  'Declare and submit',
];

export type RegisterFilters = {
  q: string;
  st: string;
  br: string;
  sc: string;
  f: string;
};
export const NO_FILTERS: RegisterFilters = {
  q: '',
  st: '',
  br: '',
  sc: '',
  f: 'all',
};

export type MissingItem = { t: string; s: number; h?: number };
export type Decision = 'ok' | 'back' | 'def' | 'rej';

export const clone = (value: any) => JSON.parse(JSON.stringify(value));

export const stageNo = (stage: number | string) =>
  String(stage).padStart(2, '0');

/**
 * Who can act on a request: the desk that owns its stage (a draft only by its
 * own requestor), and the CMD desk on anything that has left Draft.
 */
export const canAct = (request: any, desk: any) =>
  request.status === 'live' &&
  ((request.stage === desk.st && (desk.st !== 0 || request.by === desk.who)) ||
    (desk.st === 5 && request.stage >= 1));

export const ordersPerMonth = (request: any): number =>
  request.doctors.reduce(
    (sum: number, doctor: any) => sum + (+doctor.orders || 0),
    0,
  );

export const formatDate = (iso: string) => {
  const date = new Date(iso + 'T00:00:00');
  return (
    String(date.getDate()).padStart(2, '0') +
    ' ' +
    [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ][date.getMonth()] +
    ' ' +
    date.getFullYear()
  );
};

/** Whole days the request has sat at its current stage. */
export const daysHere = (request: any) =>
  Math.max(
    0,
    Math.round(
      (TODAY_MS - new Date(request.moved + 'T00:00:00').getTime()) / 864e5,
    ),
  );

/** Parameters that only ride on the panel. */
export const passengerCount = (request: any): number =>
  request.params.filter((param: any) => !param.alone).length;

/**
 * Score so far. The requestor's part is out of 50 (demand 30 + utility 20);
 * each later desk that has scored adds its points and its maximum.
 */
export function scoreOf(request: any) {
  const named = request.doctors.filter((doctor: any) => doctor.name.trim());
  const volume = (Math.min(ordersPerMonth(request), 500) / 500) * 10;
  const orderingNow = named.length
    ? (named.filter((doctor: any) => doctor.now).length / named.length) * 4
    : 0;
  const lostToCompetitor = request.comps.some(
    (comp: any) => (+comp.lost || 0) > 0 && String(comp.evid || '').trim(),
  )
    ? 4
    : 0;
  const dem = Math.round(
    2.4 * Math.min(named.length, 5) + volume + orderingNow + lostToCompetitor,
  );
  const paramCount = request.params.length || 1;
  const priced =
    request.params.filter((param: any) => String(param.price).trim()).length /
    paramCount;
  const evidenced =
    request.params.filter((param: any) => param.evid.trim()).length /
    paramCount;
  // Without evidence the utility score is cut to 60%.
  const uti = Math.round(
    ((request.purpose.trim().length >= 10 ? 8 : 0) +
      (request.disc ? 4 : 0) +
      8 * priced) *
      (0.6 + 0.4 * evidenced),
  );
  let pts = dem + uti;
  let av = 50;
  for (const stage in STAGE_SCORES) {
    const key = STAGE_SCORES[stage][0];
    if (request.sc[key] != null) {
      pts += request.sc[key];
      av += STAGE_SCORES[stage][2];
    }
  }
  return { dem, uti, pts, av };
}

export const bandOf = (request: any): Band => {
  const score = scoreOf(request);
  const ratio = score.pts / score.av;
  return ratio < 0.5 ? BANDS.n : ratio < 0.75 ? BANDS.b : BANDS.s;
};

/** What a draft still lacks. `s` = form step to jump to, `h` = blocks submitting. */
export function missingOf(request: any): MissingItem[] {
  const missing: MissingItem[] = [];
  if (!request.name.trim()) {
    missing.push({ t: 'Name the test, parameter or panel', s: 1, h: 1 });
  }
  if (request.purpose.trim().length < 10) {
    missing.push({ t: 'Say in plain language what it is for', s: 1, h: 1 });
  }
  request.params.forEach((param: any, index: number) => {
    if (!param.name.trim()) {
      missing.push({ t: `Parameter ${index + 1} has no name`, s: 2, h: 1 });
    }
  });
  if (request.params.some((param: any) => !String(param.price).trim())) {
    missing.push({ t: 'Some parameters have no proposed price', s: 2 });
  }
  if (request.params.some((param: any) => !param.evid.trim())) {
    missing.push({
      t: 'Some parameters cite no clinical evidence — utility score is cut',
      s: 2,
    });
  }
  if (request.doctors.some((doctor: any) => doctor.name.trim())) {
    if (!ordersPerMonth(request)) {
      missing.push({
        t: 'Give the doctors an orders-per-month figure',
        s: 3,
        h: 1,
      });
    }
  } else {
    missing.push({
      t: 'Name at least one prescribing doctor. A count without names cannot be verified',
      s: 3,
      h: 1,
    });
  }
  if (!(request.d1 && request.d2)) {
    missing.push({ t: 'Both declarations must be signed', s: 4, h: 1 });
  }
  return missing;
}

export const blankParameter = (proc: string) => ({
  name: '',
  isNew: true,
  code: '',
  proc,
  price: '',
  evid: '',
  alone: true,
});

export const blankDoctor = () => ({
  name: '',
  spec: '',
  hosp: '',
  cust: '',
  pick: false,
  orders: 0,
  basis: '',
  now: false,
});

export const blankCompetitor = () => ({
  lab: '',
  lost: 0,
  price: '',
  how: '',
  evid: '',
});

/** A fresh draft raised by the signed-in desk. */
export const blankRequest = (by: string) => ({
  id: 'TPR-' + Math.random().toString(36).slice(2, 7).toUpperCase(),
  name: '',
  stage: 0,
  status: 'live',
  by,
  branch: BRANCHES[0],
  date: TODAY,
  moved: TODAY,
  isNew: true,
  code: '',
  proc: 'in',
  disc: '',
  meth: METHODS[0],
  methO: '',
  pos: DONE_TODAY[0],
  ord: 'panel',
  purpose: '',
  params: [blankParameter('in')],
  doctors: [],
  comps: [],
  win: '',
  d1: 0,
  d2: 0,
  rv: {},
  sc: {},
  sample: 0,
});
