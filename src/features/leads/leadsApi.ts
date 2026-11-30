import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';
import {listQuery} from '../../api/types';
import type {GeoPin} from '../masters/types';
import {todayISO} from '../../utils/dates';
import type {PickedFile} from '../../services/filePicker';
import type {Lead, LeadAttention, LeadOptions, UpdateLeadArgs} from './types';

/**
 * How many saves are still on their way for each lead. While one is, the
 * screen keeps showing what the person just did instead of an older answer.
 */
const savesInFlight: Record<string, number> = {};

/**
 * Pipeline & Accounts.
 * Server side: routes/mobile.php → Mobile\LeadController.
 */
export const leadsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /**
     * The lead list: `{search, sort, filter: {stage, type, state, owner, health, corp}}`.
     * Each page also carries `counts` (per stage) and `stats` (figures for the list).
     */
    leads: pagedList<Lead>(build, '/leads', ['Leads']),

    /** What needs a look across every stage. */
    leadAttention: build.query<LeadAttention, {corp?: boolean; dormant_days?: number} | void>({
      query: arg => ({url: '/leads/attention', params: listQuery({filter: arg || {}})}),
      transformResponse: (response: ApiSuccess<LeadAttention>) => response.data,
      providesTags: ['Leads'],
    }),

    /** Choices for the filters and the new-lead form. Changes rarely. */
    leadOptions: build.query<LeadOptions, void>({
      query: () => '/leads/options',
      transformResponse: (response: ApiSuccess<LeadOptions>) => response.data,
      keepUnusedDataFor: 600,
    }),

    /** One lead, complete. */
    lead: build.query<Lead, string>({
      query: id => `/leads/${encodeURIComponent(id)}`,
      transformResponse: (response: ApiSuccess<Lead>) => response.data,
      providesTags: (_result, _error, id) => [{type: 'Lead', id}],
    }),

    createLead: build.mutation<ApiSuccess<Lead>, Record<string, any>>({
      query: body => ({url: '/leads', method: 'POST', body}),
      invalidatesTags: ['Leads'],
      async onQueryStarted(_arg, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          // The new lead is already known: opening it needs no second request.
          dispatch(leadsApi.util.upsertQueryData('lead', data.data.id, data.data));
        } catch {
          // The snackbar has already said why.
        }
      },
    }),

    /**
     * Every change to a lead. The screen shows the change at once; if the
     * server refuses it, the screen goes back and the snackbar says why.
     */
    updateLead: build.mutation<ApiSuccess<Lead>, UpdateLeadArgs>({
      query: ({id, patch, log}) => ({
        url: `/leads/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body: {patch, log},
      }),
      async onQueryStarted({id, patch, log}, {dispatch, queryFulfilled}) {
        savesInFlight[id] = (savesInFlight[id] || 0) + 1;
        const optimistic = dispatch(
          leadsApi.util.updateQueryData('lead', id, draft => {
            Object.assign(draft, patch);
            if (log) {
              draft.log = [...(draft.log || []), [log, todayISO()]];
            }
          }),
        );
        try {
          const {data} = await queryFulfilled;
          savesInFlight[id] -= 1;
          if (!savesInFlight[id]) {
            // The server's copy is the truth (dates, client code, signatures).
            dispatch(leadsApi.util.upsertQueryData('lead', id, data.data));
            // Lists and counts are refreshed the next time they are looked at.
            dispatch(leadsApi.util.invalidateTags(['Leads']));
          }
        } catch {
          savesInFlight[id] -= 1;
          optimistic.undo();
          if (!savesInFlight[id]) {
            dispatch(leadsApi.util.invalidateTags([{type: 'Lead', id}]));
          }
        }
      },
    }),

    /**
     * Attaches a real file to one of the lead's contract documents (ce, pan, id, gst, chq, oth).
     * Sent as form data; a large photo on a slow connection gets two minutes instead of 15 seconds.
     */
    uploadLeadDocument: build.mutation<ApiSuccess<{docs: Record<string, any>}>, {id: string; key: string; file: PickedFile}>({
      query: ({id, key, file}) => {
        const form = new FormData();
        form.append('key', key);
        form.append('file', {uri: file.uri, name: file.name, type: file.type} as any);
        return {url: `/leads/${encodeURIComponent(id)}/documents`, method: 'POST', body: form, timeout: 120000};
      },
      invalidatesTags: (_result, _error, {id}) => [{type: 'Lead', id}, 'Leads'],
      async onQueryStarted({id}, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          // Show the new file at once; the lead itself is fetched again in the background.
          dispatch(leadsApi.util.updateQueryData('lead', id, draft => void (draft.docs = data.data.docs)));
        } catch {
          // The snackbar has already said why.
        }
      },
    }),

    removeLeadDocument: build.mutation<ApiSuccess<{docs: Record<string, any>}>, {id: string; key: string}>({
      query: ({id, key}) => ({url: `/leads/${encodeURIComponent(id)}/documents/${key}`, method: 'DELETE'}),
      invalidatesTags: (_result, _error, {id}) => [{type: 'Lead', id}, 'Leads'],
      async onQueryStarted({id}, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(leadsApi.util.updateQueryData('lead', id, draft => void (draft.docs = data.data.docs)));
        } catch {
          // The snackbar has already said why.
        }
      },
    }),

    /**
     * A step of the contract's e-signature, run by the server (management only):
     *   send       Contract Verification: emails the client their signing link; the lead then moves to Client Approval
     *   resend     Client Approval: emails the client's link again
     *   tdpl-send  TDPL Approval: emails TDPL's authorised signatory their link
     * The answer is the lead as it now stands. A refusal (no client email, not signed off, mail not
     * accepted) comes back as an error whose message says why; nothing has moved then.
     */
    leadContract: build.mutation<ApiSuccess<Lead>, {id: string; step: 'send' | 'resend' | 'tdpl-send'}>({
      query: ({id, step}) => ({url: `/leads/${encodeURIComponent(id)}/contract/${step}`, method: 'POST', timeout: 60000}),
      // The screen shows the reason under the button, so the red snackbar stays quiet.
      extraOptions: {silent: true},
      invalidatesTags: (_result, _error, {id}) => [{type: 'Lead', id}, 'Leads'],
      async onQueryStarted({id}, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(leadsApi.util.updateQueryData('lead', id, () => data.data));
        } catch {
          // Shown by the screen.
        }
      },
    }),

    /** A link that opens the file, good for 10 minutes. Asked for each time, never cached. */
    leadDocumentLink: build.mutation<ApiSuccess<{url: string; name: string}>, {id: string; key: string}>({
      query: ({id, key}) => `/leads/${encodeURIComponent(id)}/documents/${key}/link`,
    }),

    /**
     * Where one PIN code sits, one row per locality: the Geo Master's answer, or India Post's
     * when the master does not hold the PIN yet. No rows = not a known PIN code.
     */
    pinLookup: build.query<GeoPin[], string>({
      query: pin => `/masters/geo/pin/${encodeURIComponent(pin)}`,
      transformResponse: (response: ApiSuccess<GeoPin[]>) => response.data || [],
      keepUnusedDataFor: 3600,
      extraOptions: {silent: true},
    }),
  }),
});

export const {
  useLeadsInfiniteQuery,
  useLeadAttentionQuery,
  useLeadOptionsQuery,
  useLeadQuery,
  useCreateLeadMutation,
  useUpdateLeadMutation,
  useLeadContractMutation,
  usePinLookupQuery,
  useUploadLeadDocumentMutation,
  useRemoveLeadDocumentMutation,
  useLeadDocumentLinkMutation,
} = leadsApi;
