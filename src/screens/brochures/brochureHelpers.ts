import type {Brochure} from '../../features/brochures/brochuresApi';
import type {PickedFile} from '../../services/filePicker';

export type {Brochure};

/** The upload form: title, description, category and the PDF chosen on the phone. */
export type UploadDraft = {t: string; d: string; c: string; file: PickedFile | null};

export type EmailDraft = {
  b: Brochure;
  to: string;
  cc: string;
  s: string;
  m: string;
  me: boolean;
};

const KB = 1024;

/** Cover colour of a category. A category the admin adds later gets the "Other" colour. */
const CATEGORY_COLORS: Record<string, string> = {
  Franchise: '#1A7F71',
  Corporate: '#16695E',
  Partnership: '#5B3FA0',
  'Shop in Shop': '#A4571A',
  Other: '#3B4A43',
};

export const coverColor = (category: string): string => CATEGORY_COLORS[category] || CATEGORY_COLORS.Other;

export const SORT_OPTIONS: [string, string][] = [
  ['new', 'Newest first'],
  ['az', 'A to Z'],
  ['big', 'Largest first'],
];

export const formatSize = (bytes: number) =>
  bytes >= 1048576 ? (bytes / KB / KB).toFixed(1) + ' MB' : Math.round(bytes / KB) + ' KB';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatDate = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return iso;
  }
  const date = new Date(iso + 'T00:00:00');
  return date.getDate() + ' ' + MONTHS[date.getMonth()] + ' ' + date.getFullYear();
};

export const isEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text);

/** "a@x.com, b@y.com" → ['a@x.com', 'b@y.com'] */
export const addresses = (text: string): string[] => text.split(/[,;\s]+/).filter(Boolean);
