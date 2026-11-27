import {broadcast} from '../../data';
import type {PillTone} from '../../components/ui';

export const GEO: any = broadcast.GEO;
export const EMP: any[] = broadcast.EMP;
export const SEND: any[] = broadcast.SEND;
export const TPL: Record<string, [string, string]> = broadcast.TPL;

// The sample broadcasts carry the clock they were recorded at; shift every
// timestamp so they read as recent relative to "now".
const CLOCK_SHIFT = Date.now() - (broadcast.sent[0]?.now || Date.now());

export const seedSent = (): any[] =>
  broadcast.sent.map((b: any) => ({
    ...b,
    at: b.at + CLOCK_SHIFT,
    th: Object.fromEntries(
      Object.entries(b.th).map(([id, list]: [string, any]) => [
        id,
        list.map((m: any) => ({...m, ts: m.ts + CLOCK_SHIFT})),
      ]),
    ),
  }));

/** Geography keys from widest to narrowest: zone, state, region, area, territory, locality. */
export const GEO_KEYS = ['z', 's', 'r', 'a', 't', 'l'];

export const GEO_LABEL: Record<string, string> = {
  z: 'Zone',
  s: 'State',
  r: 'Region',
  a: 'Area',
  t: 'Territory',
  l: 'Locality',
};

export const AUDIENCES = [
  'Employee',
  'Locality',
  'Territory',
  'Area',
  'Region',
  'State',
  'Zone',
  'Country',
];

export const AUDIENCE_KEY: Record<string, string> = {
  Locality: 'l',
  Territory: 't',
  Area: 'a',
  Region: 'r',
  State: 's',
  Zone: 'z',
};

export const EMPTY_GEO = {z: '', s: '', r: '', a: '', t: '', l: ''};

/** How many geography levels are filled in: 0 = whole country, 6 = a locality. */
export const depthOf = (e: any): number => GEO_KEYS.filter(k => e[k]).length;

/** The two narrowest places of a person, e.g. "Begumpet › Secunderabad". */
export const placeOf = (e: any): string =>
  GEO_KEYS.map(k => e[k])
    .filter(Boolean)
    .reverse()
    .slice(0, 2)
    .reverse()
    .join(' › ') || 'All India';

export const initialsOf = (name: string): string =>
  name
    .split(' ')
    .map(part => part[0])
    .slice(0, 2)
    .join('');

const AVATAR_COLORS = [
  '#1A7F71',
  '#2E7D9A',
  '#8A5A9E',
  '#B5651D',
  '#B3433B',
  '#3B6E8F',
  '#6B7A2E',
];

export const avatarColor = (name: string): string =>
  AVATAR_COLORS[
    [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_COLORS.length
  ];

export const fmtDateTime = (ts: number): string =>
  new Date(ts).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const fmtAgo = (ts: number): string => {
  const mins = Math.round((Date.now() - ts) / 6e4);
  return mins < 1
    ? 'now'
    : mins < 60
    ? mins + 'm'
    : mins < 1440
    ? Math.round(mins / 60) + 'h'
    : new Date(ts).toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
};

/** The private thread between the sender and one recipient. */
export const threadOf = (b: any, id: string): any[] => b.th[id] || [];

export const hasReplied = (b: any, rec: any): boolean =>
  threadOf(b, rec.id).some(m => m.from === 'sales');

/** Replies from the salesperson the sender has not opened yet. */
export const newReplies = (b: any, id: string): number =>
  threadOf(b, id).filter(m => m.from === 'sales' && !m.seen).length;

/** Replies from the sender the salesperson has not opened yet. */
export const unseenFromSender = (b: any, id: string): number =>
  threadOf(b, id).filter(m => m.from === 'mgmt' && !m.seen).length;

export const totalNewReplies = (b: any): number =>
  b.rec.reduce((sum: number, rec: any) => sum + newReplies(b, rec.id), 0);

export const lastMessage = (b: any, id: string): any => {
  const list = threadOf(b, id);
  return list[list.length - 1];
};

export const statusOf = (b: any, rec: any): string =>
  b.later
    ? 'Queued'
    : b.acks.includes(rec.id)
    ? 'Acknowledged'
    : hasReplied(b, rec)
    ? 'Replied'
    : b.read.includes(rec.id)
    ? b.ack
      ? 'Read, needs ack'
      : 'Read'
    : b.ack
    ? 'Awaiting ack'
    : 'Delivered';

export const PRIO_TONE: Record<string, PillTone> = {
  Normal: 'neutral',
  Important: 'warn',
  Urgent: 'bad',
};

export const senderLabel = (sender: any): string =>
  sender.cmd ? 'Venkata Suman, CMD' : sender.name + ', ' + sender.role;

export const levelLabel = (level: string): string =>
  level === 'Employee' ? 'Single employee' : level;
