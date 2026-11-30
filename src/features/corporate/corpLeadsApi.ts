import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';

export type CorpLeadSite = {loc: string; city?: string; hc: number; ehc: number; spoc?: string; status: string};

export type CorpLeadContact = {
  name: string;
  desig?: string;
  dept?: string;
  role?: string;
  email?: string;
  mobile?: string;
  primary: boolean;
};

/** A corporate lead, with the website's short keys. */
export type CorpLead = {
  id: number;
  /** Employer name. */
  name: string;
  ind: string;
  src: string;
  web: string;
  gst: string;
  addr: string;
  state: string;
  city: string;
  /** Sales manager ("Unassigned" when nobody). */
  mgr: string;
  /** Total headcount, and the lives eligible for a health check. */
  hc: number;
  ehc: number;
  loc: number;
  arpe: number;
  pkg: string;
  camp: string;
  tl: string;
  renew: string;
  inc: string;
  /** New | Contacted | Qualified | Lost */
  st: string;
  score: number;
  ahc: boolean;
  bud: boolean;
  dm: boolean;
  next: string;
  /** Follow-up date, YYYY-MM-DD or ''. */
  fup: string;
  notes: string;
  sites: CorpLeadSite[];
  contacts: CorpLeadContact[];
  /** Only a Qualified lead can be converted. */
  can_convert: boolean;
};

/** The form's choices: Dropdown Master lists, Geo Master states and Employee Master people. */
export type CorpLeadOptions = {
  sources: string[];
  industries: string[];
  incumbents: string[];
  packages: string[];
  camp_modes: string[];
  timelines: string[];
  departments: string[];
  roles: string[];
  site_statuses: string[];
  statuses: string[];
  states: string[];
  managers: string[];
};

/**
 * Corporate leads.
 * Server side: routes/mobile.php → Mobile\CorpLeadController.
 */
export const corpLeadsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, sort: '-score' | '-head' | 'name', filter: {source, status}}`; a page also carries `counts` (per source) and `stats`. */
    corpLeads: pagedList<CorpLead>(build, '/corp-leads', ['CorpLeads']),

    corpLeadOptions: build.query<CorpLeadOptions, void>({
      query: () => '/corp-leads/options',
      transformResponse: (response: ApiSuccess<CorpLeadOptions>) => response.data,
      keepUnusedDataFor: 3600,
    }),

    /** Adds a lead, or changes one when `id` is given. */
    saveCorpLead: build.mutation<ApiSuccess<CorpLead>, {id?: number; form: Record<string, any>}>({
      query: ({id, form}) =>
        id ? {url: `/corp-leads/${id}`, method: 'PUT', body: form} : {url: '/corp-leads', method: 'POST', body: form},
      invalidatesTags: ['CorpLeads'],
    }),

    /** Moves a Qualified lead to Opportunities; it then leaves this list. */
    convertCorpLead: build.mutation<ApiSuccess<null>, number>({
      query: id => ({url: `/corp-leads/${id}/convert`, method: 'POST'}),
      invalidatesTags: ['CorpLeads'],
    }),
  }),
});

export const {
  useCorpLeadsInfiniteQuery,
  useCorpLeadOptionsQuery,
  useSaveCorpLeadMutation,
  useConvertCorpLeadMutation,
} = corpLeadsApi;
