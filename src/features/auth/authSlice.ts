import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {AuthUser} from './types';

/**
 * Who is signed in.
 *
 *  booting   → the app has just opened and is reading the saved session
 *  signedOut → show the login screen
 *  signedIn  → show the app
 */
export type AuthStatus = 'booting' | 'signedOut' | 'signedIn';

export type AuthState = {
  status: AuthStatus;
  token: string | null;
  expiresAt: string | null;
  user: AuthUser | null;
};

const initialState: AuthState = {
  status: 'booting',
  token: null,
  expiresAt: null,
  user: null,
};

type Session = {token: string; expiresAt: string | null; user: AuthUser};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** A sign-in just succeeded, or a saved session was read at start-up. */
    sessionStarted(state, action: PayloadAction<Session>) {
      state.status = 'signedIn';
      state.token = action.payload.token;
      state.expiresAt = action.payload.expiresAt;
      state.user = action.payload.user;
    },
    /** The server sent a fresher copy of the profile. */
    userRefreshed(state, action: PayloadAction<AuthUser>) {
      if (state.status === 'signedIn') {
        state.user = action.payload;
      }
    },
    /** The server says the password must be changed first (a 403 `password_change_required`). */
    passwordChangeRequired(state) {
      if (state.user) {
        state.user.must_change_password = true;
      }
    },
    /** The person set their own password. */
    passwordChanged(state) {
      if (state.user) {
        state.user.must_change_password = false;
      }
    },
    /** Signed out by the person, by the server, or because nothing was saved. */
    signedOut(state) {
      state.status = 'signedOut';
      state.token = null;
      state.expiresAt = null;
      state.user = null;
    },
  },
  selectors: {
    selectAuthStatus: state => state.status,
    selectToken: state => state.token,
    selectUser: state => state.user,
    selectIsManagement: state => !!state.user?.is_management,
    selectMustChangePassword: state => !!state.user?.must_change_password,
  },
});

export const {sessionStarted, userRefreshed, passwordChangeRequired, passwordChanged, signedOut} = authSlice.actions;
export const {selectAuthStatus, selectToken, selectUser, selectIsManagement, selectMustChangePassword} = authSlice.selectors;
export const authReducer = authSlice.reducer;
export default authSlice;
