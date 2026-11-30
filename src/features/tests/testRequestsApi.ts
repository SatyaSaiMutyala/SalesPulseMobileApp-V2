import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';

/** What a draft still needs: `hard` items stop it from being submitted; `step` is where it is fixed. */
export type TestMissing = {msg: string; step: number; hard: boolean};

/** What the signed-in person may do with a request (decided by the server). */
export type TestCan = {
  requestor: boolean;
  edit: boolean;
  delete: boolean;
  submit: boolean;
  review: boolean;
  /** Reviewing a desk other than the CMD's is done on that desk's behalf. */
  override: boolean;
};

/**
 * An "Add Test Request" in full. Its own fields have the website's short keys (name, stage,
 * status, params, doctors, comps, rv, sc, ret ...), so it is kept loose; the server's extras are typed.
 */
export type TestRequest = Record<string, any> & {
  id: string;
  /** 0 Draft, 1 Commercial, 2 Operations, 3 Economics, 4 Clinical, 5 CMD, 6 Approved. */
  stage: number;
  /** live | approved | rejected | deferred */
  status: string;
  score: {dem: number; uti: number; pts: number; av: number; band: string};
  label: string;
  /** Days at the current stage. */
  days: number;
  orders: number;
  passengers: number;
  named_doctors: number;
  /** The desk it is with, while live. */
  with: string | null;
  missing: TestMissing[];
  /** I can act on it now: my own draft, or a request I can review. */
  mine: boolean;
  can: TestCan;
};

export type TestOptions = {
  disciplines: string[];
  methods: string[];
  provisions: string[];
  branches: string[];
  bases: string[];
  how_known: string[];
  win_reasons: string[];
  stages: {stage: number; name: string; desk: string; waiting: string}[];
  desk_scores: {stage: number; key: string; label: string; max: number}[];
  default_method: string;
  other_method: string;
  /** Management reviews; everyone else raises and follows their own requests. */
  reviewer: boolean;
  me: string;
};

export type TestCounts = {
  all: number;
  mine: number;
  live: number;
  approved: number;
  rejected: number;
  deferred: number;
  /** Requests at each stage 0-6, for the tiles. */
  stages: number[];
};

/**
 * Add Test Request.
 * Server side: routes/mobile.php → Mobile\TestRequestController (rules in App\Support\Mobile\Tests).
 */
export const testRequestsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, filter: {status, stage, branch, band, desk}}`; rows are whole requests, a page also carries `counts`. */
    testRequests: pagedList<TestRequest>(build, '/test-requests?include=full', ['TestRequests']),

    testOptions: build.query<TestOptions, void>({
      query: () => '/test-requests/options',
      transformResponse: (response: ApiSuccess<TestOptions>) => response.data,
      keepUnusedDataFor: 3600,
    }),

    /** Saves a draft: a new one when `id` is left out. Only the form's fields are sent. */
    saveTestDraft: build.mutation<ApiSuccess<TestRequest>, {id?: string; form: Record<string, any>}>({
      query: ({id, form}) =>
        id
          ? {url: `/test-requests/${encodeURIComponent(id)}`, method: 'PUT', body: form}
          : {url: '/test-requests', method: 'POST', body: form},
      invalidatesTags: ['TestRequests'],
    }),

    deleteTestDraft: build.mutation<ApiSuccess<null>, string>({
      query: id => ({url: `/test-requests/${encodeURIComponent(id)}`, method: 'DELETE'}),
      invalidatesTags: ['TestRequests'],
    }),

    /** `submit` (requestor) · `approve` · `back` · `defer` · `reject` (reviewer), with `note` and `score` as needed. */
    testAction: build.mutation<ApiSuccess<TestRequest>, {id: string; action: string; note?: string; score?: number}>({
      query: ({id, ...body}) => ({url: `/test-requests/${encodeURIComponent(id)}/actions`, method: 'POST', body}),
      invalidatesTags: ['TestRequests'],
    }),
  }),
});

export const {
  useTestRequestsInfiniteQuery,
  useTestOptionsQuery,
  useSaveTestDraftMutation,
  useDeleteTestDraftMutation,
  useTestActionMutation,
} = testRequestsApi;
