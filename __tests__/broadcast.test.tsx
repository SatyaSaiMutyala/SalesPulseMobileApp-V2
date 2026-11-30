/** Broadcast against a stand-in server: the inbox, a chat with its ticks, sending, "Got it", what the sender sees, a new broadcast, and the live line. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())};
let mockParams: any = {};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({name: 'Broadcast', params: mockParams}),
  // The screen is "in front" for as long as it is mounted.
  useFocusEffect: (effect: () => void | (() => void)) => require('react').useEffect(effect, [effect]),
}));

const BroadcastScreen = require('../src/screens/broadcast/BroadcastScreen').default;
const ChatScreen = require('../src/screens/broadcast/ChatScreen').default;
const SentScreen = require('../src/screens/broadcast/SentScreen').default;
const NewBroadcastScreen = require('../src/screens/broadcast/NewBroadcastScreen').default;
const {BroadcastWatcher} = require('../src/features/broadcast/BroadcastWatcher');
const {broadcastApi} = require('../src/features/broadcast/broadcastApi');
const liveState = require('../src/features/broadcast/liveState');
const {openLive} = require('../src/services/live');

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  mockParams = {};
  mockNavigation.navigate.mockClear();
  mockNavigation.goBack.mockClear();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

type Tree = ReactTestRenderer.ReactTestRenderer;
let store: any;
async function mount(Screen: any, params: any = {}) {
  mockParams = params;
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={(store = createAppStore(SIGNED_IN))}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <Screen />
            <ToastHost />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await settle();
  await settle();
  return {tree, text: () => screenText(tree)};
}

const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const press = async (tree: Tree, label: string) => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && !node.props.disabled && textOf(node).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  const pick = [...found].sort((a, b) => textOf(a).length - textOf(b).length)[0];
  await ReactTestRenderer.act(async () => pick.props.onPress());
};
const pressLabel = (tree: Tree, label: string) =>
  ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label).pop()!.props.onPress(),
  );
const type = (tree: Tree, label: string, value: string) =>
  ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onChangeText === 'function' && (node.props.accessibilityLabel === label || node.props.placeholder === label)).pop()!.props.onChangeText(value),
  );
const sent = (method: string, path: RegExp) => server.calls.filter(call => call.method === method && path.test(call.path));
/** How many messages with this text the chat list holds. */
const shown = (tree: Tree, body: string) =>
  tree.root.findAll(node => Array.isArray(node.props.data) && node.props.inverted)[0].props.data.filter((m: any) => m.text === body).length;
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the inbox lists what management sent, with unread counts; management also has Sent and +', async () => {
  const {tree, text} = await mount(BroadcastScreen);
  expect(text()).toContain('Rajesh Kumar');
  expect(text()).toContain('Price list from 1 Dec');
  expect(text()).toContain('Please confirm by evening.');
  expect(text()).toContain('Urgent');
  expect(text()).toContain('Needs OK');
  expect(text()).not.toContain('SAMPLE DATA');

  await press(tree, 'Rajesh Kumar');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('BroadcastChat', {thread: 71});

  await press(tree, 'Sent');
  await settle(200);
  expect(sent('GET', /^\/broadcasts$/).some(c => c.query['filter[box]'] === 'sent')).toBe(true);
  expect(text()).toContain('Monday review');
  expect(text()).toContain('1/3 read');
  await press(tree, 'Monday review');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('BroadcastSent', {id: 9});

  await pressLabel(tree, 'New broadcast');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('BroadcastNew');
  await unmount(tree);
});

test('search and "unread only" are done on the server', async () => {
  const {tree, text} = await mount(BroadcastScreen);
  await type(tree, 'Search subject, message or sender', 'holiday');
  await settle(600);
  expect(sent('GET', /^\/broadcasts$/).some(c => c.query.search === 'holiday')).toBe(true);
  await settle(200);
  expect(text()).toContain('Nothing matches.');
  await type(tree, 'Search subject, message or sender', '');
  await press(tree, 'Unread only');
  await settle(600);
  expect(sent('GET', /^\/broadcasts$/).some(c => c.query['filter[state]'] === 'unread')).toBe(true);
  await unmount(tree);
});

test('a chat shows the broadcast and the messages, and opening it marks them seen', async () => {
  const {tree, text} = await mount(ChatScreen, {thread: 71});
  expect(text()).toContain('Rajesh Kumar');
  expect(text()).toContain('BROADCAST');
  expect(text()).toContain('New prices apply from Monday.');
  expect(text()).toContain('Does it apply to camps?');
  expect(text()).toContain('Please confirm by evening.');
  expect(sent('POST', /\/broadcasts\/threads\/71\/seen$/).length).toBeGreaterThan(0);
  await unmount(tree);
});

test('a message shows at once, is sent with its own id, and typing is told to the other person', async () => {
  const {tree, text} = await mount(ChatScreen, {thread: 71});
  await type(tree, 'Message', 'Yes, noted.');
  expect(sent('POST', /\/threads\/71\/typing$/)).toHaveLength(1);
  await pressLabel(tree, 'Send');
  expect(text()).toContain('Yes, noted.');
  await settle(300);
  const posts = sent('POST', /\/threads\/71\/messages$/);
  expect(posts).toHaveLength(1);
  expect(posts[0].body.fields.text).toBe('Yes, noted.');
  expect(posts[0].body.fields.client_id).toMatch(/^m[a-z0-9]+$/);
  // Shown once: the copy being sent was replaced by the server's.
  expect(shown(tree, 'Yes, noted.')).toBe(1);
  await unmount(tree);
});

test('with no connection the message stays, marked not sent, and a tap sends it again', async () => {
  const {tree, text} = await mount(ChatScreen, {thread: 71});
  server.offline = true;
  await type(tree, 'Message', 'On my way');
  await pressLabel(tree, 'Send');
  await settle(300);
  expect(text()).toContain('On my way');
  expect(text()).toContain('Not sent · tap to try again');
  server.offline = false;
  await press(tree, 'Not sent · tap to try again');
  await settle(300);
  expect(text()).not.toContain('Not sent');
  expect(server.chats[71].messages[0].text).toBe('On my way');
  await unmount(tree);
});

test('"Got it" acknowledges the broadcast', async () => {
  const {tree, text} = await mount(ChatScreen, {thread: 71});
  expect(text()).toContain('asked you to confirm');
  await press(tree, 'Got it');
  await settle(400);
  expect(sent('POST', /\/broadcasts\/7\/ack$/)).toHaveLength(1);
  expect(text()).toContain('You acknowledged');
  expect(text()).not.toContain('asked you to confirm');
  await unmount(tree);
});

test('when replies are closed there is no box to type in', async () => {
  server.chats[71].head.can.reply = false;
  server.chats[71].head.broadcast.replies_closed = true;
  const {tree, text} = await mount(ChatScreen, {thread: 71});
  expect(text()).toContain('The sender has closed replies.');
  expect(tree.root.findAll(node => node.props.accessibilityLabel === 'Send')).toHaveLength(0);
  await unmount(tree);
});

test('the sender sees how far a broadcast got, everyone it went to, and can remind and close replies', async () => {
  const {tree, text} = await mount(SentScreen, {id: 9});
  expect(text()).toContain('Monday review');
  expect(text()).toContain('To South');
  expect(text()).toContain('Review at 9 am sharp.');
  expect(text()).toContain('Gururaja P Devadiga');
  expect(text()).toContain('Will be there.');
  expect(text()).toContain('Delivered, not read yet');
  expect(text()).toContain('No login yet: this did not reach them');
  expect(text()).toContain('New replies 1');

  await press(tree, 'Gururaja P Devadiga');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('BroadcastChat', {thread: 91});

  await press(tree, 'Not read');
  await settle(300);
  expect(sent('GET', /\/broadcasts\/9\/threads$/).some(c => c.query['filter[state]'] === 'unseen')).toBe(true);

  await press(tree, 'Remind');
  await settle(300);
  expect(sent('POST', /\/broadcasts\/9\/remind$/)).toHaveLength(1);
  expect(text()).toContain('Reminder sent to 1 person.');

  await press(tree, 'Close replies');
  await settle(400);
  expect(sent('POST', /\/broadcasts\/9\/close$/)).toHaveLength(1);
  expect(text()).toContain('Open replies');
  await unmount(tree);
});

test('a new broadcast says what is missing, then is sent to the chosen place', async () => {
  const {tree, text} = await mount(NewBroadcastScreen);
  expect(text()).toContain('Send to 42 people');
  await press(tree, 'Send to 42 people');
  expect(text()).toContain('Please enter a subject.');
  expect(text()).toContain('Please type the message.');
  expect(sent('POST', /^\/broadcasts$/)).toHaveLength(0);

  await type(tree, 'What is this about?', 'Holiday on Friday');
  await type(tree, 'Type the message', 'All labs are closed on Friday.');
  await press(tree, 'Important');
  await press(tree, 'Ask everyone to tap');
  await press(tree, 'Send to 42 people');
  await settle(400);
  const posts = sent('POST', /^\/broadcasts$/);
  expect(posts).toHaveLength(1);
  expect(posts[0].body.fields).toMatchObject({subject: 'Holiday on Friday', level: 'Country', prio: 'Important', ack: '1', reply: '1'});
  expect(text()).toContain('Broadcast sent to 42 people.');
  expect(mockNavigation.goBack).toHaveBeenCalled();
  await unmount(tree);
});

// ---- The live line -------------------------------------------------------------------------

test('live events change a loaded chat: a new message is added once and ticks only move forward', async () => {
  const {tree, text} = await mount(ChatScreen, {thread: 71});
  server.overrides['/broadcasts/threads/71/messages'] = [200, {success: true, message: '', data: server.chats[71].messages.slice(), meta: {has_more: false}, head: server.chats[71].head}];
  const incoming = {id: 900, mine: false, from: 'Rajesh Kumar', text: 'Thanks all.', at: new Date().toISOString(), status: 'sent', file: null, client_id: null};
  await ReactTestRenderer.act(async () => {
    liveState.putMessage(store.dispatch, 71, incoming);
    liveState.putMessage(store.dispatch, 71, incoming);
  });
  expect(shown(tree, 'Thanks all.')).toBe(1);
  expect(text()).toContain('Thanks all.');

  const mine = () => store.getState().api.queries['chat(71)'].data.messages.find((m: any) => m.id === 501);
  await ReactTestRenderer.act(async () => {
    store.dispatch(broadcastApi.util.updateQueryData('chat', 71, (chat: any) => {
      chat.messages.find((m: any) => m.id === 501).status = 'sent';
    }));
    liveState.raiseTicks(store.dispatch, 71, 'mgmt', 'delivered');
  });
  expect(mine().status).toBe('delivered');
  await ReactTestRenderer.act(async () => {
    liveState.raiseTicks(store.dispatch, 71, 'mgmt', 'seen');
    liveState.raiseTicks(store.dispatch, 71, 'mgmt', 'delivered');
    // My own other phone reading the chat is not the other person seeing it.
    liveState.raiseTicks(store.dispatch, 71, 'sales', 'seen');
  });
  expect(mine().status).toBe('seen');

  await ReactTestRenderer.act(async () => liveState.tellTyping(71));
  expect(text()).toContain('typing…');
  await unmount(tree);
});

test('the live line joins my private channel with the server\'s leave, answers pings and passes events on', async () => {
  const sockets: any[] = [];
  class FakeSocket {
    sent: any[] = [];
    onmessage: any;
    onclose: any;
    onerror: any;
    constructor(public url: string) {
      sockets.push(this);
    }
    send(text: string) {
      this.sent.push(JSON.parse(text));
    }
    close() {}
    say(event: string, data: any, channel?: string) {
      this.onmessage({data: JSON.stringify({event, data: JSON.stringify(data), channel})});
    }
  }
  const realSocket = (globalThis as any).WebSocket;
  (globalThis as any).WebSocket = FakeSocket;
  const realFetch = globalThis.fetch;
  const authCalls: any[] = [];
  (globalThis as any).fetch = jest.fn(async (url: string, init: any) => {
    authCalls.push({url, init});
    return {ok: true, json: async () => ({auth: 'key:signature'})};
  });

  const events: any[] = [];
  const states: boolean[] = [];
  const stop = openLive({
    target: {key: 'appkey', host: 'live.example.test', port: 443, tls: true, channel: 'user.1'},
    token: () => '1|test-token',
    onEvent: (event: string, data: any) => events.push([event, data]),
    onState: (up: boolean) => states.push(up),
  });
  expect(sockets[0].url).toBe('wss://live.example.test:443/app/appkey?protocol=7&client=js&version=8.4.0&flash=false');

  sockets[0].say('pusher:connection_established', {socket_id: '12.34'});
  await new Promise<void>(resolve => setTimeout(() => resolve(), 20));
  expect(authCalls[0].url).toContain('/api/mobile/v1/broadcasting/auth');
  expect(authCalls[0].init.headers.Authorization).toBe('Bearer 1|test-token');
  expect(JSON.parse(authCalls[0].init.body)).toEqual({socket_id: '12.34', channel_name: 'private-user.1'});
  expect(sockets[0].sent[0]).toEqual({event: 'pusher:subscribe', data: {channel: 'private-user.1', auth: 'key:signature'}});

  sockets[0].say('pusher_internal:subscription_succeeded', {}, 'private-user.1');
  expect(states[states.length - 1]).toBe(true);
  sockets[0].say('pusher:ping', {});
  expect(sockets[0].sent[1].event).toBe('pusher:pong');
  sockets[0].say('chat', {type: 'message', thread: 71}, 'private-user.1');
  sockets[0].say('chat', {type: 'message', thread: 5}, 'private-user.2');
  expect(events).toEqual([['chat', {type: 'message', thread: 71}]]);

  stop();
  expect(states[states.length - 1]).toBe(false);
  (globalThis as any).WebSocket = realSocket;
  (globalThis as any).fetch = realFetch;
});

test('without a live server the watcher stays quiet and the screens ask again instead', async () => {
  const {tree} = await mount(BroadcastWatcher);
  await settle(200);
  expect(sent('GET', /\/broadcasts\/live$/)).toHaveLength(1);
  expect(tree.toJSON()).toBeNull();
  await unmount(tree);
});
