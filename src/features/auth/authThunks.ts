import {showSnack} from '../../components/ui/Toast';
import {lastPushToken} from '../../services/push';
import {loadSession} from '../../services/secureStore';
import type {AppThunk} from '../../store';
import {authApi} from './authApi';
import {sessionStarted, signedOut} from './authSlice';

/**
 * Runs once when the app opens. A saved session puts the person straight into
 * the app; the profile is then refreshed in the background, and if the server
 * says the session is over the app returns to the login screen by itself.
 */
export const restoreSession = (): AppThunk<Promise<void>> => async dispatch => {
  const session = await loadSession();
  if (!session) {
    dispatch(signedOut());
    return;
  }
  dispatch(sessionStarted(session));
  dispatch(authApi.endpoints.me.initiate(undefined, {forceRefetch: true}));
};

/**
 * Signs out at once. The login screen appears immediately; the server is told
 * in the background, so a slow or missing connection never keeps the person waiting.
 */
export const signOut = (): AppThunk => (dispatch, getState) => {
  const token = getState().auth.token;
  dispatch(signedOut());
  showSnack('You have been signed out.');
  if (token) {
    dispatch(authApi.endpoints.logout.initiate({token, deviceToken: lastPushToken() || undefined}));
  }
};
