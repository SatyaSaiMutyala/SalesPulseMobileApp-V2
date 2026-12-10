import type {PillTone} from '../../components/ui';
import type {
  ProposalDraft,
  ProposalForm,
  ProposalOptions,
  ProposalTemplate,
  Tier,
} from '../../features/proposals/proposalsApi';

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

/** The statuses, until the server's list has loaded. */
export const STATUSES = [
  'Draft',
  'In approval',
  'Returned',
  'Approved',
  'Sent',
  'Accepted',
  'Lost',
  'Expired',
  'Not approved',
];

export const STATUS_TONE: Record<string, PillTone> = {
  Draft: 'neutral',
  'In approval': 'warn',
  Returned: 'warn',
  Approved: 'ok',
  Sent: 'blue',
  Accepted: 'ok',
  Lost: 'bad',
  Expired: 'neutral',
  'Not approved': 'bad',
};

/** Approved and after: the document is final and can go to the client. */
export const FINAL_STATUSES = [
  'Approved',
  'Sent',
  'Accepted',
  'Lost',
  'Expired',
];

export const TIER_LABELS: Record<Tier, string> = {
  L: 'Light',
  S: 'Standard',
  F: 'Full',
};

export const TIER_TONE: Record<Tier, PillTone> = {L: 'ok', S: 'warn', F: 'bad'};

/** Card tint that goes with a tier. */
export const tierTint = (tier: Tier) =>
  tier === 'L' ? 0 : tier === 'S' ? 1 : 3;

/**
 * `{{key}}`, `{{key|Label}}`, `{{key|Label|type}}` or `{{key|Label|type|default}}` (as the website):
 * type = text, long, number, date, email, select:A;B; written `?number` / `?text` the detail is optional.
 */
export const FIELD_RE =
  /\{\{\s*([a-z0-9_]+)\s*(?:\|([^|}]*))?(?:\|([^}]*))?\}\}/gi;

export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export const money = (value: any): string =>
  '₹' + (+value || 0).toLocaleString('en-IN', {maximumFractionDigits: 2});

export const num = (value: any): string =>
  (+value || 0).toLocaleString('en-IN');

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
  return (
    date.getDate() + ' ' + MONTHS[date.getMonth()] + ' ' + date.getFullYear()
  );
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
  const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];
  const twoDigits = (v: number) =>
    v < 20
      ? ones[v]
      : tens[Math.floor(v / 10)] + (v % 10 ? ' ' + ones[v % 10] : '');
  const threeDigits = (v: number) =>
    (v > 99
      ? ones[Math.floor(v / 100)] + ' Hundred' + (v % 100 ? ' ' : '')
      : '') + (v % 100 ? twoDigits(v % 100) : '');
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

/** k key · l label ("Group · Label" groups it) · t type · d default · o optional */
export type TemplateField = {k: string; l: string; t: string; d: string; o: boolean};

/**
 * Reads a template's fill-in fields (first occurrence of each key wins) and
 * which table it embeds: `{{items}}` or `{{ratecard}}`.
 */
export function parseTemplate(src: any): {
  f: TemplateField[];
  tbl: string | null;
} {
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
    // "type|default", and a type written "?type" is optional (as the website's parse()).
    let fieldType = (type || '').trim();
    let fallback = '';
    const bar = fieldType.indexOf('|');
    if (bar >= 0) {
      fallback = fieldType.slice(bar + 1).trim();
      fieldType = fieldType.slice(0, bar).trim();
    }
    const optional = fieldType.startsWith('?');
    if (optional) {
      fieldType = fieldType.slice(1).trim();
    }
    const field: TemplateField = {
      k: key,
      l: (label || BUILTIN_FIELDS[key] || '').trim(),
      t: fieldType,
      d: fallback,
      o: optional,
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

/** The details a new proposal starts with: the template's default values (as the website). */
export const templateDefaults = (src: any): Record<string, string> => {
  const out: Record<string, string> = {};
  parseTemplate(src).f.forEach(field => {
    if (!BUILTIN_FIELDS[field.k] && field.d !== '') {
      out[field.k] = field.d;
    }
  });
  return out;
};

/** "Terms · Term (years)" → group "Terms", label "Term (years)"; optional ones say so (as the website). */
export const fieldLabel = (field: TemplateField): {group: string; label: string} => {
  const at = field.l.indexOf(' · ');
  const group = at > 0 ? field.l.slice(0, at) : '';
  const label = at > 0 ? field.l.slice(at + 3) : field.l;
  return {group, label: label + (field.o && !/optional/i.test(group) ? ' (optional)' : '')};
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
  // Only the details that must be filled count (an optional one may stay blank), as the website.
  const custom = parsed.f.filter(field => !BUILTIN_FIELDS[field.k] && !field.o);
  const filled = custom.filter(
    field =>
      String(draft.f[field.k] == null ? '' : draft.f[field.k]).trim() !== '',
  ).length;
  const list: [string, boolean][] = [];
  list.push(['Client', !!client.org.trim()]);
  list.push(['Email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(client.email.trim())]);
  if (custom.length) {
    list.push([
      'Details ' + filled + '/' + custom.length,
      filled === custom.length,
    ]);
  }
  if (parsed.tbl) {
    list.push([
      'Priced items',
      (draft.items || []).some((item: any) => +item.qty > 0 && +item.rate > 0),
    ]);
    if (parsed.tbl === 'ratecard') {
      list.push(['Expected monthly business', +draft.mval > 0]);
    }
  }
  list.push(['Signatory', !!draft.signn.trim()]);
  return list;
};

/** A blank draft from a template. The server gives the reference when it is first saved. */
export const newDraft = (
  template: ProposalTemplate,
  options: ProposalOptions,
): ProposalDraft => ({
  id: null,
  tid: template.id,
  tname: template.name,
  tcat: template.cat,
  src: template.src,
  ref: '',
  date: options.today,
  days: 30,
  cl: {sel: '', org: '', att: '', des: '', email: '', city: ''},
  f: templateDefaults(template.src),
  items: clone(template.items || []),
  gst: 0,
  mval: '',
  signn: options.me.name,
  signd: options.me.designation,
  owner: options.me.code,
  status: 'Draft',
  ver: 1,
});

/** What a save sends for a draft. */
export const toForm = (draft: ProposalDraft): ProposalForm => ({
  tid: draft.tid,
  date: draft.date,
  days: draft.days,
  cl: draft.cl,
  f: draft.f,
  items: draft.items,
  gst: draft.gst,
  mval: draft.mval,
  signn: draft.signn,
  signd: draft.signd,
});

/** Plain-text version of the proposal, used for Download and Print / share. */
/** A detail as the website prints it: a date as "05 Dec 2026", a number with Indian grouping (5,00,000). */
export const shownValue = (field: TemplateField | undefined, value: any): string => {
  const text = String(value ?? '');
  if (text === '') {
    return '';
  }
  if (field?.t === 'date') {
    return fmtDate(text);
  }
  if (field?.t === 'number' && !isNaN(+text)) {
    return (+text).toLocaleString('en-IN', {maximumFractionDigits: 2});
  }
  return text;
};

export const proposalText = (draft: any): string =>
  (FINAL_STATUSES.includes(draft.status)
    ? ''
    : 'DRAFT · NOT FOR CLIENT (awaiting approval)\n\n') + proposalBody(draft);

const proposalBody = (draft: any): string => {
  const sum = totals(draft);
  const table = parseTemplate(draft.src).tbl;
  return (
    `TrustLab Diagnostics Private Limited\nPROPOSAL ${
      draft.ref || '(not saved yet)'
    } · ${fmtDate(draft.date)} · valid until ${fmtDate(
      addDays(draft.date, +draft.days || 0),
    )}\nTo: ${draft.cl.org}\n\n` +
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
            .join('\n') +
          (table === 'items' ? `\nTotal ${money(sum.tot)}` : ''),
      )
      .replace(FIELD_RE, (_match, key) =>
        shownValue(
          parseTemplate(draft.src).f.find(field => field.k === key.toLowerCase()),
          fieldValue(draft, key.toLowerCase()),
        ),
      )
      .replace(/^#+ /gm, '') +
    `\n\n${draft.signn}\n${draft.signd}`
  );
};

/** "23 Nov, 14:05" from a server time stamp. */
export const fmtStamp = (iso: string | null | undefined): string => {
  const date = iso ? new Date(iso) : null;
  if (!date || isNaN(+date)) {
    return '';
  }
  return (
    date.getDate() +
    ' ' +
    MONTHS[date.getMonth()] +
    ', ' +
    String(date.getHours()).padStart(2, '0') +
    ':' +
    String(date.getMinutes()).padStart(2, '0')
  );
};
