import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';
import type {PickedFile} from '../../services/filePicker';

/** One brochure of the library. */
export type Brochure = {
  id: number;
  title: string;
  desc: string;
  cat: string;
  /** Bytes. */
  size: number;
  /** The name the PDF is handed over with. */
  fileName: string;
  /** yyyy-mm-dd */
  date: string;
  /** Who added it. */
  by: string;
  /** A file was attached (some old rows only have a title and a size). */
  has_file: boolean;
  can: {remove: boolean};
};

/** A person management may give upload access to. */
export type BrochureUploader = {code: string; name: string; designation: string; can_upload: boolean};

export type BrochureEmail = {id: number; to: string[]; cc: string[]; subject: string; message: string; copy_me: boolean};

/**
 * The brochure library.
 * Server side: routes/mobile.php → Mobile\BrochureController.
 */
export const brochuresApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /**
     * `{search, sort: 'new' | 'az' | 'big', filter: {category}}`. A page also carries `counts`
     * (per category), `options.categories` and `can` (upload, manage_access).
     */
    brochures: build.infiniteQuery<
      {
        rows: Brochure[];
        meta: {page: number; has_more: boolean; total: number};
        counts: Record<string, number>;
        categories: string[];
        can: {upload: boolean; manage_access: boolean};
      },
      {search?: string; sort?: string; category?: string},
      number
    >({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: lastPage => (lastPage.meta.has_more ? lastPage.meta.page + 1 : undefined),
      },
      query: ({queryArg, pageParam}) => ({
        url: '/brochures',
        params: {
          page: pageParam,
          per_page: 20,
          ...(queryArg.search ? {search: queryArg.search} : {}),
          ...(queryArg.sort ? {sort: queryArg.sort} : {}),
          ...(queryArg.category ? {'filter[category]': queryArg.category} : {}),
        },
      }),
      transformResponse: (response: any) => ({
        rows: response.data || [],
        meta: response.meta,
        counts: response.counts || {},
        categories: response.options?.categories || [],
        can: response.can || {upload: false, manage_access: false},
      }),
      providesTags: ['Brochures'],
    }),

    /** Sent as form data; a large PDF on a slow connection gets three minutes. */
    uploadBrochure: build.mutation<ApiSuccess<Brochure>, {title: string; desc: string; cat: string; file: PickedFile}>({
      query: ({title, desc, cat, file}) => {
        const form = new FormData();
        form.append('title', title);
        form.append('desc', desc);
        form.append('cat', cat);
        form.append('file', {uri: file.uri, name: file.name, type: file.type} as any);
        return {url: '/brochures', method: 'POST', body: form, timeout: 180000};
      },
      invalidatesTags: ['Brochures'],
    }),

    removeBrochure: build.mutation<ApiSuccess<null>, number>({
      query: id => ({url: `/brochures/${id}`, method: 'DELETE'}),
      invalidatesTags: ['Brochures'],
    }),

    /** A link that opens the PDF, good for 10 minutes. Asked for each time, never cached. */
    brochureLink: build.mutation<ApiSuccess<{url: string; name: string}>, number>({
      query: id => `/brochures/${id}/link`,
    }),

    /** Sends the PDF as an attachment from the server's mail account. */
    emailBrochure: build.mutation<ApiSuccess<null>, BrochureEmail>({
      query: ({id, ...body}) => ({url: `/brochures/${id}/email`, method: 'POST', body, timeout: 60000}),
    }),

    /** Management only: active people and whether each may upload. `{search}` */
    brochureUploaders: pagedList<BrochureUploader>(build, '/brochures/uploaders', ['BrochureUploaders']),

    setBrochureUploader: build.mutation<ApiSuccess<{code: string; can_upload: boolean}>, {code: string; allowed: boolean}>({
      query: ({code, allowed}) => ({url: `/brochures/uploaders/${encodeURIComponent(code)}`, method: 'PUT', body: {allowed}}),
      invalidatesTags: ['BrochureUploaders'],
    }),
  }),
});

export const {
  useBrochuresInfiniteQuery,
  useUploadBrochureMutation,
  useRemoveBrochureMutation,
  useBrochureLinkMutation,
  useEmailBrochureMutation,
  useBrochureUploadersInfiniteQuery,
  useSetBrochureUploaderMutation,
} = brochuresApi;
