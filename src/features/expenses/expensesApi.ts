import {baseApi} from '../../api/baseApi';
import type {ApiSuccess, PageMeta} from '../../api/types';
import {listQuery} from '../../api/types';

/** One call of a filed day (the detail sheet). Times are minutes since midnight. */
export type ExpenseCall = {
  biz: string;
  from: string;
  to: string;
  addr: string;
  doctor: string;
  /** Planned time; null when none was set. */
  pl: number | null;
  /** Check-in time; null when the call was recorded without one. */
  inn: number | null;
};

/** A day with calls filed. */
export type ExpenseDay = {
  /** YYYY-MM-DD */
  date: string;
  /** Day of the month. */
  d: number;
  /** Day of the week, 0 = Sunday. */
  dow: number;
  /** Headquarters day (otherwise Ex-HQ). */
  hq: boolean;
  calls: number;
  /** Allowance earned that day, in rupees. */
  earn: number;
  /** Each call of the day: only on the person's detail. */
  list?: ExpenseCall[];
};

/** One person's month. */
export type ExpenseRow = {
  name: string;
  code: string;
  des: string;
  /** Days filed, and how many of them earned an allowance. */
  days: number;
  paid: number;
  hq: number;
  ex: number;
  calls: number;
  avg: number;
  /** Days with 8 or more calls. */
  full: number;
  earned: number;
  hold: boolean;
  /** Pending | On hold | Paid (Paid is set by finance). */
  status: string;
  paidOn: string | null;
  dd: ExpenseDay[];
};

export type ExpenseTotals = {
  employees: number;
  days: number;
  paid_days: number;
  calls: number;
  avg: number;
  full: number;
  earned: number;
  held: number;
  held_amount: number;
  paid: number;
};

export type ExpensePolicy = {
  code: string;
  daily_rate: number;
  full_day_calls: number;
  slabs: {range: string; from: number; share: number; rule: string}[];
};

export type ExpenseMonth = {
  rows: ExpenseRow[];
  meta: PageMeta;
  totals: ExpenseTotals;
  month: string;
  /** The months that can be asked for, newest first. */
  months: {key: string; label: string}[];
  policy: ExpensePolicy;
  /** Only management can hold a payment. */
  can: {hold: boolean};
};

/**
 * Expenses: the field allowance earned from daily calls. Worked out on the server from the DCRs.
 * Server side: routes/mobile.php → Mobile\ExpenseController.
 */
export const expensesApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{month: 'YYYY-MM', employee?, search?}` — a month has few people, so it comes in one page. */
    expenses: build.query<ExpenseMonth, {month?: string; employee?: string; search?: string}>({
      query: ({month, employee, search}) => ({
        url: '/expenses',
        params: {...(month ? {month} : {}), ...listQuery({per_page: 100, search, filter: {employee}})},
      }),
      transformResponse: (response: ApiSuccess<ExpenseRow[]> & Omit<ExpenseMonth, 'rows' | 'meta'>) => ({
        rows: response.data || [],
        meta: response.meta as PageMeta,
        totals: response.totals,
        month: response.month,
        months: response.months || [],
        policy: response.policy,
        can: response.can,
      }),
      providesTags: ['Expenses'],
    }),

    /** One person's month with every call of every day. */
    expensePerson: build.query<ExpenseRow, {month: string; employee: string}>({
      query: params => ({url: '/expenses/person', params}),
      transformResponse: (response: ApiSuccess<ExpenseRow>) => response.data,
      providesTags: ['Expenses'],
    }),

    /** Management: hold or release a month's payment, for one person or for everyone. */
    holdExpense: build.mutation<ApiSuccess<{hold: boolean; employees: number}>, {month: string; hold: boolean; employee?: string; all?: boolean}>({
      query: body => ({url: '/expenses/hold', method: 'PUT', body}),
      invalidatesTags: ['Expenses'],
    }),
  }),
});

export const {useExpensesQuery, useExpensePersonQuery, useHoldExpenseMutation} = expensesApi;
