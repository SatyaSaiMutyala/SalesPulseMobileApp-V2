/**
 * Pipeline rules shared by the pipeline list and the lead screen: stage table,
 * stalled / health thresholds, the "rules to move" for each stage and the
 * small date helpers they are built on.
 */
import type {PillTone} from '../../components/ui';
import {todayISO} from '../../utils/dates';

/** Today (YYYY-MM-DD), taken when the app starts. Day counts and "overdue" are measured from it. */
export const TODAY = todayISO();

/** Pipeline stages in order: [key, label]. */
export const ST: [string, string][] = [
  ['leads', 'My Leads'],
  ['opp', 'My Opportunities'],
  ['neg', 'In Negotiation'],
  ['con', 'Generate Contract'],
  ['ver', 'Contract Verification'],
  ['cli', 'Client Approval'],
  ['pen', 'TDPL Approval'],
  ['set', 'Client Setup'],
  ['smp', 'First Sample'],
  ['acc', 'My Accounts'],
  ['dor', 'Dormant'],
];

/** Days in stage after which a lead is [at risk, stalled]. */
export const STAGE_LIMITS: Record<string, [number, number]> = {
  leads: [7, 14],
  opp: [14, 28],
  neg: [10, 21],
  con: [3, 7],
  ver: [3, 7],
  cli: [5, 10],
  pen: [3, 7],
  set: [3, 7],
  smp: [7, 14],
};

/** HQ contract-verification checklist: [key, label]. */
export const VERIFY_CHECKLIST: [string, string][] = [
  ['nm', 'Client name, business type and address match the documents'],
  ['gp', 'GST and PAN details match the certificates'],
  ['pr', 'Prices on the contract match the approved prices'],
  ['py', 'Payment option and credit limit are correct'],
  ['dc', 'Every required document is attached and readable'],
  ['sa', 'Signing authority document matches the person who will sign'],
  ['tm', 'Contract terms follow TDPL protocol'],
];

/** Largest file for each contract document, in MB, until the server's own figures arrive. */
export const DOC_MAX_MB: Record<string, number> = {ce: 5, pan: 2, id: 2, gst: 5, chq: 2, oth: 10};

/** A document's name on this lead: a company has a certificate of incorporation, not a clinical one. */
export const docLabel = (lead: any, doc: [string, string, boolean]): string =>
  doc[0] === 'ce' && lead && lead.t === 'Corporate' ? 'Certificate of Incorporation / Business Registration' : doc[1];

/** Contract documents: [key, label, always required]. */
export const CONTRACT_DOCS: [string, string, boolean][] = [
  ['ce', 'Clinical Establishment Certificate / Business Registration', true],
  ['pan', 'Business PAN Card', true],
  ['id', 'ID of the Signatory (masked Aadhaar)', true],
  ['gst', 'GST Certificate', true],
  ['chq', 'Cancelled Cheque', false],
  ['oth', 'Other', false],
];

export const SIGNING_AUTHORITIES: [string, string][] = [
  ['bd', 'Board Resolution (Company)'],
  ['pl', 'Partners’ Letter (Firm)'],
  ['sd', 'Self-Declaration (Proprietor)'],
];

/** Payment option = the last two letters of the client code, as the company writes them (same as the server). */
export const PAYMENT_OPTIONS: Record<string, string> = {CA: 'Cash', PR: 'Prepaid', PP: 'Postpaid'};

/** The company code for a payment option: the old code CR (postpaid) reads as PP, as the server stores it. */
export const payCode = (pay?: string | null): string => {
  const code = String(pay || '').toUpperCase();
  return code === 'CR' ? 'PP' : code;
};

/** Postpaid (credit) account: PP, or the old code CR. Credit limit, cheque and outstanding apply. */
export const isPostpaid = (pay?: string | null): boolean => payCode(pay) === 'PP';

/** Prepaid account (advance balance). */
export const isPrepaid = (pay?: string | null): boolean => payCode(pay) === 'PR';

/** Tick-list items for the TDPL Approval and Client Setup stages. */
export const STAGE_CHECKS: Record<string, [string, string][]> = {
  pen: [
    ['ts', 'TDPL authorised signatory signed'],
    ['em', 'Signed copy emailed to the client'],
  ],
  set: [
    ['rl', 'Rate list loaded in LIS'],
    ['bp', 'Billing profile set up'],
  ],
};

const TYPE_CODES: Record<string, string> = {
  Clinic: 'CL',
  Clinics: 'CL',
  Hospital: 'HP',
  'Diagnostics Laboratory': 'DL',
  'Diagnostic Centers': 'DC',
  'Other Customers': 'OC',
  Corporate: 'CP',
};

const STATE_CODES: Record<string, string> = {
  'Jammu & Kashmir': 'JK',
  Karnataka: 'KA',
  Punjab: 'PB',
  Haryana: 'HR',
  Chandigarh: 'CH',
  Telangana: 'TS',
  Delhi: 'DL',
};

/** Stages that still carry an expected close date. */
export const CLOSE_DATE_STAGES = ['leads', 'opp', 'neg', 'con'];
/** Stages where the business is already an account. */
export const ACCOUNT_STAGES = ['acc', 'dor'];

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export const daysBetween = (to: string, from: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / 864e5);

export const stageSince = (lead: any): string => lead.since || TODAY;
const lastActivity = (lead: any): string => lead.last || stageSince(lead);
export const daysInStage = (lead: any): number => Math.max(0, daysBetween(TODAY, stageSince(lead)));
export const daysSinceActivity = (lead: any): number => Math.max(0, daysBetween(TODAY, lastActivity(lead)));

export type Health = 'ok' | 'risk' | 'stalled' | 'na';

/**
 * Health is the worse of two clocks: days in the stage against the stage's
 * limits, and days since the last activity (14 = at risk, 30 = stalled).
 * Account stages have no health ("na").
 */
export const health = (lead: any): Health => {
  const limits = STAGE_LIMITS[lead.st];
  if (!limits) {
    return 'na';
  }
  const inStage = daysInStage(lead);
  const quiet = daysSinceActivity(lead);
  return (['ok', 'risk', 'stalled'] as Health[])[
    Math.max(inStage >= limits[1] ? 2 : inStage >= limits[0] ? 1 : 0, quiet >= 30 ? 2 : quiet >= 14 ? 1 : 0)
  ];
};

export const HEALTH_LABEL: Record<string, string> = {ok: 'On track', risk: 'At risk', stalled: 'Stalled'};
export const HEALTH_TONE: Record<string, PillTone> = {ok: 'ok', risk: 'warn', stalled: 'bad'};

/** Short rupee amount: ₹1.5 L, ₹45K, ₹900. Empty string for no value. */
export const shortINR = (value: number): string =>
  value
    ? value >= 1e5
      ? '₹' + (value / 1e5).toFixed(value % 1e5 ? 1 : 0).replace(/\.0$/, '') + ' L'
      : value >= 1e3
      ? '₹' + Math.round(value / 1e3) + 'K'
      : '₹' + value
    : '';

/** An active account with no sample for `days` days. */
export const isQuiet = (lead: any, days = 45): boolean =>
  lead.st === 'acc' && !!lead.ls && daysBetween(TODAY, lead.ls) >= days;

/** 30 / 60 / 90-day account reviews, tracked for 120 days after the first sample. */
export const reviews = (lead: any) =>
  !lead.fs || daysBetween(TODAY, lead.fs) > 120
    ? []
    : [30, 60, 90].map(day => {
        const age = daysBetween(TODAY, lead.fs);
        const done = !!(lead.rv && lead.rv[day]);
        return {d: day, done, due: !done && age >= day, late: !done && age > day + 7, left: day - age};
      });

export const reviewDue = (lead: any): boolean => lead.st === 'acc' && reviews(lead).some(r => r.due);

export const nextActionOverdue = (lead: any): boolean =>
  !ACCOUNT_STAGES.includes(lead.st) && !!lead.nd && lead.nd < TODAY;

/** Client code = state(2) + 3 digits + type(2) + payment option, and must end with the chosen payment option. */
export const clientCodeValid = (lead: any): boolean =>
  /^[A-Z]{2}\d{3}[A-Z]{2}(CA|PR|PP|CR)$/.test(lead.code || '') &&
  !!lead.pay &&
  ((lead.code || '').endsWith(lead.pay) || (lead.code || '').endsWith(payCode(lead.pay)));

/** The cancelled cheque becomes required for postpaid (credit) accounts. */
export const docRequired = (lead: any, doc: [string, string, boolean]): boolean =>
  doc[2] || (doc[0] === 'chq' && isPostpaid(lead.pay));

/** On file, or (for the GST certificate) the client has none: "No GST Certificate" stands in for it. */
export const docAttached = (lead: any, key: string): boolean =>
  !!(lead.docs && lead.docs[key]) || (key === 'gst' && !!lead.nogst);

const FIELD_RULES: Record<string, [string, (lead: any) => boolean][]> = {
  leads: [
    ['Business type set', lead => !!lead.t],
    ['Contact person set', lead => !!lead.c],
  ],
  opp: [],
};

/**
 * My Opportunities: the opportunity record's readiness rules, as the website (pipe.js OPR). All nine are needed to
 * move to In Negotiation; the server checks the same nine (LeadRules::rules).
 */
export const OPP_RULES: [string, (lead: any) => boolean][] = [
  ['Expected monthly business entered', lead => +lead.val > 0],
  ['Samples per day entered', lead => +lead.spd > 0],
  ['Current lab named', lead => !!String(lead.comp || '').trim()],
  ['Decision maker and mobile filled', lead => !!String(lead.dm || '').trim() && !!String(lead.dmph || '').trim()],
  ['Close date is in the future', lead => !!lead.close && lead.close > TODAY],
  ['Win % chosen', lead => +lead.wp > 0],
  ['Payment type expectation chosen', lead => !!lead.payp],
  ['Pick-up route and TAT confirmed', lead => !!+lead.route],
  ['L2L price list shared', lead => !!+lead.l2l],
];

/** How many of the nine rules the lead meets. */
export const oppReady = (lead: any): number => OPP_RULES.filter(([, test]) => test(lead)).length;

/** The opportunity record's choices, as the website's. */
export const OPP_WIN: [number, string][] = [
  [25, '25% · interested'],
  [50, '50% · L2L seen'],
  [75, '75% · verbal yes'],
  [90, '90% · only price left'],
];
export const OPP_MIX = ['Mostly routine', 'Routine + special', 'Mostly special / referral'];
export const OPP_SWITCH = ['Price', 'TAT / report delays', 'Quality complaints', 'Test menu', 'Service / pick-up'];
export const OPP_PAYMENT = ['Cash', 'Prepaid', 'Postpaid'];
export const OPP_NEEDS = ['None', 'Hospital lab management (HLM)', 'Camps', 'Home collection'];

export type Rule = [string, boolean];

/** The rules a lead must meet to leave its current stage: [label, met]. */
export function stageRules(lead: any): Rule[] {
  if (lead.st === 'neg') {
    const rules: Rule[] = [['Pricing path chosen', !!lead.pp]];
    if (lead.pp === 'same') {
      rules.push(['Customer has agreed to the L2L prices', lead.ca === 'L2L']);
    }
    if (lead.pp === 'quote') {
      // `parked` is the lead's latest approved or accepted quote, worked out by the server.
      const parked = lead.parked || '';
      rules.push(
        ['At least one quote prepared', (lead.quote_count || 0) > 0],
        ['A quote approved or accepted (price parked)', !!parked],
        ['Customer has agreed to the approved prices', !!parked && lead.ca === parked],
      );
    }
    return rules;
  }
  if (lead.st === 'con') {
    const rules: Rule[] = [['Payment option chosen', !!lead.pay]];
    if (isPostpaid(lead.pay)) {
      rules.push(['Credit limit set', +lead.cl > 0]);
    }
    if (lead.pay) {
      CONTRACT_DOCS.filter(doc => docRequired(lead, doc)).forEach(doc =>
        rules.push([docLabel(lead, doc), docAttached(lead, doc[0])]),
      );
      rules.push(['Signing authority ticked', !!lead.sa]);
    }
    return rules;
  }
  if (STAGE_CHECKS[lead.st]) {
    const rules = STAGE_CHECKS[lead.st].map(([key, label]): Rule => [label, !!(lead.ck && lead.ck[key])]);
    if (lead.st === 'set') {
      rules.push(['Client code created and valid', clientCodeValid(lead)]);
    }
    return rules;
  }
  if (lead.st === 'ver') {
    return [
      ...VERIFY_CHECKLIST.map(([key, label]): Rule => [label, !!(lead.vc && lead.vc[key] === 1)]),
      ['Checker sign-off recorded', !!lead.vs],
    ];
  }
  if (lead.st === 'smp') {
    return [['First sample received', !!lead.fs]];
  }
  if (lead.st === 'opp') {
    return OPP_RULES.map(([label, test]): Rule => [label, test(lead)]);
  }
  return (FIELD_RULES[lead.st] || []).map(([label, test]): Rule => [label, test(lead)]);
}

/**
 * Every rule met. Accounts have no next stage; Client Approval moves by itself when the client signs.
 * A list row does not carry documents and checks, so it uses the answer the server worked out.
 */
export const readyToMove = (lead: any): boolean =>
  typeof lead.ready === 'boolean' && lead.docs === undefined
    ? lead.ready
    : lead.st !== 'acc' &&
      lead.st !== 'dor' &&
      lead.st !== 'cli' &&
      lead.st !== 'lost' &&
      stageRules(lead).every(rule => rule[1]);

export const nextStage = (stage: string): [string, string] | undefined =>
  ST[ST.findIndex(entry => entry[0] === stage) + 1];

export const newClientCode = (lead: any): string =>
  (STATE_CODES[lead.s] || 'XX') +
  String(700 + Math.floor(299 * Math.random())).padStart(3, '0') +
  (TYPE_CODES[lead.t] || 'OC') +
  (payCode(lead.pay) || 'CA');
