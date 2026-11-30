import type {TeamMember} from '../../features/team/teamApi';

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
    .trim()
    .split(/\s+/)
    .map(word => word[0] || '')
    .slice(0, 2)
    .join('')
    .toUpperCase();

export const memberByNo = (members: TeamMember[], n: number): TeamMember | undefined =>
  members.find(member => member.n === n);

/** The people who report directly to a member. */
export const reportsOf = (members: TeamMember[], n: number): TeamMember[] =>
  members.filter(member => member.boss === n && member.n !== n);

/** The tops of the reporting trees: members who report to nobody. */
export const rootsOf = (members: TeamMember[]): TeamMember[] => members.filter(member => !member.boss);
