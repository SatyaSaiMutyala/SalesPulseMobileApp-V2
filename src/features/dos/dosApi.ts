import {baseApi} from '../../api/baseApi';

export type DosType = 'Test' | 'Profile' | 'Package';

/** One entry of the directory of services. */
export type DosItem = {
  /** Test number. */
  code: string;
  name: string;
  type: DosType;
  department: string;
  method: string;
  sample_type: string;
  /** The report TAT as eDOS writes it ("Next day, by 9 PM"); '' when it has none. */
  tat: string;
  /** The same in days (0 = same day); null when it cannot be read. */
  tat_days: number | null;
  mrp: number | null;
  l2l: number | null;
  /** The labs that process it. */
  labs: string[];
  // Only with a lab chosen:
  /** The chosen lab processes it itself (LP DOS); false = it is sent out (outhouse). */
  local?: boolean;
  /** Name of the lab an outhouse test is sent to; null when eDOS names none. */
  sent_to?: string | null;
  /** Days outhouse adds to the TAT at the chosen lab. */
  extra_days?: number;
};

export type DosLab = {code: string; name: string; count: number};

export type DosPage = {
  rows: DosItem[];
  meta: {page: number; has_more: boolean; total: number};
  /** The whole DOS, whatever is being searched. */
  counts: {all: number; test: number; profile: number; package: number};
  /** The lab the rows are for, with how much of the DOS it processes and sends out. */
  lab: {code: string; name: string; lp: number; outhouse: number} | null;
  /** `lab` is the signed-in person's own lab location: no other can be chosen. */
  lab_fixed: boolean;
  /** How many of the rows found are LP DOS and outhouse (with a lab chosen). */
  matched: {lp: number; outhouse: number} | null;
  labs: DosLab[];
  /** "edos", or "price_list" when eDOS has never been reachable. */
  source: string;
  fetched_at: string | null;
};

export type DosQuery = {
  search?: string;
  type?: DosType;
  lab?: string;
  place?: 'lp' | 'outhouse';
};

/**
 * DOS: the directory of services, read from eDOS by the server.
 * Server side: routes/mobile.php → Mobile\DosController.
 */
export const dosApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** Search, type, lab and place are applied on the server, over the whole DOS. */
    dos: build.infiniteQuery<DosPage, DosQuery, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: lastPage =>
          lastPage.meta.has_more ? lastPage.meta.page + 1 : undefined,
      },
      query: ({queryArg, pageParam}) => ({
        url: '/dos',
        params: {
          page: pageParam,
          per_page: 30,
          ...(queryArg.search ? {search: queryArg.search} : {}),
          ...(queryArg.type ? {'filter[type]': queryArg.type} : {}),
          ...(queryArg.lab ? {'filter[lab]': queryArg.lab} : {}),
          // Sent without a lab too: the server may have fixed the lab to the person's own.
          ...(queryArg.place ? {'filter[place]': queryArg.place} : {}),
        },
      }),
      transformResponse: (response: any): DosPage => ({
        rows: response.data || [],
        meta: response.meta,
        counts: response.counts || {all: 0, test: 0, profile: 0, package: 0},
        lab: response.lab || null,
        lab_fixed: !!response.lab_fixed,
        matched: response.matched || null,
        labs: response.labs || [],
        source: response.source || '',
        fetched_at: response.fetched_at || null,
      }),
      providesTags: ['Dos'],
    }),

    /**
     * A link to download the DOS as a PDF (TrustLab logo on top): 15 minutes. Location based on
     * the server: a person with a lab location of their own always gets that lab; others send the lab chosen
     * (management may leave it out for the whole DOS).
     */
    dosDownload: build.mutation<DosDownload, {lab?: string}>({
      query: body => ({url: '/dos/download', method: 'POST', body}),
      transformResponse: (response: {data: DosDownload}) => response.data,
    }),

    /** Pull to refresh: the server asks eDOS again, then every list is loaded afresh. */
    refreshDos: build.mutation<void, void>({
      query: () => ({url: '/dos', params: {refresh: 1, per_page: 1}}),
      invalidatesTags: ['Dos'],
    }),
  }),
});

export type DosDownload = {
  url: string;
  lab: {code: string; name: string} | null;
  file: string;
  entries: number;
  expires_at: string;
};

export const {useDosInfiniteQuery, useRefreshDosMutation, useDosDownloadMutation} = dosApi;
