import {
  BaseQueryFn,
  createApi,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import {showSnack} from '../components/ui/Toast';
import {API_BASE_URL, API_TIMEOUT_MS} from '../config/env';
import {signedOut} from '../features/auth/authSlice';
import type {ApiError, ApiSuccess} from './types';

/** Per-endpoint switches, set as `extraOptions` on an endpoint. */
export type ApiExtraOptions = {
  /** Do not show the snackbar when this call fails (background refreshes). */
  silent?: boolean;
  /** A 401 from this call must not sign the person out (the login call itself). */
  keepSession?: boolean;
};

type AuthSliceState = {auth: {token: string | null}};

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  prepareHeaders: (headers, {getState}) => {
    headers.set('Accept', 'application/json');
    const token = (getState() as AuthSliceState).auth.token;
    // An endpoint may already have set its own token (sign-out does).
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

/** Whatever went wrong, as one ApiError with a sentence that can be shown to the person. */
const toApiError = (error: FetchBaseQueryError): ApiError => {
  if (error.status === 'FETCH_ERROR') {
    return {status: 0, code: 'offline', message: 'No internet connection. Please check and try again.'};
  }
  if (error.status === 'TIMEOUT_ERROR') {
    return {status: 0, code: 'timeout', message: 'The server is taking too long. Please try again.'};
  }
  if (typeof error.status === 'number') {
    const body = error.data as Partial<ApiError> | undefined;
    if (body && typeof body.message === 'string' && body.message) {
      return {
        status: error.status,
        code: body.code || 'request_failed',
        message: body.message,
        errors: body.errors,
      };
    }
    return {
      status: error.status,
      code: error.status >= 500 ? 'server_error' : 'request_failed',
      message:
        error.status >= 500
          ? 'Something went wrong. Please try again.'
          : 'This request could not be completed.',
    };
  }
  // PARSING_ERROR / CUSTOM_ERROR: the answer was not what the app expects.
  const status = 'originalStatus' in error && typeof error.originalStatus === 'number' ? error.originalStatus : 0;
  return {status, code: 'server_error', message: 'Something went wrong. Please try again.'};
};

/** The server says this sign-in is no longer valid. */
const sessionEnded = (error: ApiError) =>
  error.code === 'unauthenticated' || error.code === 'account_inactive' || error.status === 401;

/**
 * The one door every API call goes through:
 *  - adds the token
 *  - returns the server's `{message, data, meta}` on success
 *  - turns every failure into an ApiError and shows its message in the snackbar
 *    (an endpoint marked `silent` stays quiet)
 *  - signs the person out when the server says the session is over
 */
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, ApiError, ApiExtraOptions> = async (
  args,
  api,
  extraOptions = {},
) => {
  const result = await rawBaseQuery(args, api, extraOptions);

  if (result.error) {
    const error = toApiError(result.error);
    const hadSession = !!(api.getState() as AuthSliceState).auth.token;

    if (sessionEnded(error) && !extraOptions.keepSession) {
      // Several calls can fail together; sign out and say so only once.
      if (hadSession) {
        api.dispatch(signedOut());
        showSnack(error.message, 'error');
      }
    } else if (!extraOptions.silent) {
      showSnack(error.message, 'error');
    }
    return {error};
  }

  // Keep everything the server sent (lists add `counts` and `stats` beside `data`).
  const body = {...((result.data || {}) as ApiSuccess<unknown> & {success?: boolean})};
  delete body.success;
  return {data: {...body, message: body.message ?? '', data: body.data ?? null}};
};

/**
 * The app's single RTK Query API. Each module adds its endpoints with
 * `baseApi.injectEndpoints(...)` from its own file (see features/auth/authApi.ts).
 */
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery,
  // Add a tag here when a module needs "refresh this list after that save".
  tagTypes: ['Me', 'Dropdowns', 'Geo', 'Leads', 'Lead', 'Contacts', 'Quotes', 'Quote', 'TourPlans', 'Dcr', 'Expenses', 'Team', 'Camps', 'Camp', 'TestRequests', 'PartnerRequests', 'CorpLeads', 'AccountFigures', 'Proposals', 'ProposalTemplates', 'Brochures', 'BrochureUploaders', 'Notifications', 'Broadcasts', 'BroadcastThreads', 'Chat', 'Dos'],
  // Keep data for a minute after the last screen using it closes, so going back is instant.
  keepUnusedDataFor: 60,
  // Coming back to a screen shows what is cached at once and refreshes it if older than 30s.
  refetchOnMountOrArgChange: 30,
  endpoints: () => ({}),
});
