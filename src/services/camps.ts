/**
 * Health-camp requests: option lists, the approval matrix, eligibility and
 * financial calculations, stage / role helpers and the seeded camps.
 *
 * Dummy logic for the UI build — TODAY and the "24 Nov" stamps are the
 * prototype's fixed dates and stay as they are until the APIs are wired in.
 */
import {campsData} from '../data';
import {todayISO} from '../utils/dates';
import {BPM} from './pricing';

/** Today (YYYY-MM-DD) on the phone; camp dates must be after it. The server checks with its own clock. */
export const today = (): string => todayISO();

/** The prototype's fixed "today": only the sample camps on the Home and Approvals screens still use it. */
export const TODAY: string = campsData.TODAY;

/** The salesperson on the sample camps (Home and Approvals screens). */
export const ME: string = campsData.ME;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** ₹ amount with Indian digit grouping, rounded to the rupee. */
export const INR = (value?: any): string => '₹' + Math.round(+value || 0).toLocaleString('en-IN');

/** Whole number with Indian digit grouping. */
export const NUM = (value?: any): string => Math.round(+value || 0).toLocaleString('en-IN');

/** Formats a YYYY-MM-DD date as "D Mon YYYY" (an en dash when blank). */
export const fmt = (isoDate?: any): string => {
  if (!isoDate) {
    return '–';
  }
  const [year, month, day] = String(isoDate).split('-');
  return +day + ' ' + MONTHS[+month - 1] + ' ' + year;
};

/** Number of camp days from d1 to d2 inclusive (at least 1). */
export const days = (camp: any): number =>
  Math.max(1, Math.round(((new Date(camp.d2) as any) - (new Date(camp.d1) as any)) / 864e5) + 1) || 1;

/** Catalogue code of a test / package name from the base-price master ('' when unknown). */
export const tcd = (testName: string): string => {
  const item = BPM.items.find((entry: any) => entry.n === testName);
  return item ? item.c : CODES[testName] || '';
};

/** Catalogue codes of the tests seen in the server's price list, by name. */
const CODES: Record<string, string> = {};
export const rememberCode = (name: string, code: string): void => {
  if (code) {
    CODES[name] = code;
  }
};

/** Test name prefixed with its catalogue code when it has one. */
export const tn = (testName: string): string => (tcd(testName) ? tcd(testName) + '  ' : '') + testName;

/** Camp types as `[key, title, description]`. */
export const TYPES: any[] = campsData.TYPES;

/** Camp type title by key. */
export const TYN: Record<string, string> = campsData.TYN;

/** Purposes a camp can be raised for. */
export const PURP: string[] = campsData.PURP;

/** Organiser types. */
export const ORGT: string[] = campsData.ORGT;

/** States a camp can be held in. */
export const STATES: string[] = campsData.STATES;

/** Tests and packages offered at camps as `[name, listedPrice]`. */
export const CAT: any[] = campsData.CAT;

/** Materials that can be requested for a camp. */
export const MATS: string[] = campsData.MATS;

/** Role that owns each fulfilment stage, by stage key. */
export const OWN: Record<string, string> = campsData.OWN;

/** Fulfilment stages in order: audit, procurement, material management. */
export const FS: string[] = campsData.FS;

/** Labs that can process the camp's samples. */
export const LABS: string[] = campsData.LABS;

/** Permissions a camp may need. */
export const PERMS: string[] = campsData.PERMS;

/** Titles of the request form's steps. */
export const STEPS: string[] = campsData.STEPS;

/**
 * Approval matrix: per position, whether it may approve camps (`on`) and up to
 * what camp cost (`lim`, blank for no limit). Screens edit this object in
 * place and `elig` reads it live.
 */
export const APM: any = campsData.APM;

/** Display name of each approving position, by key. */
export const PN: Record<string, string> = campsData.PN;

/**
 * Financials of a camp request: listed value, camp value, staff and
 * consumables cost, total cost, follow-up business, net, ROI % and discount %.
 */
export function calc(camp: any): any {
  const lines = camp.lines || [];
  const listedValue = lines.reduce((sum: number, line: any) => sum + (+line.lp || 0) * (+line.vol || 0), 0);
  const campValue = lines.reduce((sum: number, line: any) => sum + (+line.cp || 0) * (+line.vol || 0), 0);
  const staffCost = (+camp.staff || 0) * (+camp.rate || 0) * days(camp);
  const consumablesCost = (+camp.cons || 0) * (+camp.samples || 0);
  const totalCost =
    staffCost + consumablesCost + (+camp.trans || 0) + (+camp.coll || 0) + (+camp.fee || 0) + (+camp.oth || 0);
  // Follow-up business: converted participants × average follow-up value.
  const followUp = Math.round(((+camp.footfall || 0) * (+camp.conv || 0)) / 100) * (+camp.fav || 0);
  const net = campValue + followUp - totalCost;
  return {
    lv: listedValue,
    cv: campValue,
    stf: staffCost,
    con: consumablesCost,
    cost: totalCost,
    fu: followUp,
    net,
    roi: totalCost ? Math.round((net / totalCost) * 100) : 0,
    disc: listedValue ? Math.round(100 * (1 - campValue / listedValue)) : 0,
  };
}

/** Position keys allowed to approve a camp: CMD always, others when switched on and within their cost limit. */
export const elig = (camp: any): string[] => {
  const cost = calc(camp).cost;
  const approvers = ['CMD'];
  ['CEO', 'C-ZGM', 'RGM'].forEach(positionKey => {
    const rule = APM.camp[positionKey];
    if (rule && rule.on && (rule.lim === '' || rule.lim == null || cost <= +rule.lim)) {
      approvers.push(positionKey);
    }
  });
  return approvers;
};

/** Cumulative margin multiplier from the top of the chain down to (and including) a position. */
const marginDownTo = (master: any, positionKey: string): number => {
  let multiplier = 1;
  for (const position of master.pos) {
    multiplier *= 1 + (+position.pc || 0) / 100;
    if (position.k === positionKey) {
      break;
    }
  }
  return multiplier;
};

/** Floor price of a camp line (`line.n` is the test name) for a position (CMD when blank); null when unknown. */
export const lfl = (line: any, positionKey?: string): number | null => {
  const item = BPM.items.find((entry: any) => entry.n.toLowerCase() === String(line.n).toLowerCase());
  return item ? Math.ceil(+item.b * marginDownTo(BPM, positionKey || 'CMD') - 1e-9) : null;
};

/** Seeded camp requests. */
export const SEED: any[] = campsData.SEED;

/** Status label of a camp; an approved camp reads Packed and ready / Completed once fulfilment is done. */
export const stl = (camp: any): string =>
  camp.st === 'Approved' ? (camp.fs === 'done' ? (camp.act ? 'Completed' : 'Packed and ready') : 'Approved') : camp.st;

/** Who a pending camp is waiting on (eligible approvers joined by " / "); null when not pending. */
export const stage = (camp: any): string | null =>
  camp.st === 'Pending'
    ? elig(camp)
        .map(positionKey => PN[positionKey])
        .join(' / ')
    : null;

/** Number of notifications on a camp that have not been acknowledged. */
export const nUn = (camp: any): number => (camp.nt || []).filter((notification: any) => !notification.ack).length;

/** Roles that can post in a camp's chat. */
export const CHATR: string[] = campsData.CHATR;

/** Payment modes recorded when camp results are entered. */
export const PAYM: string[] = campsData.PAYM;

/** An empty camp request form. */
export const blank = (): any => ({
  type: '',
  title: '',
  purpose: '',
  org: '',
  orgt: '',
  contact: '',
  phone: '',
  d1: '',
  d2: '',
  time: '',
  state: 'Telangana',
  area: '',
  venue: '',
  addr: '',
  footfall: '',
  samples: '',
  catch: '',
  comp: '',
  past: '',
  pastn: '',
  lines: [],
  pay: '',
  staff: '',
  rate: 800,
  trans: 0,
  coll: 0,
  cons: 35,
  fee: 0,
  oth: 0,
  lab: '',
  mats: [],
  perms: [],
  conv: '',
  fav: '',
  note: '',
});

/** Date stamp used on new trail entries (the prototype's fixed day). */
export const fmtN = (): string => '24 Nov';

/** Date-and-time stamp for notifications and chat: the fixed day with the current clock time. */
export const nowS = (): string => {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  return (
    '24 Nov, ' +
    String(hours % 12 || 12).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0') +
    ' ' +
    (hours < 12 ? 'AM' : 'PM')
  );
};

/** Roles the camp screens can be viewed as. */
export const ROLES: string[] = campsData.ROLES;

/** Person's name for the roles that have one. */
export const RN: Record<string, string> = campsData.RN;

/** Role of whoever acted: the signed-in salesperson's name maps to "Salesperson", anything else is already a role. */
export const roleOf = (actor: string): string => (actor === ME ? 'Salesperson' : actor);

/** Adds an unacknowledged notification for the salesperson, unless the salesperson is the one acting. */
export function notify(camp: any, actor: string, message: string): void {
  const byRole = roleOf(actor);
  const recipients = byRole === 'Salesperson' ? [] : ['Salesperson'];
  camp.nt = camp.nt || [];
  recipients.forEach(recipient => camp.nt.push({to: recipient, by: byRole, msg: message, at: nowS(), ack: null}));
}

/** Records an action on the camp's trail and notifies the salesperson about it. */
export function T(camp: any, actor: string, message: string): void {
  camp.trail.push([fmtN(), actor, message]);
  notify(camp, actor, message);
}

/** Actual results of a held camp: amount billed, tests done, amount received and outstanding. */
export function aCalc(actuals: any): any {
  const amount = actuals.lines.reduce((sum: number, line: any) => sum + (+line.vol || 0) * (+line.price || 0), 0);
  const testVolume = actuals.lines.reduce((sum: number, line: any) => sum + (+line.vol || 0), 0);
  const received = PAYM.reduce((sum, mode) => sum + (+(actuals.recv || {})[mode] || 0), 0);
  return {amt: amount, tv: testVolume, rc: received, out: amount - received};
}

/** Validation errors (field → message) for one step of the request form (0 basics, 1 location, 2 packages, 3 resources). */
export function check(form: any, step: number): Record<string, string> {
  const errors: Record<string, string> = {};
  const required = (field: string) => {
    if (!String(form[field] ?? '').trim()) {
      errors[field] = 'Required';
    }
  };
  if (step === 0) {
    if (!form.type) {
      errors.type = 'Choose the type of camp.';
    }
    ['title', 'purpose', 'time', 'd1', 'd2', 'org', 'orgt', 'contact'].forEach(required);
    if (form.d1 && !/^\d{4}-\d{2}-\d{2}$/.test(form.d1)) {
      errors.d1 = 'Use YYYY-MM-DD';
    } else if (form.d1 && form.d1 <= today()) {
      errors.d1 = 'Must be after today';
    }
    if (form.d2 && !/^\d{4}-\d{2}-\d{2}$/.test(form.d2)) {
      errors.d2 = 'Use YYYY-MM-DD';
    } else if (form.d1 && form.d2 && form.d2 < form.d1) {
      errors.d2 = 'Cannot be before the first day';
    }
    if (!/^\d{10}$/.test(String(form.phone).trim())) {
      errors.phone = 'Enter a 10-digit mobile number';
    }
  }
  if (step === 1) {
    ['state', 'area', 'venue', 'addr', 'comp', 'past'].forEach(required);
    if (!(+form.catch > 0)) {
      errors.catch = 'Enter a number';
    }
    if (!(+form.footfall > 0)) {
      errors.footfall = 'Enter a number';
    }
    if (+form.samples > 0) {
      if (+form.samples > +form.footfall) {
        errors.samples = 'Cannot be more than the footfall';
      }
    } else {
      errors.samples = 'Enter a number';
    }
    if (form.conv === '' || +form.conv < 0 || +form.conv > 100) {
      errors.conv = 'Enter 0 to 100';
    }
    if (form.fav === '') {
      errors.fav = 'Enter an amount';
    }
    if (form.past === 'Yes' && !String(form.pastn).trim()) {
      errors.pastn = 'Say what happened';
    }
  }
  if (step === 2) {
    if (form.lines.length) {
      if (form.lines.some((line: any) => !(+line.vol > 0))) {
        errors.lines = 'Every line needs an expected volume.';
      } else if (form.type !== 'free' && form.lines.some((line: any) => !(+line.cp > 0))) {
        errors.lines =
          'A ' + (form.type === 'org' ? 'sponsored' : 'paid') + ' camp needs a price above ₹0 on every line.';
      }
    } else {
      errors.lines = 'Add at least one test or package.';
    }
    required('pay');
  }
  if (step === 3) {
    if (!(+form.staff > 0)) {
      errors.staff = 'Enter a number';
    }
    required('lab');
    if (form.mats.length) {
      if (form.mats.some((material: any) => !(+material.q > 0))) {
        errors.mats = 'Every material needs a quantity.';
      }
    } else {
      errors.mats = 'Add at least one material.';
    }
  }
  return errors;
}

/** How each kind of camp can be paid for, once the server has sent them. */
const PAY: Record<string, string[]> = {};

/**
 * Puts the server's choices (Dropdown Master, Geo Master) into the lists the camp screens
 * read. The lists are filled in place, so every step of the form shows the same, current choices.
 */
export function applyCampOptions(options: {
  types: {key: string; title: string; description: string}[];
  purposes: string[];
  organiser_types: string[];
  labs: string[];
  permissions: string[];
  materials: string[];
  payment_methods: string[];
  pay_options: Record<string, string[]>;
  states: string[];
  fulfilment: Record<string, string>;
}): void {
  const fill = (list: any[], values: any[]) => list.splice(0, list.length, ...values);
  fill(TYPES, options.types.map(type => [type.key, type.title, type.description]));
  options.types.forEach(type => {
    TYN[type.key] = type.title;
  });
  fill(PURP, options.purposes);
  fill(ORGT, options.organiser_types);
  fill(LABS, options.labs);
  fill(PERMS, options.permissions);
  fill(MATS, options.materials);
  fill(PAYM, options.payment_methods);
  fill(STATES, options.states);
  Object.assign(PAY, options.pay_options);
  Object.assign(OWN, options.fulfilment);
}

/** Payment-term options for a camp type. */
export const payOpts = (campType: string): string[] =>
  PAY[campType]
    ? PAY[campType]
    : campType === 'free'
    ? ['None. Free for participants']
    : campType === 'org'
    ? ['Organiser invoice, 30 days', 'Organiser pays in advance', 'Organiser invoice, after the camp']
    : ['Participants pay at the camp (cash / UPI)', 'Participants pay online before the camp'];
