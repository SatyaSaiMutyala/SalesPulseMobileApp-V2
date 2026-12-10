/**
 * Sign-in, end to end inside the app: the Redux store, the API layer, secure
 * storage and the screens, with only the network replaced.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import App from '../src/App';
import {resetInternetCheck} from '../src/api/baseApi';
import {authApi} from '../src/features/auth/authApi';
import {signOut} from '../src/features/auth/authThunks';
import {createAppStore} from '../src/store';
import {screenText} from './helpers/text';

const USER = {
  id: 7,
  name: 'Gururaja P Devadiga',
  short: 'Gururaja P',
  initials: 'GP',
  email: 'guru@example.test',
  employee_code: 'TLE0388',
  designation: 'Territory Growth Manager',
  designation_short: 'TGM',
  role: 'sales',
  is_management: false,
  employee_id: 12,
  phone: '9876543210',
};

type Call = {url: string; method: string; auth: string | null; body: any};
let calls: Call[] = [];
/** Path → [status, body]. Set per test. */
let routes: Record<string, [number, any]> = {};

const json = (status: number, body: any) =>
  new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}});

beforeEach(async () => {
  resetInternetCheck();
  calls = [];
  routes = {};
  await Keychain.resetGenericPassword();
  (globalThis as any).fetch = jest.fn(async (input: any, init?: any) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const path = new URL(request.url).pathname.replace('/api/mobile/v1', '');
    const text = request.method === 'GET' ? '' : await request.text();
    calls.push({
      url: path,
      method: request.method,
      auth: request.headers.get('Authorization'),
      body: text ? JSON.parse(text) : null,
    });
    const answer = routes[path];
    if (!answer) {
      throw new TypeError('Network request failed');
    }
    return json(answer[0], answer[1]);
  });
});

const settle = (ms = 50) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

async function mount() {
  const store = createAppStore();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App store={store} />);
  });
  await settle(300);
  return {store, tree, text: () => screenText(tree)};
}

const unmount = (tree: ReactTestRenderer.ReactTestRenderer) =>
  ReactTestRenderer.act(async () => {
    tree.unmount();
  });

const saveSession = () =>
  Keychain.setGenericPassword(
    'session',
    JSON.stringify({token: '5|saved-token', expiresAt: null, user: USER}),
  );

const field = (tree: ReactTestRenderer.ReactTestRenderer, label: string) =>
  tree.root.find(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === label);

async function typeAndSignIn(tree: ReactTestRenderer.ReactTestRenderer, email: string, password: string) {
  await ReactTestRenderer.act(async () => {
    field(tree, 'Email or user ID').props.onChangeText(email);
    field(tree, 'Password').props.onChangeText(password);
  });
  await ReactTestRenderer.act(async () => {
    field(tree, 'Password').props.onSubmitEditing();
  });
  await settle(300);
}

test('with nothing saved the app opens on the login screen', async () => {
  const {store, tree, text} = await mount();
  expect(store.getState().auth.status).toBe('signedOut');
  expect(text()).toContain('Welcome back');
  expect(text()).not.toContain('"Pipeline"');
  expect(calls).toHaveLength(0);
  await unmount(tree);
});

test('a saved session opens straight into the app and refreshes the profile quietly', async () => {
  await saveSession();
  routes['/auth/me'] = [200, {success: true, message: 'Profile loaded.', data: {user: {...USER, designation: 'Area Manager'}}}];

  const {store, tree, text} = await mount();
  expect(store.getState().auth.status).toBe('signedIn');
  expect(text()).toContain('Hello, Gururaja');
  for (const label of ['Home', 'Pipeline', 'Field', 'Requests', 'More']) {
    expect(text()).toContain(`"${label}"`);
  }
  expect(calls.filter(call => call.url.startsWith('/auth'))).toEqual([
    {url: '/auth/me', method: 'GET', auth: 'Bearer 5|saved-token', body: null},
  ]);
  // The fresher profile from the server replaced the saved one, on screen and in storage.
  expect(store.getState().auth.user?.designation).toBe('Area Manager');
  const stored: any = await Keychain.getGenericPassword();
  expect(JSON.parse(stored.password).user.designation).toBe('Area Manager');
  await unmount(tree);
});

test('a saved session still opens the app when the phone is offline', async () => {
  await saveSession();
  const {store, tree, text} = await mount();
  expect(store.getState().auth.status).toBe('signedIn');
  expect(text()).toContain('Hello, Gururaja');
  expect(text()).not.toContain('No internet connection');
  await unmount(tree);
});

test('a saved session the server no longer accepts returns to login with the reason', async () => {
  await saveSession();
  routes['/auth/me'] = [401, {success: false, message: 'Your session has expired. Please sign in again.', code: 'unauthenticated'}];

  const {store, tree, text} = await mount();
  expect(store.getState().auth.status).toBe('signedOut');
  expect(text()).toContain('Welcome back');
  expect(text()).toContain('Your session has expired. Please sign in again.');
  expect(await Keychain.getGenericPassword()).toBe(false);
  await unmount(tree);
});

test('signing in stores the session and shows the app', async () => {
  routes['/auth/login'] = [200, {
    success: true,
    message: 'Welcome back, Gururaja P.',
    data: {token: '9|new-token', token_type: 'Bearer', expires_at: '2027-02-26T10:00:00+05:30', user: USER},
  }];
  const {store, tree, text} = await mount();

  await typeAndSignIn(tree, '  Guru@Example.test ', 'password123');

  expect(calls[0]).toMatchObject({url: '/auth/login', method: 'POST', auth: null});
  expect(calls[0].body).toMatchObject({email: 'guru@example.test', password: 'password123'});
  expect(calls[0].body.device_name).toBeTruthy();
  expect(store.getState().auth).toMatchObject({status: 'signedIn', token: '9|new-token'});
  expect(text()).toContain('Hello, Gururaja');
  const stored: any = await Keychain.getGenericPassword();
  expect(JSON.parse(stored.password)).toMatchObject({token: '9|new-token', expiresAt: '2027-02-26T10:00:00+05:30'});
  await unmount(tree);
});

test('empty input is caught on the phone, with no request', async () => {
  const {tree, text} = await mount();

  await typeAndSignIn(tree, '', '');
  expect(text()).toContain('Please enter your email or user ID.');
  expect(text()).toContain('Please enter your password.');
  expect(calls).toHaveLength(0);
  await unmount(tree);
});

test('a user ID or an employee code signs in too, as on the website', async () => {
  routes['/auth/login'] = [200, {
    success: true,
    message: 'Welcome back, Gururaja P.',
    data: {token: '9|new-token', token_type: 'Bearer', expires_at: null, user: USER},
  }];
  const {store, tree, text} = await mount();

  // Not an email: sent to the server as typed (trimmed), which finds the login.
  await typeAndSignIn(tree, ' TLE0388 ', 'password123');
  expect(calls[0].body).toMatchObject({email: 'tle0388', password: 'password123'});
  expect(store.getState().auth.status).toBe('signedIn');
  expect(text()).not.toContain('valid email');
  await unmount(tree);
});

test('the server message is shown when sign-in is refused', async () => {
  routes['/auth/login'] = [401, {success: false, message: 'Your email, user ID or password is incorrect.', code: 'invalid_credentials'}];
  const {store, tree, text} = await mount();

  await typeAndSignIn(tree, 'guru@example.test', 'wrong-pass');

  expect(store.getState().auth.status).toBe('signedOut');
  expect(text()).toContain('Your email, user ID or password is incorrect.');
  expect(text()).toContain('Welcome back');
  await unmount(tree);
});

test('server field errors appear under the field and in the snackbar', async () => {
  routes['/auth/login'] = [422, {
    success: false,
    message: 'Please enter a valid email address.',
    code: 'validation_failed',
    errors: {email: ['Please enter a valid email address.']},
  }];
  const {tree, text} = await mount();
  await typeAndSignIn(tree, 'guru@example.test', 'password123');
  // Once under the field, once in the snackbar.
  expect(text().split('Please enter a valid email address.').length - 1).toBe(2);
  await unmount(tree);
});

test('no internet, a server that cannot be reached and a server that is down each say so', async () => {
  const {tree, text} = await mount();
  // Nothing answers, not even the internet check: the phone is offline.
  await typeAndSignIn(tree, 'guru@example.test', 'password123');
  expect(text()).toContain('No internet connection. Please check your mobile data or Wi-Fi and try again.');

  // The internet answers but our server does not: not an internet problem.
  resetInternetCheck();
  (globalThis as any).fetch = jest.fn(async (input: any) => {
    const url = typeof input === 'string' ? input : input.url;
    if (url.includes('/api/mobile/v1')) {
      throw new TypeError('Network request failed');
    }
    return new Response(null, {status: 204});
  });
  await typeAndSignIn(tree, 'guru@example.test', 'password123');
  expect(text()).toContain('Cannot reach the Sales Pulse server right now. Your internet is working.');
  expect(text()).not.toContain('No internet connection');

  // The web server answers for a server that is down.
  (globalThis as any).fetch = jest.fn(async () => new Response('<html>Bad gateway</html>', {status: 502}));
  await typeAndSignIn(tree, 'guru@example.test', 'password123');
  expect(text()).toContain('The Sales Pulse server is down for a moment. Please try again in a few minutes.');

  // Any other fault from the server.
  (globalThis as any).fetch = jest.fn(async () => new Response('<html>Oops</html>', {status: 500}));
  await typeAndSignIn(tree, 'guru@example.test', 'password123');
  expect(text()).toContain('Something went wrong. Please try again.');
  await unmount(tree);
});

test('signing out is immediate, clears storage and tells the server with the old token', async () => {
  await saveSession();
  routes['/auth/me'] = [200, {success: true, message: 'Profile loaded.', data: {user: USER}}];
  routes['/auth/logout'] = [200, {success: true, message: 'You have been signed out.', data: null}];
  const {store, tree, text} = await mount();

  await ReactTestRenderer.act(async () => {
    store.dispatch(signOut());
  });
  // Signed out before the server has answered.
  expect(store.getState().auth).toMatchObject({status: 'signedOut', token: null, user: null});
  await settle(200);

  expect(text()).toContain('Welcome back');
  expect(text()).toContain('You have been signed out.');
  expect(await Keychain.getGenericPassword()).toBe(false);
  expect(calls.find(call => call.url === '/auth/logout')).toMatchObject({method: 'POST', auth: 'Bearer 5|saved-token'});
  // Nothing fetched for the last person is left in the cache.
  expect(authApi.endpoints.me.select()(store.getState()).data).toBeUndefined();
  await unmount(tree);
});

test('signing out still works with no connection', async () => {
  await saveSession();
  const {store, tree, text} = await mount();
  await ReactTestRenderer.act(async () => {
    store.dispatch(signOut());
  });
  await settle(200);
  expect(store.getState().auth.status).toBe('signedOut');
  expect(text()).toContain('Welcome back');
  expect(text()).not.toContain('No internet connection');
  await unmount(tree);
});

test('"sign out of all devices" is sent with the token and returns the server message', async () => {
  await saveSession();
  routes['/auth/me'] = [200, {success: true, message: 'Profile loaded.', data: {user: USER}}];
  routes['/auth/logout-all'] = [200, {success: true, message: 'You have been signed out of all devices.', data: null}];
  const {store, tree} = await mount();

  const result = await store.dispatch(authApi.endpoints.logoutAll.initiate()).unwrap();
  expect(result.message).toBe('You have been signed out of all devices.');
  expect(calls.find(call => call.url === '/auth/logout-all')?.auth).toBe('Bearer 5|saved-token');
  await unmount(tree);
});

const FORCED = 'Set your own password';
const answerLogin = (user: any) => [200, {
  success: true,
  message: 'Welcome back, Gururaja P.',
  data: {token: '9|new-token', token_type: 'Bearer', expires_at: null, user},
}] as [number, any];

test('a password set by management: the popup comes first, and the app opens once it is changed', async () => {
  routes['/auth/login'] = answerLogin({...USER, must_change_password: true});
  routes['/auth/change-password'] = [200, {success: true, message: 'Your password has been changed.', data: null}];
  const {store, tree, text} = await mount();

  await typeAndSignIn(tree, 'guru@example.test', 'Temp@123');
  expect(text()).toContain(FORCED);
  expect(text()).toContain('your manager has set a new password');
  expect(text()).not.toContain('Hello, Gururaja');
  // The flag is kept with the saved session, so closing the app does not get round it.
  let stored: any = await Keychain.getGenericPassword();
  expect(JSON.parse(stored.password).user.must_change_password).toBe(true);

  // Checked on the phone first.
  await ReactTestRenderer.act(async () => {
    field(tree, 'Password you were given').props.onChangeText('Temp@123');
    field(tree, 'New password').props.onChangeText('short');
    field(tree, 'Confirm new password').props.onChangeText('short');
  });
  await ReactTestRenderer.act(async () => field(tree, 'Confirm new password').props.onSubmitEditing());
  expect(text()).toContain('The new password must be at least 8 characters.');
  expect(calls.filter(call => call.url === '/auth/change-password')).toHaveLength(0);

  await ReactTestRenderer.act(async () => {
    field(tree, 'New password').props.onChangeText('MyOwnPass1');
    field(tree, 'Confirm new password').props.onChangeText('MyOwnPass1');
  });
  await ReactTestRenderer.act(async () => field(tree, 'Confirm new password').props.onSubmitEditing());
  await settle(300);

  expect(calls.find(call => call.url === '/auth/change-password')).toMatchObject({
    method: 'POST',
    auth: 'Bearer 9|new-token',
    body: {current_password: 'Temp@123', password: 'MyOwnPass1', password_confirmation: 'MyOwnPass1'},
  });
  expect(text()).not.toContain(FORCED);
  expect(text()).toContain('Hello, Gururaja');
  expect(store.getState().auth.user?.must_change_password).toBe(false);
  stored = await Keychain.getGenericPassword();
  expect(JSON.parse(stored.password).user.must_change_password).toBe(false);
  await unmount(tree);
});

test('a password reset while signed in: the next refused call brings up the popup', async () => {
  await saveSession();
  routes['/auth/me'] = [200, {success: true, message: 'Profile loaded.', data: {user: USER}}];
  const {store, tree, text} = await mount();
  expect(text()).toContain('Hello, Gururaja');

  // Management resets the password now; the server refuses the next call.
  routes['/auth/me'] = [403, {success: false, message: 'Please change your password first.', code: 'password_change_required'}];
  await ReactTestRenderer.act(async () => {
    store.dispatch(authApi.endpoints.me.initiate(undefined, {forceRefetch: true}));
  });
  await settle(300);
  expect(text()).toContain(FORCED);
  // Still signed in; it is not a sign-out, and no error snackbar.
  expect(store.getState().auth.status).toBe('signedIn');
  expect(text()).not.toContain('Please change your password first.');
  await unmount(tree);
});

test('the popup cannot be closed, only logged out of', async () => {
  routes['/auth/login'] = answerLogin({...USER, must_change_password: true});
  routes['/auth/logout'] = [200, {success: true, message: 'You have been signed out.', data: null}];
  const {store, tree, text} = await mount();
  await typeAndSignIn(tree, 'guru@example.test', 'Temp@123');
  expect(text()).toContain(FORCED);

  const words = (node: any): string => (typeof node === 'string' ? node : (node.children || []).map(words).join(''));
  const logout = tree.root.findAll(node => typeof node.props.onPress === 'function' && words(node).endsWith('Log out'));
  await ReactTestRenderer.act(async () => logout[logout.length - 1].props.onPress());
  await settle(300);
  expect(store.getState().auth.status).toBe('signedOut');
  expect(text()).toContain('Welcome back');
  await unmount(tree);
});
