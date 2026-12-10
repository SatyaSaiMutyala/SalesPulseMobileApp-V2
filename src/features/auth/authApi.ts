import {baseApi} from '../../api/baseApi';
import type {ApiSuccess} from '../../api/types';
import {passwordChanged, sessionStarted, userRefreshed} from './authSlice';
import type {AuthUser, ChangePasswordRequest, LoginRequest, LoginResult} from './types';

/** Sign-in endpoints. Server side: routes/mobile.php → Mobile\AuthController. */
export const authApi = baseApi.injectEndpoints({
  endpoints: build => ({
    login: build.mutation<ApiSuccess<LoginResult>, LoginRequest>({
      query: body => ({url: '/auth/login', method: 'POST', body}),
      // A wrong password is a 401 too; it must not be treated as "session ended".
      extraOptions: {keepSession: true},
      async onQueryStarted(_arg, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(
            sessionStarted({
              token: data.data.token,
              expiresAt: data.data.expires_at,
              user: data.data.user,
            }),
          );
        } catch {
          // The snackbar has already said why.
        }
      },
    }),

    /** Refreshes the stored profile. Runs quietly when the app opens. */
    me: build.query<AuthUser, void>({
      query: () => '/auth/me',
      transformResponse: (response: ApiSuccess<{user: AuthUser}>) => response.data.user,
      providesTags: ['Me'],
      extraOptions: {silent: true},
      async onQueryStarted(_arg, {dispatch, queryFulfilled}) {
        try {
          const {data} = await queryFulfilled;
          dispatch(userRefreshed(data));
        } catch {
          // Offline or signed out: the saved profile stays as it is.
        }
      },
    }),

    /**
     * Tells the server to forget this phone's sign-in token (passed in, see signOut()) and, when
     * the phone was registered for pushes, its push token, so it stops getting this person's pushes.
     */
    logout: build.mutation<ApiSuccess<null>, {token: string; deviceToken?: string}>({
      query: ({token, deviceToken}) => ({
        url: '/auth/logout',
        method: 'POST',
        headers: {Authorization: `Bearer ${token}`},
        body: deviceToken ? {device_token: deviceToken} : undefined,
      }),
      extraOptions: {silent: true, keepSession: true},
    }),

    logoutAll: build.mutation<ApiSuccess<null>, void>({
      query: () => ({url: '/auth/logout-all', method: 'POST'}),
    }),

    changePassword: build.mutation<ApiSuccess<null>, ChangePasswordRequest>({
      query: body => ({url: '/auth/change-password', method: 'POST', body}),
      async onQueryStarted(_arg, {dispatch, getState, queryFulfilled}) {
        try {
          await queryFulfilled;
          const forced = !!(getState() as unknown as {auth: {user: AuthUser | null}}).auth.user?.must_change_password;
          dispatch(passwordChanged());
          if (forced) {
            // A forced change is done: drop what was refused while it was pending, then the app opens fresh.
            dispatch(baseApi.util.resetApiState());
          }
        } catch {
          // The snackbar has already said why.
        }
      },
    }),
  }),
});

export const {
  useLoginMutation,
  useMeQuery,
  useLogoutAllMutation,
  useChangePasswordMutation,
} = authApi;
