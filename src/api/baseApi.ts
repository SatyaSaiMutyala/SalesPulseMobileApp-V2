import {
  BaseQueryFn,
  createApi,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import {showSnack} from '../components/ui/Toast';
import {API_BASE_URL, API_TIMEOUT_MS} from '../config/env';
import {passwordChangeRequired, signedOut} from '../features/auth/authSlice';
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

/** Shown when the phone itself has no internet. */
export const OFFLINE_MESSAGE = 'No internet connection. Please check your mobile data or Wi-Fi and try again.';
/** Shown when the internet works but the Sales Pulse server does not answer. */
export const SERVER_UNREACHABLE_MESSAGE =
  'Cannot reach the Sales Pulse server right now. Your internet is working. Please try again in a few minutes.';
/** Shown when the server is there but down for a moment (502 / 503 / 504 from the web server). */
export const SERVER_DOWN_MESSAGE = 'The Sales Pulse server is down for a moment. Please try again in a few minutes.';

/**
 * Public addresses that answer quickly whenever the phone has internet. Only a bare request is sent
 * (nothing about the person or the app), and only after a call to our own server has failed.
 */
const INTERNET_CHECKS = ['https://clients3.google.com/generate_204', 'https://www.cloudflare.com/cdn-cgi/trace'];
const CHECK_TIMEOUT_MS = 4000;
/** Several calls fail together when the server is down: one check answers all of them. */
const CHECK_REUSE_MS = 5000;
let lastCheck: {at: number; online: Promise<boolean>} | null = null;

/** Whether the phone can reach the internet at all. */
export function internetWorks(): Promise<boolean> {
  if (lastCheck && Date.now() - lastCheck.at < CHECK_REUSE_MS) {
    return lastCheck.online;
  }
  const one = (url: string) =>
    new Promise<boolean>(resolve => {
      const timer = setTimeout(() => resolve(false), CHECK_TIMEOUT_MS);
      fetch(url, {method: 'GET', headers: {'Cache-Control': 'no-cache'}})
        .then(
          () => resolve(true),
          () => resolve(false),
        )
        .finally(() => clearTimeout(timer));
    });
  // Online when any one of them answers.
  const online = new Promise<boolean>(resolve => {
    let left = INTERNET_CHECKS.length;
    INTERNET_CHECKS.forEach(url =>
      one(url).then(ok => {
        left -= 1;
        if (ok) {
          resolve(true);
        } else if (left === 0) {
          resolve(false);
        }
      }),
    );
  });
  lastCheck = {at: Date.now(), online};
  return online;
}

/** For tests: forget the last internet check. */
export const resetInternetCheck = () => {
  lastCheck = null;
};

const isServerDown = (status: number) => status === 502 || status === 503 || status === 504;

/** Whatever went wrong, as one ApiError with a sentence that can be shown to the person. */
const toApiError = async (error: FetchBaseQueryError): Promise<ApiError> => {
  if (error.status === 'FETCH_ERROR') {
    // The request never got an answer: either the phone is offline, or our server is not reachable.
    return (await internetWorks())
      ? {status: 0, code: 'server_unreachable', message: SERVER_UNREACHABLE_MESSAGE}
      : {status: 0, code: 'offline', message: OFFLINE_MESSAGE};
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
    if (isServerDown(error.status)) {
      return {status: error.status, code: 'server_down', message: SERVER_DOWN_MESSAGE};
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
  // PARSING_ERROR / CUSTOM_ERROR: the answer was not what the app expects (an HTML error page).
  const status = 'originalStatus' in error && typeof error.originalStatus === 'number' ? error.originalStatus : 0;
  if (isServerDown(status)) {
    return {status, code: 'server_down', message: SERVER_DOWN_MESSAGE};
  }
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
 *  - shows the change-password popup when the server says the password must be changed first
 */
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, ApiError, ApiExtraOptions> = async (
  args,
  api,
  extraOptions = {},
) => {
  const result = await rawBaseQuery(args, api, extraOptions);

  if (result.error) {
    const error = await toApiError(result.error);
    const hadSession = !!(api.getState() as AuthSliceState).auth.token;

    if (error.code === 'password_change_required') {
      // Management set or reset the password: the change-password popup takes over (it says why).
      if (hadSession) {
        api.dispatch(passwordChangeRequired());
      }
    } else if (sessionEnded(error) && !extraOptions.keepSession) {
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
  tagTypes: ['Me', 'Dropdowns', 'Geo', 'Leads', 'Lead', 'Contacts', 'Quotes', 'Quote', 'TourPlans', 'Dcr', 'Expenses', 'Team', 'Camps', 'Camp', 'TestRequests', 'PartnerRequests', 'CorpLeads', 'AccountFigures', 'Proposals', 'ProposalTemplates', 'Brochures', 'BrochureUploaders', 'Notifications', 'Broadcasts', 'BroadcastThreads', 'Chat', 'Dos', 'Credit'],
  // Keep data for a minute after the last screen using it closes, so going back is instant.
  keepUnusedDataFor: 60,
  // Coming back to a screen shows what is cached at once and refreshes it if older than 30s.
  refetchOnMountOrArgChange: 30,
  endpoints: () => ({}),
});
