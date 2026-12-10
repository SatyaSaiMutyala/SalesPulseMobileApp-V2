import {baseApi} from '../../api/baseApi';
import type {ApiSuccess} from '../../api/types';
import type {DcrDay} from '../dcr/dcrApi';
import type {LeadAttention} from '../leads/types';

/** What waits for the signed-in person in the Approvals inbox, by kind. */
export type HomeApprovals = {all: number; quote: number; camp: number; lead: number};

/** The pipeline card: leads in each stage, and the value of the open stages (opp, neg, con). */
export type HomePipeline = {stages: Record<string, number>; value: number; valued: number};

/** One person on the welcome sheet. */
export type HomePerson = {
  id: number | null;
  name: string;
  me: boolean;
  target: number;
  default_target: boolean;
  achieved: number;
  pct: number;
};

/**
 * The month's sales against target, all worked out on the server (GET /home/performance):
 * pct and pace are fractions (0..1), money in rupees.
 */
export type HomePerformance = {
  month: string;
  month_name: string;
  today: string;
  days_in_month: number;
  as_of: string | null;
  days_gone: number;
  days_left: number;
  scope: 'self' | 'team' | 'all';
  target: number;
  achieved: number;
  pct: number;
  pace: number;
  avg: number;
  landing: number;
  need: number;
  default_target: number;
  people: HomePerson[];
  loaded: boolean;
};

/**
 * The Home screen's figures.
 *
 * They come from the same endpoints the modules use (DCR, Approvals, Camps, Pipeline), asked
 * for one row at a time because Home only needs their counts. Every one is `silent`: Home loads
 * in the background as the app opens, so a failed load hides that part of Home instead of
 * showing a red message (the app must still open quietly with no connection).
 */
export const homeApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** Today's visits and what is booked ahead: GET /dcr/day. */
    homeDay: build.query<DcrDay, void>({
      query: () => '/dcr/day',
      transformResponse: (response: ApiSuccess<DcrDay>) => response.data,
      providesTags: ['Dcr', 'TourPlans'],
      extraOptions: {silent: true},
    }),

    /** GET /approvals (its counts). */
    homeApprovals: build.query<HomeApprovals, void>({
      query: () => ({url: '/approvals', params: {per_page: 1}}),
      transformResponse: (response: any) => ({
        all: response.counts?.all || 0,
        quote: response.counts?.quote || 0,
        camp: response.counts?.camp || 0,
        lead: response.counts?.lead || 0,
      }),
      providesTags: ['Quotes', 'Camps', 'Leads'],
      extraOptions: {silent: true},
    }),

    /** Approved and packed camps whose results are not entered yet: GET /camps (its stats). */
    homeCampResultsDue: build.query<number, void>({
      query: () => ({url: '/camps', params: {per_page: 1}}),
      transformResponse: (response: any) => response.stats?.results_due || 0,
      providesTags: ['Camps'],
      extraOptions: {silent: true},
    }),

    /** GET /leads/attention: stalled leads and the rest that need a look. */
    homeAttention: build.query<LeadAttention, void>({
      query: () => '/leads/attention',
      transformResponse: (response: ApiSuccess<LeadAttention>) => response.data,
      providesTags: ['Leads'],
      extraOptions: {silent: true},
    }),

    /** GET /leads for the open stages: the counts cover every stage, the value only the open ones. */
    homePipeline: build.query<HomePipeline, void>({
      query: () => ({url: '/leads', params: {per_page: 1, 'filter[stage]': 'opp,neg,con'}}),
      transformResponse: (response: any) => ({
        stages: response.counts || {},
        value: response.stats?.value || 0,
        valued: response.stats?.valued || 0,
      }),
      providesTags: ['Leads'],
      extraOptions: {silent: true},
    }),

    /** The pace card and the welcome sheet: GET /home/performance. */
    homePerformance: build.query<HomePerformance, void>({
      query: () => '/home/performance',
      transformResponse: (response: ApiSuccess<HomePerformance>) => response.data,
      extraOptions: {silent: true},
    }),
  }),
});

export const {
  useHomeDayQuery,
  useHomeApprovalsQuery,
  useHomeCampResultsDueQuery,
  useHomeAttentionQuery,
  useHomePipelineQuery,
  useHomePerformanceQuery,
} = homeApi;
