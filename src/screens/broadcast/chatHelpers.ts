import type {PillTone} from '../../components/ui';
import type {Priority} from '../../features/broadcast/broadcastApi';

export const PRIO_TONE: Record<Priority, PillTone> = {Normal: 'neutral', Important: 'warn', Urgent: 'bad'};

const AVATARS = ['#1A7F71', '#2457A6', '#D9981F', '#9A2417', '#6B4FA0', '#17603B', '#B0562A'];

/** A steady colour for a name, so a person keeps the same avatar everywhere. */
export const avatarColor = (name: string) => {
  let sum = 0;
  for (let i = 0; i < name.length; i++) {
    sum = (sum + name.charCodeAt(i) * (i + 1)) % 9973;
  }
  return AVATARS[sum % AVATARS.length];
};

export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word[0] || '')
    .join('')
    .toUpperCase() || '?';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (d: Date) => Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);

/** "10:42 am" */
export const timeOf = (iso: string | null) => {
  if (!iso) {
    return '';
  }
  const d = new Date(iso);
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

/** For a row of the list: the time today, "Yesterday", the weekday this week, else "28 Nov". */
export const listTime = (iso: string | null) => {
  if (!iso) {
    return '';
  }
  const d = new Date(iso);
  const ago = daysAgo(d);
  if (ago <= 0) {
    return ago < 0 ? `${d.getDate()} ${MONTHS[d.getMonth()]}, ${timeOf(iso)}` : timeOf(iso);
  }
  if (ago === 1) {
    return 'Yesterday';
  }
  if (ago < 7) {
    return DAYS[d.getDay()].slice(0, 3);
  }
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear()}`;
};

/** The day label between messages: "Today", "Yesterday", "Monday", "28 Nov 2026". */
export const dayLabel = (iso: string | null) => {
  if (!iso) {
    return '';
  }
  const d = new Date(iso);
  const ago = daysAgo(d);
  if (ago === 0) {
    return 'Today';
  }
  if (ago === 1) {
    return 'Yesterday';
  }
  if (ago > 1 && ago < 7) {
    return DAYS[d.getDay()];
  }
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const sameDay = (a: string | null, b: string | null) => !!a && !!b && startOfDay(new Date(a)) === startOfDay(new Date(b));

/** "28 Nov, 10:42 am" */
export const dateTime = (iso: string | null) => {
  if (!iso) {
    return '';
  }
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${timeOf(iso)}`;
};

export const fileSize = (bytes: number) =>
  bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** An id made on the phone for a message being sent, so sending it twice stores it once. */
export const newClientId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
