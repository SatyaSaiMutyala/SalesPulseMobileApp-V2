import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';
import {listQuery} from '../../api/types';

/** The money of a camp, worked out by the server (the wizard shows the same sums while typing). */
export type CampCalc = {
  days: number;
  lv: number;
  cv: number;
  stf: number;
  con: number;
  cost: number;
  fu: number;
  net: number;
  roi: number;
  disc: number;
};

/** What a list card shows. */
export type CampCard = {
  id: string;
  title: string;
  by: string;
  org: string;
  area: string;
  state: string;
  type: string;
  d1: string;
  d2: string;
  /** Pending | Info requested | Conditionally approved | Changes requested | Approved | Rejected */
  st: string;
  /** audit | proc | mm | done, after approval. */
  fs: string | null;
  rd: number;
  footfall: number;
  /** The status as people read it ("Packed and ready", "Completed"). */
  label: string;
  /** Who it is waiting on. */
  with: string | null;
  /** Updates the salesperson has not acknowledged. */
  unread: number;
  calc: Pick<CampCalc, 'cv' | 'fu' | 'cost' | 'roi'>;
};

/** What the signed-in person may do with a request (decided by the server). */
export type CampCan = {
  raiser: boolean;
  decide: boolean;
  /** The position they decide as ("CMD", "RSM" ...). */
  decide_as: string | null;
  see_floors: boolean;
  below_floor: boolean;
  /** The material step they can carry out now: audit | proc | mm. */
  fulfil: string | null;
  edit: boolean;
  reply: boolean;
  accept: boolean;
  results: boolean;
  chat: boolean;
  ack: boolean;
};

/**
 * A camp request in full. The request's own fields have the website's short keys (type, d1,
 * lines, mats, trail, nt, chat, act ...), so it is kept loose here; the server's extras are typed.
 */
export type Camp = Record<string, any> & {
  id: string;
  st: string;
  fs: string | null;
  calc: CampCalc;
  label: string;
  with: string | null;
  unread: number;
  /** The positions that may approve it. */
  approvers: string[];
  /** The lowest price this person may approve, per line; null where none applies. */
  floors: (number | null)[];
  totals: {amt: number; tv: number; rc: number; out: number} | null;
  can: CampCan;
};

export type CampOptions = {
  types: {key: string; title: string; description: string}[];
  purposes: string[];
  organiser_types: string[];
  labs: string[];
  permissions: string[];
  materials: string[];
  competition: string[];
  pay_options: Record<string, string[]>;
  payment_methods: string[];
  states: string[];
  defaults: {rate: number; cons: number; state: string};
  fulfilment: Record<string, string>;
  /** The signed-in person can decide camps (their position, or management). */
  approver: boolean;
};

/** A test or package a camp can offer. */
export type CampTest = {n: string; code: string; kind: string; lp: number};

export type CampCounts = Record<string, number>;
export type CampStats = {
  all: number;
  pending: number;
  changes: number;
  info: number;
  approved: number;
  expected: number;
  /** Approved and packed camps whose results are not entered yet. */
  results_due: number;
};

/**
 * Camp requests.
 * Server side: routes/mobile.php → Mobile\CampController (rules in App\Support\Mobile\Camps).
 */
export const campsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, filter: {status, ack}}`; a page also carries `counts` (tabs) and `stats` (tiles). */
    camps: pagedList<CampCard>(build, '/camps', ['Camps']),

    campOptions: build.query<CampOptions, void>({
      query: () => '/camps/options',
      transformResponse: (response: ApiSuccess<CampOptions>) => response.data,
      keepUnusedDataFor: 3600,
    }),

    /** The first tests and packages matching what is typed. */
    campCatalogue: build.query<CampTest[], string>({
      query: search => ({url: '/camps/catalogue', params: listQuery({search, per_page: 25})}),
      transformResponse: (response: ApiSuccess<CampTest[]>) => response.data || [],
      keepUnusedDataFor: 600,
    }),

    camp: build.query<Camp, string>({
      query: id => `/camps/${encodeURIComponent(id)}`,
      transformResponse: (response: ApiSuccess<Camp>) => response.data,
      providesTags: (_result, _error, id) => [{type: 'Camp', id}],
    }),

    createCamp: build.mutation<ApiSuccess<Camp>, Record<string, any>>({
      query: body => ({url: '/camps', method: 'POST', body}),
      invalidatesTags: ['Camps'],
    }),

    /** Edit and resubmit, after changes were asked for. */
    resubmitCamp: build.mutation<ApiSuccess<Camp>, {id: string; form: Record<string, any>}>({
      query: ({id, form}) => ({url: `/camps/${encodeURIComponent(id)}`, method: 'PUT', body: form}),
      invalidatesTags: (_result, _error, {id}) => ['Camps', {type: 'Camp', id}],
    }),

    /** Every action on a request: `{action, note?, limit?, mats?, act?, index?}`. */
    campAction: build.mutation<ApiSuccess<Camp>, {id: string; action: string} & Record<string, any>>({
      query: ({id, ...body}) => ({url: `/camps/${encodeURIComponent(id)}/actions`, method: 'POST', body}),
      invalidatesTags: ['Camps'],
      // The server answers with the request as it now is: show it at once.
      async onQueryStarted({id}, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(campsApi.util.upsertQueryData('camp', id, data.data));
        } catch {
          // The snackbar has already said why.
        }
      },
    }),
  }),
});

export const {
  useCampsInfiniteQuery,
  useCampOptionsQuery,
  useCampCatalogueQuery,
  useCampQuery,
  useCreateCampMutation,
  useResubmitCampMutation,
  useCampActionMutation,
} = campsApi;
