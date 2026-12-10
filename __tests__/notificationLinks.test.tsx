/** A notification opens exactly what it is about: from a tapped push, or a row on the bell. */
import {createAppStore} from '../src/store';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';

const navigationRef = require('../src/navigation/navigationRef');
const {openNotification, targetOf} = require('../src/navigation/openNotification');

let server: FakeServer;
let store: any;
let opened: jest.SpyInstance;
beforeEach(() => {
  server = installFakeServer();
  store = createAppStore(SIGNED_IN);
  jest.restoreAllMocks();
  opened = jest.spyOn(navigationRef, 'openScreen').mockReturnValue(true);
});
afterEach(async () => {
  // Let the store's requests finish and drop its cache timers before the test ends.
  await new Promise<void>(resolve => setTimeout(() => resolve(), 20));
  store.dispatch(require('../src/api/baseApi').baseApi.util.resetApiState());
});

test('each kind of notification opens its own record', () => {
  const cases: [string, string, any][] = [
    ['Pricing', 'QV2-0006', {name: 'Quote', params: {id: 'QV2-0006'}}],
    ['Camps', 'CR-0010', {name: 'Camp', params: {id: 'CR-0010'}}],
    ['TestReq', 'TR-0004', {name: 'TestReq', params: {open: 'TR-0004'}}],
    ['Partner', 'PR-0002', {name: 'Partner', params: {open: 'PR-0002'}}],
    // The website's name for a credit limit request, and the app's.
    ['Climit', 'CLR-1001', {name: 'CreditLimit', params: {id: 'CLR-1001'}}],
    ['CreditLimit', 'CLR-1001', {name: 'CreditLimit', params: {id: 'CLR-1001'}}],
    ['PSaved', 'TL-PROP/26/0002', {name: 'PSaved', params: {open: 'TL-PROP/26/0002'}}],
    ['Approvals', '', {name: 'Approvals'}],
  ];
  cases.forEach(([route, ref, target]) => expect(targetOf({route, ref})).toEqual(target));
  // No record: the module's list.
  expect(targetOf({route: 'Pricing', ref: ''})).toEqual({name: 'Pricing'});
  expect(targetOf({route: 'Climit', ref: ''})).toEqual({name: 'CreditRequests', params: {view: 'todo'}});
});

test('a broadcast opens my chat with its sender', async () => {
  await openNotification({route: 'Broadcast', ref: '7'}, store.dispatch);
  expect(opened).toHaveBeenCalledWith('BroadcastChat', {thread: 71});
});

test('for its sender, a broadcast opens the people it went to', async () => {
  await openNotification({route: 'Broadcast', ref: '9'}, store.dispatch);
  expect(opened).toHaveBeenCalledWith('BroadcastSent', {id: 9});
});

test('a chat message opens that very chat, for either side', async () => {
  await openNotification({route: 'Broadcast', ref: '9', thread: '92'}, store.dispatch);
  expect(opened).toHaveBeenCalledWith('BroadcastChat', {thread: 92});
  expect(server.calls.some(call => call.path === '/broadcasts/9')).toBe(false);
});

test('a removed broadcast opens the broadcast list', async () => {
  await openNotification({route: 'Broadcast', ref: '404'}, store.dispatch);
  expect(opened).toHaveBeenCalledWith('Broadcast');
});

test('a screen the app does not have opens the notifications list', async () => {
  opened.mockImplementation((name: string) => name !== 'Nowhere');
  await openNotification({route: 'Nowhere', ref: '1'}, store.dispatch);
  expect(opened).toHaveBeenLastCalledWith('Notifications');
});

describe('a push tapped before the app is ready', () => {
  const ref = navigationRef.navigationRef;
  let ready = false;
  let names: string[] = [];
  beforeEach(() => {
    opened.mockRestore();
    ready = false;
    names = [];
    jest.spyOn(ref, 'isReady').mockImplementation(() => ready);
    jest.spyOn(ref, 'getRootState').mockImplementation(() => ({routeNames: names}));
    jest.spyOn(ref, 'navigate').mockImplementation(() => {});
  });

  test('opens once the app is up and the person is signed in', () => {
    // App still starting (opened from the push while it was closed).
    expect(navigationRef.openScreen('Quote', {id: 'QV2-0006'})).toBe(true);
    expect(ref.navigate).not.toHaveBeenCalled();
    // The login screen: not yet.
    ready = true;
    names = ['Login'];
    navigationRef.openPendingScreen();
    expect(ref.navigate).not.toHaveBeenCalled();
    // Signed in: it opens, once.
    names = ['Tabs', 'Quote', 'Notifications'];
    navigationRef.openPendingScreen();
    navigationRef.openPendingScreen();
    expect(ref.navigate).toHaveBeenCalledTimes(1);
    expect(ref.navigate).toHaveBeenCalledWith('Quote', {id: 'QV2-0006'});
  });

  test('when ready, opens at once; an unknown screen is refused', () => {
    ready = true;
    names = ['Tabs', 'Camp'];
    expect(navigationRef.openScreen('Camp', {id: 'CR-0010'})).toBe(true);
    expect(ref.navigate).toHaveBeenCalledWith('Camp', {id: 'CR-0010'});
    expect(navigationRef.openScreen('Nowhere')).toBe(false);
  });
});
