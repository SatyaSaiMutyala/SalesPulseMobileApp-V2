import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';

/** A team member, with the keys the website uses. */
export type TeamMember = {
  /** Member number (the id). */
  n: number;
  name: string;
  /** Employee ID; '' when none. */
  code: string;
  /** Designation. */
  role: string;
  loc: string;
  ph: string;
  /** null = never set ("No email"). */
  email: string | null;
  /** The member they report to; 0 = nobody (the top of a tree). */
  boss: number;
  /** The employee ID is also on another member. */
  dup: boolean;
  /** No location, or the email was never set. */
  missing: boolean;
};

export type TeamStats = {total: number; shown: number; roles: number; missing: number; duplicates: number};

/**
 * My Team: the field force directory (read only).
 * Server side: routes/mobile.php → Mobile\TeamController.
 */
export const teamApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, sort, filter: {role, location, flag}}`; a page also carries `stats` and `options`. */
    team: pagedList<TeamMember>(build, '/team', ['Team']),

    /** Every member with who they report to: the hierarchy, and a member's reporting lines. */
    teamTree: build.query<TeamMember[], void>({
      query: () => '/team/tree',
      transformResponse: (response: ApiSuccess<TeamMember[]>) => response.data || [],
      providesTags: ['Team'],
      keepUnusedDataFor: 600,
    }),
  }),
});

export const {useTeamInfiniteQuery, useTeamTreeQuery} = teamApi;
