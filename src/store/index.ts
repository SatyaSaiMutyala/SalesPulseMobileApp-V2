import {
  Action,
  combineReducers,
  configureStore,
  createListenerMiddleware,
  isAnyOf,
  ThunkAction,
} from '@reduxjs/toolkit';
import {baseApi} from '../api/baseApi';
import {authReducer, passwordChanged, passwordChangeRequired, sessionStarted, signedOut, userRefreshed} from '../features/auth/authSlice';
import {clearSession, saveSession} from '../services/secureStore';

/**
 * The Redux store.
 *
 *   auth → who is signed in (features/auth/authSlice.ts)
 *   api  → everything fetched from the server, cached by RTK Query (api/baseApi.ts)
 *
 * A new module adds its endpoints to `baseApi`; it needs a slice here only for
 * state that is not server data (for example the filters chosen on a list).
 */
const rootReducer = combineReducers({
  auth: authReducer,
  [baseApi.reducerPath]: baseApi.reducer,
});

export type RootState = ReturnType<typeof rootReducer>;

/** Keeps the phone's secure storage in step with the auth slice. */
const sessionListener = createListenerMiddleware();

sessionListener.startListening({
  matcher: isAnyOf(sessionStarted, userRefreshed, passwordChangeRequired, passwordChanged),
  effect: async (_action, api) => {
    const {token, expiresAt, user} = (api.getState() as RootState).auth;
    if (token && user) {
      await saveSession({token, expiresAt, user});
    }
  },
});

sessionListener.startListening({
  actionCreator: signedOut,
  effect: async (_action, api) => {
    await clearSession();
    // Drop everything fetched for the last person, so the next one never sees it.
    api.dispatch(baseApi.util.resetApiState());
  },
});

export const createAppStore = (preloadedState?: Partial<RootState>) =>
  configureStore({
    reducer: rootReducer,
    preloadedState: preloadedState as RootState | undefined,
    middleware: getDefaultMiddleware =>
      getDefaultMiddleware().prepend(sessionListener.middleware).concat(baseApi.middleware),
  });

export const store = createAppStore();

export type AppStore = ReturnType<typeof createAppStore>;
export type AppDispatch = AppStore['dispatch'];
export type AppThunk<Return = void> = ThunkAction<Return, RootState, unknown, Action>;
