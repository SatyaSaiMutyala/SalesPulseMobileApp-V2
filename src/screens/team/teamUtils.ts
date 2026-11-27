import {team} from '../../data';

/** The loaded team members (sample: 8 of the 49 in the team). */
export const MEMBERS: any[] = team;

const AVATAR_COLORS = [
  '#6B5BD2',
  '#1A7F71',
  '#2E7D9A',
  '#8A5A9E',
  '#B5651D',
  '#B3433B',
  '#3B6E8F',
];

/** Stable avatar colour picked from the name. */
export const avatarColor = (name: string): string =>
  AVATAR_COLORS[
    [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) %
      AVATAR_COLORS.length
  ];

/** First letters of the first two words. */
export const initialsOf = (name: string): string =>
  name
    .split(' ')
    .map(word => word[0])
    .slice(0, 2)
    .join('');

export const memberByNo = (n: number): any =>
  MEMBERS.find(member => member.n === n);

export const reportsOf = (n: number): any[] =>
  MEMBERS.filter(member => member.boss === n);

/** Employee IDs that appear on more than one member. */
export const DUPLICATE_CODES = new Set<string>(
  MEMBERS.map(member => member.code).filter(
    (code, index, all) => all.indexOf(code) !== index,
  ),
);

/** No location, or email explicitly not set (null). */
export const hasMissingDetails = (member: any): boolean =>
  !member.loc || member.email === null;
