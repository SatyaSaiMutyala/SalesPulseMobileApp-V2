import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ListArgs} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';
import {listQuery} from '../../api/types';

/** One planned call: a business from the pipeline (`accountId`) or a place typed in. */
export type TourCall = {
  no: number;
  name: string;
  accountId: number | null;
};

/** A tour plan: one person, one day, up to 10 calls. */
export type TourPlan = {
  id: number;
  /** YYYY-MM-DD */
  date: string | null;
  /** Employee code; some people have none. */
  code: string | null;
  emp: string;
  calls: TourCall[];
  /** Calls planned. Old plans can count more calls than they name. */
  total: number;
  /** Travel allowance in rupees; null = N/A. */
  ta: number | null;
  /** Published to the Daily Call Report. */
  pub: boolean;
  pubAt: string | null;
  /** What the signed-in person may do with this plan (decided by the server). */
  can: {edit: boolean; delete: boolean; publish: boolean; reopen: boolean};
};

/** The tiles above the list. They follow the search, the employee and the dates. */
export type TourStats = {
  plans: number;
  unpublished: number;
  calls: number;
  employees: number;
  attention: number;
  attention_unpublished: number;
};

/** Someone the signed-in person may plan for (themselves first). */
export type TourPerson = {code: string | null; name: string; role: string};

/** A business a call can be planned at. */
export type TourCustomer = {id: number; lead: string; name: string; is_account: boolean; place: string};

export type TourPlanInput = {
  date: string;
  code?: string | null;
  emp?: string;
  ta: number | null;
  calls: {name: string; accountId: number | null}[];
};

/**
 * Tour plan.
 * Server side: routes/mobile.php → Mobile\TourPlanController.
 */
export const tourApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, filter: {employee, from, to, published, attention}}` */
    tourPlans: pagedList<TourPlan>(build, '/tour-plans', ['TourPlans']),

    tourPeople: build.query<TourPerson[], void>({
      query: () => '/tour-plans/people',
      transformResponse: (response: ApiSuccess<TourPerson[]>) => response.data || [],
      keepUnusedDataFor: 600,
    }),

    /** The first few businesses matching what is being typed in a call box. */
    tourCustomers: build.query<TourCustomer[], string>({
      query: search => ({url: '/tour-plans/customers', params: listQuery({search, per_page: 6})}),
      transformResponse: (response: ApiSuccess<TourCustomer[]>) => response.data || [],
      providesTags: ['Leads'],
    }),

    createTourPlan: build.mutation<ApiSuccess<TourPlan>, TourPlanInput>({
      query: body => ({url: '/tour-plans', method: 'POST', body}),
      invalidatesTags: ['TourPlans'],
    }),

    updateTourPlan: build.mutation<ApiSuccess<TourPlan>, {id: number; plan: TourPlanInput}>({
      query: ({id, plan}) => ({url: `/tour-plans/${id}`, method: 'PUT', body: plan}),
      invalidatesTags: ['TourPlans'],
    }),

    deleteTourPlan: build.mutation<ApiSuccess<null>, number>({
      query: id => ({url: `/tour-plans/${id}`, method: 'DELETE'}),
      invalidatesTags: ['TourPlans'],
    }),

    /** Publishes the unpublished plans of a view: pass the list's own search and filters. */
    publishTourPlans: build.mutation<ApiSuccess<{published: number; ids: number[]}>, ListArgs>({
      query: view => ({url: '/tour-plans/publish', method: 'POST', params: listQuery(view)}),
      invalidatesTags: ['TourPlans'],
    }),

    /** Management only: a published plan becomes a draft again. */
    reopenTourPlan: build.mutation<ApiSuccess<TourPlan>, number>({
      query: id => ({url: `/tour-plans/${id}/reopen`, method: 'POST'}),
      invalidatesTags: ['TourPlans'],
    }),
  }),
});

export const {
  useTourPlansInfiniteQuery,
  useTourPeopleQuery,
  useTourCustomersQuery,
  useCreateTourPlanMutation,
  useUpdateTourPlanMutation,
  useDeleteTourPlanMutation,
  usePublishTourPlansMutation,
  useReopenTourPlanMutation,
} = tourApi;
