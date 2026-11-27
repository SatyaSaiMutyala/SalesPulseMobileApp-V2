import {proposals} from '../../data';
import type {PillTone} from '../../components/ui';

export const CATALOG: any[] = proposals.CAT;
export const CLIENTS: any[] = proposals.CLI;
export const TERRITORIES: Record<string, any> = proposals.TERR;
export const USERS: any[] = proposals.USERS;

/** Highest line discount (%) allowed without a Special Pricing Request. */
export const MAX_DISCOUNT = 10;
export const TODAY = '2026-11-23';

/** Template keys that are filled from the client / proposal header, not by hand. */
export const BUILTIN_FIELDS: Record<string, string> = {
  client_name: 'Organisation',
  client_contact: 'Contact person',
  client_designation: 'Designation',
  client_email: 'Email',
  client_city: 'City',
  ref: 'Reference',
  date: 'Date',
  valid_until: 'Valid until',
  signatory_name: 'Signatory',
  signatory_designation: 'Signatory designation',
};

export const LEVEL_LABELS: Record<string, string> = {
  staff: 'Head office',
  territory: 'Territory Manager',
  area: 'Area Manager',
  region: 'Regional Manager',
  state: 'State Manager',
  zone: 'Zonal Manager',
  country: 'Country Head',
  cmd: 'CMD',
};

const LEVEL_ORDER = ['territory', 'area', 'region', 'state', 'zone', 'country'];

export const STATUSES = ['Draft', 'Completed', 'Sent', 'Accepted', 'Rejected'];

export const STATUS_TONE: Record<string, PillTone> = {
  Draft: 'neutral',
  Completed: 'blue',
  Sent: 'warn',
  Accepted: 'ok',
  Rejected: 'bad',
};

/** `{{key}}`, `{{key|Label}}` or `{{key|Label|type}}`. */
export const FIELD_RE =
  /\{\{\s*([a-z0-9_]+)\s*(?:\|([^|}]*))?(?:\|([^}]*))?\}\}/gi;

export const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export const money = (value: any): string =>
  '₹' + (+value || 0).toLocaleString('en-IN', {maximumFractionDigits: 2});

export const num = (value: any): string => (+value || 0).toLocaleString('en-IN');

const MONTHS = [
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
];

export const fmtDate = (value: any): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    return String(value || '');
  }
  const date = new Date(value + 'T00:00:00');
  return date.getDate() + ' ' + MONTHS[date.getMonth()] + ' ' + date.getFullYear();
};

export const addDays = (value: string, days: number): string => {
  const date = new Date(value + 'T00:00:00');
  if (isNaN(+date)) {
    return value;
  }
  date.setDate(date.getDate() + days);
  return (
    date.getFullYear() +
    '-' +
    String(date.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(date.getDate()).padStart(2, '0')
  );
};

/** Rupee amount in words, Indian numbering (Crore / Lakh / Thousand). */
export function amountInWords(amount: number): string {
  let n = Math.round(amount);
  if (!n) {
    return 'Zero';
  }
  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (v: number) =>
    v < 20 ? ones[v] : tens[Math.floor(v / 10)] + (v % 10 ? ' ' + ones[v % 10] : '');
  const threeDigits = (v: number) =>
    (v > 99 ? ones[Math.floor(v / 100)] + ' Hundred' + (v % 100 ? ' ' : '') : '') +
    (v % 100 ? twoDigits(v % 100) : '');
  let words = '';
  const crore = Math.floor(n / 1e7);
  n %= 1e7;
  const lakh = Math.floor(n / 1e5);
  n %= 1e5;
  const thousand = Math.floor(n / 1e3);
  n %= 1e3;
  if (crore) {
    words += threeDigits(crore) + ' Crore ';
  }
  if (lakh) {
    words += twoDigits(lakh) + ' Lakh ';
  }
  if (thousand) {
    words += twoDigits(thousand) + ' Thousand ';
  }
  if (n) {
    words += threeDigits(n);
  }
  return words.trim();
}

export type TemplateField = {k: string; l: string; t: string};

/**
 * Reads a template's fill-in fields (first occurrence of each key wins) and
 * which table it embeds: `{{items}}` or `{{ratecard}}`.
 */
export function parseTemplate(src: any): {f: TemplateField[]; tbl: string | null} {
  const fields: TemplateField[] = [];
  const byKey: Record<string, TemplateField> = {};
  let table: string | null = null;
  String(src).replace(FIELD_RE, (match, rawKey, label, type) => {
    const key = rawKey.toLowerCase();
    if (key === 'items' || key === 'ratecard') {
      table = table || key;
      return match;
    }
    if (byKey[key]) {
      if (label && !byKey[key].l) {
        byKey[key].l = label.trim();
      }
      return match;
    }
    const field = {
      k: key,
      l: (label || BUILTIN_FIELDS[key] || '').trim(),
      t: (type || '').trim(),
    };
    byKey[key] = field;
    fields.push(field);
    return match;
  });
  fields.forEach(field => {
    if (!field.l) {
      field.l = field.k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
    }
    if (!field.t) {
      field.t = /email/.test(field.k)
        ? 'email'
        : /date|till|until/.test(field.k)
        ? 'date'
        : 'text';
    }
  });
  return {f: fields, tbl: table};
}

export const userById = (id: string): any => USERS.find(u => u.id === id) || USERS[0];

/** The hierarchy nodes (area … zone) a user sits under, keyed by level. */
const scopeOf = (user: any): any => {
  if (user.lv === 'territory') {
    return TERRITORIES[user.t];
  }
  if (user.lv === 'cmd' || user.lv === 'country') {
    return {};
  }
  const territory: any = Object.values(TERRITORIES).find(
    (t: any) => t[user.lv] === user.node,
  );
  const scope: any = {};
  const from = LEVEL_ORDER.indexOf(user.lv);
  LEVEL_ORDER.slice(from, 5).forEach(level => (scope[level] = territory[level]));
  return scope;
};

/** Can `viewer` see proposals saved by `owner`? Own ones, plus everyone below a manager. */
export const canSee = (viewer: any, owner: any): boolean =>
  owner
    ? viewer.lv === 'cmd' ||
      viewer.lv === 'country' ||
      viewer.id === owner.id ||
      (viewer.lv !== 'territory' &&
        viewer.lv !== 'staff' &&
        scopeOf(owner)[viewer.lv] === viewer.node)
    : viewer.lv === 'cmd' || viewer.lv === 'country';

export const placeOf = (user: any): string =>
  user.lv === 'staff'
    ? 'Head office'
    : user.lv === 'territory'
    ? TERRITORIES[user.t].n + ' Territory'
    : user.lv === 'cmd' || user.lv === 'country'
    ? 'All zones'
    : user.node +
      (user.lv === 'area'
        ? ' Area'
        : user.lv === 'region'
        ? ' Region'
        : user.lv === 'state'
        ? ''
        : ' Zone');

export const visibilityNote = (user: any): string => {
  if (user.lv === 'cmd' || user.lv === 'country') {
    return 'You can see every proposal in every zone.';
  }
  if (user.lv === 'territory' || user.lv === 'staff') {
    return 'You can see only the proposals you saved.';
  }
  const count = Object.values(TERRITORIES).filter(
    (t: any) => t[user.lv] === user.node,
  ).length;
  return (
    'You can see the proposals you saved and those saved by everyone below you in ' +
    placeOf(user) +
    ' (' +
    count +
    ' territor' +
    (count === 1 ? 'y' : 'ies') +
    ').'
  );
};

export const totals = (draft: any) => {
  let sub = 0;
  let ds = 0;
  (draft.items || []).forEach((item: any) => {
    const gross = (+item.qty || 0) * (+item.rate || 0);
    sub += gross;
    ds += (gross * (+item.disc || 0)) / 100;
  });
  const tx = sub - ds;
  const gst = (tx * (+draft.gst || 0)) / 100;
  return {sub, ds, tx, gst, tot: tx + gst};
};

/** Net amount of one line: rate card ignores quantity. */
export const lineAmount = (item: any, rateCard: boolean): number =>
  rateCard
    ? (+item.rate || 0) * (1 - (+item.disc || 0) / 100)
    : (+item.qty || 0) * (+item.rate || 0) * (1 - (+item.disc || 0) / 100);

export const fieldValue = (draft: any, key: string): any => {
  switch (key) {
    case 'ref':
      return draft.ref;
    case 'date':
      return fmtDate(draft.date);
    case 'valid_until':
      return fmtDate(addDays(draft.date, +draft.days || 0));
    case 'signatory_name':
      return draft.signn;
    case 'signatory_designation':
      return draft.signd;
    case 'client_name':
      return draft.cl.org;
    case 'client_contact':
      return draft.cl.att;
    case 'client_designation':
      return draft.cl.des;
    case 'client_email':
      return draft.cl.email;
    case 'client_city':
      return draft.cl.city;
  }
  return draft.f[key];
};

/** Readiness checklist: [label, done] pairs shown as pills above the form. */
export const checklist = (draft: any): [string, boolean][] => {
  const parsed = parseTemplate(draft.src);
  const client = draft.cl;
  const custom = parsed.f.filter(field => !BUILTIN_FIELDS[field.k]);
  const filled = custom.filter(
    field => String(draft.f[field.k] == null ? '' : draft.f[field.k]).trim() !== '',
  ).length;
  const list: [string, boolean][] = [];
  list.push(['Client', !!client.org.trim()]);
  list.push(['Email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(client.email.trim())]);
  if (custom.length) {
    list.push(['Details ' + filled + '/' + custom.length, filled === custom.length]);
  }
  if (parsed.tbl) {
    list.push([
      'Priced items',
      (draft.items || []).some((item: any) => +item.qty > 0 && +item.rate > 0),
    ]);
    const maxDisc = Math.max(0, ...(draft.items || []).map((item: any) => +item.disc || 0));
    list.push(['Discount within 10%', maxDisc <= MAX_DISCOUNT]);
  }
  list.push(['Signatory', !!draft.signn.trim()]);
  return list;
};

/** The row kept in the saved list for a draft (with a full snapshot to reopen it). */
export const toSavedRow = (draft: any) => ({
  id: draft.id,
  ref: draft.ref,
  org: draft.cl.org,
  tn: draft.tname,
  value: parseTemplate(draft.src).tbl === 'items' ? totals(draft).tot : null,
  date: draft.date,
  status: draft.status,
  ext: false,
  o: draft.owner,
  snap: clone(draft),
});

const catalogItem = (code: string, qty: number, disc: number) => {
  const entry = CATALOG.find(c => c.c === code);
  return {c: entry.c, n: entry.n, d: entry.d, qty, rate: entry.r, disc: disc || 0};
};

/** A blank draft from a template; the reference continues the highest saved number. */
export const newDraft = (template: any, user: any, saved: any[]) => ({
  id: null,
  tid: template.id,
  tname: template.name,
  src: template.src,
  ref:
    'TL-PRP-2627-' +
    String(
      saved.reduce(
        (max, p) => Math.max(max, +(String(p.ref).match(/(\d+)$/) || [0, 0])[1]),
        0,
      ) + 1,
    ).padStart(4, '0'),
  date: TODAY,
  days: 30,
  cl: {sel: '', org: '', att: '', des: '', email: '', city: ''},
  f: {},
  items: (template.items || []).map(([code, qty]: [string, number]) =>
    catalogItem(code, qty, template.disc || 0),
  ),
  gst: 0,
  signn: user.n,
  signd: user.lv === 'cmd' ? 'CMD' : LEVEL_LABELS[user.lv],
  owner: user.id,
  status: 'Draft',
});

/** Plain-text version of the proposal, used for Download and Print / share. */
export const proposalText = (draft: any): string => {
  const sum = totals(draft);
  const table = parseTemplate(draft.src).tbl;
  return (
    `TrustLab Diagnostics Private Limited\nPROPOSAL ${draft.ref} · ${fmtDate(
      draft.date,
    )} · valid until ${fmtDate(addDays(draft.date, +draft.days || 0))}\nTo: ${
      draft.cl.org
    }\n\n` +
    String(draft.src)
      .replace(
        /\{\{\s*(items|ratecard)\s*\}\}/gi,
        () =>
          draft.items
            .map(
              (item: any, index: number) =>
                `${index + 1}. ${item.n} — ${
                  table === 'ratecard'
                    ? money(item.rate) + ' less ' + (+item.disc || 0) + '%'
                    : num(item.qty) + ' × ' + money(item.rate)
                }`,
            )
            .join('\n') + (table === 'items' ? `\nTotal ${money(sum.tot)}` : ''),
      )
      .replace(FIELD_RE, (_match, key) => String(fieldValue(draft, key.toLowerCase()) ?? ''))
      .replace(/^#+ /gm, '') +
    `\n\n${draft.signn}\n${draft.signd}`
  );
};
