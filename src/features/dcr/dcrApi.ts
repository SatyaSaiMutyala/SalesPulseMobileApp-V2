import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';
import type {PickedFile} from '../../services/filePicker';

/** planned → in (checked in) → out (checked out, notes pending) → done. */
export type VisitStatus = 'planned' | 'in' | 'out' | 'done';

export type VisitIn = {
  /** HH:MM, the server's clock. */
  t: string;
  la: number | null;
  lo: number | null;
  acc: number | null;
  mock: boolean;
  addr: string;
  /** A link to the selfie that works for a few hours. */
  photo: string | null;
  /** Metres from the client's reference point; null on the first visit there. */
  dist: number | null;
  /** ok | out | ref (this check-in set the reference point); null on old data. */
  range: 'ok' | 'out' | 'ref' | null;
  reason: string | null;
};

export type VisitOut = {t: string; la: number | null; lo: number | null; acc: number | null; moved: number; mins: number};

export type FollowUp = {date: string; time: string; purpose: string};

/** A field visit, planned or made. Server side: App\Support\Mobile\Field\VisitBook. */
export type Visit = {
  /** "V-123" once checked in; the plan reference ("T:5:1", "P:9") while only planned. */
  id: string;
  visitId: number | null;
  /** What to send to check in (planned visits only). */
  ref?: string;
  emp: string;
  code: string | null;
  date: string;
  client: string;
  accountId: number | null;
  /** dcr = a call entered on the Create DCR form. */
  src: 'plan' | 'unplanned' | 'followup' | 'dcr';
  st: VisitStatus;
  /** Brought over from the old app: no visit report. */
  legacy: boolean;
  /** Planned time, HH:MM (follow-ups). */
  time: string | null;
  /** What a follow-up is for. */
  purpose?: string | null;
  /** The client's reference point, to show the distance before checking in. */
  pin?: {la: number; lo: number} | null;
  in: VisitIn | null;
  out: VisitOut | null;
  /** Warnings worked out by the server. */
  flags: string[];
  /** Earlier visits for the same purpose, in 30 days, without a result. */
  repeats: number;
  /** Call sequence in the DCR. */
  n?: number;
  doctor?: string | null;
  /** Where the person travels from and to for this call, with the road distance and travel time. */
  from?: string | null;
  to?: string | null;
  km?: number | null;
  travelMin?: number | null;
  /** Team member who comes along (joint work). */
  member?: string | null;
  meeting?: boolean | null;
  followUp?: boolean | null;
  // The visit report (done visits):
  pur?: string;
  why?: string;
  by?: string;
  role?: string;
  met?: string;
  outcome?: string;
  res?: string;
  val?: string;
  note?: string;
  next?: string;
  again?: string;
  gave?: string;
  gaveWhat?: string;
  ask?: string;
  askWhat?: string;
  fu?: FollowUp | null;
  // The check-out form (meeting completed, next follow-up date, tasks):
  meetingDone?: boolean;
  nextDate?: string | null;
  tasks?: {text: string; done: boolean}[];
};

export type DcrDay = {
  date: string;
  today: string;
  person: {code: string | null; name: string};
  /** HQ | Ex-HQ once the day has started; null before the first check-in. */
  hq: string | null;
  /** Full-day joint work. */
  joint: boolean;
  /** Calls can still be added to this day on the Create DCR form. */
  can_file: boolean;
  report_id: number | null;
  tour_plan: {id: number; published: boolean} | null;
  visits: Visit[];
  upcoming: Visit[];
  /** Only the person themselves can check in, and only today. */
  can: {act: boolean};
};

/** The choices of the visit report (from the Dropdown Master) and the rules a visit is judged by. */
export type DcrOptions = {
  purposes: string[];
  asked_by: string[];
  roles: string[];
  outcomes: string[];
  results: string[];
  gave: string[];
  no_result: string[];
  gave_needs_detail: string[];
  hq_types: string[];
  rules: {range: number; outRange: number; weakGps: number; shortMin: number; repeatDays: number};
};

export type VisitQuality = {
  n: number;
  avg: number;
  dm: number;
  res: number;
  own: number;
  rep: number;
  flag: number;
  byP: {k: string; n: number; r: number}[];
  days: number;
};

export type VisitReportInput = {
  pur: string;
  why: string;
  by: string;
  role: string;
  met: string;
  outcome: string;
  res: string;
  val: string;
  note: string;
  next: string;
  again: string;
  gave: string;
  gaveWhat: string;
  ask: string;
  askWhat: string;
  decl: boolean;
  fu: FollowUp | null;
};

export type CheckInInput = {
  ref: string;
  la: number;
  lo: number;
  acc: number;
  mock: boolean;
  addr?: string;
  reason?: string;
  hq?: string;
  photo: PickedFile;
};

/** One call of the Create DCR form. */
export type DcrCallInput = {
  n?: number;
  client: string;
  accountId?: number | null;
  doctor?: string;
  from?: string;
  to?: string;
  km?: number | null;
  mins?: number | null;
  /** HH:MM */
  time?: string;
  member?: string;
};

export type Place = {name: string; la: number; lo: number};
export type RouteInfo = {km: number; mins: number; estimated: boolean};
export type TeamMember = {name: string; code: string | null; role: string};

/** A Daily Call Report in the history. `visits` come only when asked for (Attendance, the detail sheet). */
export type DcrReport = {
  id: number;
  date: string;
  emp: string;
  code: string | null;
  role: string;
  hq: string;
  tourPlanId: number | null;
  /** The places called on, in order ('' = a call without a name). */
  calls: string[];
  visits?: Visit[];
};

export type DcrStats = {
  reports: number;
  employees: number;
  calls: number;
  busiest: number;
  look: number;
  checkins: number;
  photos: number;
  duplicates: number;
};

/** A place visited, across the reports that match. */
export type DcrClient = {
  n: string;
  accountId: number | null;
  /** Pipeline stage, or null when the place is not a lead or an account. */
  st: string | null;
  /** The day it became an account. */
  since: string | null;
  total: number;
  last: string;
  /** Visits before it became an account (all of them when it is not one). */
  b: number;
  /** Visits since; null when it is not an account. */
  a: number | null;
};

/**
 * DCR: the working day (check-in, check-out, visit report) and its history.
 * Server side: routes/mobile.php → Mobile\DcrController, Mobile\DcrReportController.
 */
export const dcrApi = baseApi.injectEndpoints({
  endpoints: build => ({
    dcrOptions: build.query<DcrOptions, void>({
      query: () => '/dcr/options',
      transformResponse: (response: ApiSuccess<DcrOptions>) => response.data,
      keepUnusedDataFor: 3600,
    }),

    /** One person's day; no argument = the signed-in person's today. */
    dcrDay: build.query<DcrDay, {date?: string; employee?: string} | void>({
      query: arg => ({url: '/dcr/day', params: {...(arg?.date ? {date: arg.date} : {}), ...(arg?.employee ? {employee: arg.employee} : {})}}),
      transformResponse: (response: ApiSuccess<DcrDay>) => response.data,
      providesTags: ['Dcr'],
    }),

    visitQuality: build.query<VisitQuality, string | void>({
      query: employee => ({url: '/dcr/quality', params: employee ? {employee} : {}}),
      transformResponse: (response: ApiSuccess<VisitQuality>) => response.data,
      providesTags: ['Dcr'],
    }),

    /** The address of a GPS position (looked up on the server). */
    visitAddress: build.mutation<string, {la: number; lo: number}>({
      query: params => ({url: '/dcr/address', params}),
      transformResponse: (response: ApiSuccess<{addr: string | null}>) => response.data.addr || '',
      extraOptions: {silent: true} as any,
    }),

    /** Earlier no-result visits to the same client for a purpose (the repeat warning of the report form). */
    visitRepeats: build.query<{count: number; dates: string[]}, {id: number; pur: string}>({
      query: ({id, pur}) => ({url: `/dcr/visits/${id}/repeats`, params: {pur}}),
      transformResponse: (response: ApiSuccess<{count: number; dates: string[]}>) => response.data,
    }),

    /** The Create DCR form: adds calls to a person's DCR of a day. */
    createDcrCalls: build.mutation<ApiSuccess<Visit[]>, {date: string; employee?: string; joint: boolean; calls: DcrCallInput[]}>({
      query: body => ({url: '/dcr/calls', method: 'POST', body}),
      invalidatesTags: ['Dcr'],
    }),

    /** Places matching what is typed in a From / To box. */
    dcrPlaces: build.query<Place[], string>({
      query: search => ({url: '/dcr/places', params: {search}}),
      transformResponse: (response: ApiSuccess<Place[]>) => response.data || [],
      keepUnusedDataFor: 600,
      extraOptions: {silent: true} as any,
    }),

    /** Driving distance and time between two places. */
    dcrRoute: build.query<RouteInfo, {from: {la: number; lo: number}; to: {la: number; lo: number}}>({
      query: ({from, to}) => ({url: '/dcr/route', params: {from: `${from.la},${from.lo}`, to: `${to.la},${to.lo}`}}),
      transformResponse: (response: ApiSuccess<RouteInfo>) => response.data,
      keepUnusedDataFor: 600,
      extraOptions: {silent: true} as any,
    }),

    /** Who can be named as the team member of a joint-work call. */
    dcrMembers: build.query<TeamMember[], void>({
      query: () => '/dcr/members',
      transformResponse: (response: ApiSuccess<TeamMember[]>) => response.data || [],
      keepUnusedDataFor: 600,
    }),

    addPlannedVisit: build.mutation<ApiSuccess<{ref: string}>, {client: string; accountId?: number | null}>({
      query: body => ({url: '/dcr/planned', method: 'POST', body}),
      invalidatesTags: ['Dcr'],
    }),

    removePlannedVisit: build.mutation<ApiSuccess<null>, string>({
      query: ref => ({url: `/dcr/planned/${ref.replace(/^P:/, '')}`, method: 'DELETE'}),
      invalidatesTags: ['Dcr'],
    }),

    checkIn: build.mutation<ApiSuccess<Visit>, CheckInInput>({
      query: ({photo, ...fields}) => {
        const form = new FormData();
        Object.entries(fields).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            form.append(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
          }
        });
        form.append('photo', {uri: photo.uri, name: photo.name, type: photo.type} as any);
        return {url: '/dcr/check-in', method: 'POST', body: form, timeout: 120000};
      },
      invalidatesTags: ['Dcr'],
    }),

    /**
     * The check-out form. With `meeting` it also closes the visit; the position is sent when
     * the phone could read it.
     */
    checkOut: build.mutation<
      ApiSuccess<Visit>,
      {
        id: number;
        la?: number;
        lo?: number;
        acc?: number;
        meeting?: boolean;
        followUp?: string | null;
        tasks?: {text: string; done: boolean}[];
        notes?: string;
      }
    >({
      query: ({id, ...body}) => ({url: `/dcr/visits/${id}/check-out`, method: 'POST', body}),
      invalidatesTags: ['Dcr'],
    }),

    saveVisitReport: build.mutation<ApiSuccess<Visit>, {id: number; report: VisitReportInput}>({
      query: ({id, report}) => ({url: `/dcr/visits/${id}/report`, method: 'POST', body: report}),
      invalidatesTags: ['Dcr'],
    }),

    /** `{search, filter: {employee, from, to, day, look, duplicates, checked_in}, include: 'visits'}` */
    dcrReports: pagedList<DcrReport>(build, '/dcr/reports', ['Dcr']),

    /** Attendance: the reports that have a check-in, each with its visits in full. Same search and filters. */
    dcrAttendance: pagedList<DcrReport>(build, '/dcr/reports?include=visits&filter[checked_in]=1', ['Dcr']),

    dcrReport: build.query<DcrReport, number>({
      query: id => `/dcr/reports/${id}`,
      transformResponse: (response: ApiSuccess<DcrReport>) => response.data,
      providesTags: ['Dcr'],
    }),

    dcrClients: pagedList<DcrClient>(build, '/dcr/clients', ['Dcr']),

    /** How many reports each day of a month has: `{month: 'YYYY-MM', employee?}`. */
    dcrDays: build.query<Record<string, number>, {month: string; employee?: string}>({
      query: ({month, employee}) => ({url: '/dcr/days', params: {month, ...(employee ? {'filter[employee]': employee} : {})}}),
      transformResponse: (response: ApiSuccess<{days: Record<string, number>}>) => response.data.days || {},
      providesTags: ['Dcr'],
    }),
  }),
});

export const {
  useDcrOptionsQuery,
  useDcrDayQuery,
  useVisitQualityQuery,
  useVisitAddressMutation,
  useVisitRepeatsQuery,
  useCreateDcrCallsMutation,
  useDcrPlacesQuery,
  useLazyDcrPlacesQuery,
  useLazyDcrRouteQuery,
  useDcrMembersQuery,
  useAddPlannedVisitMutation,
  useRemovePlannedVisitMutation,
  useCheckInMutation,
  useCheckOutMutation,
  useSaveVisitReportMutation,
  useDcrReportsInfiniteQuery,
  useDcrAttendanceInfiniteQuery,
  useDcrReportQuery,
  useDcrClientsInfiniteQuery,
  useDcrDaysQuery,
} = dcrApi;
