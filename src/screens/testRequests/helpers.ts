import type { PillTone } from '../../components/ui';
import { colors } from '../../theme';

import { todayISO } from '../../utils/dates';

/** Today on the phone (YYYY-MM-DD). The server stamps its own dates when it saves. */
export const TODAY = todayISO();
const TODAY_MS = new Date(TODAY + 'T00:00:00').getTime();

/** The review chain. Index = stage number; 6 is the terminal "Approved" stage. */
export const STAGES = [
  { n: 'Draft', who: 'Requestor', pn: '' },
  { n: 'Commercial', who: 'CGO / Business Head', pn: '' },
  { n: 'Operations', who: 'COO & Quality Manager', pn: '' },
  { n: 'Economics', who: 'CFO', pn: '' },
  { n: 'Clinical', who: 'Lab Head', pn: '' },
  { n: 'CMD', who: 'Chairman', pn: '' },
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

/** A desk as the screens use it: the stage it owns, who is at it, and its label. */
export type Desk = { st: number; who: string; lb: string };

/**
 * The desk of the signed-in person. A reviewer (management) sits at the CMD desk and can decide
 * at every stage; everyone else is a requestor. Which requests they can act on is the server's
 * answer (`request.mine`, `request.can`), not worked out here.
 */
export const deskOf = (reviewer: boolean, name: string): Desk =>
  reviewer
    ? { st: 5, who: name, lb: 'Stage 05 · CMD, Final Approval' }
    : { st: 0, who: name, lb: 'Stage 00 · Requestor' };

/**
 * Puts the server's choices (Dropdown Master) into the lists the form reads. They are filled
 * in place, so every step of the form shows the same, current choices.
 */
export function applyTestOptions(options: {
  disciplines: string[];
  methods: string[];
  provisions: string[];
  branches: string[];
  bases: string[];
  how_known: string[];
  win_reasons: string[];
}): void {
  const fill = (list: string[], values: string[]) => {
    if (values && values.length) {
      list.splice(0, list.length, ...values);
    }
  };
  fill(DISCIPLINES, options.disciplines);
  fill(METHODS, options.methods);
  fill(DONE_TODAY, options.provisions);
  fill(BRANCHES, options.branches);
  fill(ORDER_BASIS, options.bases);
  fill(COMPETITOR_SOURCES, options.how_known);
  fill(WIN_ON, options.win_reasons);
}

/*
 * The form's choices. They are the server's (GET /test-requests/options, from the Dropdown Master)
 * and are filled in place by `applyTestOptions`. They start empty: nothing is built into the app.
 */
export const DISCIPLINES: string[] = [];
export const METHODS: string[] = [];
export const DONE_TODAY: string[] = [];
export const ORDER_BASIS: string[] = [];
export const COMPETITOR_SOURCES: string[] = [];
export const WIN_ON: string[] = [];
export const BRANCHES: string[] = [];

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
 * Who can act on a request is decided by the server: one's own draft, or a request one can
 * review (`request.mine`). A draft still being written on the phone is its writer's.
 */
export const canAct = (request: any, _desk?: any) => !!request.mine;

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
  // The server gives the request its number when the draft is first saved.
  id: 'New request',
  fresh: 1,
  name: '',
  stage: 0,
  status: 'live',
  by,
  branch: BRANCHES[0] || '',
  date: TODAY,
  moved: TODAY,
  isNew: true,
  code: '',
  proc: 'in',
  disc: '',
  meth: METHODS[0] || '',
  methO: '',
  pos: DONE_TODAY[0] || '',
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
  mine: true,
});
