import type {PillTone} from '../../components/ui';

export const SALUTATIONS = ['Mr.', 'Mrs.', 'Ms.', 'Dr.', 'Prof.'];

export const DEPARTMENTS = [
  'Administration',
  'Laboratory',
  'Clinical',
  'Management',
  'Finance',
  'Purchase',
  'Other',
];

export const AUTHORITIES = [
  'N/A',
  'Decision maker',
  'Influencer',
  'Budget holder',
  'User',
  'Gatekeeper',
];

export const AUTHORITY_TONE: Record<string, PillTone> = {
  'N/A': 'neutral',
  'Decision maker': 'ok',
  Influencer: 'blue',
  'Budget holder': 'warn',
  User: 'neutral',
  Gatekeeper: 'bad',
};

const AVATAR_COLORS = [
  '#3F7BC4',
  '#2E9E6B',
  '#6B4FB8',
  '#2E8B7A',
  '#B5762A',
  '#B2579A',
  '#3A7FA8',
  '#8A4FB8',
];

/** Digits only. */
export const digitsOf = (phone?: string): string =>
  (phone || '').replace(/\D/g, '');

/** WhatsApp link for a 10-digit mobile (or 91 + 10 digits); '' when the number is not usable. */
export const whatsappUrl = (phone?: string): string => {
  const digits = digitsOf(phone);
  return digits.length === 10
    ? 'https://wa.me/91' + digits
    : digits.length === 12 && digits.startsWith('91')
    ? 'https://wa.me/' + digits
    : '';
};

/** Two initials: first letters of the first two words, or the first two letters of a single word. */
export const initialsOf = (name: string): string => {
  const words = name.trim().split(/\s+/);
  return (
    (words[0] || '?')[0] + (words[1] ? words[1][0] : words[0][1] || '')
  ).toUpperCase();
};

/** Stable avatar colour picked from the name. */
export const avatarColor = (name: string): string =>
  AVATAR_COLORS[
    [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) %
      AVATAR_COLORS.length
  ];

/** Contacts shown on the corporate ("CorpContacts") route. */
export const CORPORATE_CONTACTS: any[] = [
  ['Lakshmi Narayana', 'NATCO PHARMA LIMITED', 'HR', 'HR Head'],
  ['Vikas Jalan', 'DECCAN INDUSTRIES', 'Management', 'Managing Director'],
  ['Naresh Kumar Adusamilli', 'WHITEFIELD BIO.', 'Management', 'CMD'],
  ['Naveen Maddipatla', 'XIUS.', 'HR', 'Human Resource Manager'],
].map((row, index) => ({
  sal: 'Mr.',
  name: row[0],
  biz: row[1],
  dep: row[2],
  des: row[3],
  ph: '',
  auth: 'N/A',
  type: 'Lead',
  primary: true,
  id: index + 1,
}));

export const blankContact = (): any => ({
  sal: 'Mr.',
  name: '',
  biz: '',
  dep: '',
  des: '',
  ph: '',
  auth: 'N/A',
  type: 'Lead',
  primary: true,
});
